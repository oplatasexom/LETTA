import hashlib
from dataclasses import dataclass
from io import BytesIO

from pypdf import PasswordType, PdfReader

from letta_assembly.storage import file_name_for

_HEADER_WINDOW = 1024


class InvalidPdfError(ValueError):
    pass


@dataclass(frozen=True, slots=True)
class PdfFile:
    data: bytes
    sha256: str
    pages: int

    @property
    def name(self) -> str:
        return file_name_for(self.sha256)

    @property
    def size(self) -> int:
        return len(self.data)


def check_pdf(data: bytes, max_bytes: int) -> PdfFile:
    if not data:
        raise InvalidPdfError("Файл пустой.")
    if len(data) > max_bytes:
        raise InvalidPdfError(f"Файл больше {max_bytes // (1024 * 1024)} МБ.")
    if b"%PDF-" not in data[:_HEADER_WINDOW]:
        raise InvalidPdfError("Это не PDF: в начале файла нет сигнатуры %PDF-.")

    try:
        pages = _count_pages(data)
    except InvalidPdfError:
        raise
    except Exception as error:
        raise InvalidPdfError("PDF повреждён и не открывается.") from error

    return PdfFile(data=data, sha256=hashlib.sha256(data).hexdigest(), pages=pages)


def _count_pages(data: bytes) -> int:
    reader = PdfReader(BytesIO(data))
    if reader.is_encrypted and reader.decrypt("") == PasswordType.NOT_DECRYPTED:
        raise InvalidPdfError("PDF защищён паролем — покупатель не сможет его открыть.")
    pages = len(reader.pages)
    if pages < 1:
        raise InvalidPdfError("В PDF нет ни одной страницы.")
    _ = reader.pages[0].mediabox
    return pages
