# Product pipeline: from an idea to users, with Claude

[Русская версия](README.ru.md)

A skill for [Claude Code](https://claude.com/claude-code) that builds and launches a real product for a person who does not program. You bring the idea, a server and the decisions. Claude does the rest: thinks the idea through with you, writes the website and the Android app, puts them on your server, connects payments, sets up monitoring, prepares Google Play and makes a promo video.

It does not start from an empty page. Inside is a complete, tested product that Claude turns into yours:

| | |
|---|---|
| **Website** | React, installable, light and dark, three languages to start with, a landing page |
| **Android app** | Native Kotlin and Compose: camera, voice, sharing from other apps, works from the last data without a connection |
| **One account for both** | Email and password, Google sign-in, new password by letter, download and deletion of one's data |
| **Money** | Stripe on the site, Google Play in the app, trial and free limits; paid on one side, active on both |
| **AI, if you want it** | Any provider: Claude, or anything with an OpenAI-compatible address |
| **Server** | Any VPS with Ubuntu. MongoDB in a container, HTTPS, firewall, nightly backups |
| **Deploy** | `git push`: GitHub Actions tests, builds, starts the new version and goes back to the old one if it fails |
| **Monitoring** | Grafana, Prometheus, Loki: a dashboard, logs, alarm letters |
| **Store** | Texts, checks and pictures for Google Play, a guide through its forms |
| **Promo** | Vertical videos from real screens, with sound, for YouTube Shorts, Instagram, Threads, TikTok |

![Screens of the sample product](docs/sample.jpg)

*The sample product the skill starts from. Yours gets its own idea, name, colours and screens.*

## Install

1. Install [Claude Code](https://claude.com/claude-code) (the desktop app is the easiest) and sign in.
2. In its message box:

```
/plugin marketplace add msveshnikov/claude-product-pipeline
/plugin install product-pipeline@claude-product-pipeline
```

3. Start a new session and tell it your idea:

> I want an app that reminds people to water their plants. They take a photo and it knows the plant. I have never made software. Let's go.

Another way: copy the folder `skills/product-pipeline` into `~/.claude/skills/`.

## What you need to get

| | Price, roughly | When |
|---|---|---|
| A paid plan of Claude | see claude.com | at once |
| A VPS with Ubuntu 22.04 or 24.04, 2 processors, 4 GB memory | $5 to $10 a month | first day |
| A domain | $10 a year | first day |
| A GitHub account | free | first day |
| Google Play developer account | $25 once | for the store |
| Stripe account | a share of each payment | for payments on the site |
| AI key | per use | if the product uses AI |

Claude tells you which button to press for each. It never asks for passwords, card numbers or keys in the chat: secret keys go straight to your server through a hidden prompt.

## How long it takes

The site and an app to download: a few hours, most of it Claude's work. Google Play takes longer, and nobody can speed it up: an identity check, a review, and for new personal accounts a test with 12 people for 14 days.

## What it does not promise

Success. It takes away the technical part, not the need for a good idea. The privacy page and terms are a starting point, not legal advice. Things Claude makes should be looked at by you before they go public, and it will ask you to.

It is not for games: for those there is [claude-game-pipeline](https://github.com/msveshnikov/claude-game-pipeline).

## For developers

`skills/product-pipeline/SKILL.md` is the way, `references/` the guides, `assets/template` the product, `scripts/new-product.mjs` makes a project from it. Every push runs [the check](.github/workflows/check.yml): it makes a sample product, tests the API against MongoDB, prepares an empty machine like a VPS, deploys, breaks a version on purpose to see it rolled back, restores a backup, starts the monitoring, builds the signed app and renders the video.

MIT. The fonts Onest and Unbounded are under the SIL Open Font License.
