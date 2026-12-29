#!/usr/bin/env bash
# Puts keys into .env without showing them to anybody, and restarts the app.
#   by hand, input is hidden:  ssh -t SERVER sudo /opt/apps/__SLUG__/set-secret.sh AI_KEY SMTP_PASSWORD
#   public values:             ssh SERVER sudo /opt/apps/__SLUG__/set-secret.sh SMTP_HOST=smtp.example.com
#   a file, kept as base64:    ssh SERVER sudo /opt/apps/__SLUG__/set-secret.sh --file GOOGLE_PLAY_KEY < key.json
#   names only:                ssh SERVER sudo /opt/apps/__SLUG__/set-secret.sh --list
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
umask 077

if [[ ${1:-} == --list ]]; then sed -nE 's/^([A-Z0-9_]+)=(.*)$/\1 \2/p' .env | awk '{print $1, (NF > 1 ? "set" : "empty")}'; exit; fi

put() {
    [[ $1 =~ ^[A-Z][A-Z0-9_]*$ ]] || { echo "Not a name: $1"; exit 2; }
    [[ -n $2 ]] || { echo "$1 is empty, nothing changed"; exit 1; }
    cp -p .env .env.backup
    install -m 600 /dev/null .env.new # Not only umask: a folder can have default rights of its own
    chown --reference=.env .env.new
    { grep -v "^$1=" .env.backup || true; printf '%s=%s\n' "$1" "$2"; } > .env.new
    mv .env.new .env
    echo "$1 saved"
}
if [[ ${1:-} == --file ]]; then
    put "$2" "$(base64 -w0)"
else
    [[ $# -gt 0 ]] || { sed -n '2,7p' "$0"; exit 2; }
    for item in "$@"; do
        if [[ $item == *=* ]]; then
            put "${item%%=*}" "${item#*=}"
        else
            read -rsp "$item (paste, nothing will be shown, then Enter): " value; echo
            put "$item" "$(tr -d '[:space:]' <<< "$value")"
        fi
    done
fi
if [[ -e .release ]]; then docker compose --env-file .release up -d --wait --wait-timeout 90; fi
