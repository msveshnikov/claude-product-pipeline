#!/usr/bin/env bash
# Lets GitHub build the signed app (only for a private repository of your own): ops/android-key.sh
set -euo pipefail
cd "$(dirname "$0")/../android"
[[ $(gh repo view --json visibility --jq .visibility) == PRIVATE ]] || { echo "The repository is not private: keep the key on your computer"; exit 1; }
base64 < release.p12 | tr -d '\n' | gh secret set ANDROID_KEYSTORE
gh secret set ANDROID_KEYSTORE_PROPERTIES < keystore.properties
echo "Done. gh workflow run android.yml, then gh run download"
