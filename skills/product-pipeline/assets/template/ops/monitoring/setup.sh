#!/usr/bin/env bash
# From your computer: installs monitoring on the server, or adds this app to the one that is there.
#   ops/monitoring/setup.sh SERVER owner@example.com
# Alarm letters use the SMTP settings of the app, so set those first (or run this again later).
set -euo pipefail
cd "$(dirname "$0")"
server=$1; email=$2; home=/opt/apps/monitoring
bun dashboard.mjs; bun alerts.mjs
sudo=sudo; [[ $(ssh "$server" id -u) == 0 ]] && sudo=
tar cz docker-compose.yml prometheus loki alloy grafana dashboards targets | ssh "$server" "$sudo install -d -m 755 $home && $sudo tar xz -C $home --no-same-owner"
ssh "$server" "$sudo bash -s" -- "$home" "$email" <<'REMOTE'
set -euo pipefail
cd "$1"; umask 077
chmod -R a+rX prometheus loki alloy grafana dashboards targets
password=$(sed -n 's/^GF_SECURITY_ADMIN_PASSWORD=//p' grafana.env 2>/dev/null || true)
install -m 600 /dev/null grafana.env.new
app() { sed -n "s/^$1=//p" /opt/apps/__SLUG__/.env | tail -1; }
{
    echo "GF_SECURITY_ADMIN_PASSWORD=${password:-$(openssl rand -hex 16)}"
    echo "ALERT_EMAIL=$2"
    if [[ -n $(app SMTP_PASSWORD) ]]; then
        echo "GF_SMTP_ENABLED=true"
        echo "GF_SMTP_HOST=$(app SMTP_HOST):$(p=$(app SMTP_PORT); echo "${p:-465}")"
        echo "GF_SMTP_USER=$(app SMTP_USER)"
        echo "GF_SMTP_PASSWORD=$(app SMTP_PASSWORD)"
        echo "GF_SMTP_FROM_ADDRESS=$(app MAIL_FROM | sed -E 's/.*<(.*)>.*/\1/')"
    fi
} > grafana.env.new
mv grafana.env.new grafana.env
docker compose up -d --remove-orphans
docker compose restart grafana prometheus >/dev/null
echo "Grafana: ssh -L 3001:127.0.0.1:3001 SERVER, http://localhost:3001, user admin."
echo "The password is in $1/grafana.env (GF_SECURITY_ADMIN_PASSWORD): the owner reads it in their own terminal."
REMOTE
