# The Android app

Native Kotlin and Compose, no web page in a box: camera, voice, sharing, haptics and payments work the way the phone's owner expects.

## How it is made

- `ui/` contains no Android classes. `UiState` goes in, `Actions` come out. That is why `:preview:shots` can draw every screen on a computer in seconds, without an emulator, for you, the store and the video. Keep it that way: Android things belong in `MainActivity` and `MainViewModel`.
- `MainViewModel` has one `StateFlow`. `run { }` turns every failure into a text in the user's language. Changes appear at once and go back when the server refuses.
- `data/Api.kt` uses only what Android brings. The last list is kept for a start without a connection.
- `res/font`: the same fonts as on the site.
- `themes.xml` and `values-night/colors.xml` hold the background before the first frame: keep them like `background` in `tokens.json`.

New screen: state in `State.kt`, function in `Actions` with an empty body, composable, `when` in `App.kt`, a `shot(...)` in `preview/src/main/kotlin/Shots.kt`. Look at the picture in light, dark and the longest language.

Icons under `Icons.AutoMirrored` for arrows, sizes in `sp` and `dp`, `heightIn(min = …)` instead of fixed heights: people use large text.

## Build

```bash
cd android
./gradlew :app:testDebugUnitTest :app:assembleDebug     # app/build/outputs/apk/debug
./gradlew :preview:shots -Ponly=home,dark               # shots/*.png
bash make-key.sh                                        # once: the signing key
./gradlew :app:bundleRelease :app:assembleRelease       # .aab for Google Play, .apk for the site
```

On Windows Claude's shell can run `./gradlew`; `local.properties` with `sdk.dir=C\:\\Users\\…\\Android\\Sdk` or `ANDROID_HOME` tells it where the SDK is.

**A weak computer** (under 12 GB): do not run Gradle and an emulator together. Or build nothing here: `gh workflow run android.yml`, `gh run watch`, `gh run download` gives APK and pictures. With `ops/android-key.sh` GitHub signs release builds too (private repository only).

**The signing key** decides whether the app can ever be updated. After `make-key.sh` ask the person to copy `android/release.p12` and `android/keystore.properties` to a password manager or another safe place, and do not go on before they have.

## Try it on a phone

A real phone beats an emulator. The person switches on developer options and USB debugging (Settings, About, seven taps on the build number), connects the cable, confirms. Then `adb install -r app-debug.apk`; watch with `adb logcat --pid=$(adb shell pidof <package>)`.

Emulator for lack of a phone: an image **with Google Play**, otherwise neither Google sign-in nor purchases work. A server on this computer is `http://10.0.2.2:3000` there: `-Papi=http://10.0.2.2:3000` (debug builds only).

Go through it like a stranger: install, sign up, magic moment with text, photo, voice; share a picture from the gallery to the app; aeroplane mode; back button; rotate; dark mode; largest text; sign out; delete the account. Then the **release** build once more: shrinking can break what works in debug.

## Download from the site

Before Google Play is ready, people can take the APK from the site. It must be signed with the release key, never the debug key:

```bash
scp app/build/outputs/apk/release/app-release.apk tidy:/tmp/app.apk && ssh tidy sudo install -m 644 /tmp/app.apk /var/www/<slug>/<slug>.apk
ssh tidy sudo /opt/apps/<slug>/set-secret.sh PLAY_URL=https://domain/app/<slug>.apk
```

The button appears on the landing page. Later set `PLAY_URL` to the address in Google Play. Tell people they must allow the installation. An app from the site and one from Google Play have different signatures, so one does not update the other.

Google also registers developers outside its store: since 30 September 2026 phones in Brazil, Indonesia, Singapore and Thailand install only apps of verified developers without extra hurdles, with more countries planned from 2027. Check the current state at developer.android.com/developer-verification.

**Done when** the release build passed the walk above on a phone and the pictures of all screens look finished.
