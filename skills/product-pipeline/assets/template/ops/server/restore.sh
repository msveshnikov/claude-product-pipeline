#!/usr/bin/env bash
#   restore.sh test backups/FILE.gz      reads the copy into a separate database, counts it and removes it again
#   restore.sh replace backups/FILE.gz   REPLACES the live data (makes a fresh backup first)
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
mode=${1:-}; file=${2:-}
[[ -s $file ]] || { sed -n '2,3p' "$0"; exit 2; }
mongo() { docker compose --env-file .release exec -T mongo "$@"; }
count='db.getCollectionNames().sort().forEach((name) => print(name, db[name].countDocuments()))'
case $mode in
    test)
        mongo mongorestore --quiet --archive --gzip --drop --nsFrom '__SLUG__.*' --nsTo '__SLUG___check.*' < "$file"
        mongo mongosh --quiet __SLUG___check --eval "$count" < /dev/null
        mongo mongosh --quiet __SLUG___check --eval 'db.dropDatabase().ok' < /dev/null >/dev/null ;;
    replace)
        ./backup.sh
        mongo mongorestore --quiet --archive --gzip --drop < "$file"
        mongo mongosh --quiet __SLUG__ --eval "$count" < /dev/null ;;
    *) sed -n '2,3p' "$0"; exit 2 ;;
esac
