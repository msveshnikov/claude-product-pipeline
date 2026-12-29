#!/usr/bin/env bash
# Makes a home for the app on a prepared server. Safe to run again: an existing .env is kept.
#   init-app.sh <folder with the files from ops/server> <public deploy key> [email for Let's Encrypt]
set -euo pipefail
from=$1; key=$2; email=${3:-}
slug=__SLUG__; domain=__DOMAIN__; port=__PORT__; home=/opt/apps/$slug

if [[ ! -e $home ]] && ss -ltnH "sport = :$port" | grep -q .; then echo "Port $port is taken: choose another one"; exit 1; fi
install -d -o deploy -g deploy -m 750 "$home"
install -d -o deploy -g deploy -m 700 "$home/backups"
install -d -m 755 "/var/www/$slug"
install -o deploy -g deploy -m 750 "$from"/*.sh "$home/"
if [[ ! -e $home/.env ]]; then
    install -o deploy -g deploy -m 600 /dev/null "$home/.env"
    echo "JWT_SECRET=$(openssl rand -hex 32)" > "$home/.env"
fi

# One key for one app, and it can start nothing but deploy.sh.
install -d -o deploy -g deploy -m 700 ~deploy/.ssh
touch ~deploy/.ssh/authorized_keys
grep -v " deploy-$slug\$" ~deploy/.ssh/authorized_keys > /tmp/keys.$$ || true
echo "restrict,command=\"$home/deploy.sh\" $(cut -d' ' -f1,2 <<< "$key") deploy-$slug" >> /tmp/keys.$$
install -o deploy -g deploy -m 600 /tmp/keys.$$ ~deploy/.ssh/authorized_keys; rm /tmp/keys.$$

cat > "/etc/cron.d/$slug" <<EOF
17 3 * * * deploy $home/backup.sh >> $home/backups/backup.log 2>&1
EOF
touch "/var/lib/node_exporter/backup_$slug.prom"; chown deploy "/var/lib/node_exporter/backup_$slug.prom"

site=/etc/nginx/sites-available/$domain
if [[ ! -e $site ]]; then
    install -m 644 "$from/nginx.conf" "$site"
    ln -sfn "$site" "/etc/nginx/sites-enabled/$domain"
    if ! nginx -t; then rm "/etc/nginx/sites-enabled/$domain"; exit 1; fi
    systemctl reload nginx
fi
if [[ ! -e /etc/letsencrypt/live/$domain ]]; then
    names=(-d "$domain")
    getent hosts "www.$domain" >/dev/null && names+=(-d "www.$domain")
    if [[ -n $email ]]; then contact=(-m "$email"); else contact=(--register-unsafely-without-email); fi
    certbot --nginx -n --agree-tos "${contact[@]}" --redirect --cert-name "$domain" "${names[@]}" ||
        echo "WARNING: no certificate yet. Does $domain point to this server, and are ports 80 and 443 open at the provider? Then run this again."
    nginx -t && systemctl reload nginx
fi
echo "ready: $home"
