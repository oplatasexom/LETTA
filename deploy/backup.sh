#!/usr/bin/env bash
# Резервная копия сервиса схем сборки: снимок базы SQLite и PDF в папку assembly-<дата-время>
# BACKUP_DIR (/var/backups/letta), сколько дней хранить - BACKUP_KEEP_DAYS (14)
set -euo pipefail
# Git Bash на Windows иначе превращает пути контейнера (/tmp, /data) в пути Windows
export MSYS_NO_PATHCONV=1

cd "$(dirname "$0")"
backup_root=${BACKUP_DIR:-/var/backups/letta}
keep_days=${BACKUP_KEEP_DAYS:-14}
target="$backup_root/assembly-$(date +%Y%m%d-%H%M%S)"
work="$target.partial"
snapshot="/tmp/assembly-backup-$$.sqlite3"

mkdir -p "$backup_root"
if [ -e "$target" ] || [ -e "$work" ]; then
	echo "Путь копии уже занят: $target" >&2
	exit 1
fi
previous=$(find "$backup_root" -mindepth 1 -maxdepth 1 -type d -name 'assembly-*' ! -name '*.partial' | sort | tail -n 1)
mkdir "$work"
trap 'rm -rf "$work"' EXIT
mkdir "$work/files"

in_service() { docker compose exec -T assembly "$@"; }

in_service python -m letta_assembly.backup snapshot "$snapshot"
in_service cat "$snapshot" > "$work/assembly.sqlite3"
in_service rm -f "$snapshot"

new_files=()
while read -r name; do
	if [ -n "$previous" ] && [ -f "$previous/files/$name" ]; then
		ln "$previous/files/$name" "$work/files/$name" 2>/dev/null || cp "$previous/files/$name" "$work/files/$name"
	else
		new_files+=("$name")
	fi
done < <(in_service ls /data/files | grep -E '^[0-9a-f]{64}\.pdf$' || true)

if [ ${#new_files[@]} -gt 0 ]; then
	printf '%s\n' "${new_files[@]}" \
		| in_service tar -C /data/files --ignore-failed-read -cf - -T - \
		| tar -C "$work/files" -xf -
fi

# Проверяем готовую копию, включая PDF из прошлых снимков, до ротации.
docker compose run --rm --no-deps -T -v "$(cd "$work" && pwd):/backup:ro" \
	--entrypoint python assembly -m letta_assembly.backup verify /backup
mv "$work" "$target"
trap - EXIT

find "$backup_root" -mindepth 1 -maxdepth 1 -type d -name 'assembly-*' -mtime +"$keep_days" -exec rm -rf {} +
echo "Копия готова: $target ($(find "$target/files" -type f | wc -l) PDF)"
