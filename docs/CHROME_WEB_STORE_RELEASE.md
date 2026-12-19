# PAWBIT – Chrome Web Store Release Guide

Status: preparation guide. The unpacked `apps/extension/dist` build was walked through in Chrome 159 on 2026-12-18 (popup, side panel, options, opt-in overlay, notifications, Chrome restart — see `apps/extension/README.md`). Store packaging is automated with `npm run package:store -w @pawbit/extension`; the flow was verified with a dummy HTTPS origin (test zip deleted). Branded visual assets are generated with `node scripts/store-assets.mjs` (or `npm run store:assets`, see section 1a); the default slides are promo/layout frames built from real PAWBIT art, not raw extension captures, so frame real captures with `--capture` before submitting listing screenshots. Still manual: the real production API/website origins, a live production API test, real 1280×800 extension captures, the Chrome Web Store developer account, listing/privacy form and submission. Nothing has been submitted to the Chrome Web Store.

## 1. Build the package

```bash
npm install

# Local development build (unchanged): localhost host permissions and localhost defaults.
npm run build:extension

# Store build: real production HTTPS origins are required.
PAWBIT_STORE_API_ORIGIN=https://api.example.com npm run package:store -w @pawbit/extension

# If the website is on another origin, set it explicitly (otherwise the API origin is used):
PAWBIT_STORE_API_ORIGIN=https://api.example.com PAWBIT_STORE_APP_ORIGIN=https://app.example.com npm run package:store -w @pawbit/extension
```

`package:store` runs the build with the production origins, validates `dist/`, and writes `apps/extension/release/pawbit-extension-<version>.zip` (contents of `dist/` only; `release/.gitignore` keeps zips out of version control). It is pure Node and needs no extra dependency or system zip tool.

What the store build does:

- `dist/manifest.json` gets `host_permissions: ["https://api.example.com/*"]` — only the exact production API origin you pass. There is no wildcard host, no `localhost` and no `127.0.0.1` in the store manifest. The local development manifest is not changed.
- The build injects `https://api.example.com` as the extension's default server URL (`DEFAULT_API_BASE` in `src/lib/storage.ts`) and the website origin (`PAWBIT_STORE_APP_ORIGIN`, or the API origin when omitted) as the default website URL. The extension no longer defaults to localhost in a store build.
- `PAWBIT_STORE_API_ORIGIN` must be `https://`, an origin only (no path, query, fragment, username or password) and not localhost. Missing, invalid or `http://` values stop the script with a clear error and exit code 1. `PAWBIT_STORE_APP_ORIGIN` may include a base path (for example `https://erdalbirinci.github.io/PAWBIT`) because the extension appends `/dashboard` to it; `host_permissions` always uses only the API origin.
- `package:store` checks the built manifest (required files exist, `host_permissions` is exactly the production origin, no source maps, no `node_modules`, no `.env`/database/log/dot files, no empty files) before creating the zip. It prints the API origin, website origin, file count, size and SHA-256.
- The default server URL is build-time only; users can still change the server URL in the popup, side panel or options page. Chrome then asks for the optional host permission for that different origin (`optional_host_permissions` already declares `http://*/*`, `https://*/*`).

Checklist before uploading:

- [x] `package:store` validates `manifest_version: 3`, file presence and `version` matches the release file name; `version` is still 1.0.0 until you bump it in `apps/extension/manifest.json`.
- [x] `icons/icon16.png`, `icon32.png`, `icon48.png`, `icon128.png` exist and are valid PNGs (128×128 for the store).
- [x] `popup.html`, `sidepanel.html`, `options.html`, `background.js` and the content-script bundle exist.
- [x] `package:store` rejects `.map`, `node_modules`, TypeScript files, database, log, `.env` and other dot files in `dist/`; the zip contains only `dist/` contents.
- [x] `package:store` requires `host_permissions` to be exactly the passed `https://` production origin + `/*` and rejects localhost, 127.0.0.1, wildcard hosts and non-HTTPS patterns. (Tested with a dummy HTTPS origin; the real production origin still has to be supplied.)
- [x] `optional_host_permissions` for the page overlay are declared as optional (`http://*/*`, `https://*/*`) and requested only after an explicit user action.
- [ ] No API keys, secrets or hard-coded user tokens are in the bundle. The extension stores the session token in `chrome.storage.local` at runtime only; review the bundle before uploading.
- [x] `npm run typecheck -w @pawbit/extension` passes.

Do not upload a zip built with a placeholder origin. Run the command again with the real production API origin, then keep the resulting zip from `apps/extension/release/`.

## 1a. Store visual assets

`scripts/store-assets.mjs` renders the PAWBIT store visual system with Playwright, using only local files (no network calls): embedded `@fontsource` fonts, the real icon and pixel-art contact sheet. It writes into `apps/extension/release/store/` (already ignored by `apps/extension/release/.gitignore`).

```bash
# Default set: five 1280×800 branded slides + small promo tile + marquee tile
npm run store:assets                 # or: node scripts/store-assets.mjs

# Frame a real extension screenshot inside the same 1280×800 template
node scripts/store-assets.mjs --capture path/to/real-capture.png \
  --title "Care from the side panel" \
  --subtitle "Feed, water and play with your companion beside any tab." \
  --out screenshot-2-care.png
```

Default outputs (exact sizes are checked by the script):

| File | Size | Purpose |
| --- | --- | --- |
| `screenshot-1-companion.png` | 1280×800 | Companion showcase (Fixo, Mochi, Byte) |
| `screenshot-2-care-side-panel.png` | 1280×800 | Care stats and quick actions board |
| `screenshot-3-floating-friend.png` | 1280×800 | Optional floating companion illustration |
| `screenshot-4-chat-quests-games.png` | 1280×800 | Chat, quests, mini-games and evolution features |
| `screenshot-5-sync-devices.png` | 1280×800 | Side panel / web app sync illustration |
| `promo-small-440x280.png` | 440×280 | Small promo tile |
| `promo-marquee-1400x560.png` | 1400×560 | Marquee promo tile |

**Important — real captures before submission:** the five default 1280×800 slides are branded promo/layout frames. They use real PAWBIT pixel art and accurate feature copy, but they are **not** raw screenshots of the extension UI. The Chrome Web Store listing needs screenshots that show the real extension (popup, side panel, floating companion, options, sign-in). Capture those in Chrome 159 or later, check that no personal data is visible, then run the script with `--capture <png> --title "..." [--subtitle "..."] [--out name.png]` for each capture; that writes a 1280×800 slide with the same frame, background, typography and PAWBIT branding. Use the default slides as promo art or as visual references, not as proof of UI.

Notes:

- No environment variables are needed. On Windows the script uses installed Chrome (`channel: 'chrome'`); on Linux it uses Playwright's bundled Chromium (run `npx playwright install --with-deps chromium` once). If no browser is available it exits nonzero with a clear message.
- PNGs are temporary build outputs: delete or keep `apps/extension/release/store/` locally as needed; it stays out of git. The script writes no temp files and removes partial outputs on failure.
- `--out` is a file name only (written inside `apps/extension/release/store/`, must end in `.png`).

## 2. Store listing copy

- **Name:** PAWBIT – A Little Friend
- **Short name:** PAWBIT
- **Short description (≤ 132 chars):** A living pixel-art companion for your browser. Feed, play and chat with your PAWBIT pet from the popup, side panel or a floating friend.
- **Category:** Fun (alternatively: Games or Productivity)
- **Language:** English (add Finnish, Turkish, German, French, Spanish listings if desired)
- **Detailed description (draft):**

  > Your browser deserves a little friend. PAWBIT puts a living pixel-art companion one click away in Chrome.
  >
  > Pick your pet up in the toolbar popup, keep it company in the side panel, or let it float gently on the pages you choose. Feed it, give it water, play mini-games, chat with it, and watch it grow through six evolution stages — even while Chrome is closed, thanks to timestamp-based progression on the PAWBIT server.
  >
  > • Compact popup with live mood, needs and quick care
  > • Full side panel with care, chat, inventory and daily quests
  > • Optional floating page companion — off by default, easy to exclude sites, never reads page content
  > • Sync with your PAWBIT account across devices (sign in with your existing PAWBIT account; a server URL can be set in the extension settings)
  > • Respectful notifications you can switch off
  >
  > AI chat uses the PAWBIT server's configured provider; without one, your pet replies with its built-in personality engine. Core care is always free.
  >
  > PAWBIT requires a PAWBIT account and a connection to your PAWBIT server for cloud sync.

- **Screenshots to capture manually in Chrome, then frame with `--capture` (1280×800 PNG, up to 5):**
  1. Popup with a pet and full stat bars.
  2. Side panel with care actions and chat.
  3. Floating companion on a neutral page.
  4. Options/settings: excluded sites, size, opacity, notification toggles.
  5. Sign-in / account connection screen.
- **Promo tiles:** `promo-small-440x280.png` and `promo-marquee-1400x560.png` generated by `node scripts/store-assets.mjs`.
- **Store icon:** 128×128 PNG (`apps/extension/assets/icons/icon128.png`).

## 3. Permission justifications (for the privacy practices form)

*Verify against the final manifest before pasting.*

| Permission | Justification to provide |
| --- | --- |
| `storage` | Stores the user's extension preferences (API server URL, excluded sites, overlay size/opacity) and the session token so the popup and side panel stay signed in. |
| `sidePanel` | Provides the primary in-browser game interface in Chrome's side panel. |
| `notifications` | Sends optional, user-configurable reminders (hungry/thirsty/sleeping, achievements, evolution) and browser-startup greetings. Can be turned off in settings. |
| `alarms` | Schedules periodic state synchronisation (at most about once per minute) and reminder checks because Manifest V3 service workers do not stay alive. |
| `activeTab` | Lets the companion overlay be added to the current tab only after the user clicks "Show companion on this page" in the popup/options. |
| `scripting` | Injects the overlay bundle into the current tab after the user opts in on that site. |
| Host permission for the API origin | Required for `fetch` calls to the user's PAWBIT server (sign-in, pet state, care actions, chat). |
| Optional host permissions `http://*/*`, `https://*/*` | Used only to show the floating companion on sites the user explicitly enables. The content script does not read or transmit page content. |

Points to state clearly in the privacy form:

- The extension does **not** collect browsing history, search history, keystrokes, clipboard data or page content.
- The floating companion reads only its own stored settings and the current site's hostname (to check the exclusion list). It does not scan or transmit DOM text.
- Data sent to the API server: account e-mail/password on sign-in, session token, game actions and chat messages the user types. Nothing else.
- No data is sold or transferred to third parties. No advertising.

**Single purpose statement:** "PAWBIT shows and lets the user care for their virtual pet companion from the Chrome toolbar, side panel, and an optional floating overlay on user-selected websites."

**Privacy policy URL:** `https://<production-domain>/privacy` (also `/terms`, `/cookies`, `/accessibility`, `/contact`). **Developer contact for the store listing and privacy requests:** erdalbirinci@gmail.com. The options page and sign-up form in the extension show the same address and link to the policy pages. Sensitive sites (Chrome pages, webmail, banking/wallets, password managers) are always excluded from the overlay.

**Data usage certification:** tick "I do not sell or transfer user data to third parties" except as necessary for the approved use of the user's own PAWBIT server, and certify compliance with the Developer Program Policies.

## 4. Content and policy review checklist

- [ ] No remote code execution: all scripts are bundled in the package. Chat replies and pet artwork come as data/canvas drawing, never as `eval` or remote scripts.
- [ ] No fake functionality: every button is wired to the API or local settings.
- [ ] Privacy policy URL is public and matches the behavior above (use `/privacy` on the deployed website). The web app sets a self-only Content-Security-Policy and self-hosts fonts, so the extension and site make no third-party requests.
- [ ] Permissions match the justifications; remove any unused permission.
- [ ] Overlay cannot block page interaction: small draggable handle, keyboard-accessible hide button, respects page z-index isolation in a shadow root. (Dragging, menu clicks, the closed shadow root and a Tab/Enter-only pass were checked in Chrome 159; disabling the extension removes the overlay from open tabs.)
- [x] Excluded sites (banking, webmail, password managers, `chrome://`, Chrome Web Store) are never injected.
- [x] Notifications are rate-limited and user-configurable.
- [ ] Tested with a real PAWBIT account against the production API (manual step — *not yet done*). Build the store package with the real production API origin first.

## 5. Versioning and release process

1. Bump `version` in `apps/extension/manifest.json` (semver: patch for fixes, minor for features).
2. Build, smoke-test locally via "Load unpacked", review `chrome://extensions` for errors, check the service worker console.
3. Run `PAWBIT_STORE_API_ORIGIN=https://<production-api> npm run package:store -w @pawbit/extension` (add `PAWBIT_STORE_APP_ORIGIN` if needed), then upload `apps/extension/release/pawbit-extension-<version>.zip` in the Chrome Web Store Developer Dashboard.
4. Fill the listing, privacy practices, distribution (public or unlisted), pricing (free).
5. Submit for review. Typical review can take from hours to several days.

## 6. Post-release smoke test checklist (manual, in Chrome)

- [ ] Extension installs from the zip and shows no manifest errors. (Load unpacked from `dist/` shows no manifest or runtime errors; zip install not run.)
- [x] Toolbar icon opens the popup; sign-in works with a real account (or clear error if the server is unreachable).
- [x] Popup shows pet name, mood, hunger/energy/happiness; quick feed/water/pet actions update the server state.
- [ ] Side panel opens from the popup and from Chrome's side panel selector; care, chat, inventory and quests load. (Opened from the popup in Chrome 159; the side panel selector was not used.)
- [x] Closing and reopening Chrome keeps the session and shows correct offline-caught-up stats.
- [ ] Service worker wake-up restarts alarms and reschedules notifications; no console errors after inactivity. (Worker restart after Chrome relaunch restored alarms and fired the greeting; a full inactivity pass was not run.)
- [x] Notifications arrive only when enabled and permission is granted; toggles silence them.
- [ ] Clicking a reminder toast in the normal Chrome profile opens the `/dashboard` tab. (In the unpacked test profile the click handler fired through Chrome's own activation command line and opened `/dashboard`; a real mouse click on the toast was not delivered, and a Chrome started with a separate `--user-data-dir` never receives toast clicks.)
- [x] Enabling the floating companion on a normal site injects it; excluded sites stay clean; drag, hide and interaction menu work.
- [ ] Disabling the extension leaves no overlay behind.
- [x] Sign-out clears the local token.

Items in this checklist that were not run are listed in `docs/PRODUCTION_READINESS.md`.
