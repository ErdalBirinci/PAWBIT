# PAWBIT

**A little friend. A whole new world.**
_12 companions. Infinite personalities. One browser full of life._

Live web preview: https://erdalbirinci.github.io/PAWBIT/ — the static front end on GitHub Pages, connected to the demo API at https://pawbit.alwaysdata.net. Accounts, pets and AI chat (local persona fallback) work on the live preview. Set the repository variable `VITE_API_BASE` to connect the Pages build to another API origin (`docs/DEPLOYMENT.md`).

PAWBIT is a living virtual pet universe for the browser: twelve original pixel-art companions with distinct personalities, a real Tamagotchi-style care simulation that keeps running while the browser is closed, ten playable mini-games, evolution with branches, AI conversations with reviewable long-term memory, a customisable habitat, a social layer, a free/premium membership architecture, a React web app and a Manifest V3 Chrome extension.

> Honest status: the engine, API server, web app, admin panel and Chrome extension build are complete. Automated checks pass on 2026-12-18 (typecheck, 97 Vitest tests, production builds, 9 Playwright E2E tests with axe accessibility and mobile-overflow checks, extension smoke 35/35, `npm audit` 0). A pixel-warm visual refresh now covers the web app and extension, with desktop visual passes and a store-asset generator. Six-language support (English, Finnish, Turkish, German, French, Spanish) now covers the web UI, engine catalogue and game text, extension UI, server messages, transactional emails and notifications; binding legal body text (privacy, terms, cookies) stays in English with a translated notice. The extension was walked through in Chrome 159, and Supabase migrations/RLS pass embedded-PostgreSQL tests. Still unverified or needing credentials/accounts you supply: live SMTP delivery, live Stripe checkout, real AI provider calls, a live Postgres/Supabase server, and Chrome Web Store submission; without them the app shows clearly labelled unavailable states or labelled fallbacks. See [`docs/STATUS.md`](docs/STATUS.md) for exactly what is verified, what is partial and what is not built.

## Features

**Game engine (`packages/engine`)**
- One data-driven character engine for **12 companions**: Fixo (fox), Mochi (cat), Drako (dragon), Bambu (panda), Pingu (penguin), Nibbles (rabbit), Rexy (dinosaur), Bloop (axolotl), Hoot (owl, nocturnal), Piko (hedgehog), Lumi (unicorn), Byte (robot). Each has its own palette, sprite, modifiers, sleep window, food preferences, favourite games, special ability, three evolution branches, personal achievement and AI persona.
- **9 care stats** (hunger/fullness, happiness, energy, health, hygiene, thirst, friendship, intelligence, discipline) plus XP, level, care score and affinity counters.
- **14 care actions**: feed, water, bathe, brush, clean room, medicine, sleep, wake, pet, hug, play, train, reward, comfort.
- **Timestamp-based simulation**: offline catch-up (capped, with stat floors — pets never die), time-zone-aware day/night and sleep, sickness and recovery, perfect-care days.
- **6 evolution stages** (egg → baby → child → teen → adult → legendary) with 3 branches per character chosen by affinity, evolution history and gallery.
- **45 foods** in 8 categories with individual nutrition and character preferences; **60 shop items** (18 furniture, 4 toys, 9 wallpapers, 5 floorings, 17 wearable clothing pieces rendered on the sprite, 2 medicines, 4 collectibles, 1 pet-slot token).
- **10 mini-games** with server-side score caps and rewards; **7 daily quests**; **10 global + 12 character achievements**; **6 seasonal events**.
- **Original art pipeline**: hand-authored 32×32 pixel sprites with tinted outlines, soft shading and glint eyes, procedural eggs/flair/clothing overlays and 89 procedural 32×32 pixel icons with tinted outlines drawn on canvas — no third-party artwork or emoji. Contact sheets: `docs/assets/pets-contact-sheet.png`, `docs/assets/icons-contact-sheet.png`.
- **Privacy, safety and compliance built in**: explicit Terms + Privacy + age-group consent at sign-up (under-13 blocked; 13–15 need guardian consent; versions stored), opt-in analytics and product e-mail (default off), data export and hard account deletion, retention job (analytics 180 days), SMTP e-mail transport, strict Content-Security-Policy and security headers, self-hosted fonts (no third-party CDN), minors' private defaults and a DSA notice-and-action route. Legal pages: `/privacy`, `/terms`, `/cookies`, `/accessibility`, `/contact` (operator contact erdalbirinci@gmail.com).

**Server (`apps/server`)**
- Express 4 + zod + SQLite (`node:sqlite`, no native build). About 30 tables with migrations.
- Real accounts: register, login, logout, e-mail verification, password reset, session/device list and revocation, profile, settings, data export, account deletion.
- Server-authoritative pets, economy, quests, achievements, game sessions (single-use, min duration, score caps, daily limits), shop, habitat, equipment, diary, evolution.
- AI chat with personality prompt, memory extraction/retrieval, moderation, output sanitisation, daily quotas, and a deterministic local persona fallback when no provider key is set.
- Social: friend search and requests, friends-only habitat visits (rate-limited), transactional gifts, postcards/feed, reactions, reports, discoverability privacy.
- Membership: free vs premium entitlements derived server-side; Stripe Checkout/Portal/webhook interface; dev-only tier switch outside production.
- Admin API with role checks and audit log; privacy-conscious allow-listed analytics; GDPR export/delete.

**Clients**
- `apps/web`: React 19 + Vite 7 + Tailwind CSS v4 web app — landing page, auth, adoption ceremony, dashboard, pet play, care, arcade, shops, inventory, quests/achievements, sticker album (`/album`), postcard studio, chat, diary, habitat, social, membership, settings, admin; dark and light themes; full interface, engine catalogue, game text and help/about content localised in English, Finnish, Turkish, German, French and Spanish (binding legal body text stays English with a translated notice). Language selectors are available in the public header, app header/sidebar, mobile menus and Settings.
- `apps/extension`: Chrome Manifest V3 extension — toolbar popup, side panel, service worker (alarms, notifications, sync) and an opt-in floating companion content script with per-site exclusions, size/opacity/animation controls; popup, side panel, options, floating companion and background notifications localised in the same 6 languages, with language selectors in Options and the side panel Settings tab.
- **Six-language localisation:** shared engine dictionaries and locale-aware collections localise companions, foods, games, items, quests, achievements, events, diary entries, offline persona replies and stage labels. Server HTTP errors/success messages, validation errors, transactional emails and stored notifications follow the request/user locale (`X-Pawbit-Locale` / `Accept-Language` / profile locale), with English as the unchanged default. Binding legal body text (privacy, terms, cookies) remains English; its headings, intro and notice are translated.

**Pixel-warm visual refresh (2026-12-18)**
- Shared original pixel icon set (`packages/engine/src/art/uiGlyphs.ts`) used by web and extension, with pixel borders, hard shadows, segmented stat bars and seasonal day/night rooms.
- Interactive landing hero scene (choose Fixo, Mochi or Lumi; water, feed or play; day/night toggle; care bond) and an adoption nursery scene with a 3-step progress flow and an in-room "First moments" tour.
- Care feedback particles and floating gain chips, a `/album` sticker book (companions, growth stages, achievements, room/outfit collectibles and arcade badges) and a postcard studio on Friends (live preview, seasonal frame, 1200×800 PNG download, share to feed).
- Refreshed extension popup, side panel, options and overlay styling: large companion room, quick-care buttons, bottom tab bar, pixel icons and care bursts.
- Store visual asset generator: `npm run store:assets` writes five 1280×800 slides plus 440×280 and 1400×560 promo tiles to `apps/extension/release/store/`; the default slides are branded promo frames, not raw extension captures (use `--capture` with real screenshots before store submission).

## Tech stack

| Layer | Technology |
| --- | --- |
| Language | TypeScript (strict) |
| Engine | Pure TypeScript, canvas 2D pixel renderer |
| Backend | Node ≥ 22.5, Express 4, zod, `node:sqlite`, esbuild bundle |
| Web | React 19, Vite 7, Tailwind CSS v4, React Router, lucide-react |
| Extension | Manifest V3, React 19, esbuild, Chrome storage/sidePanel/notifications/alarms/scripting |
| Tests | Vitest |
| Payments | Stripe (optional, via REST + webhook) |
| AI | OpenAI-compatible provider (optional) with local persona fallback |

## Monorepo layout

```text
packages/engine        @pawbit/engine   shared simulation, characters, art, AI persona, quests/events
apps/server            @pawbit/server   REST API, SQLite, auth, economy, social, admin
apps/web               @pawbit/web      React web app (Vite)
apps/extension         @pawbit/extension Chrome MV3 extension
supabase/migrations    PostgreSQL + RLS schema for managed hosting (not used by the Node runtime yet)
docs/                  research report, architecture, security/privacy, deployment, store release, readiness, status
```

## Quick start

Requirements: **Node.js 22.5+** (24 recommended) and npm.

```bash
npm install

# load environment variables (the server reads process.env; no dotenv dependency)
cp .env.example .env
set -a; . ./.env; set +a           # bash / Git Bash

# start API (http://127.0.0.1:8787) and web app (http://127.0.0.1:5173)
npm run dev
```

1. Open http://127.0.0.1:5173 and register.
2. In development the verification link is printed in the server console (and returned as a dev link in the UI/API).
3. Set `ADMIN_EMAIL` before registering that e-mail; the account becomes admin after the e-mail address is verified.
4. The first pet is free; all twelve companions are selectable.

Build everything for production:

```bash
npm run build      # web → apps/web/dist, server → apps/server/dist, extension → apps/extension/dist

# production-lite: one Node process serves the API and the built web app
NODE_ENV=production PORT=8787 HOST=127.0.0.1 DB_PATH=./data/pawbit.db APP_URL=https://your.domain npm start
```

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for TLS, backups and all environment variables.

Load the extension: `chrome://extensions` → Developer mode → **Load unpacked** → `apps/extension/dist`.

## Environment variables

Copy `.env.example` to `.env`. Key variables (full comments in the file):

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` enables `Secure` cookies, hides dev links and disables the dev billing switch by default. |
| `PORT` / `HOST` | `8787` / `127.0.0.1` | API listener. |
| `DB_PATH` | `./data/pawbit.db` (repo `data/pawbit.db`) | SQLite database file. |
| `APP_URL` | `http://127.0.0.1:5173` | Public web origin for CORS, e-mail links and Stripe redirects. |
| `WEB_ORIGIN` | — | Optional extra allowed CORS origin. |
| `SESSION_DAYS` | `30` | Session lifetime in days. |
| `TRUST_PROXY` | `0` | Number of trusted reverse-proxy hops (0–10) used to read `X-Forwarded-For` for per-IP rate limits. Set `1` behind one proxy; keep `0` for direct connections. |
| `EMAIL_MODE`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | `console` / empty | `console` sends nothing and redacts bodies in logs; `smtp` sends transactional mail through the built-in SMTP client (STARTTLS or implicit TLS, AUTH LOGIN). |
| `CONTACT_EMAIL` | `erdalbirinci@gmail.com` | Public contact shown on legal pages, in e-mails and in the extension. |
| `RETENTION_ANALYTICS_DAYS`, `RETENTION_NOTIFICATIONS_DAYS`, `RETENTION_AUDIT_DAYS` | `180`, `365`, `730` | Data-retention schedule enforced by the cleanup job. |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_TIMEOUT_MS` | empty / OpenAI URL / `gpt-4o-mini` / `12000` | Optional OpenAI-compatible chat provider. Without a key the local persona engine is used. |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | empty | Optional Premium billing. Without keys checkout/portal return 503 `stripe_not_configured`. |
| `VITE_STRIPE_PAYMENT_LINK` (web build) | built-in Stripe Payment Link | Hosted Stripe Payment Link used by the Membership upgrade button when the server has no Stripe keys. Override it to change the link. |
| `PAWBIT_DEV_BILLING`, `PAWBIT_DEV_LINKS` | off | Explicit opt-ins for local testing: dev tier switch and dev verification/reset links in API responses. Always off in production. |
| `EXTENSION_ORIGINS` | empty | Comma-separated exact `chrome-extension://<id>` origins trusted for CORS/CSRF (never a wildcard). |
| `PAWBIT_GROWTH_SPEED` | `1` | Aging/evolution multiplier. |
| `ADMIN_EMAIL` | empty | E-mail promoted to the `admin` role after it is verified. |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | API + web in watch mode. |
| `npm run dev:server` / `npm run dev:web` | One side only. |
| `npm run build` | Build web, server, extension. |
| `npm run build:web` / `build:server` / `build:extension` | Build one workspace. |
| `npm run typecheck` | TypeScript check in all workspaces. |
| `npm test` | Vitest: engine, API, security, SMTP client and PostgreSQL schema/RLS tests (97 tests). |
| `npm run test:e2e` | Playwright critical flows, axe accessibility, 375/768 px overflow checks (run `npm run build` first). |
| `npm run backup` | Consistent SQLite online backup with integrity check and retention (`DB_PATH`, `BACKUP_DIR`, `BACKUP_KEEP`). |
| `npm run healthcheck` | Probe `/api/health` (`PAWBIT_HEALTH_URL`) for uptime monitors/cron. |
| `npm run verify:live` | Optional live checks for configured SMTP (`-- --to=...`), Stripe and AI services; prints PASS/SKIP/FAIL without secrets. |
| `npm run package:extension:store` | Build Chrome Web Store zip with `PAWBIT_STORE_API_ORIGIN=https://api.example.com`. |
| `npm run store:assets` | Generate store visual assets (5×1280×800 slides, 440×280 and 1400×560 promo tiles) into `apps/extension/release/store/`; see [`docs/CHROME_WEB_STORE_RELEASE.md`](docs/CHROME_WEB_STORE_RELEASE.md) for `--capture`.
| `npm run db:migrate` | Apply SQL migrations to `DB_PATH`. |
| `npm start` | Start the API server. |
| `npm run icons` | Generate extension icons (see `apps/extension/scripts/gen-icons.mjs` and `docs/STATUS.md`). |

## Testing

```bash
npx vitest run
```

- `packages/engine/tests/engine.test.ts` — 33 tests: catalogue integrity (12 companions, foods, games, references), egg creation and hatching, feeding and preferences, overfeeding, offline decay with 24 h cap, determinism, sleep and energy recovery, nocturnal schedules, time zones, care actions, medicine, play/train, warnings, game rewards and abilities, level curve, six-stage evolution and branches, AI prompt building, distinct character voices, state-grounded replies, moderation, output sanitising, memory extraction/retrieval, intent detection, seasonal events, diary composition, entitlements and data-driven character uniqueness.
- `apps/server/tests/api.test.ts` — 45 tests against a real HTTP server with a temporary SQLite database: health and catalogue, 401s, registration/login/logout, validation, e-mail verification, password reset and session revocation, CSRF guard, devices, admin role, adoption, hatching, feeding/inventory/preferences, quests and claims, care actions, sleep-blocking, medicine, game sessions (single completion, anti-cheat, rewards), shop and overspending, habitat/equipment ownership, diary from real events, AI chat (local persona, memory store/retrieve/delete, moderation, opt-out, daily limits, premium limit), voice settings, cross-user isolation, social (search, requests, visits, gifts, feed, reactions, reports, privacy), billing entitlements and dev switch, invalid webhook signatures, admin operations with audit log, data export and account deletion.
- `apps/server/tests/security.test.ts` — 14 tests: extension-origin allow-list/CORS/CSRF, admin bootstrap after verification, token-log redaction, password/body hardening, Secure cookies/HSTS, throttling, logout revocation, webhook idempotency/account-deletion scrub, shared database rate-limit counters and `TRUST_PROXY` handling.
- `apps/server/tests/smtp.test.ts` — 3 tests against a local fake SMTP server (AUTH LOGIN, envelope, dot-stuffing, rejection errors).
- `apps/server/tests/postgres-schema.test.ts` — 2 tests against embedded PostgreSQL (PGlite): all Supabase migrations apply, RLS is enabled on every application table, owner-only access and default-deny writes hold.

Also: `npm run test:e2e` (9/9 Playwright critical flows in Chrome/Chromium + axe checks on 5 pages + 375/768 px overflow checks), the extension service-worker smoke test (35/35) and `npm audit` 0 vulnerabilities. Observed on 2026-12-18 after the fresh-eyes simplification pass: typecheck and build passed, **5 test files / 97 tests passed**, and the focused E2E subset (public-page axe, 375/768 px overflow, landing load, register → verify → adopt → water) passed 4/4. After the six-language pass: typecheck, build and 97/97 Vitest tests passed; full Playwright E2E passed 9/9; extension service-worker smoke passed 35/35; a headless Chrome/Chromium check switched language through the real selectors in all 6 locales and confirmed translated public landing, auth, 7 authenticated pages (dashboard, adopt, shop, arcade, settings, album, quests) including engine content, localized API errors, localized transactional email subjects and localized notifications, plus extension options, popup and side panel language changes with `html lang` updates and no page errors.

**Visual verification (2026-12-18)** — A desktop visual pass in headless Chrome checked 11 web captures (landing at 1280 px and 375 px, care reaction, adopt steps 2–3, first-moments onboarding, room feedback, room, sticker album, postcard studio and the downloaded postcard) with no page errors; the downloaded postcard PNG was 1200×800 (234,511 bytes). A real unpacked-extension pass in headless Chromium with a temporary API checked the popup (egg and hatched baby), water-care feedback, side panel Home/Chat/Bag/Quests/Settings and options page with no page errors. The latest pass did not re-check the floating page overlay; manual checks on small screens, touch, light/dark themes and screen readers remain.

## Development notes

- **Membership testing:** set `PAWBIT_DEV_BILLING=1` for local testing, then call `POST /api/billing/dev-set-tier {"tier":"premium"}` (or use the membership page switch). The switch returns 403 in production even if the variable is set.
- **AI:** without `AI_API_KEY`, replies come from the deterministic local persona engine and are labelled `local-persona`; `aiConfigured` is `false` in `/api/auth/me` (the public `/api/health` intentionally exposes no configuration details).
- **Stripe:** without keys, checkout and portal return 503 `stripe_not_configured`; the UI shows an unavailable notice instead of pretending to pay.
- **Screenshots/dev tools:** `npx tsx scripts/contact-sheet.ts` renders `docs/assets/pets-contact-sheet.png` with all companions, egg and accessories.
- **Extension API URL:** defaults to the local API. Set your server URL in the extension settings for other deployments.

## Documentation

- [docs/GITHUB_RESEARCH_REPORT.md](docs/GITHUB_RESEARCH_REPORT.md) — research on 11 open-source virtual-pet projects, licenses and reuse decisions.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system design, data model, API surface, art pipeline, AI and payments.
- [docs/SECURITY_PRIVACY.md](docs/SECURITY_PRIVACY.md) — auth, CSRF, rate limits, economy integrity, AI safety, GDPR controls, limitations.
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — local, production-lite, Postgres/Supabase, Stripe, AI provider and troubleshooting.
- [docs/CHROME_WEB_STORE_RELEASE.md](docs/CHROME_WEB_STORE_RELEASE.md) — packaging, listing copy, permission justifications and smoke tests.
- [docs/PRODUCTION_READINESS.md](docs/PRODUCTION_READINESS.md) — status checklist with evidence.
- [docs/STATUS.md](docs/STATUS.md) — milestone status, known gaps, next steps.

## What is not included / requires credentials

| Item | State |
| --- | --- |
| External AI provider | Integration implemented; needs `AI_API_KEY`. Local persona fallback works without it. |
| Stripe payments | Checkout/portal/webhook implemented; needs Stripe keys and price id. Not tested with live Stripe. |
| E-mail delivery | SMTP transport is implemented and protocol-tested against a local fake server; live delivery needs provider credentials (`npm run verify:live -- --to=you@example.com`). Console mode is the default. |
| PostgreSQL runtime | Schema + RLS migrations are validated in embedded PostgreSQL (PGlite) tests; the Node server runtime uses SQLite and needs a data adapter for Postgres. |
| Real-time multiplayer mini-games | Not built. Social features are asynchronous (visits, gifts, feed). |
| Public chat / DMs / blocking | Not built by design; social is friends-only with reports. |
| Localization | Web UI, help/about, engine catalogue and game text, extension UI, server messages, emails and notifications are in 6 languages (en, fi, tr, de, fr, es). Binding legal body text (privacy, terms, cookies) remains English with a translated notice pending legal review. Automated 6-language UI checks passed; a manual visual/typographic review in every language was not done. |
| Chrome Web Store submission | The extension was walked through in Chrome 159; store packaging (`npm run package:extension:store`) and visual assets (`npm run store:assets`, five 1280×800 slides + two promo tiles) are scripted and were verified. The default slides are promo frames, not raw captures; the real production-origin zip, real screenshot captures with `--capture`, listing and submission are still manual. |

## License and attribution

PAWBIT source code and artwork are original to this project. No code, art, audio or data from the researched open-source repositories was copied. See `docs/GITHUB_RESEARCH_REPORT.md` for each repository's license and reuse decision; repositories without a license were not reused.
