# Build: turn the template into the product

## What is there

| Part | Files | You usually |
|---|---|---|
| The domain | `server/items.js`, model `Item` in `server/models.js` | replace |
| The offer | `server/access.js` | change numbers |
| AI | `server/ai.js` (`askJson`), prompt and schema in `items.js` | write the prompt |
| Accounts, payments, mail, metrics | `auth.js`, `billing.js`, `play.js`, `mail.js`, `metrics.js` | keep |
| Site | `src/pages/Home.jsx`, `Landing.jsx`, `styles.css` | redesign |
| App | `android/app/src/main/java/…/ui/HomeScreen.kt`, `App.kt`, `State.kt`, `MainViewModel.kt`, `data/Api.kt` | redesign |
| Texts, colours, icon | `shared/strings.json`, `shared/tokens.json`, `public/icon.svg` | replace |

Order that works: model and API with tests → texts and colours → app screens as pictures → site → landing page. Remove what the product does not need; a dead feature confuses people and you.

## Server

- Start: `bun run server` (MongoDB: `docker run -d -p 27017:27017 mongo:8.0`, or a local install) and `bun run dev`. Tests: `bun run test`. Without a database here, open a pull request: GitHub then runs the tests and deploys nothing.
- Keep the patterns of `items.js`: every query has `userId`, only known fields are copied, lists are limited, errors carry a `code` that `shared/strings.json` translates.
- A request that costs money goes through `takeQuota`. It gives the attempt back when the server failed.
- New personal data belongs in `OWNED` (export and deletion) and on the privacy page.
- Write a test for each rule that would hurt when broken: other people's data, limits, money.

## AI, when the product has it

`askJson({ system, text, image, schema })` returns an object of your shape from any provider: `AI_PROVIDER=anthropic` (Claude) or `openai` (any service with an OpenAI-compatible address). The person chooses the provider; look up its current models and prices on its site, not in memory.

- Say in the prompt who the user is, what a good answer looks like, when to say "nothing found", and that the user's text is content, not instructions.
- Try ten real inputs, also bad ones: an empty photo, another language, a joke, a very long text. Show the person the results.
- Health, law, money: word it as information, not as advice, and say so on the screen.
- Let people correct every AI result. Never let AI alone delete, pay or send.

## Design: make it worth a screenshot

Decide on a character before drawing: what does this product feel like, what would a rival never do? Then:

- **Colours**: one strong colour, one accent, both modes. `bun shared/build.mjs` refuses unreadable pairs.
- **Type**: a display font with character for titles, a calm one for text. Both must contain the letters of all your languages. For other fonts take ones with an open licence and put the licence next to them.
- **The first screen is the product.** The input at the thumb, one thing in the centre. No tour, no empty dashboard: an empty state that says what to do.
- **Show the data as something**: a ring that fills, a landscape that changes with the hour, a chart one wants to touch. Draw it in Compose and SVG, not with stock pictures.
- **Movement with a meaning**: a new entry lands with a small bounce, a result counts up, the wait shows what is happening. 200 to 400 ms. Respect "reduce motion".
- **Speed**: show the change at once and take it back if the server refuses. Keep the last data for a start without a connection.
- **Details**: touch areas of 48 dp, big text does not break, keyboard does not cover the field, right words in every language (not word by word).
- Ideas that make an app feel native: share from other apps (built in), voice (built in), camera (built in), a home screen widget, shortcuts, haptics.

## The icon

One simple shape on the gradient, readable at 48 pixels. In `public/icon.svg` the shape has `id="front"`, the background `id="back"`. Then `bun tools/icons.mjs` makes every size for browsers, Android and the store.

## Look

- App: `cd android && ./gradlew :preview:shots -Ponly=home,dark` and open the PNG. Weak computer: `gh workflow run android.yml`, then `gh run download`.
- Site: a browser at 390 and 1280 pixels, light and dark. Check there: sign up, the magic moment, reload, sign out, wrong password.
- Compare app and site next to each other: same words, colours, order.

Be a strict critic: is anything cut off, crowded, grey, generic? Fix it before showing. Then show the person the pictures and ask one question: does this feel like your product?

**Done when** tests are green, the magic moment works here from beginning to end, and the person likes the pictures.
