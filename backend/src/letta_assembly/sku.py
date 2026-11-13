"""Артикул LETTA состоит из цифр. Одна нормализация и при сохранении, и при поиске."""

import re
import unicodedata
from dataclasses import dataclass

SKU_MAX_LENGTH = 40
_DIGIT_LOOKALIKES = str.maketrans({"O": "0", "О": "0", "I": "1", "І": "1", "З": "3"})
_WORDS = re.compile(r"[^\W_]+")
_DIGIT = re.compile(r"[0-9]")
_NOT_DIGITS = re.compile(r"[^0-9]+")
_LIST_SEPARATORS = re.compile(r"[\n,;]+")


class SkuError(ValueError):
    pass


@dataclass(frozen=True, slots=True)
class Sku:
    raw: str
    key: str


def normalize_sku(value: str) -> str:
    """Цифры артикула: разделители не важны, слова без цифр («Арт.», «Код») пропускаются."""
    # NFKC превращает «№» в «No», и его O стала бы лишним нулём
    text = unicodedata.normalize("NFKC", value.replace("№", " ")).upper()
    words = [word for word in _WORDS.findall(text) if _DIGIT.search(word)]
    return "".join(_NOT_DIGITS.sub("", word.translate(_DIGIT_LOOKALIKES)) for word in words)


def is_valid_key(key: str) -> bool:
    return 0 < len(key) <= SKU_MAX_LENGTH and key.isascii() and key.isdigit()


def parse_sku(value: str) -> Sku:
    raw = " ".join(value.split())
    if not raw:
        raise SkuError("Пустой артикул.")
    if len(raw) > SKU_MAX_LENGTH:
        raise SkuError(f"Артикул «{raw}» длиннее {SKU_MAX_LENGTH} символов.")
    key = normalize_sku(raw)
    if not is_valid_key(key):
        raise SkuError(f"В артикуле «{raw}» нет цифр.")
    return Sku(raw=raw, key=key)


def parse_sku_list(text: str) -> list[Sku]:
    """Список через перевод строки, запятую или точку с запятой; дубли схлопываются."""
    found: dict[str, Sku] = {}
    errors: list[str] = []
    for part in _LIST_SEPARATORS.split(text):
        if not part.strip():
            continue
        try:
            sku = parse_sku(part)
        except SkuError as error:
            errors.append(str(error))
            continue
        found.setdefault(sku.key, sku)
    if errors:
        raise SkuError(" ".join(errors))
    return list(found.values())
