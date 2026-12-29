# Keys: Google sign-in, letters, AI, payments

Every feature is off until its key is on the server, so do them in any order. Read [10-browser.md](10-browser.md) before the consoles.

## How a secret gets to the server

Never through the chat, a file in the project or a command line. The person creates it, copies it, runs this in their own terminal (in the desktop app: the terminal panel) and pastes at the hidden prompt:

```
ssh -t tidy sudo /opt/apps/<slug>/set-secret.sh AI_KEY
```

You check afterwards: `ssh tidy sudo /opt/apps/<slug>/set-secret.sh --list` shows names only. Public values (client ids, host names, measurement ids) you set yourself: `set-secret.sh GA_ID=G-XXXX`. If a secret lands in the chat anyway, say so and ask the person to replace it with a new one.

## Google sign-in

Google Cloud console, a project for the product (its own project: the name is shown to users).

1. **Branding / consent screen**: external, app name, support email, domain, links to `/privacy` and `/terms`. Only the basic scopes (email, profile): then no verification is needed. Set it to **In production**, otherwise only test users can sign in.
2. **Client of type "Web application"**: origin `https://domain` (and `http://localhost:5173` for work here). Its id is public: `set-secret.sh GOOGLE_CLIENT_ID=…`. The app gets it from the server.
3. **Clients of type "Android"**: package name and SHA-1, one for each key the app is signed with: your release key (`android/make-key.sh` prints it), your debug key if you test with it, and after stage 7 the **app signing key of Google Play** (Play Console, App integrity). Nothing from them goes into the code. A missing SHA-1 is the usual reason for "sign-in did not work" in the app only.
4. `ANDROID_FINGERPRINTS`: the SHA-256 of the release key and of the Google Play key, with a comma. Play Console can show more than one signing key: take all.

## Letters

Confirming an address and a new password need a sender that mailboxes trust. Any SMTP service works (Resend, Brevo, Postmark, Amazon SES, the mail of the domain). Add the product's own domain there and set the DNS records it asks for (SPF, DKIM; DMARC `v=DMARC1; p=none` is a good start). Without them letters vanish silently.

`set-secret.sh SMTP_HOST=… SMTP_PORT=465 SMTP_USER=…`, the password by hidden prompt, and `"MAIL_FROM=Tidy <hello@domain>"`. Test: use "Forgot the password?" on the live site with the person's address and let them look into the inbox and spam. The contact address on the privacy page must really receive mail: most registrars forward it for free.

## AI

The person opens an account at the provider, puts a small amount on it, **sets a monthly spending limit there**, creates a key. `AI_PROVIDER`, `AI_MODEL`, `AI_URL` as in `.env.example`; look the model names and prices up on the provider's site. Then try the magic moment on the live site, and look at the "AI calls" panel in Grafana.

## Payments on the site: Stripe

Stripe works for businesses in many countries but not all (stripe.com/global). Otherwise think of a merchant of record such as Paddle or Lemon Squeezy: it sells in its own name and also takes care of VAT; replace the calls in `server/billing.js`, keep the routes.

1. The person creates the account. First **test mode** ("sandbox"): key `sk_test_…` by hidden prompt as `STRIPE_KEY`.
2. `ssh tidy sudo /opt/apps/<slug>/setup-stripe.sh 4.99 39.99 usd` creates the product, both prices, the webhook and the customer portal, and saves what the app needs. Prices are found by name, so several products can share one account.
3. Test on the site: card 4242 4242 4242 4242, any future date. Premium must appear at once, "Manage subscription" must open, and after cancelling there the state must change.
4. Live: the person finishes the identity check and activates the account, then again step 1 with the live key (better a restricted key with write access to Products, Prices, Webhooks, Customers, Checkout, Subscriptions, Portal) and step 2. The first real payment is made by the person, who then refunds it.

A yearly price of six to eight monthly ones is a good start. Taxes: tell the person to ask an accountant; Stripe Tax can calculate them.

## Payments in the Android app: Google Play

Google wants its own billing for digital things sold in an app. So the app sells through Google Play and has no link to Stripe; whoever paid on either side has Premium on both. Needs stage 7 first:

1. Play Console: payments profile (the person: identity, bank). Subscription with the product id **`premium`** and two base plans with ids **`monthly`** and **`yearly`**, both auto-renewing, prices for all countries, activate.
2. Google Cloud: enable "Google Play Android Developer API", create a service account without any role. Play Console, Users and permissions: invite its address with "View financial data" and "Manage orders and subscriptions" for this app.
3. The person creates a JSON key for it, and runs `ssh tidy sudo /opt/apps/<slug>/set-secret.sh --file GOOGLE_PLAY_KEY < key.json`, then deletes the file. New permissions can take a day.
4. Licence testing (Play Console, Settings): add the person's Google account, then buy in the app from a testing track: test purchases cost nothing and renew every few minutes.

**Done when** each feature was used once on the live product, not only configured.
