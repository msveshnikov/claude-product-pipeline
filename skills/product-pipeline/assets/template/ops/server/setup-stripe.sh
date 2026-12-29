#!/usr/bin/env bash
# After "set-secret.sh STRIPE_KEY": creates prices, webhook and customer portal in Stripe and saves what the app needs.
#   ssh SERVER sudo /opt/apps/__SLUG__/setup-stripe.sh 4.99 39.99 usd
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
lines=$(docker compose --env-file .release exec -T app bun server/setup-stripe.js "$@")
mapfile -t values <<< "$lines"
./set-secret.sh "${values[@]}"
