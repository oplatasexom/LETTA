import io
from typing import cast

from fastapi import FastAPI
from fastapi.testclient import TestClient
from pypdf import PdfWriter

from letta_assembly.context import AppContext
from letta_assembly.models import AssemblyGuide
from letta_assembly.pdf import check_pdf
from letta_assembly.services import create_guide
from letta_assembly.sku import parse_sku_list

ADMIN_USER = "manager"
ADMIN_PASSWORD = "correct-horse-battery"
TEST_SECRET = "test-secret-" + "x" * 40


def make_pdf(label: str = "sample", pages: int = 1) -> bytes:
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=595, height=842)
    writer.add_metadata({"/Title": label})
    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def add_guide(
    ctx: AppContext,
    *,
    skus: str = "LT-1016",
    title: str = "Шкаф-комод LETTA Frame",
    label: str = "frame",
) -> AssemblyGuide:
    with ctx.sessions() as session:
        return create_guide(
            session,
            ctx.storage,
            title=title,
            pdf=check_pdf(make_pdf(label), ctx.settings.max_upload_bytes),
            source_name=f"{label}.pdf",
            skus=parse_sku_list(skus),
        )


def context_of(client: TestClient) -> AppContext:
    return cast(AppContext, cast(FastAPI, client.app).state.ctx)
