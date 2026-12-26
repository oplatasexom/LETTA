#!/usr/bin/env bash

set -euo pipefail
export MSYS_NO_PATHCONV=1

source_dir=$(cd "${1:?Укажите папку копии, например /var/backups/letta/assembly-20261113-033000}" && pwd)
cd "$(dirname "$0")"
if [ ! -f "$source_dir/assembly.sqlite3" ] || [ ! -d "$source_dir/files" ]; then
	echo "В $source_dir нет assembly.sqlite3 и папки files" >&2
	exit 1
fi

# Проверяем до остановки сервиса. Том с копией доступен только для чтения
docker compose run --rm --no-deps -T -v "$source_dir:/backup:ro" \
	--entrypoint python assembly -m letta_assembly.backup verify /backup </dev/null

read -r -p "База и PDF схем сборки будут заменены копией $source_dir. Продолжить? [y/N] " answer
case "$answer" in
	y | Y) ;;
	*) exit 1 ;;
esac

docker compose stop assembly
# -wal и -shm прежней базы удаляются, иначе SQLite применит их к восстановленной
tar -C "$source_dir" -cf - assembly.sqlite3 files \
	| docker compose run --rm --no-deps -T --entrypoint sh assembly -c '
		set -e
		rm -f /data/assembly.sqlite3 /data/assembly.sqlite3-wal /data/assembly.sqlite3-shm
		tar -C /data -xf -
	'
docker compose up -d assembly

echo "Готово. PDF, на которые база не ссылается, покажет:"
echo "  docker compose exec assembly letta-assembly prune-files --dry-run"
