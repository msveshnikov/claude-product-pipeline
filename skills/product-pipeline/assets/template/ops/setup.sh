#!/usr/bin/env bash
# From your computer, in the project folder: prepares the server, the app's home on it and GitHub's right to deploy.
#   ops/setup.sh SERVER [email for Let's Encrypt]        SERVER: a name from ~/.ssh/config or user@address
# Needs: ssh to the server with sudo, "gh auth login", and the GitHub repository already created.
set -euo pipefail
cd "$(dirname "$0")/.."
server=$1; email=${2:-}
sudo=sudo; [[ $(ssh "$server" id -u) == 0 ]] && sudo=
ssh "$server" "$sudo true" || { echo "The user needs sudo without a password, or use root"; exit 1; }
gh repo view >/dev/null

echo "== Server"
ssh "$server" "$sudo bash -s" < ops/bootstrap.sh

echo "== App"
keys=$(mktemp -d); trap 'rm -rf "$keys"' EXIT
ssh-keygen -q -t ed25519 -N '' -C deploy -f "$keys/key"
there=$(ssh "$server" mktemp -d)
scp -q ops/init-app.sh ops/server/* "$server:$there/"
ssh "$server" "$sudo bash $there/init-app.sh $there '$(cat "$keys/key.pub")' '$email'; rm -r $there"

echo "== GitHub"
host=$(ssh -G "$server" | awk '$1 == "hostname" {print $2}')
port=$(ssh -G "$server" | awk '$1 == "port" {print $2}')
# The server's own key, read through the connection that is already trusted: GitHub will talk to this machine only.
known=$(ssh "$server" cat /etc/ssh/ssh_host_ed25519_key.pub | cut -d' ' -f1,2)
name=$host; [[ $port == 22 ]] || name="[$host]:$port"
gh secret set DEPLOY_KEY < "$keys/key"
gh variable set DEPLOY_HOST --body "$host"
gh variable set DEPLOY_PORT --body "$port"
gh variable set DEPLOY_KNOWN_HOSTS --body "$name $known"
case $(ssh "$server" uname -m) in
    aarch64|arm64) gh variable set RUNNER --body ubuntu-24.04-arm ;;
    *) gh variable set RUNNER --body ubuntu-latest ;;
esac
echo "Done. Every push to main now goes live: git push, or gh workflow run deploy.yml"
