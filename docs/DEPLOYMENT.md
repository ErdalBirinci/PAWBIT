# PAWBIT – Deployment Guide

This guide covers local development, a single-process "production-lite" deployment, and the managed PostgreSQL/Supabase path (schema provided, runtime adapter not yet implemented).

## 1. Prerequisites

- **Node.js ≥ 22.5** (Node 24 LTS recommended). The server uses the built-in `node:sqlite` module (`DatabaseSync`), so no native SQLite build is needed.
- **npm 10+** (workspaces).
- Optional: Stripe account, an OpenAI-compatible AI provider, a PostgreSQL/Supabase project, Chrome 116+ for the extension.

## 2. Local setup

```bash
npm install

# 1. Create your environment file
cp .env.example .env
#    The server does not load .env by itself. Export the variables in your shell, or run with:
#    node --env-file=.env ...   (see below)

# 2. Start API (port 8787) and web app (port 5173) together, with the env file loaded by your shell
set -a; . ./.env; set +a
npm run dev
```

- Web app: http://127.0.0.1:5173 (Vite dev server proxies `/api` to `http://127.0.0.1:8787`).
- API: http://127.0.0.1:8787/api/health.
- The SQLite database is created and migrated automatically on first start at `DB_PATH` (default `data/pawbit.db`). To run migrations manually: `npm run db:migrate`.

> Windows PowerShell: use `Get-Content .env | ForEach-Object { if ($_ -match '^([^#=]+)=(.*)$') { Set-Item "Env:$($matches[1])" $matches[2] } }` or set variables in the IDE run configuration. The repo intentionally has no dotenv dependency.

### First steps after start

1. Register at `/register`. With SMTP configured a verification e-mail is sent. Links are never written to server logs. For local development only, set `PAWBIT_DEV_LINKS=1` with `EMAIL_MODE=console` to return `devVerificationUrl` in the API response and show the "dev link" helper.
2. To get an admin account, set `ADMIN_EMAIL=erdalbirinci@gmail.com` (or your own address) **before** registering that e-mail. Admin is granted only after that e-mail address is verified. `CONTACT_EMAIL` defaults to `erdalbirinci@gmail.com` and is shown on legal pages and in transactional e-mails.
3. To test Premium locally, set `PAWBIT_DEV_BILLING=1` and use the membership page's developer switch (default off, always off in production).

## 3. Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs API (`tsx watch`) and web (Vite) concurrently. |
| `npm run dev:server` / `npm run dev:web` | Run one side only. |
| `npm run build` | Builds web (`vite build`), server (esbuild bundle to `apps/server/dist`), extension (esbuild to `apps/extension/dist`). |
| `npm run build:web` / `build:server` / `build:extension` | Build one workspace. |
| `npm run typecheck` | `tsc --noEmit` in every workspace that defines it. |
| `npm test` | Vitest: engine, API, security, SMTP client and PostgreSQL schema/RLS tests (`packages/engine/tests`, `apps/server/tests`). |
| `npm run test:e2e` | Playwright critical browser flows, axe accessibility checks and 375/768 px overflow checks. Needs `npm run build` first; uses installed Chrome on Windows and Playwright Chromium on Linux CI. |
| `npm run backup` | Consistent SQLite online backup with integrity check and retention (`DB_PATH`, `BACKUP_DIR`, `BACKUP_KEEP`). |
| `npm run healthcheck` | Calls `/api/health` (`PAWBIT_HEALTH_URL`, `HEALTHCHECK_TIMEOUT_MS`) and exits nonzero on failure. |
| `npm run verify:live` | Checks configured SMTP (`-- --to=you@example.com`), Stripe and AI services without printing secrets; prints PASS/SKIP/FAIL. |
| `npm run package:extension:store` | Builds the Chrome Web Store zip from `PAWBIT_STORE_API_ORIGIN` (section 9). |
| `npm run db:migrate` | Applies SQL migrations to `DB_PATH`. |
| `npm start` | Runs the built API server (`apps/server/dist` or `tsx src/index.ts`). |
| `npm run icons` | Generates extension icons (see `apps/extension/scripts`). |

## 4. Production-lite (single process, SQLite)

Best for a small deployment, a demo, or an internal instance.

```bash
npm install
npm run build          # web → apps/web/dist, server → apps/server/dist, extension → apps/extension/dist

NODE_ENV=production \
PORT=8787 HOST=127.0.0.1 \
DB_PATH=/var/lib/pawbit/pawbit.db \
APP_URL=https://pawbit.example.com \
TRUST_PROXY=1 \
SESSION_DAYS=30 \
npm start
```

- When `apps/web/dist/index.html` exists, the API server serves the SPA and falls back to `index.html` for client routes. One origin serves both web app and API, so cookies are first-party.
- `APP_URL` must be the public HTTPS origin: it is used for CORS, e-mail links and Stripe redirect URLs.
- `NODE_ENV=production` adds the `Secure` flag to the session cookie (also added when `APP_URL` is HTTPS), hides dev links, disables `PAWBIT_DEV_BILLING`/`PAWBIT_DEV_LINKS` even if set, and limits CORS to `APP_URL`, `WEB_ORIGIN` and explicit `EXTENSION_ORIGINS`.
- Put a reverse proxy (Caddy, nginx, a PaaS router) in front for TLS. Forward `/` to the Node process. Recommended proxy headers: HSTS, a Content-Security-Policy for the SPA, and `X-Forwarded-*`.
- Set `TRUST_PROXY` to the exact number of reverse-proxy hops between the client and Node (usually `1`). `TRUST_PROXY=0` (default) ignores `X-Forwarded-For`; a value that is too high lets clients spoof their IP. Keep `0` for direct connections. Add proxy-level IP rate limits as an outer layer.
- Persist the directory that holds `DB_PATH` (volume or managed disk). Take consistent online backups with `npm run backup` (uses SQLite `VACUUM INTO`, verifies `PRAGMA integrity_check`, prunes old backups with `BACKUP_KEEP`, default 14). Schedule it (cron/Task Scheduler/container job), copy backups off the host, and test a restore regularly. A plain file copy of a live WAL database can be inconsistent.
- Single-instance only: SQLite has one writer and the rate-limit counters live in the same database file (`rate_limits` table). Do not run multiple Node instances against the same SQLite file. Counters survive restarts; for multiple instances move to PostgreSQL and use a shared database-backed limiter through the Postgres adapter.

### Health check, monitoring and backups

`GET /api/health` returns only `{ ok, name, version, time }` (no configuration or feature details). Use it as the load-balancer health probe and run `npm run healthcheck` (`node scripts/healthcheck.mjs [url]`) from cron or an external uptime monitor; it exits nonzero on non-200, invalid JSON, `ok !== true` or timeout. Server logs go to stdout/stderr (`[error]`, `[email:*]`); ship them to your hosting log collector and alert on 5xx/error lines. For error tracking, connect the platform's log/error drain (no external SDK is bundled).

Backups: run `npm run backup` on a schedule (for example daily cron), keep copies off the host, and restore one into a temporary `DB_PATH` to verify it. Example crontab entry:

```cron
15 3 * * * cd /srv/pawbit && DB_PATH=/var/lib/pawbit/pawbit.db BACKUP_DIR=/var/backups/pawbit /usr/bin/node scripts/backup-db.mjs >> /var/log/pawbit-backup.log 2>&1
```

### Updating

Pull the new code, `npm install`, `npm run build`, restart the process. Migrations run automatically at startup and are additive (`CREATE TABLE IF NOT EXISTS`).

## 5. Managed deployment with PostgreSQL / Supabase

- The PostgreSQL schema with Row Level Security is in `supabase/migrations/`: `0001_init.sql`, `0002_security.sql` and `0003_rate_limits.sql`. Apply all files in order with the Supabase CLI (`supabase db push` / `supabase db reset` for local) or with `psql -f` for each file.
- **Important:** the Node server currently talks to SQLite through `node:sqlite` (`DatabaseSync`) and synchronous SQL. It does **not** include a PostgreSQL driver or data-access adapter. Running against Postgres requires one of:
  1. Writing a `pg`-based adapter for `apps/server/src/db.ts` and the query layer, or
  2. Using Supabase as the database only for an external service and keeping the Node server on SQLite, or
  3. Calling Supabase directly from a future serverless client layer (the RLS policies are prepared for that).
- RLS identity assumption: policies compare `auth.uid()::text` with the TEXT `users.id`. If you use Supabase Auth, map `users.id` to the Supabase auth user id (UUID as text) or relax the mapping in your adapter. The trusted server should connect with `service_role`/direct Postgres and keep RLS as defense-in-depth for client access.
- Validation status: all migrations were executed in-process with embedded PostgreSQL (PGlite) on 2026-12-18. Tests confirm that every application table (including `webhook_events` and `rate_limits`) has RLS enabled, owners can read/update only their own rows, anonymous access returns no rows, and writes to server-only tables are denied (`apps/server/tests/postgres-schema.test.ts`, 2 tests). They were **not** executed against a live Supabase/PostgreSQL server; apply them in staging first. The running Node server still needs a PostgreSQL data-access adapter (including rate-limit storage) before it can use Postgres.

## 6. Stripe setup

Two payment paths exist. Server-side Checkout uses `STRIPE_SECRET_KEY` + `STRIPE_PRICE_ID`. When those keys are absent, the Membership upgrade button opens the public Stripe Payment Link (`https://buy.stripe.com/00waEY5IrcHs5p9fSZ1ZS04`, override with the web build variable `VITE_STRIPE_PAYMENT_LINK`). Both paths upgrade the account through the same webhook.

Environment variables:

| Variable | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Secret API key (`sk_live_…` / `sk_test_…`). Needed for server-side Checkout and the billing portal. |
| `STRIPE_PRICE_ID` | Recurring price id for the Premium plan (`price_…`). |
| `STRIPE_WEBHOOK_SECRET` | Endpoint signing secret (`whsec_…`). Enough to upgrade accounts from the Payment Link when `STRIPE_SECRET_KEY` is not set. |

### Webhook endpoint

- **Live endpoint URL:** `https://pawbit.alwaysdata.net/api/billing/webhook`. If the API runs on another host, replace only the host; the path is always `/api/billing/webhook`.
- In the Stripe Dashboard (live mode): **Developers → Workbench → Webhooks → Create an event destination** → **Your account** → payload format **Snapshot** (do not use Thin; the handler reads `event.data.object`) → select the events below → **Webhook endpoint** → enter the URL → create → **Reveal secret** → copy the `whsec_…` value to `STRIPE_WEBHOOK_SECRET` on the API host (alwaysdata) and restart the API. Live and test endpoints have different secrets.
- Subscribe to:
  - `checkout.session.completed`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.payment_failed`
- The handler verifies the signature (HMAC-SHA256, 5-minute tolerance) against the raw request body; invalid signatures return 400, a missing `STRIPE_WEBHOOK_SECRET` returns 503 `stripe_not_configured`. Duplicate deliveries are acknowledged without side effects (event ids are stored in `webhook_events`). Stripe sends no cookies, so the CSRF guard does not block the webhook.
- Quick check: an unsigned POST to the endpoint must return 400 (`Invalid webhook signature timestamp`). A 503 means `STRIPE_WEBHOOK_SECRET` is not set on the server.
- Recommended Payment Link setting: **After payment → Redirect to your website** → `https://erdalbirinci.github.io/PAWBIT/membership?checkout=success`, so the buyer returns to the Membership page after paying.

### How Payment Link events are processed

- Payment Links use Stripe Checkout, so a completed payment sends `checkout.session.completed`. The Membership upgrade button appends `client_reference_id=<PAWBIT user id>` and `prefilled_email=<account e-mail>` to the link; Stripe copies `client_reference_id` into the Checkout Session, and the webhook reads the PAWBIT user from it. The handler stores the account as `premium`/`active` with provider `stripe`, the Stripe customer id, the subscription id and a period end (a Checkout Session has no `current_period_end`; it falls back to now + 31 days until a subscription event arrives).
- `checkout.session.completed` from server-side Checkout works the same way (`client_reference_id = userId`, `success_url = ${APP_URL}/membership?checkout=success`, `cancel_url = ${APP_URL}/membership?checkout=cancelled`).
- `customer.subscription.updated` and `customer.subscription.deleted` find the account by the subscription id or customer id saved at checkout: `active`/`trialing` keeps Premium; any other status (or deletion) returns the account to Free and sends a notification. `invoice.payment_failed` only notifies the user (pet care is not affected).
- Events without `client_reference_id`, or with an id that matches no user, are acknowledged with 200 but change no account. This happens when someone opens the Payment Link directly instead of using the button on the Membership page; share the link only through the site.
- Use a **subscription** Payment Link if renewals and cancellations must be tracked. A one-time Payment Link only produces `checkout.session.completed`, so Premium would stay until it is changed manually.
- The webhook needs only `STRIPE_WEBHOOK_SECRET`. Server-side Checkout and the billing portal still need `STRIPE_SECRET_KEY` (and `STRIPE_PRICE_ID` for checkout). Until both are set, `GET /api/billing` reports `stripeConfigured: false`, and checkout/portal return 503 `stripe_not_configured`.
- `GET /api/billing` also reports `portalAvailable`. It is `false` when `STRIPE_SECRET_KEY` is missing or the account has no Stripe customer id. In that case the Membership page hides the **Manage billing in Stripe portal** button and shows a short note that points to the Stripe receipt instead, so the portal endpoint is never called in that state.

> A live Stripe checkout was not executed in this build (no credentials). With test keys, run `npm run verify:live` to check account and price access (read-only), then use Stripe test mode and `stripe listen --forward-to http://127.0.0.1:8787/api/billing/webhook` to verify checkout, portal and webhook end to end.

## 7. AI provider setup

| Variable | Default | Purpose |
| --- | --- | --- |
| `AI_API_KEY` | empty | Enables external chat. Any OpenAI-compatible provider key. |
| `AI_BASE_URL` | `https://api.openai.com/v1` | Chat-completions base URL. |
| `AI_MODEL` | `gpt-4o-mini` | Model name. |
| `AI_TIMEOUT_MS` | `12000` | Request timeout before falling back. |

- The server calls `POST {AI_BASE_URL}/chat/completions` with `Authorization: Bearer {AI_API_KEY}`, temperature 0.8, max_tokens 160.
- Admins can override `ai_base_url`, `ai_model`, `ai_enabled`, and limits in the admin panel (stored in `admin_settings`). The API key is **never** stored in the database.
- On HTTP error, timeout, empty response or invalid output, the server returns the local persona reply and labels the provider `local-persona` (the internal reason is exposed only outside production as `providerError`).
- To use a local model (e.g. Ollama or LM Studio with an OpenAI-compatible endpoint), set `AI_BASE_URL=http://127.0.0.1:11434/v1`, `AI_MODEL=<model>`, and any non-empty `AI_API_KEY` placeholder.

> External provider calls were not verified with real credentials in this build. With a key, `npm run verify:live` sends one short chat-completion request and reports PASS/FAIL without printing the key. Without a key, the app runs with the deterministic local persona engine and marks `aiConfigured: false`.

## 8. E-mail

- `EMAIL_MODE=console` (default): no e-mail is delivered. The server logs only recipient and subject with `body="[redacted]"`; one-time links are never written to logs. For local development, `PAWBIT_DEV_LINKS=1` returns links in the API response (`devVerificationUrl` / `devResetUrl`).
- `EMAIL_MODE=smtp`: the server sends transactional e-mail through the built-in dependency-free SMTP client (`apps/server/src/email.ts`, supports port 465 implicit TLS and port 587/25 STARTTLS with AUTH LOGIN). Configure:

| Variable | Purpose |
| --- | --- |
| `SMTP_HOST` | SMTP server hostname, e.g. `smtp.gmail.com` or your provider's SMTP host. |
| `SMTP_PORT` | `587` (STARTTLS, default), `465` (implicit TLS) or `25`. |
| `SMTP_SECURE` | `1` for implicit TLS; otherwise STARTTLS is used when advertised. |
| `SMTP_USER` / `SMTP_PASS` | Login credentials or an app-specific password. |
| `EMAIL_FROM` | From header; defaults to `PAWBIT <CONTACT_EMAIL>`. |
| `CONTACT_EMAIL` | Reply-To and public contact; defaults to `erdalbirinci@gmail.com`. |

- If `EMAIL_MODE=smtp` is set without `SMTP_HOST`, `deliverEmail` logs `[email:smtp_unavailable]` instead of dropping the message silently. Verification and password-reset e-mails are transactional and carry the operator identity and legal links.
- The SMTP client is covered by local fake-server tests (3/3: AUTH LOGIN, envelope/subject/body, dot-stuffing, AUTH and RCPT rejection; `apps/server/tests/smtp.test.ts`). With real credentials, send one test message with `EMAIL_MODE=smtp SMTP_HOST=... SMTP_USER=... SMTP_PASS=... npm run verify:live -- --to=you@example.com` and check delivery. Live delivery through a real SMTP account was not exercised in this build — *to verify* with your provider.

### Data retention job

At startup and every 6 hours the server runs `runRetention` (`apps/server/src/retention.ts`): it deletes expired or revoked sessions and e-mail tokens, expired game sessions after one day, analytics events older than `RETENTION_ANALYTICS_DAYS` (default 180), read notifications older than `RETENTION_NOTIFICATIONS_DAYS` (default 365) and admin audit rows older than `RETENTION_AUDIT_DAYS` (default 730). Account deletion runs immediately on request and removes all user-owned rows.

## 9. Chrome extension packaging

```bash
npm run build:extension      # local build → apps/extension/dist (localhost API defaults)
# Chrome Web Store build: requires the production HTTPS origins
PAWBIT_STORE_API_ORIGIN=https://api.example.com PAWBIT_STORE_APP_ORIGIN=https://app.example.com \
  npm run package:extension:store   # writes apps/extension/release/pawbit-extension-<version>.zip
```

Load `apps/extension/dist` via `chrome://extensions` → Developer mode → Load unpacked for local development. The normal build defaults to the API at `http://localhost:8787`; users can change the server URL in options. The store command validates that `manifest.json` contains only the supplied production HTTPS host permission (no localhost, no wildcard), injects the default API/website origins at build time, rejects source maps/stray files and writes a pure-Node zip with a SHA-256. Screenshots (1280×800), the store listing/privacy form, a developer account and a live production-origin test remain manual steps (see `docs/CHROME_WEB_STORE_RELEASE.md`).

## 10. Scaling notes

- Scale up before scaling out: SQLite is a single writer. Rate-limit counters are stored in the SQLite `rate_limits` table and work across restarts/processes using the same database file, but do not share SQLite across Node instances. For multiple instances move to PostgreSQL (section 5), add the data adapter and keep rate limits in a shared database/Redis store. Set `TRUST_PROXY` correctly and keep proxy-level IP limits.
- The engine is CPU-cheap; canvas rendering runs on clients.
- Static web assets are served with `maxAge: 1h`; use a CDN or the reverse proxy cache for `assets/*` (hashed filenames).
- Analytics and audit tables grow monotonically; add a retention job in production.

## 11. Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| `Cannot find module 'node:sqlite'` | Node is older than 22.5. Upgrade Node. |
| API returns 404 on `/api/...` from the web app | Vite proxy only applies in `npm run dev`; in production serve the SPA from the API server or configure your proxy for `/api`. |
| Cookie not sent after login | Check `APP_URL` matches the browser origin exactly and you are on HTTPS when `NODE_ENV=production`. |
| 403 `csrf` on a cookie request | The web origin is not in `allowedOrigins` (`APP_URL`, `WEB_ORIGIN`, localhost/127.0.0.1:5173). |
| Extension requests fail with CORS | The extension normally needs no CORS (it holds host permissions). If a browser request is needed, add the exact extension origin to `EXTENSION_ORIGINS` (never a wildcard) and confirm the request is bearer-authenticated. |
| Chat returns `local-persona` | `AI_API_KEY` is empty or the provider failed (check `providerError` in development). |
| Checkout returns 503 | Set `STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID`. |
| No verification e-mail arrives | In `EMAIL_MODE=console` the link is only in the server log (never the body). For real delivery set `EMAIL_MODE=smtp` and the `SMTP_*` variables, run `npm run verify:live -- --to=you@example.com`, and check the `[email:smtp_error]` log line. |
| All users share one rate limit behind a reverse proxy | Set `TRUST_PROXY` to the exact proxy hop count (usually `1`). With `0`, `X-Forwarded-For` is ignored and clients share the proxy IP key. |
| Health monitor says FAIL | Run `npm run healthcheck -- http://127.0.0.1:8787/api/health`; it requires HTTP 200, valid JSON and `ok: true`. |
| E2E cannot launch a browser | On Windows Playwright uses installed Chrome; on Linux run `npx playwright install --with-deps chromium`. Run `npm run build` before `npm run test:e2e`. |
| Tests fail on ports or DB | Tests use an ephemeral port and a temp database. Run `npx vitest run` from the repo root. |

## 12. Free public demo: GitHub Pages + alwaysdata

The repository ships a static GitHub Pages workflow (`.github/workflows/pages.yml`) and a standalone API bundle for alwaysdata's free Node.js plan (1 GB persistent disk, 256 MB RAM, Node 24).

1. Deploy the web app: on GitHub, open **Settings → Pages** and keep **Source = GitHub Actions**. The workflow builds `apps/web` with `VITE_BASE=/PAWBIT/`, adds a `404.html` fallback for client routes and publishes it. Set the repository variable `VITE_API_BASE` (for example `https://<account>.alwaysdata.net`) under **Settings → Secrets and variables → Actions → Variables**; the next Pages build connects to it.
2. Build the standalone API: `npm run build:api:standalone` writes `apps/server/release/alwaysdata/` (`apps/server/dist/server.mjs` with express, zod and the engine bundled, plus `apps/server/migrations`).
3. On alwaysdata (account, SSH enabled under **Remote access → SSH**, API token under **Profile → API tokens**), upload that directory to `~/pawbit` and create `~/pawbit/data`.
4. Create a **Node.js** site (Web → Sites) with Node.js **24**, working directory `pawbit`, command `node /home/<account>/pawbit/apps/server/dist/server.mjs`, and the site environment:

```ini
NODE_ENV=production
HOST=::
DB_PATH=/home/<account>/pawbit/data/pawbit.db
APP_URL=https://<user>.github.io/PAWBIT
COOKIE_SAMESITE=none
EMAIL_MODE=console
```

alwaysdata provides `PORT` (and `IP`) automatically. `HOST=::` makes the server listen on the IPv6 interface alwaysdata requires.

- **Cross-site sessions:** GitHub Pages and alwaysdata are different sites, so the session cookie must be `SameSite=None; Secure` (`COOKIE_SAMESITE=none`). When `VITE_API_BASE` is set, the web app also asks login/register for a session token (`sessionTransport: "bearer"`), stores it in `localStorage` and sends it as `Authorization: Bearer`, so sign-in keeps working in browsers that block third-party cookies (for example Safari by default). Same-origin builds keep using only the HttpOnly cookie.
- **`APP_URL` with a path:** `APP_URL` may include `/PAWBIT`; e-mail and Stripe links use it as-is, while CORS and CSRF compare only its origin.
- **E-mail:** `EMAIL_MODE=console` sends no mail in production; unverified accounts can still sign in and play, and verification links are never logged. Configure SMTP for real delivery.
- **AI chat:** without `AI_API_KEY`, replies come from the built-in local persona engine.
- **Persistence:** the SQLite file lives on the alwaysdata account disk, so accounts, pets and chat history survive restarts. Back it up with `npm run backup` or copy `data/pawbit.db`.
- **Add to Chrome:** after login and adoption the web app shows an **Add to Chrome** button (adoption ceremony, dashboard and sidebar). The Pages workflow also builds the extension for the live API/Pages origins and publishes it as `/PAWBIT/pawbit-extension.zip`. Chrome only installs extensions directly from the Chrome Web Store, so until PAWBIT has a store listing the button opens a short guided install dialog (download, unzip, `chrome://extensions` → Load unpacked) and users sign in inside the extension with the same account. When the extension is published, set the repository variable `VITE_CHROME_WEB_STORE_URL` to the listing URL: the button then opens the store listing for one-click install.
