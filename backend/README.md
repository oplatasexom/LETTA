# Схемы сборки LETTA

Сервис отдаёт PDF-инструкцию по артикулу модуля, а менеджер загружает PDF через админку.
Сайт (Nuxt) обращается к сервису со своей стороны: страница «Схемы сборки» и ссылка
«Инструкция по сборке» в карточке товара. Стек: FastAPI, SQLAlchemy + Alembic, SQLite,
SQLAdmin; файлы лежат на томе.

## Локальный запуск

Нужен [uv](https://docs.astral.sh/uv/).

```bash
cd backend
cp .env.example .env            # впишите ASSEMBLY_SECRET_KEY
uv sync
uv run letta-assembly create-admin manager
uv run letta-assembly serve --reload
```

Админка — http://127.0.0.1:8000/admin/. `pnpm dev` в корне сайта по умолчанию ходит
на этот адрес (`NUXT_ASSEMBLY_API_URL`). `serve` сам применяет миграции.

## Админка

- **Схемы сборки** — загрузка, замена и удаление PDF, привязка артикулов: по одному в строке
  или через запятую. Один PDF можно привязать к нескольким артикулам, артикул — только к одной схеме.
- **Ненайденные артикулы** — что искали на сайте и не нашли, с числом попыток; выгрузка в CSV.
  Запись пропадает, когда артикул привязывают к схеме.

Загружаемый файл проверяется: сигнатура `%PDF-`, размер (`ASSEMBLY_MAX_UPLOAD_MB`), PDF
открывается, в нём есть страницы и нет пароля на открытие. На диске файл называется
SHA-256 содержимого и доступен по адресу `/files/assembly/<sha256>.pdf`.

Артикул LETTA состоит из цифр, и при сохранении и при поиске сравниваются только они: пробелы,
дефисы, точки и слова без цифр («Арт.», «Код товара») не учитываются, а буквы О, I и З внутри
номера читаются как 0, 1 и 3. «208-19-22», «Арт. 2081922» и «2О81922» — один артикул.

## Пакетный импорт

```bash
uv run letta-assembly import ./pdf --dry-run    # показать, что будет
uv run letta-assembly import ./pdf
```

Артикулы берутся из имени файла: `2081922.pdf`, `2081922, 2081923.pdf`, `2081922+2081923.pdf`.
Названия и артикулы можно задать CSV-файлом: `--manifest index.csv` с колонками `file`, `title`,
`skus` (разделитель — запятая или точка с запятой). Повторный запуск ничего не дублирует.
Артикулы, занятые другой схемой, пропускаются; `--rebind` переносит их на новый файл.

Другие команды: `migrate`, `prune-files` (удалить файлы, на которые не ссылается ни одна схема).

## Настройки

| Переменная | По умолчанию | Что задаёт |
| --- | --- | --- |
| `ASSEMBLY_SECRET_KEY` | — | подпись сессии админки, обязательна, от 32 символов |
| `ASSEMBLY_DATA_DIR` | `./data`, в Docker `/data` | база `assembly.sqlite3` и каталог `files/` |
| `ASSEMBLY_FILES_DIR` | `<DATA_DIR>/files` | где лежат PDF |
| `ASSEMBLY_FILES_URL_PREFIX` | `/files/assembly` | путь к PDF в ответах API |
| `ASSEMBLY_COOKIE_SECURE` | `true` | `false` — только для локального http |
| `ASSEMBLY_MAX_UPLOAD_MB` | `50` | предельный размер PDF |
| `ASSEMBLY_SEARCH_RATE_LIMIT`, `ASSEMBLY_SEARCH_RATE_WINDOW_S` | `30`, `60` | поисков с одного адреса за окно |
| `ASSEMBLY_LOGIN_RATE_LIMIT`, `ASSEMBLY_LOGIN_RATE_WINDOW_S` | `10`, `900` | попыток входа в админку за окно |
| `ASSEMBLY_MISS_LOG_LIMIT` | `10000` | сколько разных артикулов держит журнал ненайденных |
| `ASSEMBLY_TIMEZONE` | `Europe/Moscow` | время в админке |
| `FORWARDED_ALLOW_IPS` | `127.0.0.1` | от каких адресов принимать `X-Forwarded-*` (uvicorn) |

## Docker

```bash
docker build -t letta-assembly backend
docker run -d --name letta-assembly -p 127.0.0.1:8000:8000 \
  -v letta-assembly-data:/data -e ASSEMBLY_SECRET_KEY=... letta-assembly
docker exec -it letta-assembly letta-assembly create-admin manager
```

Процесс работает от пользователя `app` (uid 10001) и пишет только в том `/data`.
Миграции применяются при старте контейнера.

## На боевом стенде

Готовая конфигурация — `deploy/` (Docker Compose и Caddy), см. [корневой README](../README.md).

- Наружу через прокси открываются только `/admin/` (на сервис) и `/files/assembly/` — прямо
  с тома, только чтение: `location /files/assembly/ { alias /data/files/; }`.
  `/api/v1/assembly-guides` и `/internal/assembly-guides` вызывает только Nitro.
- `FORWARDED_ALLOW_IPS` — адреса или подсеть контейнеров Nuxt и прокси. Без этого все
  посетители для лимита частоты выглядят одним адресом, а админка — работающей по http.
- `client_max_body_size` прокси — не меньше `ASSEMBLY_MAX_UPLOAD_MB`.
- Лимиты частоты хранятся в памяти процесса, поэтому сервис запускается одним процессом.

## Разработка

```bash
uv run pytest
uv run ruff check . && uv run ruff format --check .
uv run mypy
```

Контрактный тест сверяет ответы сервиса с `../openapi/letta.yaml`. Новая миграция:
`uv run alembic revision --autogenerate -m "..."`.
