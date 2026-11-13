import hashlib
import io

import pytest
from pypdf import PdfWriter

from letta_assembly.pdf import InvalidPdfError, check_pdf
from tests.helpers import make_pdf

LIMIT = 10 * 1024 * 1024


def _encrypted(user_password: str, owner_password: str) -> bytes:
    writer = PdfWriter()
    writer.add_blank_page(width=595, height=842)
    writer.encrypt(user_password, owner_password, algorithm="AES-256")
    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def test_accepts_valid_pdf() -> None:
    data = make_pdf(pages=3)
    pdf = check_pdf(data, LIMIT)
    assert pdf.pages == 3
    assert pdf.sha256 == hashlib.sha256(data).hexdigest()
    assert pdf.name == f"{pdf.sha256}.pdf"
    assert pdf.size == len(data)


def test_accepts_pdf_protected_only_from_editing() -> None:
    assert check_pdf(_encrypted("", "owner-secret"), LIMIT).pages == 1


@pytest.mark.parametrize(
    ("data", "message"),
    [
        (b"", "пустой"),
        (b"PK\x03\x04 zip archive renamed to pdf", "сигнатуры"),
        (b"%PDF-1.7\nnot really a pdf\n%%EOF", "повреждён"),
        (make_pdf()[:300], "повреждён"),
        (_encrypted("user-secret", "owner-secret"), "паролем"),
    ],
)
def test_rejects_bad_files(data: bytes, message: str) -> None:
    with pytest.raises(InvalidPdfError, match=message):
        check_pdf(data, LIMIT)


def test_rejects_files_over_limit() -> None:
    data = make_pdf()
    with pytest.raises(InvalidPdfError, match="больше"):
        check_pdf(data, len(data) - 1)


def test_rejects_pdf_without_pages() -> None:
    buffer = io.BytesIO()
    PdfWriter().write(buffer)
    with pytest.raises(InvalidPdfError, match="ни одной страницы"):
        check_pdf(buffer.getvalue(), LIMIT)
