from datetime import UTC, datetime

from sqlalchemy import DateTime, Dialect, ForeignKey, String, TypeDecorator
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from letta_assembly.sku import SKU_MAX_LENGTH
from letta_assembly.storage import file_name_for


def utcnow() -> datetime:
    return datetime.now(UTC)


class UtcDateTime(TypeDecorator[datetime]):
    """SQLite не хранит часовой пояс: пишем UTC, читаем с tzinfo=UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        if value is not None and value.tzinfo is not None:
            value = value.astimezone(UTC).replace(tzinfo=None)
        return value

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return value.replace(tzinfo=UTC) if value is not None else None


class Base(DeclarativeBase):
    pass


class AssemblyGuide(Base):
    __tablename__ = "assembly_guide"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    sha256: Mapped[str] = mapped_column(String(64), unique=True)
    size_bytes: Mapped[int]
    source_name: Mapped[str] = mapped_column(String(255), default="")
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow, onupdate=utcnow)

    skus: Mapped[list[GuideSku]] = relationship(
        back_populates="guide",
        cascade="all, delete-orphan",
        order_by="GuideSku.sku",
        lazy="selectin",
    )

    @property
    def file_name(self) -> str:
        return file_name_for(self.sha256)

    def __str__(self) -> str:
        return self.title


class GuideSku(Base):
    __tablename__ = "assembly_guide_sku"

    id: Mapped[int] = mapped_column(primary_key=True)
    guide_id: Mapped[int] = mapped_column(
        ForeignKey("assembly_guide.id", ondelete="CASCADE"), index=True
    )
    sku: Mapped[str] = mapped_column(String(SKU_MAX_LENGTH))
    sku_key: Mapped[str] = mapped_column(String(SKU_MAX_LENGTH), unique=True)

    guide: Mapped[AssemblyGuide] = relationship(back_populates="skus")

    def __str__(self) -> str:
        return self.sku


class SkuMiss(Base):
    """Артикулы, которые искали на сайте и не нашли."""

    __tablename__ = "sku_miss"

    id: Mapped[int] = mapped_column(primary_key=True)
    sku_key: Mapped[str] = mapped_column(String(SKU_MAX_LENGTH), unique=True)
    sku: Mapped[str] = mapped_column(String(SKU_MAX_LENGTH))
    count: Mapped[int] = mapped_column(default=1)
    first_seen_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    last_seen_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)

    def __str__(self) -> str:
        return self.sku


class AdminUser(Base):
    __tablename__ = "admin_user"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
