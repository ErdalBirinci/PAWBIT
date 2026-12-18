# PAWBIT – Security and Privacy

This document describes the controls that exist in the code, the assumptions they rely on, and the known limitations. It is not a certification. Items marked *to verify* need a check in a real deployment.

## 1. Threat model (summary)

| Threat | Primary controls |
| --- | --- |
| Credential theft via database leak | scrypt password hashes with per-user salt; session tokens stored only as SHA-256 hashes; reset tokens hashed, single-use, expiring. |
| Session hijacking / fixation | Server-generated random tokens (32 bytes) on login/register; `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production; logout and password reset revoke sessions; device list revocation. |
| CSRF on cookie sessions | `csrfGuard` requires an allowed `Origin` (or `Referer` origin) on every non-GET request that is cookie-authenticated. Cross-site `Origin` values are rejected (tested). Extension origins are trusted only when listed explicitly in `EXTENSION_ORIGINS`; wildcards are rejected (tested). |
| XSS | React escapes rendered text by default; user text is cleaned server-side (`cleanText`); AI output passes `sanitizeAiOutput`; the server sends `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`. No `dangerouslySetInnerHTML` is used. |
| Broken object-level authorization | Every pet, memory, conversation, diary entry, habitat, equipment, gift, game session and device query is scoped by `user_id` from the session. Tests cover cross-user access (404/403). |
| Client-side tampering (currency, stats, scores, ownership) | No endpoint accepts currency, stats, XP, ownership, prices or rewards from the client. Purchases read the catalogue price on the server. Game rewards come from server sessions with score caps, integer scores, minimum duration, single completion, expiry and daily limits. |
| Replay / double-spend | Game sessions are consumed once inside a transaction (second completion → 409). Quest claims are checked per user/day/quest. Gifts are claimed once and only by the recipient (409 on repeat). Friend requests and adoption respect uniqueness constraints. |
| Brute force / abuse | Database-backed fixed-window rate limits (table `rate_limits`, shared across restarts and processes using the same database): register 30/10 min/IP, login 20/10 min per IP+email and 40/10 min per IP, forgot-password 6/10 min/IP, resend-verification 5/10 min/user, general API 900/min/IP, chat burst 20/min/user, plus daily chat quota (free 20 / premium 200, configurable in admin settings). Client IP uses `X-Forwarded-For` only through the configured `TRUST_PROXY` hop count (default 0 = off). |
| Prompt injection via chat | User messages are untrusted data in the prompt; the system prompt separates game state from text; AI output never mutates state; unsafe input is moderated before any provider call; output is sanitized. |
| Secret leakage | AI and Stripe secrets are read only from environment variables. Admin settings can change model/base URL but never store keys. API responses never return password hashes; chat test asserts this. |
| Payment fraud | Stripe webhook signature verified with HMAC-SHA256 over the raw body and a timestamp tolerance; invalid signatures are rejected (tested). Entitlements are derived from the subscription row, never from client claims. |
| Supply chain | Small dependency set (Express, zod, React, Vite, Tailwind, lucide-react, react-router-dom, esbuild). `npm audit` reported 0 vulnerabilities on 2026-12-18. GitHub Actions CI runs `npm audit --audit-level=low` on each push/PR and executes typecheck, tests, build, extension smoke and E2E; Dependabot checks npm and GitHub Actions weekly/monthly. There is no container image scan yet. |

## 2. Authentication details

- **Hashing:** `scryptSync(password, salt, 64)` with a 16-byte random salt, stored as `scrypt$<saltHex>$<hashHex>`; comparison uses `timingSafeEqual`.
- **Password policy:** minimum 10 characters, maximum 128, at least 3 distinct characters, and must not start with a common weak pattern (`password`, `qwerty`, `letmein`, `iloveyou`, `123456`). Applies to registration, password reset and password change; validation via zod (tested).
- **Login timing:** unknown e-mails are checked against a dummy scrypt hash so response time does not reveal whether an account exists (tested). Sign-up still returns 409 `email_taken` for an existing e-mail (see section 9).
- **Sessions:** `sessions` rows carry `token_hash = sha256(token)`, `expires_at` (default 30 days, `SESSION_DAYS`), `revoked_at`, `device_name`, `device_kind` (`web` or `extension`), user agent, created/last-used timestamps.
- **Cookie:** `pawbit_session=<token>; HttpOnly; Path=/; SameSite=Lax; Max-Age=…` and `Secure` when `NODE_ENV=production` or `APP_URL` is HTTPS. `clearSessionCookie` on logout.
- **Bearer (extension):** `Authorization: Bearer <token>`; sent only to the configured API origin.
- **E-mail verification:** 24 h token, single-use. Verification is encouraged in the UI; it is not a hard gate on pet care.
- **Password reset:** generic response for unknown e-mails (no account enumeration); token single-use (tested); all existing sessions are revoked (tested with an old session token returning 401).
- **Disable/delete:** admins can disable accounts (login returns 403); users can delete their account with password confirmation (`DELETE /api/auth/account`) which cascades to pets and data (tested).
- **Admin bootstrap:** setting `ADMIN_EMAIL` promotes that account to `admin` only after the e-mail address is verified; unverified accounts never pass the admin guard. No endpoint lets a user change their own role.

## 3. Authorization

- `requireAuth` rejects unauthenticated private routes with 401. `requireAdmin` requires role `admin` (moderator is not enough for admin routes).
- Ownership is enforced in the domain layer via `getPetRow(db, userId, petId)` and per-user queries. Verified by tests: another user reading/acting/chatting with a pet → 404; starting or completing a game for another user's pet/session → 404; claiming another user's gift → 404; answering a friend request addressed to someone else → 404; self-revoke of the current session → 400; self-demote of the last admin path → 400.
- Social visibility: `discoverable = false` hides a user from search and public profiles for non-friends and blocks new friend requests; existing friends can still view the profile (tested). Public profiles expose display name, bio, public pets and habitat only — never e-mail addresses (search results are asserted not to contain e-mail addresses).
- Visits are allowed only between accepted friends, never to yourself, and are rate-limited per visitor/host pair (tested: non-friend 403, repeat 429). A visit changes only the visitor's pet and the host's visit counter/notification — the host's pet stats are not modified by the visitor.

## 4. Economy and progression integrity

- `addCurrency` runs inside SQLite transactions, records a `transactions` ledger row and refuses negative balances (insufficient funds → 400 `insufficient_funds`, tested).
- Inventory quantities are decremented only after a successful action; feeding while sleeping returns `{ok:false, reason:"sleeping"}` and does not consume food (tested). Unowned foods/medicine return 400 `not_owned` (tested).
- Shop purchases validate item existence, quantity bounds (1–99), availability for the current season, and currency.
- Habitat and equipment updates validate ownership, category, layer and slot limits (one bed/rug/toy, max 5 decorations) (tested).
- Game sessions: created with 10-minute expiry; completion checks ownership, score integer ≥ 0 and ≤ game `scoreCap`, rejects score > 0 if less than 1.5 s elapsed, rejects second completion (409), and enforces 40 rewarded games per 24 h plus 1.2 s cooldown between sessions. Reward maths lives in the engine and is applied server-side (tested with real sessions).
- Achievements and quests are evaluated on the server after each action; quest claims grant rewards once (second claim 409, tested).

## 5. AI safety and privacy

- **Provider keys stay server-side** (`AI_API_KEY`). The browser and extension never see them. The API exposes only `aiConfigured: true/false`.
- **Moderation before generation:** `moderateInput` blocks self-harm encouragement and abuse; self-harm input receives a fixed supportive message (provider `"safety"`) without consuming the daily quota. Output passes `sanitizeAiOutput`.
- **No state authority:** chat replies are stored as conversation text only; pet stats change only through simulation and care/game endpoints.
- **Transparency:** every assistant message stores its provider (`external`, `local-persona`, `local-fallback`, `safety`). The UI labels when the external model is not configured. Local persona replies are deterministic rules, not an LLM.
- **Memory control:** users can view all memories, add facts, delete single memories or clear all; "clear chat" removes conversation rows. Memory retention is capped at 200 rows per pet.
- **Design rules in the persona prompt:** age-appropriate, no emotional dependency pressure, no guilt or manipulation, no pretending to be human, no spending pressure. These are prompt rules plus output sanitization; they are not a guarantee against every model failure — *external provider behaviour to verify with real credentials*.
- **Daily limits and opt-out:** `ai_enabled = false` in settings returns 403 `ai_disabled` (tested). Chat usage per day is visible via `GET /pets/:id/chat`.

## 6. Privacy and GDPR posture

| Principle | Implementation |
| --- | --- |
| Lawful, minimal data | Account: e-mail, display name, password hash, timezone, locale, settings, age group and consent record. Gameplay: pets, inventory, activity, memories, conversations, diary, social rows. No browsing history, no page content, no third-party trackers, no ad tech. Fonts are self-hosted, so no font CDN receives the visitor's IP address. |
| Consent and age | Registration requires an explicit Terms acceptance, Privacy Policy acceptance and age-group confirmation; the server stores the policy versions, timestamps and guardian consent (users aged 13–15). Under-13 registrations are rejected. Minors start with discoverability off, AI chat off, no analytics and no product e-mails. |
| Right of access / portability | `GET /api/auth/account/export` returns account, profile, settings, wallet, pets, inventory, memories, diary, subscriptions, transactions, etc. as JSON (tested). |
| Right to erasure | `DELETE /api/auth/account` with password confirmation removes the user and cascades to owned rows (tested). |
| Consent / opt-in | `analytics_opt_in` and `email_opt_in` default to 0 for new accounts (existing rows reset to 0 by migration 0002). `trackAnalytics` stores nothing without an account and an explicit `analytics_opt_in = 1`; the web client also refuses to send events without opt-in. Client analytics events are allow-listed names with ≤ 12 short scalar props. Withdrawal takes effect immediately. |
| Privacy by default | Discoverability is on for finding friends but exposes no e-mail; profiles expose bio and pets only. The extension overlay is designed as opt-in per site with a user-editable exclusion list for sensitive sites (banking, webmail, password managers) — verify the final default list in `apps/extension`. |
| Data minimisation in extension | No page-content reads; the content script only mounts a floating canvas and menu. No API keys in the extension. |
| Retention | Enforced by `runRetention` at server start and every 6 hours: expired/revoked sessions and used/expired e-mail tokens are deleted, expired game sessions are removed after one day, analytics events after 180 days, read notifications after 365 days and admin audit rows after 730 days (configurable with `RETENTION_*_DAYS`). Chat usage rows are daily counters; memories are capped at 200/pet; conversations and memories are removed by "clear chat" or account deletion. Account deletion runs in a transaction and also removes `analytics_events` and `subscription_events` rows and pseudonymises audit/report references that have no cascading foreign key. |
| International transfers | Depends on hosting and optional AI/Stripe/e-mail providers. The Privacy Policy lists the providers, the safeguards (SCCs, EU–US Data Privacy Framework) and the contact address. |

## 7. Chrome extension security posture

- Manifest V3, minimal fixed permissions (`storage`, `sidePanel`, `notifications`, `alarms`, `activeTab`, `scripting`, optional host permissions for the overlay). No `<all_urls>` content script declared in the manifest; injection happens on user action for allowed sites only.
- Session token is stored in `chrome.storage.local` (not synced to other devices via `chrome.storage.sync`).
- Content script runs in an isolated world inside a closed Shadow DOM container with style isolation, ignores excluded hosts, and never reads or transmits page DOM text (checked in the final extension source and in a Chrome 159 walkthrough on 2026-12-18).
- Extension pages use bearer tokens, so the cookie CSRF rule does not apply; only explicitly configured `EXTENSION_ORIGINS` are trusted for CORS/CSRF (no wildcard). Web clients receive only the HttpOnly cookie; the bearer token is returned only for `deviceKind=extension`.

> Reviewed against the final `apps/extension/manifest.json` and bundle on 2026-12-18. Chrome pages, webmail, banking/wallet sites and password managers are always excluded from the overlay (`SENSITIVE_SITES` in `storage.ts`), even if the user clears their own exclusion list.

## 8. Server hardening notes

- Security headers set by the server: `Content-Security-Policy` (scripts and fonts self-only, styles self plus inline, images self/data/blob, `frame-ancestors 'none'`, `object-src 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: microphone=(self), camera=(), geolocation=(), payment=(), usb=(), interest-cohort=()`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `X-Permitted-Cross-Domain-Policies: none`, `Strict-Transport-Security` in production and `Cache-Control: no-store` on `/api`. `x-powered-by` is disabled. `/.well-known/security.txt` is served.
- JSON body limit 256 kB. zod validates all request bodies/params; unknown fields are stripped.
- Error handler hides internal errors (generic 500) and only logs method/path/error server-side.
- **Production notes:**
  - Transactional e-mail: `EMAIL_MODE=smtp` with `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` uses the built-in dependency-free SMTP client (`apps/server/src/email.ts`, implicit TLS or STARTTLS, AUTH LOGIN). Without host settings the message is logged as `[email:smtp_unavailable]` instead of being silently dropped. Live delivery needs real SMTP credentials — *to verify*.
  - Rate-limit counters live in the `rate_limits` table in the application database (fixed time window per bucket and key). They survive restarts and are shared by processes using the same database file. `clientIp` uses Express `req.ip`; `X-Forwarded-For` is honored only when `TRUST_PROXY` is set to the exact number of trusted proxy hops (1..10). The default `0` ignores the header; set `TRUST_PROXY=1` behind one reverse proxy and never trust all hops (see section 9 for multi-instance and proxy limits).
  - TLS must be terminated by a reverse proxy; run with `NODE_ENV=production` so cookies get `Secure`.
  - Database file permissions and backups are operator responsibilities. `npm run backup` (`scripts/backup-db.mjs`) creates a consistent SQLite backup with `VACUUM INTO`, verifies `PRAGMA integrity_check`, prunes old backups (`BACKUP_KEEP`, default 14) and never touches the source DB. Schedule it and test restores.
  - CI (`.github/workflows/ci.yml`) runs typecheck, the full Vitest suite (engine, API, security, SMTP client, PostgreSQL schema/RLS), build, `npm audit`, the extension smoke test and Playwright E2E/axe checks. Dependabot (`.github/dependabot.yml`) proposes dependency and Actions updates. There is no container image scanning pipeline.

## 9. Known residual risks (low)

These risks are accepted or cannot be removed fully in application code:

- **Extensions with host permission can read authenticated GET responses (accepted, inherent to Chrome).** A real Chrome 159 test on 2026-12-18 showed that a third-party MV3 extension with host permission for the API origin receives the user's `HttpOnly`, `SameSite=Lax` session cookie on `fetch(..., { credentials: 'include' })` requests. The extension can read `GET /api/auth/me` and `GET /api/auth/account/export` responses even without CORS headers, because host permission bypasses CORS. A host permission also lets the extension inject scripts into that origin. State-changing cookie requests are still blocked by `csrfGuard` (403 `csrf`), and profile and settings stayed unchanged in the test. The server cannot distinguish such an extension request from a normal one; users should grant site access only to extensions they trust.
- **E-mail existence hint at sign-up (accepted for now).** `POST /api/auth/register` returns 409 with code `email_taken` when an e-mail already has an account. Login timing is equalized and forgot-password returns the same message for known and unknown e-mails, but sign-up still reveals whether an e-mail is registered. Decision: keep the clear sign-up error for usability while real SMTP is not yet live; revisit a generic "check your e-mail" response once SMTP delivery is verified.
- **Rate limiting is per database and depends on proxy configuration.** Counters are stored in SQLite and survive restarts for processes sharing the same database file, but a multi-instance PostgreSQL deployment needs the equivalent table through the Postgres data adapter and a shared store. `TRUST_PROXY` must match the real number of proxy hops: `0` ignores `X-Forwarded-For` (all clients behind a proxy then share one IP key), while a value that is too high lets clients spoof the header. Use reverse-proxy rate limits as an outer layer for DDoS/credential stuffing.
- **Game scores come from the client (accepted).** The server enforces an integer score, the game's `scoreCap`, at least 1.5 s between start and completion, one completion per session, a 1.2 s cooldown and 40 rewarded games per 24 h. A modified client can still submit an allowed high score with little play; the impact is limited to capped in-game rewards.
- **Automated dependency scanning has gaps.** `npm audit` runs in CI and Dependabot opens update PRs, but there is no container image scan, secret scanner or runtime dependency monitoring.

## 10. Responsible disclosure

Report security issues privately to **erdalbirinci@gmail.com** (also listed in `/.well-known/security.txt`). Include reproduction steps and affected endpoints. Do not open public issues for vulnerabilities before a fix is available.
