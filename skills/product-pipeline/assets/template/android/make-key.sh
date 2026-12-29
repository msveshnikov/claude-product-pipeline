#!/usr/bin/env bash
# Makes the key that signs the app, once: bash android/make-key.sh
# Whoever loses it cannot update the app outside Google Play, so the owner copies both files to a safe place.
set -euo pipefail
cd "$(dirname "$0")"
if [[ -e keystore.properties || -e release.p12 ]]; then echo "A key is already here, nothing changed"; exit 1; fi
umask 077
password=$(openssl rand -hex 24)
KEY_PASSWORD=$password keytool -genkeypair -storetype PKCS12 -keystore release.p12 -alias app -keyalg RSA -keysize 4096 -validity 20000 \
    -dname "CN=__APP_NAME__" -storepass:env KEY_PASSWORD
printf 'storeFile=release.p12\nstorePassword=%s\nkeyAlias=app\nkeyPassword=%s\n' "$password" "$password" > keystore.properties
echo "Made android/release.p12 and android/keystore.properties. Copy both to a safe place outside this computer."
echo "Fingerprints for Google sign-in (SHA1) and ANDROID_FINGERPRINTS (SHA256):"
KEY_PASSWORD=$password keytool -list -v -keystore release.p12 -alias app -storepass:env KEY_PASSWORD | grep -E 'SHA(1|256):'
