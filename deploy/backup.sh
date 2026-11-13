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
snapshot=/tmp/assembly-backup.sqlite3

mkdir -p "$backup_root"
previous=$(find "$backup_root" -mindepth 1 -maxdepth 1 -type d -name 'assembly-*' ! -name '*.partial' | sort | tail -n 1)
mkdir -p "$work/files"
trap 'rm -rf "$work"' EXIT

in_service() { docker compose exec -T assembly "$@"; }

# Онлайн копия через backup API SQLite, согласованный снимок, даже если сервис в это время пишет
# в базу. На выходе имена PDF, на которые ссылается снимок
in_service python - "$snapshot" > "$work/referenced.txt" <<'PY'
import sqlite3
import sys
from pathlib import Path

from letta_assembly.settings import Settings

source_path = Settings().database_path
if not source_path.is_file():
    sys.exit(f"База {source_path} не найдена")
target = Path(sys.argv[1])
target.unlink(missing_ok=True)

source = sqlite3.connect(source_path)
copy = sqlite3.connect(target)
source.backup(copy)
source.close()
copy.execute("PRAGMA journal_mode=DELETE")
status = copy.execute("PRAGMA integrity_check").fetchone()[0]
if status != "ok":
    sys.exit(f"Снимок базы не прошёл проверку: {status}")
for (sha256,) in copy.execute("SELECT sha256 FROM assembly_guide"):
    print(f"{sha256}.pdf")
copy.close()
PY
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

# Снимок базы сделан раньше копирования файлов, если схему удалили в промежутке, ее PDF нет
missing=0
while read -r name; do
	if [ ! -f "$work/files/$name" ]; then
		echo "Нет файла $name, на который ссылается база" >&2
		missing=1
	fi
done < "$work/referenced.txt"
if [ "$missing" -ne 0 ]; then
	echo "Копия неполная: схему изменили во время копирования. Запустите скрипт ещё раз." >&2
	exit 1
fi

rm "$work/referenced.txt"
mv "$work" "$target"
trap - EXIT

find "$backup_root" -mindepth 1 -maxdepth 1 -type d -name 'assembly-*' -mtime +"$keep_days" -exec rm -rf {} +
echo "Копия готова: $target ($(find "$target/files" -type f | wc -l) PDF)"
