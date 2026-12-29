#!/usr/bin/env bash
# Starts a version of the app and goes back to the previous one if it does not get healthy.
# GitHub calls it over ssh with the commit as the only word and a registry token on stdin. By hand: ./deploy.sh <commit> </dev/null
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
image=ghcr.io/__REPO__
tag=${SSH_ORIGINAL_COMMAND:-${1:-}}
[[ $tag =~ ^[0-9a-f]{40}$ ]] || { echo "Expected a full commit id"; exit 2; }
exec 9> .lock; flock -w 600 9

token=''; read -r -t 10 token || true
export DOCKER_CONFIG; DOCKER_CONFIG=$(mktemp -d); trap 'rm -rf "$DOCKER_CONFIG"' EXIT
if [[ -n $token ]]; then docker login ghcr.io -u deploy --password-stdin <<< "$token" >/dev/null 2>&1 || echo "The registry refused the token"; fi
docker pull -q "$image:$tag"

release() {
    docker run --rm --entrypoint cat "$image:$1" /app/docker-compose.yml > docker-compose.yml.new &&
    mv docker-compose.yml.new docker-compose.yml &&
    printf 'APP_IMAGE=%s\nAPP_TAG=%s\n' "$image" "$1" > .release &&
    docker compose --env-file .release up -d --remove-orphans --wait --wait-timeout 120
}
old=$(sed -n 's/^APP_TAG=//p' .release 2>/dev/null || true)
if release "$tag"; then
    echo "running $tag"
    # The previous image stays for a rollback, older ones go.
    docker images "$image" --format '{{.Tag}}' | grep -vxF -e "$tag" -e "${old:-none}" | sed "s|^|$image:|" | xargs -r docker rmi >/dev/null 2>&1 || true
else
    docker compose --env-file .release logs --tail 40 app || true
    if [[ -n $old && $old != "$tag" ]]; then echo "FAILED, going back to $old"; release "$old"; fi
    exit 1
fi
