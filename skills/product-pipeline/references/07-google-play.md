# Google Play

Rules change; these were checked in December 2026. Look at the linked page when something in the console differs.

## Start early

- **Account**: the person registers at play.google.com/console, pays $25 once, passes an identity check (days). Personal or organisation: an organisation needs a D-U-N-S number (free, up to 30 days).
- **Personal accounts made after 13 November 2023** need a closed test with **at least 12 testers for 14 days without a break** before they may publish ([rules](https://support.google.com/googleplay/android-developer/answer/14151465)). Organisations do not. So start the closed test as soon as the app can be used, with friends and colleagues who really open it, 15 to be safe. Never offer to buy or fake testers.
- New apps and updates must target **Android 16 (API 36)** since 31 August 2026 ([rules](https://developer.android.com/google/play/requirements/target-sdk)); the template does.
- The privacy page must name the app and the developer. Change `Legal.jsx` until it is true for this product, before anything else here.

## Prepare

```bash
bun store/check.mjs            # lengths: name 30, short text 80, long text 4000
cd android && ./gradlew :preview:shots && cd .. && bun run build && bun store/graphics.mjs && bun tools/icons.mjs
cd android && ./gradlew :app:bundleRelease
```

Write `store/listing.json` like a person who uses the product: what it solves in the first line, no "best", no "#1", no names of rivals. Captions on the pictures sell more than the long text. Look at every picture in `store/out`.

## In the console, in this order

Fill in, show the person, let them say yes to declarations. Save every form, reopen it once and check.

1. **Create app**: name, language, app, free. The two declarations are the person's yes.
2. **App content**:
   - Privacy policy: `https://domain/privacy`. Ads: no.
   - App access: everything needs an account, so give the testers of Google one. The person makes a test account in the app and types its password into the form. Give it Premium or say where the free limit is.
   - Content rating: the questionnaire of IARC; "Next" wakes up only after "Save". User content that others can see changes answers.
   - Target audience: 18+ or 13+, unless it is really for children (many extra rules).
   - **Data safety**: must match the privacy page. For the template: email, name (optional), user content, purchase history; photos sent to AI and not kept are "processed ephemerally"; encrypted in transit; people can ask for deletion, address `https://domain/delete-account`. Nothing is "shared" with processors who work for you. The form can be imported and exported as CSV.
   - Government, financial, health features: answer for the real product. Advertising ID: not used.
3. **Store settings**: category, contact email, site.
4. **Store listing**: texts, `store/out/icon-512.png`, `feature.png`, 4 to 8 `phone-en-*.png`; the same for each language.
5. **Countries** and **App signing** (Google keeps the app signing key, yours is the upload key).
6. **Closed testing**: new release, upload the `.aab`, notes, testers as an email list or a Google Group, send for review, give the testers the opt-in link. Internal testing (up to 100 people, no review) is good for the first hour.
7. After the upload take SHA-1 and SHA-256 of **Google's** signing keys from App integrity and add them as in [04](04-keys-and-payments.md), or Google sign-in fails for everybody who installs from the store.
8. After 14 days: "Apply for production". Google asks what testers said and what you changed: keep notes. Then production release, 100% or 20% first.

"Publishing overview" shows what waits. **Ask the person before "Send for review"** and before every release. Reviews take hours to a week.

## Refusals

Read the letter exactly, find the rule, fix the cause, answer politely. Frequent ones: privacy page is general or does not name the app; data safety does not match; test account does not work; a payment link in the app that goes around Google Play; pictures or name promise something the app does not do.

## Updates

Raise `versionCode`, test, `:app:bundleRelease`, production, notes in every language. The server must keep serving the old version for months. Watch "Android vitals" and the reviews; answer reviews (the person says yes to the text).

Afterwards: `set-secret.sh PLAY_URL=https://play.google.com/store/apps/details?id=<package>`.

**Done when** the store page opens for a stranger, the app installed from there signs in with Google, and a test purchase gives Premium.
