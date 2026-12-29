# __APP_NAME__

One product: the site https://__DOMAIN__ and the Android app `__PACKAGE__`, with one server and one account for both.
Made with the skill product-pipeline (https://github.com/msveshnikov/claude-product-pipeline).

## What is where
- `server/`: Express on Bun, MongoDB. `items.js` is the domain, `access.js` the free and paid limits, `ai.js` the one place that talks to an AI provider.
- `src/`: the site (React, Vite). `android/`: the app (Kotlin, Compose); `android/preview` draws its screens as PNG on a computer.
- `shared/strings.json`, `shared/tokens.json`: every text and colour of both. After a change: `bun shared/build.mjs`. Never edit `src/tokens.css`, `ui/Strings.kt`, `ui/Tokens.kt`.
- `public/icon.svg`: the icon. After a change: `bun tools/icons.mjs`.
- `ops/`: server and monitoring. `store/`: Google Play texts and pictures. `promo/`: the video.

## Work on it
- `bun run server` (needs MongoDB on 27017, or MONGODB_URI) and `bun run dev`. Tests: `bun run test`. Keys: `.env.example`.
- App: `cd android && ./gradlew :app:assembleDebug`, screens `./gradlew :preview:shots -Ponly=home,dark`.

## Deploy
- Every push to `main` that touches the server or the site goes live by GitHub Actions: tests, image, `deploy.sh` on the server, rollback if it does not get healthy. Collect small changes into one push.
- Server: fill in the ssh name here. The app lives in `/opt/apps/__SLUG__` (port __PORT__, only behind nginx), monitoring in `/opt/apps/monitoring`.
- Keys are only in `/opt/apps/__SLUG__/.env`. Never print them, never put them into git or a chat. Names: `set-secret.sh --list`.
- A change of `ops/server/*` does not deploy itself: run `ops/setup.sh SERVER` again.

## Rules
- The app in people's pockets is older than the server: add fields to the API, do not rename or remove them.
- Every query for a person's data has `userId` in it.
- A new thing that stores personal data goes into `OWNED` in `server/models.js` (export, deletion), the privacy page and the Data safety form of Google Play.
