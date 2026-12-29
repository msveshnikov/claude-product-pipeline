#!/usr/bin/env bash
# Every night: a compressed copy of the database, 14 days are kept. Restore: restore.sh
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
umask 077
file=backups/__SLUG__-$(date +%Y-%m-%d-%H%M%S).gz
docker compose --env-file .release exec -T mongo mongodump --quiet --archive --gzip --db __SLUG__ > "$file.part"
gzip -t "$file.part"
[[ $(stat -c %s "$file.part") -gt 200 ]] || { echo "The backup is empty"; exit 1; }
mv "$file.part" "$file"
find backups -name '__SLUG__-*.gz*' -mtime +14 -delete
# For a copy outside this server set up rclone (rclone config) and name the remote "backup".
if command -v rclone >/dev/null && rclone listremotes 2>/dev/null | grep -qx 'backup:'; then rclone copy "$file" backup:__SLUG__; fi
metric=/var/lib/node_exporter/backup___SLUG__.prom
if [[ -w $metric ]]; then
    # Grafana raises the alarm when this gets older than two days.
    printf 'app_backup_timestamp_seconds{app="__SLUG__"} %s\napp_backup_bytes{app="__SLUG__"} %s\n' "$(date +%s)" "$(stat -c %s "$file")" > "$metric"
fi
echo "$(date -Is) $file $(stat -c %s "$file") bytes"
