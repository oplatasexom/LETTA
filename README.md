# LETTA

Сайт мебельной компании LETTA и сервис схем сборки.

| Папка | Что внутри |
| --- | --- |
| `app/`, `server/`, `shared/` | сайт: Nuxt 4 (SSR), TypeScript, Tailwind v4 |
| `backend/` | сервис схем сборки: поиск PDF по артикулу и админка, FastAPI + SQLite — [backend/README.md](backend/README.md) |
| `openapi/letta.yaml` | контракт API |
| `deploy/` | стенд: Docker Compose, Caddy, переменные, резервные копии |

## Локальная разработка

Нужны Node.js 22.19+ и [uv](https://docs.astral.sh/uv/) для сервиса схем (если `uv` нет в `PATH` — `python -m uv`).

```bash
corepack enable            # pnpm той версии, что в packageManager
pnpm install
cp .env.example .env       # переменные описаны в самом файле
pnpm dev                   # http://localhost:3000
```

Поиск схем сборки и ссылки «Инструкция по сборке» в карточках работают, когда запущен сервис
(в `nuxt dev` сайт ходит на http://127.0.0.1:8000):

```bash
cd backend
cp .env.example .env       # впишите ASSEMBLY_SECRET_KEY
uv sync
uv run letta-assembly create-admin manager
uv run letta-assembly serve --reload   # админка: http://127.0.0.1:8000/admin/
```

## Проверки

Те же, что в CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)): на каждый push в `main`
и pull request.

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

```bash
cd backend
uv sync --locked
uv run ruff check . && uv run ruff format --check .
uv run mypy
uv run pytest
```

CI ещё собирает оба Docker-образа (без публикации), проверяет `deploy/compose.yaml`, Caddyfile
и скрипты резервных копий.

## Сборка

```bash
pnpm build
node .output/server/index.mjs   # порт 3000
```

Значения из `.env` в сборку не попадают: `NUXT_*` читаются из окружения при запуске.

Образы:

```bash
docker build -t letta-site .
docker build -t letta-assembly backend
```

Образ сайта — Node 22, процесс от пользователя `node`, журнал заявок — на томе `/data`,
проверка здоровья — `GET /healthz`. Образ сервиса описан в [backend/README.md](backend/README.md).

## Стенд в Docker

Всё про стенд лежит в `deploy/`: Compose читает переменные из `deploy/.env`, поэтому команды
`docker compose` выполняются из этой папки. Корневой `.env` — только для `pnpm dev`.

### Запуск на своей машине

Нужен Docker Desktop и свободные порты 80 и 443.

```bash
cd deploy
cp .env.example .env       # впишите ASSEMBLY_SECRET_KEY: openssl rand -base64 48
docker compose up -d --build
docker compose exec assembly letta-assembly create-admin manager
```

Сайт — https://localhost, админка — https://localhost/admin/. Браузер предупредит о сертификате:
для `localhost` его выпускает внутренний центр Caddy. Остановить — `docker compose down`
(тома с данными остаются; `down -v` удалит и их).

### Как устроен

```
посетитель ─► Caddy :80/:443 ─┬─ /admin/*            ─► assembly:8000   админка
                              ├─ /files/assembly/*   ─► PDF прямо с тома сервиса, только чтение
                              └─ остальное           ─► site:3000       Nuxt ─► assembly:8000
```

- **Caddy** выпускает и продлевает сертификат Let's Encrypt, переводит http на https, сжимает
  ответы (zstd, gzip) и добавляет заголовки: HSTS на год, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`, запрет встраивания во фрейм (`X-Frame-Options` и CSP
  `frame-ancestors`). CSP ограничен тем, что не ломает Nuxt и админку: `frame-ancestors`,
  `base-uri`, `object-src`, `form-action`.
- **Наружу** опубликованы только порты Caddy. API сервиса (`/api/v1/assembly-guides`,
  `/internal/*`) вызывает только сайт: поиск на `/assembly` идёт через одноимённый обработчик Nitro.
- **Размер запроса:** в админку — до `ASSEMBLY_MAX_UPLOAD_MB` + 0,5 МиБ, к сайту — до 64 КБ.
- **Адреса посетителей.** Caddy не доверяет пришедшему извне `X-Forwarded-For` и записывает в него
  адрес посетителя. Сайт берёт адрес оттуда (`getRequestIP` с `xForwardedFor`) и передаёт сервису
  при поиске; сервис принимает `X-Forwarded-*` только из подсети стенда (`FORWARDED_ALLOW_IPS`
  = `INTERNAL_SUBNET`). Так лимиты частоты считаются по настоящим адресам. Если перед Caddy
  появится CDN или балансировщик, его адреса нужно указать в `trusted_proxies` Caddyfile.
- **Данные** — тома `letta_assembly-data` (база и PDF), `letta_site-data` (журнал заявок,
  в нём персональные данные), `letta_caddy-data` (сертификаты).
- Сайт и сервис работают **одним экземпляром**: очередь доставки заявок и лимиты частоты живут
  в памяти процесса. Не запускайте их в нескольких копиях.

## Деплой на VPS

### Сервер

1. Ubuntu 24.04 или Debian 13, от 2 ГБ памяти и 20 ГБ диска. Образ сайта собирается на сервере,
   сборке нужно около 2 ГБ памяти — на сервере с 1–2 ГБ включите swap на 2 ГБ.
2. DNS: A-запись домена на IP сервера. AAAA-запись не добавляйте: сеть стенда без IPv6,
   подключения по IPv6 Docker передаёт через свой прокси, и все такие посетители выглядят одним
   адресом — общий лимит частоты.
3. Docker Engine с плагином compose — по [инструкции Docker](https://docs.docker.com/engine/install/)
   или пакетами Ubuntu: `apt install docker.io docker-compose-v2`. Если `docker pull` с сервера
   отвечает 403 или зависает, пропишите зеркало Docker Hub в `/etc/docker/daemon.json`
   (`"registry-mirrors"`) — например, зеркало хостера или `https://mirror.gcr.io`.
4. Брандмауэр: снаружи нужны 22, 80 и 443 (TCP и UDP для HTTP/3). Docker открывает
   опубликованные порты в обход `ufw` — поэтому сайт и сервис наружу не публикуются вовсе.
5. Исходящие соединения для заявок: SMTP 465 и HTTPS до api.telegram.org. Часть хостеров
   закрывает 465/587 на новых серверах — проверьте и при необходимости откройте через поддержку:
   `openssl s_client -connect smtp.gmail.com:465 -brief </dev/null`.

### Первый запуск

```bash
git clone https://github.com/oplatasexom/LETTA.git /opt/letta   # закрытый репозиторий — через deploy key
cd /opt/letta/deploy
cp .env.example .env
chmod 600 .env
nano .env       # SITE_DOMAIN, ASSEMBLY_SECRET_KEY (openssl rand -base64 48), почта и Telegram
docker compose up -d --build
docker compose ps                                   # site и assembly — healthy
docker compose logs caddy | grep -i certificate     # сертификат получен
docker compose exec assembly letta-assembly create-admin manager
```

Проверьте: открываются главная, каталог и карточка товара; в админке `/admin/` загружается PDF,
поиск на `/assembly` его находит и скачивает; заявка с формы приходит на почту и в Telegram.

### Обновление

```bash
cd /opt/letta && git pull
cd deploy
docker compose up -d --build
docker image prune -f
```

Сборка идёт, пока работают старые контейнеры; миграции базы сервис применяет сам при старте.
Правка `deploy/caddy/Caddyfile` вступает в силу после `docker compose restart caddy`.
Раз в месяц подтягивайте обновления базовых образов:
`docker compose build --pull && docker compose pull caddy && docker compose up -d`.

## Резервные копии

`deploy/backup.sh` копирует базу сервиса схем и PDF в `/var/backups/letta/assembly-<дата-время>/`.
База копируется через backup API SQLite — согласованный снимок, даже если в этот момент менеджер
загружает схему; копия проверяется `PRAGMA integrity_check`. PDF не меняются (имя — хэш
содержимого), поэтому новые копии ссылаются на уже сохранённые файлы жёсткими ссылками и место
занимают только новые PDF. Копии старше 14 дней удаляются. Скрипт работает при запущенном стенде.

```bash
sudo bash /opt/letta/deploy/backup.sh     # BACKUP_DIR и BACKUP_KEEP_DAYS меняют папку и срок
```

Каждую ночь — файл `/etc/cron.d/letta-backup`:

```
30 3 * * * root bash /opt/letta/deploy/backup.sh >> /var/log/letta-backup.log 2>&1
```

Копия на том же диске не спасёт при потере сервера: забирайте `/var/backups/letta` на другую
машину или в объектное хранилище (`rsync -aH` сохраняет жёсткие ссылки, или restic).
Журнал заявок в копию не входит: в нём персональные данные со сроком хранения 30 дней, а сами
заявки уже ушли на почту и в Telegram. Сертификаты Caddy выпустит заново.

### Восстановление

```bash
cd /opt/letta/deploy
bash backup.sh                                           # на всякий случай — копия текущего состояния
bash restore.sh /var/backups/letta/assembly-20261113-033000
```

Скрипт останавливает сервис, удаляет базу вместе с её `-wal` и `-shm` (иначе SQLite применит
старый журнал к восстановленной базе), распаковывает на том базу и PDF из копии и запускает
сервис. Учётные записи админки хранятся в базе и восстанавливаются вместе с ней. PDF, которых нет
в восстановленной базе, остаются на томе — список покажет
`docker compose exec assembly letta-assembly prune-files --dry-run`, без `--dry-run` они удалятся.

На новом сервере: шаги «Сервер» и «Первый запуск» до `docker compose up -d --build`, затем
`restore.sh` с перенесённой копией.

## Если что-то не так

- Логи: `docker compose logs -f site` (`assembly`, `caddy`), состояние: `docker compose ps`.
- 502 от Caddy — не запущен сайт или сервис; сертификат не выпускается — проверьте A-запись
  и доступность портов 80 и 443 снаружи.
- Поиск схем отвечает «временно недоступен» — сервис схем остановлен или не отвечает.
- Заявки не доходят — строки `[leads]` в логе сайта; недоставленное лежит в журнале на томе
  и отправится повторно.
