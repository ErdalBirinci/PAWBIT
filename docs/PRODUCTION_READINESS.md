# PAWBIT – Production Readiness Checklist

Date of this review: 2026-12-17. Update 2026-12-18: Chrome extension rows were re-checked after walking through the unpacked extension in Chrome 159. A later hardening pass on 2026-12-18 added database-backed rate limits with `TRUST_PROXY`, CI/Dependabot config, Playwright E2E + axe/mobile checks, SMTP client tests, embedded-Postgres schema/RLS tests, backup/health scripts, live-service verification tooling and store packaging (see `docs/STATUS.md`).
Status values: **Done** (implemented and checked by tests, build or direct inspection), **Partial** (implemented with a stated limit), **Requires credentials** (integration exists, cannot be verified without user-supplied keys), **Not verified** (code exists or is planned, but was not exercised in the target environment), **Not built**.

Verified runs on 2026-12-18 (`npx vitest run`, `npm run typecheck`, `npm run build`, `npm run test:e2e`, extension smoke, `npm audit`):

```text
✓ packages/engine/tests/engine.test.ts (33 tests)
✓ apps/server/tests/api.test.ts (45 tests)
✓ apps/server/tests/security.test.ts (14 tests)
✓ apps/server/tests/smtp.test.ts (3 tests)
✓ apps/server/tests/postgres-schema.test.ts (2 tests)
Test Files  5 passed (5)
Tests       97 passed (97)
Playwright E2E: 9/9 passed (Chrome 159, temp SQLite DB)
Extension smoke: 35/35 passed
npm audit: 0 vulnerabilities
```

> The checklist rows below were written during the initial 2026-12-17 review. Where a later check changed the status (typecheck/build, tests, accessibility, audit, SMTP, Postgres schema, rate limits), the row shows the updated status and evidence. Items that still need real credentials or manual action are listed in sections 8–9.

## 1. Functionality

| Item | Status | Evidence |
| --- | --- | --- |
| Shared configurable character engine, 12 companions | Done | `packages/engine/src/characters.ts`; engine test "has twelve unique companions…", "every character has unique sleep, palette, ability and personal achievement". |
| Real-time care simulation (9 stats, needs, decay) | Done | `simulation.ts`; engine tests for decay, sleep, care actions, medicine, play/train, warnings. |
| Offline progression by timestamps (24 h cap, floors, no death) | Done | Engine test "decays needs over time and caps offline progress at 24 hours", "is deterministic…". |
| Feeding with 45 foods, preferences, overfeeding penalty | Done | Engine tests + API test "feeds from real inventory, respects preferences and blocks unowned food". |
| 14 care actions wired through API | Done | `routes/pets.ts`; API tests covering water, brush, pet, hug, train, play, bathe, clean-room, reward, comfort, sleep/wake, medicine. |
| Time zones and day/night | Done | Engine tests "works across time zones…", "handles nocturnal schedules"; `CareContext` uses user timezone. |
| Egg hatching (20 s) and hatch endpoint | Done | Engine + API hatch tests. |
| Adoption flow, first pet free, 12 choices, slots | Done (API) | `GET /adoption/options`, `POST /pets/adopt`; API tests for options, first adoption, slot refusal; web adoption UI — *Not verified*. |
| Ten playable mini-games | Partial | Server sessions/caps/rewards verified by API tests; all 10 game modules exist in `apps/web/src/games/impl/` at review time; gameplay was not manually played and scored for QA, and the arcade page was not verified. |
| Evolution with branches, history, gallery | Done (engine/API) | Engine tests for six stages, thresholds, branch selection; `GET /pets/:id/evolution`, `GET /evolution/gallery`. |
| Quests (7 daily), achievements (22), claim once | Done | API tests for quest progress/claim/double claim and achievements count/unlock. |
| Economy: wallets, ledger, shop, inventory, buy | Done | API tests for purchase, insufficient funds, unknown item, bad quantity. |
| Habitat and clothing customisation (ownership, slots, layers) | Done (API) | API tests for habitat and equipment ownership errors; renderer layers in `packages/engine/src/art/render.ts`; visual QA — *Not verified*. |
| Diary from real events | Done | Engine test and API test asserting real game event text and absence of invented events. |
| AI chat with persona, memory, moderation, limits | Done (local persona) / Requires credentials (external provider) | API tests for local persona, distinct replies, memories, moderation, opt-out, daily limit, premium limit; external provider not called without key. |
| Voice interaction (browser speech APIs) | Partial / Not verified | Server stores voice settings (API test). Web/extension speech features were under construction — *Not verified*. |
| Notification list, read, read-all | Done (API) | `app.ts`; notifications created by adoption, achievements, billing, social events. UI — *Not verified*. |
| Social: friends, requests, visits, gifts, feed, reactions, reports, privacy | Done (API) | 7 API tests covering search, requests, accept/decline, visits (friends-only, rate-limited), gifts (transactional, recipient-only claim), feed visibility, reactions, reports, discoverability. |
| Membership entitlements free/premium | Done | API tests for entitlements, pet slot change, third pet on premium, fourth blocked. |
| Admin panel API (overview, users, catalogue, settings, reports, audit, subscriptions) | Done | API test "lets admins manage users, settings, reports and audit their actions" plus non-admin 403. |
| Web landing page, auth screens, dashboard, game screens | Not verified | `apps/web` was under active construction at review time; see `docs/STATUS.md` and run `npm run build:web`. |
| Chrome extension (popup, side panel, worker, overlay) | Done (local Chrome) | Loaded unpacked in Chrome 159 and walked through on 2026-12-18: popup, real side panel, options, opt-in overlay with permission prompt, exclusions, notifications and Chrome restart persistence. Store submission not done. See `docs/STATUS.md`. |

## 2. Security

| Item | Status | Evidence |
| --- | --- | --- |
| Password hashing (scrypt, per-user salt, timing-safe compare) | Done | `http.ts`; API test checks stored hash is not plaintext and starts with `scrypt$`. |
| Session tokens hashed at rest, HttpOnly SameSite=Lax cookie, Secure in production | Done | `http.ts`, `setSessionCookie` in `routes/auth.ts`; API test checks `HttpOnly` and session invalidation. |
| Bearer tokens for extension | Done | `attachSession`; CSRF test confirms bearer writes pass without Origin. |
| CSRF guard for cookie writes | Done | API test: no Origin → 403, evil Origin → 403, allowed Origin → 200. |
| Rate limiting (auth, general, chat, games, visits) | Done (database-backed) | `RateLimiter` stores fixed-window counters in the SQLite `rate_limits` table (survives restarts, shared by processes using the same DB file); `security.test.ts` covers shared counters across two database connections and `TRUST_PROXY` handling (0 ignores X-Forwarded-For, 1 uses forwarded client IP). Multi-instance Postgres still needs a shared limiter via the data adapter. |
| Input validation with zod, body size limit 256 kB | Done | `validate.ts`; API tests for weak password, invalid e-mail, bad scores, bad quantity. |
| Ownership / authorization checks | Done | API tests: cross-user pet read/act/chat, game session theft, gift theft, friend request response by third party, admin route as non-admin. |
| Economy integrity (server-side prices, ledger, no negative balance) | Done | `domain.ts` `addCurrency`; API tests for purchases and insufficient funds. |
| Game anti-cheat (cap, integer, min duration, single use, expiry, daily cap) | Done | `routes/games.ts`; API tests for too-fast, over-cap, replay 409. |
| AI safety (server keys, moderation, sanitisation, no state mutation) | Done (rules) | Engine tests; API tests for moderation and unchanged stats after chat. External model behaviour — *Requires credentials*. |
| Security headers, CSP, CORS allow-list | Done | `app.ts`: Content-Security-Policy, HSTS in production, COOP, Permissions-Policy, no-store on `/api`; API test checks the headers. |
| Stripe webhook signature verification | Done | API test "rejects invalid Stripe webhook signatures"; live Stripe — *Requires credentials*. |
| Audit log for admin actions | Done | API test asserts `settings_update` and `user_update` audit rows. |
| Dependency audit (`npm audit`) | Done | `npm audit` on 2026-12-18: 0 vulnerabilities (340 dependencies). CI workflow runs `npm audit --audit-level=low`; Dependabot config added for npm and GitHub Actions (first remote CI run pending push). |

## 3. Privacy / GDPR

| Item | Status | Evidence |
| --- | --- | --- |
| Data export | Done | API test for `/api/auth/account/export`. |
| Account deletion with password confirmation and cascade | Done | API test (wrong password 400, correct 200, login fails afterwards). |
| Analytics opt-in setting and allow-listed events only | Done | `app.ts` allow-list; `analytics_opt_in` in settings. |
| Discoverability privacy switch | Done | API test "respects discoverability privacy settings". |
| No e-mail exposure in social search | Done | API test asserts search payload contains no e-mail. |
| Session/device list and revocation | Done | API test for devices list, self-revoke refused, other revoked. |
| Minimal extension permissions, no page-content collection | Done (local Chrome) | Manifest declares storage, sidePanel, notifications, alarms, activeTab, scripting, localhost host permission + optional host permissions. The overlay runs in a closed shadow root and reads only the hostname; the content script is injected only after the user enables the companion and grants site access (checked in Chrome 159 on 2026-12-18). |
| No third-party trackers | Done | No third-party scripts in code; analytics is first-party. |
| Privacy policy, terms, cookies, accessibility and contact pages | Done | `/privacy`, `/terms`, `/cookies`, `/accessibility`, `/contact` in `apps/web/src/pages/Info.tsx`; cover GDPR/UK GDPR, ePrivacy, DSA, AI Act transparency, COPPA/AADC, CCPA/CPRA and other US state laws, PIPEDA, LGPD, APP, APPI, PIPA, POPIA, DPDP, PIPL, KVKK and FADP. Operator and contact e-mail: erdalbirinci@gmail.com. |
| Consent, age gate and guardian consent | Done | Registration requires Terms + Privacy acceptance and an age group; under-13 blocked, 13–15 needs guardian consent; versions and timestamps stored (migration 0002); API tests cover all cases. Minors start private with AI, analytics and product e-mails off. |
| Analytics and product e-mail opt-in | Done | Defaults changed to 0 (old rows reset by migration 0002); `trackAnalytics` and the web client send nothing without opt-in; API test covers opt-in, withdrawal and deletion. |
| Retention job | Done | `apps/server/src/retention.ts` runs at startup and every 6 hours; test covers old analytics and expired sessions; documented in Privacy Policy and DEPLOYMENT.md. |
| Self-hosted fonts / no third-party CDN | Done | `@fontsource` packages bundled by Vite; Google Fonts links removed from `index.html`; CSP allows only self-origin scripts, styles and fonts. |

## 4. Performance and accessibility

| Item | Status | Evidence |
| --- | --- | --- |
| Lightweight engine and canvas rendering | Partial / Not verified | Throttled ~18 fps pet canvas, static under `prefers-reduced-motion`; no measured performance profile collected. |
| Lazy-loaded games | Not verified | Check `React.lazy` in the games registry and bundle output. |
| Reduced-motion support | Done (CSS) | `styles.css` disables animations under `prefers-reduced-motion` and `[data-reduced-motion]`. |
| Keyboard navigation and screen-reader labels | Partial / Not verified | Forms use labels, tabs/dialog/toggles have ARIA roles, canvas pets have `role="img"` labels; no screen-reader audit was run. |
| Colour contrast | Not verified | Design tokens chosen for contrast; no automated contrast audit run. |
| Responsive layouts | Not verified | CSS is responsive by construction; not checked on every viewport. |
| Bundle size and load time | Not verified | Check `npm run build:web` output. |

## 5. Chrome extension

| Item | Status |
| --- | --- |
| MV3 manifest with popup, side panel, service worker, options page | Done — loads unpacked in Chrome 159 with no manifest or runtime errors |
| Popup, side panel, content-script companion, service worker | Done — walked through in Chrome 159 on 2026-12-18: popup, real side panel, options, overlay on live pages, service worker smoke script 35/35 |
| Permissions minimal and explained | Done — manifest reviewed, options page permission table, justifications in CHROME_WEB_STORE_RELEASE.md; site access prompt shown only when the companion is enabled |
| Real Chrome install, restart persistence, notifications, exclusion list | Done — Chrome restart kept token, pet cache, overlay settings and exclusions; achievement, event, reminder and startup-greeting notifications created and deduplicated; excluded hosts got no content script. Follow-up pass: friend/gift social notification toast shown, Tab/Enter-only overlay pass works, disabling the extension removes the overlay from open tabs. Reminder toast click handler confirmed via Chrome's own activation command line (`--notification-launch-id`) in the unpacked test profile: `chrome.notifications.onClicked` fired, the notification was cleared and `/dashboard` opened (redirected to `/login` without a website session); a real mouse click on a toast was not delivered by automation and toast clicks from a separate `--user-data-dir` profile go to the default-profile Chrome |
| Store package zip, screenshots, listing | Partial — `npm run package:extension:store` was tested with a dummy HTTPS origin (zip validated and deleted); the real production-origin zip, 1280×800 screenshots, store listing/privacy form and submission still need manual action |

## 6. Testing

| Suite | Status | Evidence |
| --- | --- | --- |
| Engine unit tests (33) | Done | `npx vitest run` — pass. |
| Server API integration tests (45) | Done | `npx vitest run` — pass (real HTTP, temp DB). |
| Security, SMTP client and PostgreSQL schema/RLS tests (14 + 3 + 2) | Done | `npx vitest run` — pass; SMTP uses a local fake server, PostgreSQL/RLS runs on embedded PGlite, no real credentials. |
| Type checking (all workspaces) | Done | `npm run typecheck` passes for engine, extension, server and web. |
| Web/extension build | Done | `npm run build` passes (Vite web, esbuild server, esbuild extension). |
| Browser end-to-end tests (Playwright) | Partial | 9/9 critical-flow tests pass in Chrome 159 (landing, register→verify→adopt→water, logout/login, dev premium switch, profile save + export download, keyboard login) plus axe checks on 5 pages and 375/768 px overflow checks; touch/screen-reader/multi-browser and all mini-games are not automated. |
| Chrome extension integration tests | Partial | 35/35 service-worker smoke checks plus manual Chrome 159 walkthrough; no automated GUI test. |
| Visual QA of every screen | Partial | Automated axe (no serious/critical or colour-contrast violations on 5 tested pages) and mobile overflow checks pass; manual visual review on small screens/themes is not done. |

## 7. Operations

| Item | Status |
| --- | --- |
| `.env.example` with every variable | Done |
| SQLite migrations + auto-migrate | Done (used by API tests) |
| Postgres + RLS migration | Migrations `0001_init.sql`–`0003_rate_limits.sql` executed and RLS tested in embedded PostgreSQL (PGlite): all application tables have RLS enabled, owner-only access and server-only write denial verified. **Not executed** against a live PostgreSQL/Supabase server; no Node PostgreSQL data adapter yet. |
| Production build scripts (web, server, extension) | Done — `npm run build` passes; store packaging script added (`npm run package:extension:store`) |
| Health endpoint | Done (`/api/health` returns only `{ ok, name, version, time }`; exercised by API test and `scripts/healthcheck.mjs`) |
| Deployment guide, store release guide, security guide | Done (includes TRUST_PROXY, backup schedule, health monitoring, live verify commands and store packaging) |
| E-mail delivery (SMTP) | Implemented (`apps/server/src/email.ts`, STARTTLS/implicit TLS + AUTH LOGIN) and protocol-tested against a local fake server (3/3); console mode is the default; live delivery needs real SMTP credentials and `npm run verify:live -- --to=...` — *to verify* |
| Backups, TLS, CSP, log retention | `scripts/backup-db.mjs` (VACUUM INTO + integrity check + retention) and `scripts/healthcheck.mjs` added and tested on temp data; scheduling, off-host copies, TLS and log retention remain operator responsibilities — documented in DEPLOYMENT.md |

## 8. Explicitly requiring user credentials or manual action

- **Stripe:** `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`; live checkout/portal/webhook end-to-end test.
- **AI provider:** `AI_API_KEY`, optional `AI_BASE_URL`, `AI_MODEL`; verify real provider responses, latency, moderation and fallback.
- **E-mail (SMTP):** transport and local protocol tests exist; provide `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` and run `npm run verify:live -- --to=you@example.com` for a real delivery.
- **Stripe:** provide test keys and run `npm run verify:live`, then execute checkout, portal and webhook forwarding end to end (local signature verification and idempotency are tested).
- **AI provider:** provide `AI_API_KEY`, run `npm run verify:live` and confirm real replies and fallback labels.
- **Chrome Web Store developer account:** production API/website origins for `package:extension:store`, 1280×800 screenshots, listing, privacy form, registration fee and review.
- **Production host:** HTTPS domain, `APP_URL`, `TRUST_PROXY`, persistent DB volume, scheduled backups and uptime/error alerting.
- **PostgreSQL/Supabase project (only if multi-instance):** apply all migrations on staging, then write the Node data adapter (including rate-limit storage).

## 9. Explicitly not verified

- Clicking a Windows notification toast with the real mouse in the normal Chrome profile (the click handler itself fired and opened `/dashboard` when driven through Chrome's own toast activation command line in the test profile) and Chrome Web Store submission and review.
- Live Stripe checkout, customer portal and webhook events.
- Any external AI provider call.
- Real e-mail delivery.
- Running the server against PostgreSQL (only the schema/RLS was validated in PGlite; no data adapter exists).
- Manual visual/interaction QA of every page and mini-game on desktop, touch devices and every browser; the automated axe, mobile-overflow and keyboard checks cover 5 pages and critical flows only.
- Full screen-reader pass; performance profiling; container image scanning and real CI execution on GitHub (workflow and Dependabot are configured locally, not yet pushed/run).

## 10. Known gaps / limitations

- Long-form content is localised for core UI only (nav, hero, auth, common controls in 6 languages); most in-app panels remain English.
- No real-time multiplayer mini-games; social interactions are asynchronous.
- No direct messages or user blocking; safety relies on friends-only interactions, discoverability settings and reports.
- Admin panel manages users (role, disable, tier), catalogue (read-only), settings, reports, audit log and subscriptions; it does not provide full CRUD for characters, foods, items, quests or events — those remain code/engine configuration files.
- Rate limiting uses the SQLite `rate_limits` table (per database, not a distributed limiter); a multi-instance Postgres deployment needs a shared limiter through the data adapter. `TRUST_PROXY` must match the real proxy hop count.
- AI memory extraction covers simple self-statements (name, likes, dislikes, dates); it is not a general fact extractor.
- No death mechanic by design; pets recover to floors.
