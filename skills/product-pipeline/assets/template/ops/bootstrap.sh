#!/usr/bin/env bash
# Prepares a server, once: Docker, nginx, certbot, firewall, swap, security updates. Safe to run again.
#   ssh SERVER 'sudo bash -s' < ops/bootstrap.sh
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Run as root: ssh SERVER 'sudo bash -s' < ops/bootstrap.sh"; exit 1; }
command -v apt-get >/dev/null || { echo "This script knows Ubuntu and Debian only"; exit 1; }

# A server that already works for somebody keeps its firewall and settings.
fresh=1; { command -v docker || command -v nginx || command -v apache2; } >/dev/null 2>&1 && fresh=0

export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq ca-certificates curl nginx certbot python3-certbot-nginx unattended-upgrades cron openssl
if ! command -v docker >/dev/null; then
    curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
    sh /tmp/get-docker.sh
fi
docker compose version >/dev/null 2>&1 || apt-get install -yq docker-compose-v2 || apt-get install -yq docker-compose-plugin
compose=$(docker compose version --short); compose=${compose#v}
if [[ $(printf '%s\n2.30.0\n' "$compose" | sort -V | head -1) != 2.30.0 ]]; then echo "Docker Compose $compose is too old, 2.30 or newer is needed: update docker-compose-plugin"; exit 1; fi
systemctl enable --now docker nginx cron

# Without limits container logs fill the disk in a few months.
if [[ ! -e /etc/docker/daemon.json ]]; then
    printf '{\n  "log-driver": "json-file",\n  "log-opts": { "max-size": "20m", "max-file": "3" }\n}\n' > /etc/docker/daemon.json
    systemctl restart docker
fi
docker network inspect monitoring >/dev/null 2>&1 || docker network create monitoring >/dev/null

memory=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
if (( memory < 4000 )) && [[ -z $(swapon --show --noheadings) ]] && [[ ! -e /swapfile ]]; then
    fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
    chmod 600 /swapfile; mkswap /swapfile >/dev/null
    if swapon /swapfile; then echo '/swapfile none swap sw 0 0' >> /etc/fstab; else rm /swapfile; fi
fi

# GitHub signs in as this user, and its key may only start the deploy script of its app (see init-app.sh).
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
usermod -aG docker deploy
install -d -m 755 /opt/apps
install -d -m 755 /var/lib/node_exporter

if (( fresh )); then
    apt-get install -yq ufw
    port=$(sshd -T 2>/dev/null | awk '$1 == "port" {print $2; exit}')
    ufw allow "${port:-22}/tcp" >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
    ufw --force enable
else
    echo "NOTE: something already runs here, the firewall was left as it is"
fi

echo "---"
echo "arch=$(uname -m) memory=${memory}MB disk_free=$(df -h --output=avail / | tail -1 | tr -d ' ')"
if [[ $(uname -m) == x86_64 ]] && ! grep -qw avx /proc/cpuinfo; then
    echo "WARNING: this processor has no AVX, MongoDB 5 and newer will not start (see the skill, 03-server-and-deploy.md)"
fi
