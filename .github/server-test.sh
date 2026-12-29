#!/usr/bin/env bash
# Used by check.yml on a throw-away machine: never run it on a computer you care about.
set -euo pipefail
[[ ${CI:-} == true ]] || { echo "Only for CI"; exit 1; }
cd "$1"
say() { echo; echo "=== $*"; }

say "bootstrap, twice"
sudo bash -s < ops/bootstrap.sh
sudo bash -s < ops/bootstrap.sh | tail -3

say "init-app (certbot cannot work here, the rest must)"
there=$(mktemp -d); cp ops/server/* "$there/"
ssh-keygen -q -t ed25519 -N '' -f /tmp/key
sudo bash ops/init-app.sh "$there" "$(cat /tmp/key.pub)" ''
sudo bash ops/init-app.sh "$there" "$(cat /tmp/key.pub)" '' >/dev/null
sudo cat ~deploy/.ssh/authorized_keys | cut -c1-90
[[ $(sudo grep -c deploy-tidy ~deploy/.ssh/authorized_keys) == 1 ]]
home=/opt/apps/tidy

say "two good images and a broken one, in a local registry that stands in for ghcr.io"
docker run -d -p 5000:5000 --name registry registry:2 >/dev/null
sudo sed -i 's#^image=ghcr.io/#image=localhost:5000/#' $home/deploy.sh
one=$(printf '1%.0s' {1..40}); two=$(printf '2%.0s' {1..40}); bad=$(printf '3%.0s' {1..40})
docker build -q -t localhost:5000/example/tidy:$one .
printf 'FROM localhost:5000/example/tidy:%s\nLABEL v=2\n' $one | docker build -q -t localhost:5000/example/tidy:$two -
printf 'FROM localhost:5000/example/tidy:%s\nCMD ["bun","-e","process.exit(1)"]\n' $one | docker build -q -t localhost:5000/example/tidy:$bad -
for tag in $one $two $bad; do docker push -q localhost:5000/example/tidy:$tag; done
version() { curl -fsS http://127.0.0.1:8100/api/health; }

say "deploy over ssh with the restricted key"
sudo systemctl start ssh
deploy() { echo token | ssh -i /tmp/key -o StrictHostKeyChecking=accept-new deploy@127.0.0.1 "$1"; }
deploy $one; version | grep $one
deploy $two; version | grep $two
if deploy "id; cat $home/.env"; then echo "The key could run a command"; exit 1; fi
say "a broken version goes back by itself"
if deploy $bad; then echo "A broken version was accepted"; exit 1; fi
version | grep $two

say "nginx in front"
curl -fsS -H 'Host: tidy.example.com' http://127.0.0.1/api/health | grep $two
curl -fsS -H 'Host: tidy.example.com' http://127.0.0.1/ | grep -q '<div id="root">'
[[ $(curl -s -o /dev/null -w '%{http_code}' -H 'Host: tidy.example.com' http://127.0.0.1/metrics) == 404 ]]

say "keys"
sudo $home/set-secret.sh 'SMTP_PASSWORD=a$b c"d' GA_ID=G-TEST
echo '{"client_email":"x"}' | sudo $home/set-secret.sh --file GOOGLE_PLAY_KEY 
sudo $home/set-secret.sh --list
same() { echo "got: $1"; [[ $1 == "$2" ]] || { echo "expected: $2"; exit 1; }; }
same "$(docker exec tidy-app-1 printenv SMTP_PASSWORD)" 'a$b c"d'
same "$(sudo stat -c '%U %a' $home/.env)" 'deploy 600'
curl -fsS http://127.0.0.1:8100/api/config | grep G-TEST

say "backup and restore"
call() { curl -fsS -H 'Content-Type: application/json' "$@"; }
token=$(call -d '{"email":"a@example.com","password":"long enough"}' http://127.0.0.1:8100/api/auth/signup | jq -r .token)
call -H "Authorization: Bearer $token" -d '{"title":"keep me"}' http://127.0.0.1:8100/api/items >/dev/null
sudo -u deploy $home/backup.sh
file=$(sudo sh -c "ls $home/backups/*.gz" | tail -1)
sudo -u deploy $home/restore.sh test "$file" | tee /tmp/restored
grep -Eq '^items 1' /tmp/restored
call -H "Authorization: Bearer $token" -d '{"title":"lose me"}' http://127.0.0.1:8100/api/items >/dev/null
sleep 1; sudo -u deploy $home/restore.sh replace "$file" | grep -E '^items 1'

say "monitoring"
printf '#!/bin/bash\nshift; exec bash -c "$*"\n' | sudo tee /usr/local/bin/ssh >/dev/null; sudo chmod +x /usr/local/bin/ssh; hash -r
bash ops/monitoring/setup.sh here owner@example.com
same "$(sudo stat -c %a /opt/apps/monitoring/grafana.env)" 600
password=$(sudo sed -n 's/^GF_SECURITY_ADMIN_PASSWORD=//p' /opt/apps/monitoring/grafana.env)
grafana() { curl -fsS -u "admin:$password" "http://127.0.0.1:3001/api/$1"; }
for _ in {1..40}; do grafana health >/dev/null 2>&1 && break; sleep 2; done
grafana dashboards/uid/tidy | jq -e '.dashboard.panels | length > 10'
grafana v1/provisioning/alert-rules | jq -e 'length == 6'
grafana v1/provisioning/contact-points | jq -e '.[] | select(.name == "owner") | .settings.addresses == "owner@example.com"'
query() { curl -fsS -G -u "admin:$password" "http://127.0.0.1:3001/api/datasources/proxy/uid/$1" --data-urlencode "query=$2"; }
for _ in {1..40}; do query prometheus/api/v1/query 'up{app="tidy"}' | jq -e '.data.result[0].value[1] == "1"' >/dev/null && break; sleep 3; done
query prometheus/api/v1/query 'up{app="tidy"}' | jq -e '.data.result[0].value[1] == "1"'
# The other targets have their first turn within 30 seconds
for _ in {1..20}; do query prometheus/api/v1/query 'app_backup_timestamp_seconds' | jq -e '.data.result | length > 0' >/dev/null && break; sleep 3; done
ls -la /var/lib/node_exporter
query prometheus/api/v1/query 'app_users' | jq -e '.data.result | length > 0'
query prometheus/api/v1/query 'app_backup_timestamp_seconds{app="tidy"}' | jq -e '.data.result | length == 1'
query prometheus/api/v1/query 'node_memory_MemAvailable_bytes' | jq -e '.data.result | length == 1'
for _ in {1..20}; do query loki/loki/api/v1/query_range '{project="tidy", service="app"}' | jq -e '.data.result | length > 0' >/dev/null && break; sleep 3; done
query loki/loki/api/v1/query_range '{project="tidy", service="app"}' | jq -e '.data.result | length > 0'
sleep 65
curl -fsS -u "admin:$password" http://127.0.0.1:3001/api/prometheus/grafana/api/v1/rules > /tmp/rules.json
df -h / # The disk of the test machine may really be almost full: "pending" is right then
jq -r '.data.groups[].rules[] | "\(.name): \(.state) \(.health) \(.lastError // "")"' /tmp/rules.json
jq -e '[.data.groups[].rules[]] | length > 5 and all(.health == "ok" and .state != "firing")' /tmp/rules.json
say "nothing but ssh, 80 and 443 listens to the world"
sudo ss -ltnpH | awk '{print $4, $6}' | grep -Ev '^(127\.|\[::1\])' || true
if sudo ss -ltnH | awk '{print $4}' | grep -E '^(0\.0\.0\.0|\*|\[::\]):(8100|3000|3001|9090|3100|27017)$'; then exit 1; fi
echo; echo "ALL GOOD"
