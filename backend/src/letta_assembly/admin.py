import logging
import time
from datetime import datetime
from typing import Any, cast
from zoneinfo import ZoneInfo

from markupsafe import Markup
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from sqladmin.i18n import I18nConfig
from sqladmin.templating import Jinja2Templates
from sqlalchemy import Select, func, or_, select
from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile
from starlette.requests import Request
from starlette.responses import RedirectResponse, Response
from wtforms import FileField, Form, StringField, TextAreaField
from wtforms.validators import InputRequired, Length

from letta_assembly import accounts, services
from letta_assembly.context import AppContext, client_ip, context_of
from letta_assembly.models import AssemblyGuide, GuideSku, SkuMiss
from letta_assembly.pdf import PdfFile, check_pdf
from letta_assembly.sku import Sku, normalize_sku, parse_sku_list

logger = logging.getLogger(__name__)

ADMIN_PATH = "/admin"


class AdminAuth(AuthenticationBackend):
    def __init__(self, ctx: AppContext) -> None:
        settings = ctx.settings
        super().__init__(
            secret_key=settings.secret_key.get_secret_value(),
            session_cookie="letta_admin",
            max_age=settings.session_hours * 3600,
            path=ADMIN_PATH,
            same_site="strict",
            https_only=settings.cookie_secure,
        )
        self.ctx = ctx
        self.templates: Jinja2Templates | None = None

    async def login(self, request: Request) -> Response | bool:
        ip = client_ip(request)
        retry_after = self.ctx.login_limiter.hit(ip)
        if retry_after:
            logger.warning("Вход в админку с %s заблокирован ещё на %s с", ip, retry_after)
            minutes = max(1, round(retry_after / 60))
            return await self._login_error(
                request, f"Слишком много попыток входа. Попробуйте через {minutes} мин.", 429
            )

        form = await request.form()
        username = str(form.get("username") or "")
        password = str(form.get("password") or "")
        user = await run_in_threadpool(self._verify, username, password)
        if user is None:
            logger.warning("Неудачный вход в админку: %r с %s", username[:64], ip)
            return await self._login_error(request, "Неверный логин или пароль.", 400)

        request.session.clear()
        request.session.update({"user_id": user.id, "stamp": user.stamp})
        logger.info("Вход в админку: %s с %s", user.username, ip)
        return True

    async def logout(self, request: Request) -> Response:
        request.session.clear()
        return RedirectResponse(request.url_for("admin:login"), status_code=302)

    async def authenticate(self, request: Request) -> bool:
        user_id = request.session.get("user_id")
        stamp = request.session.get("stamp")
        if not isinstance(user_id, int) or not isinstance(stamp, str):
            return False
        valid = await run_in_threadpool(self._session_is_valid, user_id, stamp)
        if not valid:
            request.session.clear()
        return valid

    def _verify(self, username: str, password: str) -> accounts.SessionUser | None:
        with self.ctx.sessions() as session:
            return accounts.verify_login(session, username, password)

    def _session_is_valid(self, user_id: int, stamp: str) -> bool:
        with self.ctx.sessions() as session:
            return accounts.session_is_valid(session, user_id, stamp)

    async def _login_error(self, request: Request, message: str, status: int) -> Response:
        if self.templates is None:
            raise RuntimeError("Шаблоны админки не подключены")
        return await self.templates.TemplateResponse(
            request, "sqladmin/login.html", {"error": message}, status_code=status
        )


def _local_time(model: Any, attribute: str, request: Request) -> str:
    value = getattr(model, attribute)
    if not isinstance(value, datetime):
        return ""
    zone = ZoneInfo(context_of(request).settings.timezone)
    return value.astimezone(zone).strftime("%d.%m.%Y %H:%M")


def _file_link(model: Any, _attribute: str, request: Request) -> Markup:
    guide = cast(AssemblyGuide, model)
    url = context_of(request).storage.url(guide.file_name)
    return Markup('<a href="{}" target="_blank" rel="noopener">PDF, {}</a>').format(
        url, _human_size(guide.size_bytes)
    )


def _human_size(size: int) -> str:
    if size < 1024 * 1024:
        return f"{max(1, round(size / 1024))} КБ"
    return f"{size / (1024 * 1024):.1f} МБ".replace(".", ",")


class GuideForm(Form):
    title = StringField(
        "Название",
        validators=[
            InputRequired("Укажите название."),
            Length(max=services.TITLE_MAX_LENGTH, message="Слишком длинное название."),
        ],
        description="Например, «Шкаф-комод LETTA Frame».",
        render_kw={"class": "form-control"},
    )
    pdf = FileField(
        "PDF",
        description="При редактировании оставьте пустым, чтобы не менять файл.",
        render_kw={"class": "form-control", "accept": "application/pdf,.pdf"},
    )
    skus = TextAreaField(
        "Артикулы",
        validators=[InputRequired("Укажите хотя бы один артикул.")],
        description=(
            "Цифры с упаковки, по одному артикулу в строке или через запятую. Пробелы, "
            "дефисы, точки и слова вроде «Арт.» не важны; буквы О, I и З в номере "
            "читаются как 0, 1 и 3."
        ),
        render_kw={"class": "form-control", "rows": 4},
    )


class GuideAdmin(ModelView, model=AssemblyGuide):
    name = "Схема сборки"
    name_plural = "Схемы сборки"
    icon = "fa-solid fa-file-pdf"

    form = GuideForm
    can_export = False
    column_list = [
        AssemblyGuide.id,
        AssemblyGuide.title,
        AssemblyGuide.skus,
        AssemblyGuide.sha256,
        AssemblyGuide.updated_at,
    ]
    column_details_list = [
        AssemblyGuide.id,
        AssemblyGuide.title,
        AssemblyGuide.skus,
        AssemblyGuide.sha256,
        AssemblyGuide.source_name,
        AssemblyGuide.created_at,
        AssemblyGuide.updated_at,
    ]
    column_labels = {
        AssemblyGuide.id: "№",
        AssemblyGuide.title: "Название",
        AssemblyGuide.skus: "Артикулы",
        AssemblyGuide.sha256: "Файл",
        AssemblyGuide.source_name: "Загружен из файла",
        AssemblyGuide.created_at: "Создана",
        AssemblyGuide.updated_at: "Изменена",
    }
    column_formatters = {
        AssemblyGuide.sha256: _file_link,
        AssemblyGuide.updated_at: _local_time,
    }
    column_formatters_detail = {
        AssemblyGuide.sha256: _file_link,
        AssemblyGuide.created_at: _local_time,
        AssemblyGuide.updated_at: _local_time,
    }
    non_link_related_fields = [AssemblyGuide.skus]
    column_searchable_list = [AssemblyGuide.title]
    column_sortable_list = [AssemblyGuide.id, AssemblyGuide.title, AssemblyGuide.updated_at]
    column_default_sort = [(AssemblyGuide.updated_at, True)]

    def search_placeholder(self) -> str:
        return "Название или артикул"

    def search_query(self, stmt: Select[Any], term: str) -> Select[Any]:
        # casefold функция из db.py
        by_title = func.casefold(AssemblyGuide.title).contains(term.casefold(), autoescape=True)
        key = normalize_sku(term)
        if not key:
            return stmt.where(by_title)
        by_sku = select(GuideSku.guide_id).where(GuideSku.sku_key.contains(key, autoescape=True))
        return stmt.where(or_(by_title, AssemblyGuide.id.in_(by_sku)))

    async def get_object_for_edit(self, request: Request) -> Any:
        guide = await super().get_object_for_edit(request)
        if guide is not None:
            # SQLAdmin ищет у модели атрибут с именем файлового поля формы
            guide.pdf = None
        return guide

    async def get_form_data_for_edit(self, obj: Any) -> dict[str, Any]:
        guide = cast(AssemblyGuide, obj)
        return {"title": guide.title, "skus": "\n".join(row.sku for row in guide.skus)}

    async def insert_model(self, request: Request, data: dict[str, Any]) -> Any:
        ctx = context_of(request)
        # Файл читается первым: так временный файл загрузки закрыт при любой ошибке ниже
        upload = await _read_upload(data.get("pdf"), ctx)
        skus = _parse_skus(data)
        if upload is None:
            raise services.GuideError("Выберите PDF-файл.")
        pdf, source_name = upload

        def create() -> AssemblyGuide:
            with ctx.sessions() as session:
                return services.create_guide(
                    session,
                    ctx.storage,
                    title=str(data.get("title") or ""),
                    pdf=pdf,
                    source_name=source_name,
                    skus=skus,
                )

        guide = await run_in_threadpool(create)
        logger.info("Схема %s создана: %s", guide.id, ", ".join(sku.raw for sku in skus))
        return guide

    async def update_model(self, request: Request, pk: str, data: dict[str, Any]) -> Any:
        ctx = context_of(request)
        upload = await _read_upload(data.get("pdf"), ctx)
        skus = _parse_skus(data)
        pdf, source_name = upload if upload else (None, "")

        def update() -> AssemblyGuide:
            with ctx.sessions() as session:
                return services.update_guide(
                    session,
                    ctx.storage,
                    int(pk),
                    title=str(data.get("title") or ""),
                    pdf=pdf,
                    source_name=source_name,
                    skus=skus,
                )

        guide = await run_in_threadpool(update)
        logger.info("Схема %s изменена%s", guide.id, ", файл заменён" if pdf else "")
        return guide

    async def delete_model(self, request: Request, pk: Any) -> None:
        ctx = context_of(request)

        def remove() -> None:
            with ctx.sessions() as session:
                services.delete_guide(session, ctx.storage, int(pk))

        await run_in_threadpool(remove)
        logger.info("Схема %s удалена", pk)


class MissAdmin(ModelView, model=SkuMiss):
    name = "Ненайденный артикул"
    name_plural = "Ненайденные артикулы"
    icon = "fa-solid fa-magnifying-glass"

    can_create = False
    can_edit = False
    can_view_details = False
    export_types = ["csv"]
    column_list = [SkuMiss.sku, SkuMiss.count, SkuMiss.last_seen_at, SkuMiss.first_seen_at]
    column_export_list = [SkuMiss.sku, SkuMiss.count, SkuMiss.last_seen_at, SkuMiss.first_seen_at]
    column_labels = {
        SkuMiss.sku: "Артикул",
        SkuMiss.count: "Сколько раз искали",
        SkuMiss.last_seen_at: "Последний поиск",
        SkuMiss.first_seen_at: "Первый поиск",
    }
    column_formatters = {SkuMiss.last_seen_at: _local_time, SkuMiss.first_seen_at: _local_time}
    column_searchable_list = [SkuMiss.sku]
    column_sortable_list = [SkuMiss.sku, SkuMiss.count, SkuMiss.last_seen_at, SkuMiss.first_seen_at]
    column_default_sort = [(SkuMiss.count, True), (SkuMiss.last_seen_at, True)]

    def search_placeholder(self) -> str:
        return "Артикул"

    def search_query(self, stmt: Select[Any], term: str) -> Select[Any]:
        key = normalize_sku(term)
        if key:
            return stmt.where(SkuMiss.sku_key.contains(key, autoescape=True))
        return stmt.where(func.casefold(SkuMiss.sku).contains(term.casefold(), autoescape=True))

    def get_export_name(self, export_type: str) -> str:
        return f"missing-skus_{time.strftime('%Y-%m-%d')}.{export_type}"


def _parse_skus(data: dict[str, Any]) -> list[Sku]:
    return parse_sku_list(str(data.get("skus") or ""))


async def _read_upload(value: object, ctx: AppContext) -> tuple[PdfFile, str] | None:
    if not isinstance(value, UploadFile):
        return None
    limit = ctx.settings.max_upload_bytes
    try:
        data = await value.read(limit + 1)
    finally:
        await value.close()
    if not data:
        return None
    pdf = await run_in_threadpool(check_pdf, data, limit)
    return pdf, value.filename or ""


def mount_admin(app: Starlette, ctx: AppContext) -> Admin:
    auth = AdminAuth(ctx)
    admin = Admin(
        app,
        engine=ctx.engine,
        base_url=ADMIN_PATH,
        title="LETTA · схемы сборки",
        authentication_backend=auth,
        i18n_config=I18nConfig(
            default_locale="ru", language_cookie_name=None, language_header_name=None
        ),
    )
    auth.templates = admin.templates
    admin.admin.state.ctx = ctx
    admin.add_view(GuideAdmin)
    admin.add_view(MissAdmin)
    return admin
