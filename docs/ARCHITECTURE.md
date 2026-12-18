# PAWBIT – Architecture

## 1. Overview

PAWBIT is an npm-workspaces monorepo with one shared game engine, one API server, one React web app and one Manifest V3 Chrome extension. The server is the single source of truth for pet state, economy, progression, social data and subscriptions. Clients render state and send intents.

```mermaid
flowchart LR
  subgraph Clients
    W[Web app<br/>React 19 + Vite + Tailwind v4]
    E[Chrome extension MV3<br/>popup · side panel · worker · overlay]
  end
  subgraph Server[apps/server – Express + zod]
    API[REST API /api/*]
    AUTH[Auth & sessions<br/>scrypt · httpOnly cookie · bearer]
    DOM[Domain layer<br/>pets · economy · quests · social]
    AIP[AI provider adapter<br/>OpenAI-compatible + local persona]
    PAY[Stripe adapter<br/>checkout · portal · webhook]
    DB[(SQLite via node:sqlite)]
  end
  W -->|cookie + CSRF origin check| API
  E -->|bearer token| API
  API --> AUTH --> DOM --> DB
  API --> AIP
  API --> PAY
  AIP -. optional HTTPS .-> LLM[External LLM]
  PAY -. optional HTTPS .-> ST[Stripe]
```

```mermaid
sequenceDiagram
  participant U as User (web or extension)
  participant S as Server
  participant E as @pawbit/engine
  participant D as SQLite
  U->>S: POST /api/pets/:id/actions {action:"feed", foodId}
  S->>D: load pet row, inventory, settings
  S->>E: simulate(pet, ctx) — catch up elapsed time by timestamps
  S->>E: applyAction(pet, "feed", {foodId}, ctx)
  E-->>S: outcome {ok, reaction, xpGained, coinsGained, pet}
  S->>D: transaction: decrement food, log activity, update quests, evaluate achievements, save pet
  S-->>U: updated pet, wallet, quests, achievements
```

## 2. Monorepo layout

```text
pawbit/
├─ package.json                 npm workspaces + root scripts
├─ tsconfig.base.json           shared strict TS config
├─ vitest.config.ts             workspace test runner config
├─ .env.example                 every server environment variable
├─ packages/
│  └─ engine/                   @pawbit/engine – shared pure TypeScript game engine
│     ├─ src/types.ts           core types (PetState, CharacterConfig, FoodItem, ShopItem, GameMeta…)
│     ├─ src/characters.ts      12 original companion configs
│     ├─ src/foods.ts           45 foods across 8 categories
│     ├─ src/items.ts           60 shop items (furniture 18, toys 4, wallpapers 9, flooring 5,
│     │                         clothing 17, medicine 2, collectibles 4, special 1)
│     ├─ src/games.ts           10 mini-game definitions with score caps and rewards
│     ├─ src/quests.ts          7 daily quests + 10 global achievements (+12 character achievements built in characters.ts)
│     ├─ src/events.ts          6 seasonal events with date-range activation
│     ├─ src/progression.ts     XP curve, level, evolution rules, branch selection
│     ├─ src/simulation.ts      simulate, applyAction, applyGameResult, getMood, getWarnings, getEntitlements, createPet…
│     ├─ src/ai.ts              prompt builder, local persona replies, moderation, memory extraction/retrieval, sanitizer, intent detection
│     ├─ src/diary.ts           composeDiaryEntry from real activity rows
│     ├─ src/art/pets.ts        12 hand-written 32×32 sprite grids + egg
│     ├─ src/art/render.ts      petOps → paintOps → renderPet (canvas)
│     ├─ src/art/icons.ts       89 pixel icon recipes (32×32) + rasterizer/cache + renderIcon
│     └─ tests/engine.test.ts   33 Vitest tests
├─ apps/
│  ├─ server/                   @pawbit/server – Express 4 + zod + node:sqlite
│  │  ├─ migrations/0001_init.sql
│  │  ├─ src/{app,index,env,db,http,validate,domain,aiProvider,migrate-cli}.ts
│  │  ├─ src/routes/{auth,pets,ai,games,commerce,social,admin}.ts
│  │  ├─ scripts/build.mjs      esbuild bundle → dist/
│  │  └─ tests/api.test.ts      41 Vitest API tests
│  ├─ web/                      @pawbit/web – React 19, Vite 7, Tailwind v4, React Router, lucide-react
│  │  ├─ index.html, vite.config.ts (dev proxy /api → 127.0.0.1:8787)
│  │  └─ src/{main.tsx, App.tsx, styles.css, lib, components, pages, games}
│  └─ extension/                @pawbit/extension – Manifest V3, bundled with esbuild
│     └─ src/{popup, sidepanel, background, content, shared…}
├─ supabase/migrations/0001-0003*.sql  PostgreSQL + RLS schema for managed hosting (validated in PGlite tests; not executed by the server)
├─ scripts/contact-sheet.ts     dev tool: renders docs/assets/pets-contact-sheet.png
├─ scripts/icon-contact-sheet.ts  dev tool: renders docs/assets/icons-contact-sheet.png
└─ docs/                        architecture, security, deployment, research, store release, readiness, status
```

`apps/web` and `apps/extension` were under active construction while this document was written. See `docs/STATUS.md` for the current verified file list and state.

## 3. Shared configurable character engine

All companions are data. `CharacterConfig` (in `packages/engine/src/types.ts`) carries identity, personality tags, palette, ability, base stats, decay/XP modifiers, sleep schedule, preferred/disliked foods, favorite games, care tips, dialogue style, three evolution branches (with a bias affinity), a personal achievement, sound settings, a flair particle id, sprite key and AI persona text. Adding a companion means adding one config object and one sprite grid — no engine changes.

```mermaid
flowchart TD
  CFG[CharacterConfig ×12] --> SIM[simulate / applyAction / applyGameResult]
  CAT[foods · items · games · quests · events] --> SIM
  TIME[CareContext: now, dateKey, localHour, timezone, growthSpeed] --> SIM
  SIM --> STATE[PetState persisted as JSON + columns]
  PET[PetState] --> OPS[petOps: sprite + clothing + egg + flair]
  OPS --> PAINT[paintOps → Canvas 2D]
  PET --> AI[buildSystemPrompt / localPersonaReply]
```

### Simulation model
- **Nine stats** (0–100) in `stats`: hunger (fullness), happiness, energy, health, hygiene, thirst, friendship, intelligence, discipline. Experience, level, care score and affinity counters are separate fields on `PetState`.
- **Pure functions:** `simulate(pet, ctx)` advances decay, sleep, sickness, care score and evolution from the persisted `lastTickAt`/`bornAt` timestamps. Offline catch-up is capped (24 h per call) to keep states sane. Stats never drop below floors; pets never die.
- **Time zones:** `makeContext(now, timezone, growthSpeed)` computes `dateKey` and `localHour` in the user's time zone; the database stores epoch milliseconds only.
- **Sleep:** each character has a sleep window (Hoot is nocturnal); low energy triggers naps; `wakeUntil` lets a user override auto-sleep after waking.
- **Care actions (14):** feed, water, bathe, brush, clean-room, medicine, sleep, wake, pet, hug, play, train, reward, comfort. `hatch` is an internal action used by the hatch endpoint.
- **Sickness:** can develop from neglect; cured by Care Drops or Sunny Vitamins from the real inventory, or by rest.
- **Evolution:** egg → baby → child → teen → adult → legendary, gated by age hours, level and care score/friendship thresholds; adult/legendary branch is selected by affinity (care, play, explore, learn, social, art). Every change is recorded in `pet_evolution_history`.
- **Mini-games:** `applyGameResult` converts score to coins/XP using score fraction, energy cost, favorite-game bonus and character modifiers. The server enforces integer score ≤ `scoreCap`, minimum session duration, single completion, 10-minute expiry, a 1.2 s session cooldown and 40 rewarded games per 24 hours.
- **Economy:** starter wallet 150 coins / 5 gems; starter foods (apple×3, carrot×2, berries×2, fish-plate×1, berry-cake×1), medicine×2, vitamins×1 and starter habitat items. All wallet changes go through `addCurrency`, which writes to `transactions` and never allows a negative balance.

### AI companion
- Context supplied to the model: character config + persona, pet state (stage, needs, mood, friendship), recent real activities from `activity_log`, retrieved memories and recent conversation turns.
- **Memory:** rows of type `fact | preference | moment | milestone | date` with importance. `extractMemoryCandidates` captures simple self-statements from user messages; `retrieveMemories` ranks by keyword overlap, importance and recency up to a tier-based depth (free 6, premium 12). Users can add and delete memories; clearing chat removes conversation rows.
- **Safety:** `moderateInput` runs before any provider call (e.g. self-harm messages get a fixed supportive reply with provider `"safety"`; abusive input is rejected). `sanitizeAiOutput` strips unsafe formatting/links/guilt-like patterns. AI text never changes game state.
- **Provider:** if `AI_API_KEY` is set, the server calls `${AI_BASE_URL}/chat/completions` (admin settings can override base URL/model, never the key) with a 12 s timeout. On any failure the response falls back to `localPersonaReply` and reports `provider: "local-persona"` plus a dev-only `providerError`. The client labels whether external AI is configured.
- **Limits:** daily per-user counter in `chat_usage` (free 20, premium 200, overridable in admin settings) plus a database-backed burst limiter (20/min/user in `rate_limits`).

### Diary
`composeDiaryEntry(pet, dateKey, events)` builds a short entry strictly from `activity_log` rows for that pet and day (feeding, games, care, evolution). The diary endpoint returns the last N days (free 14, premium 3650) and today's placeholder when no events exist yet.

### Seasonal events
`packages/engine/src/events.ts` defines six events (Winter Wonderland, Halloween Night, Holiday Cheer, Spring Festival, Summer Adventure, Valentine's). Each has date ranges, themed item/food ids and a quest description. `getActiveEvents(dateKey)` drives the shop's "available" flags and the events section on the dashboard. No engine change is needed to add an event.

### Art pipeline
- `packages/engine/src/art/pets.ts`: 12 hand-authored 32×32 character grids using symbol codes (`b` body, `s` shade, `l` light, `a` accent, `g` extra, `e` eye with a white glint, `k` outline, `w` white, `p` pink, `.` transparent), an egg outline and the 16-unit sprite footprint (`LAYOUT`).
- `petOps(options)` returns ordered draw ops on a 20×20 virtual grid: aura (stage-dependent), soft-shaded egg, sprite (`LAYOUT / GRID` = half-cell pixels, merged into runs) with a character-tinted outline, stage scaling, bob/blink/closed-eye overrides and an evolved branch emblem on the belly, back/front clothing layers switched by `spriteKey`, and per-character flair particles.
- `paintOps(ctx, ops, sizePx)` draws rounded or square rectangles; `renderPet(canvas, {size, …})` keeps the CSS box at the requested size, renders at the nearest multiple of 40 device pixels (so every half-cell sprite pixel lands on whole backing pixels) and uses `image-rendering: pixelated`.
- `icons.ts`: 89 pixel icons for foods, items, achievements, quests and games, all on a 32×32 grid. Each icon is a compact shape recipe (circles, rounded rects, polygons, capsules) using the same palette symbols as the pets (`b` body, `s` shade, `l` light, `a` accent…). `iconOps(icon, palette)` rasterizes the recipe, adds an automatic 1px outline tinted from the palette's shade colour, and returns horizontal run-length `DrawOp[]`, cached per icon + palette. `renderIcon(canvas, {icon, palette, size})` keeps the CSS box at the requested size and renders at the nearest whole multiple of 32 device pixels. Unknown icons fall back to the gift box. No bitmap assets are shipped.
- `scripts/icon-contact-sheet.ts` renders every icon at its catalogue palette to `docs/assets/icons-contact-sheet.png` for visual review.

## 4. Server

- **Stack:** Node ≥ 22.5 (uses built-in `node:sqlite`), TypeScript, Express 4, zod. Compiled for production with esbuild to `apps/server/dist`.
- **App composition (`src/app.ts`):** security headers → CORS allow-list (`APP_URL`, `WEB_ORIGIN`, explicit `EXTENSION_ORIGINS`; local Vite ports only outside production) → JSON body parser (256 kB, captures raw body for Stripe signatures) → session attach → CSRF guard → general database-backed rate limiter (900 req/min/IP; `TRUST_PROXY` controls `X-Forwarded-For`) → `/api/health` → routes → 404 JSON → error handler. If `apps/web/dist/index.html` exists, the server serves the built SPA as a static fallback.
- **Domain layer (`src/domain.ts`):** row ↔ `PetState` mapping, transactional wallet/inventory helpers, notifications, quest progress, achievement evaluation (global + 12 character achievements), habitat defaults, pet slots, analytics tracking.
- **Database (`migrations/0001_init.sql`):** ~30 tables (users, profiles, settings, sessions, email_tokens, wallets, pets, evolution history, memories, conversations, diary, habitats, inventory, equipment, achievements, quest progress, game sessions/scores, friendships, requests, visits, gifts, notifications, transactions, subscriptions/events, activity_log, feed_posts, reports, admin_audit_log, admin_settings, analytics_events, chat_usage). IDs are application-generated text UUIDs; timestamps are epoch milliseconds; JSON blobs are stored as text columns. Migrations run automatically at startup via `migrate()` and can be run with `npm run db:migrate`.
- **Managed Postgres:** `supabase/migrations/0001_init.sql` is a faithful Postgres translation with RLS policies. The runtime server does not yet have a PostgreSQL data-access adapter; see `docs/DEPLOYMENT.md`.

### API surface (mounted under `/api`)

| Area | Endpoints |
| --- | --- |
| Health & catalogue | `GET /health`, `GET /characters`, `GET /games` |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/forgot-password`, `POST /auth/reset-password` |
| Account | `PATCH /auth/account/profile`, `PATCH /auth/account/settings`, `POST /auth/account/password`, `GET /auth/account/devices`, `DELETE /auth/account/devices/:id`, `GET /auth/account/export`, `DELETE /auth/account` |
| Pets | `GET /adoption/options`, `POST /pets/adopt`, `GET /pets`, `GET /pets/:id`, `POST /pets/:id/actions`, `POST /pets/:id/hatch`, `GET|PUT /pets/:id/habitat`, `PUT /pets/:id/equipment`, `GET /pets/:id/evolution`, `GET /pets/:id/diary`, `GET /evolution/gallery` |
| AI | `GET|POST /pets/:id/chat`, `DELETE /pets/:id/chat`, `GET|POST /pets/:id/memories`, `DELETE /pets/:id/memories/:memoryId`, `DELETE /pets/:id/memories` |
| Games | `POST /games/sessions`, `POST /games/sessions/:id/complete`, `GET /games/history`, `GET /games/highscores` |
| Commerce | `GET /shop`, `POST /shop/buy`, `GET /inventory`, `GET /quests`, `POST /quests/:id/claim`, `GET /achievements`, `GET /billing`, `POST /billing/checkout`, `POST /billing/portal`, `POST /billing/webhook`, `POST /billing/dev-set-tier` |
| Social | `GET /social/overview`, `GET /social/search`, `GET /social/users/:id`, `POST /social/requests`, `POST /social/requests/:id/respond`, `DELETE /social/friends/:id`, `POST /social/visit/:id`, `POST /social/gifts`, `POST /social/gifts/:id/claim`, `POST /social/posts`, `POST /social/reactions`, `POST /social/reports` |
| Notifications & analytics | `GET /notifications`, `POST /notifications/read-all`, `POST /notifications/:id/read`, `POST /analytics/events` (allow-listed names only) |
| Admin (role `admin`) | `GET /admin/overview`, `GET /admin/users`, `PATCH /admin/users/:id`, `GET /admin/catalogue`, `GET|PATCH /admin/settings`, `GET /admin/reports`, `PATCH /admin/reports/:id`, `GET /admin/audit`, `GET /admin/subscriptions`, `GET /admin/characters/:id` |

## 5. Authentication and sessions

- Registration creates user, profile, settings, wallet, subscription stub, starter inventory and a 30-day session.
- Passwords are hashed with scrypt (`scrypt$<salt>$<hash>`, 64-byte key, `timingSafeEqual` compare).
- Sessions use random 32-byte tokens; only their SHA-256 hash is stored. The web app receives an `HttpOnly; SameSite=Lax; Path=/` cookie (`Secure` when `NODE_ENV=production`). The extension logs in with `deviceKind: "extension"` and uses the returned bearer token, stored in `chrome.storage.local`.
- `attachSession` resolves either credential; `requireAuth` / `requireAdmin` guard routes. Cookie-authenticated writes additionally pass `csrfGuard` (Origin/Referer must be an allowed origin). Bearer requests are not cookie-authenticated and skip the origin rule.
- Password reset and logout revoke sessions; the device list shows sessions and allows revoking any other device.
- E-mail verification and reset tokens are random, stored hashed, single-use and expiring. Delivery uses console logging in development or the built-in SMTP client (`apps/server/src/email.ts`) when `EMAIL_MODE=smtp` and `SMTP_*` are configured.
- Registration stores the accepted Terms/Privacy versions, consent timestamps, age group and guardian consent (migration `0002_compliance.sql`); accounts under 13 are rejected. Analytics and product e-mail are opt-in only (default off). A retention job (`retention.ts`) runs at startup and every 6 hours.

## 6. Web app

- React 19 + Vite 7 + Tailwind CSS v4 (`@tailwindcss/vite`) + React Router + lucide-react.
- Design system in `src/styles.css`: CSS variables for dark (default: deep navy/purple, lavender, pink accents) and light (warm cream) themes, `pw-`-prefixed component classes (`.pw-card`, `.pw-btn`, `.pw-panel`, `.pw-chip`, `.pw-room`…), pixel fonts (Fredoka, Nunito, Silkscreen), reduced-motion handling.
- `src/lib/api.ts` is a typed `fetch` wrapper (cookie credentials, error normalisation). `src/lib/store.tsx` holds auth state (`/auth/me`), theme, locale, toasts and the analytics helper. `src/lib/i18n.ts` holds English, Finnish, Turkish, German, French and Spanish dictionaries with fallback to English and locale-aware date/number formatting.
- `PetCanvas` / `PixelIcon` render engine art on canvas; `HabitatRoom` composes wallpaper, flooring, placed furniture and the pet.
- See `docs/STATUS.md` for the verified page list and what remains.

## 7. Chrome extension (Manifest V3)

- Built with esbuild into `apps/extension/dist` (load unpacked or zip).
- **Popup:** compact companion view with pet canvas, mood/needs, quick care actions, notifications and "Open full game".
- **Side panel:** full care, chat, inventory, quests and navigation, usable without opening the website.
- **Service worker:** alarms for timestamp-based sync (≥ 1/min while Chrome is running), notification dispatch, message routing, session refresh; state survives restarts because everything is rebuilt from the API and `chrome.storage.local`.
- **Content script companion (opt-in):** small floating pet rendered with the same canvas engine, draggable, hideable, with an interaction menu; honours a per-site exclusion list; does not read page content. It is injected only after the user enables it (via `scripting` with optional host permission or activeTab), not as an always-on `<all_urls>` content script.
- **Permissions:** `storage`, `sidePanel`, `notifications`, `alarms`, `activeTab`, `scripting`, optional host permissions for the overlay. No API keys in the extension; no browsing-history collection.

> Exact manifest fields, file names and message protocol are defined in `apps/extension`; verify against the built `dist/manifest.json` before store submission (see `docs/CHROME_WEB_STORE_RELEASE.md`).

## 8. Membership and payments

- Entitlements are derived from `subscriptions` on every request (`tierFor`): free = 2 pet slots, 20 chats/day, 14-day diary history, 6 memories per prompt, no voice; premium = 6 slots, 200 chats/day, 3650-day diary, 12 memories, voice, premium outfits/habitats, advanced stats, exclusive events.
- **Core care is never gated:** feeding, water, hygiene, sleep, medicine and hatching are identical on both tiers.
- Stripe integration uses direct REST calls (`checkout/sessions`, `billing_portal/sessions`) with `STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID`. The webhook (`/api/billing/webhook`) verifies the `stripe-signature` HMAC-SHA256 over the raw body with `STRIPE_WEBHOOK_SECRET` and handles `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted` and `invoice.payment_failed`. Missing config yields HTTP 503 `stripe_not_configured`.
- A developer-only switch `POST /api/billing/dev-set-tier` exists only when `PAWBIT_DEV_BILLING=1` is set explicitly (default off; always disabled in production).

## 9. Analytics

`analytics_events` stores allow-listed event names (`register`, `login`, `pet_adoption`, `care_action`, `game_completed`, `ai_chat`, plus client events like `page_view`, `landing_cta_click`, `extension_open`). Props are limited to 12 short scalar values; no free text, no page content, no third-party tracker. The user setting `analytics_opt_in` can disable optional client analytics.

## 10. Key design decisions and trade-offs

| Decision | Trade-off |
| --- | --- |
| Pure engine shared by web, extension and server | Server and client must ship compatible engine versions; a monorepo workspace keeps them in sync. |
| SQLite (`node:sqlite`) for runtime | Zero-ops single-process deploy with no native build; vertical scaling only. Postgres schema + RLS is provided as the managed path but needs a data adapter. |
| Timestamp simulation with 24 h cap | No background timer needed and pets age offline; repeated long absences recover gently (floors, no death). |
| Deterministic local persona fallback | Without an AI key, conversations are rule-based and clearly labelled; they are not presented as an LLM. |
| Canvas pixel ops instead of image assets | Tiny bundle and full recolouring per character/branch; more CPU per frame (throttled to ~18 fps, static under reduced motion). |
| Async social model | Works without WebSocket infrastructure; no real-time multiplayer mini-games. |
| No public chat / DMs | Reduces moderation burden; social safety uses friends-only interactions and reports. |
| Static-content i18n | Nav, hero, auth and common UI are translated in 6 languages; long-form content remains English in this release. |
