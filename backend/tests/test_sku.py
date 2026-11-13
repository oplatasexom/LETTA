import pytest

from letta_assembly.sku import Sku, SkuError, is_valid_key, normalize_sku, parse_sku, parse_sku_list


@pytest.mark.parametrize(
    ("raw", "key"),
    [
        ("2081922", "2081922"),
        ("208 19 22", "2081922"),
        ("208-19-22", "2081922"),
        ("208.19.22", "2081922"),
        ("208_19_22", "2081922"),
        ("208 19 22", "2081922"),  # неразрывные пробелы
        ("208–19−22", "2081922"),  # тире и знак минуса
        ("208​1922", "2081922"),  # невидимый пробел из копипаста
        ("２０８１９２２", "2081922"),  # полноширинные цифры
        ("2О81922", "2081922"),  # кириллическая О вместо нуля
        ("2o81922", "2081922"),  # латинская o
        ("2O8I922", "2081922"),  # латинские O и I
        ("2і81922", "2181922"),  # украинская і
        ("2З81922", "2381922"),  # кириллическая З
        ("Арт. 2081922", "2081922"),
        ("артикул: 208-19-22", "2081922"),
        ("Код товара 2081922", "2081922"),  # О в слове без цифр не ноль
        ("№ 2081922", "2081922"),
        ("№2081922", "2081922"),
        ("LT-1016", "1016"),  # формат моков каталога
        ("lt 1016", "1016"),
    ],
)
def test_normalize(raw: str, key: str) -> None:
    assert normalize_sku(raw) == key


@pytest.mark.parametrize("raw", ["", "Арт.", "ООО", "abc", "!!!", "№"])
def test_words_without_digits_give_empty_key(raw: str) -> None:
    assert normalize_sku(raw) == ""


@pytest.mark.parametrize("raw", ["2081922", "Арт. 2О81922", "２０８-19", "LT-1016"])
def test_normalize_is_idempotent(raw: str) -> None:
    once = normalize_sku(raw)
    assert normalize_sku(once) == once


@pytest.mark.parametrize(
    ("key", "valid"),
    [("2081922", True), ("", False), ("1" * 41, False), ("208A", False), ("２０８", False)],
)
def test_is_valid_key(key: str, valid: bool) -> None:
    assert is_valid_key(key) is valid


def test_parse_sku_keeps_display_form() -> None:
    assert parse_sku("  208 19  22 ") == Sku(raw="208 19 22", key="2081922")


@pytest.mark.parametrize("raw", ["", "   ", "Арт.", "!!!", "1" * 41])
def test_parse_sku_rejects(raw: str) -> None:
    with pytest.raises(SkuError):
        parse_sku(raw)


def test_parse_sku_list_dedupes_by_key() -> None:
    skus = parse_sku_list("2081922\n208-19-22, 2081923;  ;\n\nАрт. 2081924")
    assert skus == [
        Sku(raw="2081922", key="2081922"),
        Sku(raw="2081923", key="2081923"),
        Sku(raw="Арт. 2081924", key="2081924"),
    ]


def test_parse_sku_list_reports_every_bad_item() -> None:
    with pytest.raises(SkuError) as error:
        parse_sku_list("2081922, Арт., ООО")
    assert "«Арт.»" in str(error.value)
    assert "«ООО»" in str(error.value)
