# Eyes on the product: monitoring, backups, analytics

## Monitoring

```bash
bash ops/monitoring/setup.sh tidy owner@example.com
```

One Grafana for the whole server, in `/opt/apps/monitoring`; for a second product run the script of that product, it adds itself. Alarm letters go through the product's SMTP settings, so do letters first or run it again afterwards.

It is not reachable from the internet. The person opens it with `ssh -L 3001:127.0.0.1:3001 tidy` and `http://localhost:3001`, user `admin`; the password is in `/opt/apps/monitoring/grafana.env`, they read it in their own terminal. Explain the dashboard once: is it running, how many people, how many active, what fails, what is written in the logs.

- **Prometheus** reads numbers from the app (`server/metrics.js`) and the machine, **Loki** keeps the logs for 30 days, **Alloy** collects them, **Grafana** shows and warns.
- Alarms: the app does not answer, many errors, AI fails, disk or memory almost full, no fresh backup.
- `uptime.yml` lets GitHub look from outside once an hour and write a letter when the site is gone, because a dead server cannot warn. GitHub stops scheduled runs after 60 days without a commit in public repositories.
- Own numbers: count what the product is about in `metrics.js`, add a line in `ops/monitoring/dashboard.mjs`, run the setup again. Never put names, addresses or texts of people into metrics or logs.

Prove it works: stop the app for five minutes at a quiet time (`docker stop <slug>-app-1`), see that the letter comes, start it again.

## Backups

Every night at 3:17 `backup.sh` writes a compressed copy to `/opt/apps/<slug>/backups`, 14 stay. A backup nobody has restored is a hope:

```bash
ssh tidy "sudo -u deploy /opt/apps/<slug>/backup.sh && sudo ls -la /opt/apps/<slug>/backups"
ssh tidy "sudo -u deploy /opt/apps/<slug>/restore.sh test /opt/apps/<slug>/backups/FILE.gz"
```

`test` reads the copy into a second database, counts and removes it. `replace` overwrites the live data: only after the person's yes.

A copy on the same server dies with it. Offer the person one of: snapshots of the provider (a click, about a dollar), or `rclone` for user `deploy` with a remote named `backup` (any cloud storage; the person signs in), which `backup.sh` then uses by itself.

Before raising the MongoDB version: one major version at a time, backup first, read the upgrade notes.

## Analytics

Google Analytics: the person creates the account, you create a property and a web stream for the domain. `set-secret.sh GA_ID=G-…`. The site then sends `sign_up`, `login`, `first_item`, `begin_checkout`, `purchase`, `download_app`; mark `sign_up` and `purchase` as key events. It runs without cookies (consent is denied by default), so no banner is needed for it in most cases; if the person wants full tracking in Europe, a real consent banner comes first. The app contains no analytics: keep it so, or change the privacy page and the Data safety form.

Google Search Console: add the domain (a DNS record), send `https://domain/sitemap.xml`.

Numbers worth a look every week: visitors → signed up → magic moment → came back → paid. The weakest step is the next thing to work on.

## Looking after it

Once a month: is the backup fresh, is there space on the disk, are there updates (`bun outdated`, versions of the monitoring images), do certificates renew (`certbot renew --dry-run`), do AI costs fit the income. Security updates of the system install themselves; a restart is needed when `/var/run/reboot-required` exists.

**Done when** the dashboard shows live data, one alarm letter arrived, one restore was tested.
