# Server and deploy

Goal: `https://domain` answers, and every push to `main` puts a new version live or changes nothing.

## 1. A way in

The person needs a VPS with Ubuntu 22.04 or 24.04. Help with the order page: 2 processors, 4 GB memory, a data centre near the users.

A key instead of a password. Make one if there is none (`ls ~/.ssh/*.pub`):

```bash
ssh-keygen -t ed25519 -N "" -f ~/.ssh/id_ed25519
```

Show the person the content of the `.pub` file (it is not secret) to paste into the field "SSH key" when ordering the server. If the server exists already and has only a password, the person runs this in their
own terminal and types the password there: `ssh-copy-id user@address`, on Windows `type $env:USERPROFILE\.ssh\id_ed25519.pub | ssh user@address "mkdir -p .ssh && cat >> .ssh/authorized_keys"`.

Give it a name in `~/.ssh/config` and use the name from then on:

```
Host tidy
    HostName 203.0.113.10
    User root
```

The first connection asks whether the fingerprint is right: compare it with the provider's console if it shows one. Later, "REMOTE HOST IDENTIFICATION HAS CHANGED" means the server was reinstalled, or somebody sits in between.
Ask the person which it is; do not delete the old key on your own.

`bash <skill>/scripts/preflight.sh tidy` says whether the server is fit. If something runs there already, list it (`docker ps`, `ls /etc/nginx/sites-enabled`, `ss -ltnp`), tell the person, and choose a free port.

## 2. The domain points to the server

At the registrar or DNS provider: record `A`, name `@`, value: the address of the server; record `CNAME`, name `www`, value: the domain. Remove parking records of the registrar (`ALIAS`, `*`, "redirect"), they win over yours.
With Cloudflare switch the cloud to grey ("DNS only") until the certificate is there. Check: `nslookup domain 1.1.1.1`. It takes minutes, rarely hours.

## 3. One command

The project is on GitHub (`gh repo create … --private`), `gh auth status` is fine:

```bash
bash ops/setup.sh tidy owner@example.com
```

It prepares the server (Docker, nginx, certbot, firewall on a fresh machine, swap, security updates), makes `/opt/apps/<slug>` with a random `JWT_SECRET`, the nginx site and the certificate, creates a key for GitHub that can
do nothing but deploy, and tells GitHub the address and processor type. It can be run again at any time, for example after a change in `ops/server`. The email is only for warnings of Let's Encrypt.

Then `git push` (or `gh workflow run deploy.yml`), `gh run watch`, and open the site.

## How a deploy goes

Tests with a real MongoDB → image built on GitHub for the server's processor → stored in GitHub's registry → `deploy.sh <commit>` on the server over ssh with a restricted key → containers start → health check with the right
version → otherwise the previous version comes back and the run turns red. Nothing is compiled on the server, so a small one is enough. Keys stay on the server, GitHub never has them.

## When it does not work

| What you see | Why, what to do |
|---|---|
| Browser: no connection, `curl` on the server works | The provider has its own firewall ("security group", "security list"): open 80 and 443 there. Some images also bring `iptables` rules before ufw: look at `iptables -L INPUT -n --line-numbers` |
| certbot fails | The domain does not point here yet, port 80 is closed, or an old AAAA record points elsewhere. Fix, run `ops/setup.sh` again. Not more than five times an hour: Let's Encrypt has limits |
| 502 | The app is not running: `ssh tidy "docker logs --tail 50 <slug>-app-1"` |
| MongoDB restarts for ever, "Illegal instruction" or "AVX" | MongoDB 5 and newer needs a processor with AVX (x86) or ARMv8.2 (ARM). Choose another server type; on your own Proxmox set the CPU type to `host` |
| `denied` while pulling the image | The workflow needs `packages: write` (it has it); an organisation can forbid it in its settings |
| "exec format error" | The repository variable `RUNNER` does not fit the server: run `ops/setup.sh` again |
| Disk full | `docker system df`, `docker image prune -a` (never `volume prune`: the database is a volume) |
| The new version is live but the browser shows the old one | The service worker updates at the second visit; `/api/health` tells the truth |

Roll back by hand: `ssh tidy "sudo -u deploy /opt/apps/<slug>/deploy.sh <full commit id> </dev/null"` with an image that is still on the server.

## Moving to another domain

The old address stays in installed apps and bookmarks. Point both domains to the server, keep `/api/` and `/app/` of the old one working, redirect only pages (301), and serve a `/sw.js` on the old one that unregisters itself,
or old visitors stay in the old version. Change `SITE_URL`, the API address of the app, the Google OAuth origins, the Stripe webhook, the listing.

**Done when** the site opens with a lock, a visible change arrives by `git push`, and you have signed up on the live site yourself (with a test address of the person's domain).
