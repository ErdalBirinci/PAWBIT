# PAWBIT Chrome Extension (Manifest V3)

A little friend for your browser. The PAWBIT extension brings your companion into Chrome's toolbar popup, a full side panel, and (optionally) a floating pixel companion on the pages you visit.

It talks only to the PAWBIT API server you configure (default `http://localhost:8787`). The extension holds **no AI keys, no payment secrets and no analytics SDKs**. The server stays authoritative for pet stats, inventory, quests, chat and membership; the extension keeps a cache with timestamps so it remains useful while offline and through browser restarts.

## Build

```bash
# from the repository root — local development build (default API http://localhost:8787)
npm run build -w @pawbit/extension      # or: node apps/extension/scripts/build.mjs (minified)
npm run typecheck -w @pawbit/extension  # tsc --noEmit
npm run icons -w @pawbit/extension      # regenerate assets/icons/*.png (also runs automatically if missing)

# Chrome Web Store build: production API origin is required
PAWBIT_STORE_API_ORIGIN=https://api.example.com npm run package:store -w @pawbit/extension

# Optional when the website is on a different origin:
PAWBIT_STORE_API_ORIGIN=https://api.example.com PAWBIT_STORE_APP_ORIGIN=https://app.example.com npm run package:store -w @pawbit/extension
```

Output goes to `apps/extension/dist/`:

```
dist/
  manifest.json
  popup.html  popup.js  popup.css
  sidepanel.html  sidepanel.js  sidepanel.css
  options.html  options.js  options.css
  background.js        (service worker, ES module)
  content.js           (floating companion, IIFE, injected on demand)
  icons/icon16.png icon32.png icon48.png icon128.png
```

`node scripts/build.mjs --watch` rebuilds bundles on change; `--no-minify` keeps bundles readable.

### Store build and package

- `PAWBIT_STORE_API_ORIGIN` must be an `https://` origin with no path, query or credentials. The build sets `host_permissions` in `dist/manifest.json` to only `<origin>/*`; localhost permissions stay in the local development build only.
- The same build injects the production API origin as the extension's default server URL (`DEFAULT_API_BASE` in `src/lib/storage.ts`) and the website origin (`PAWBIT_STORE_APP_ORIGIN`, or the API origin when omitted) as the default website URL. Users can still change the server URL in the popup, side panel or options page; Chrome asks for the optional host permission for a different origin.
- `package:store` validates the built manifest (only the production API host permission, no localhost/127.0.0.1, no wildcard host), required files and the absence of source maps or stray files. It writes `apps/extension/release/pawbit-extension-<version>.zip` (ignored by git via `release/.gitignore`). The zip is a pure-Node build with no extra dependencies.
- Missing or invalid `PAWBIT_STORE_API_ORIGIN` stops the script with a clear error. Never upload a package built with a placeholder origin; run it again with the real production origin.
- Manual steps that the script cannot do: production API/website URLs and live server check, 1280×800 screenshots, Chrome Web Store developer account, listing/privacy form and submission. See `docs/CHROME_WEB_STORE_RELEASE.md`.

### Load unpacked in Chrome

1. Start the PAWBIT API server (`npm run dev:server` from the repo root, listens on `http://127.0.0.1:8787` by default) and optionally the website (`npm run dev:web`, `http://127.0.0.1:5173`).
2. Open `chrome://extensions`, enable **Developer mode**.
3. Click **Load unpacked** and choose `apps/extension/dist`.
4. Pin PAWBIT, click the paw icon and sign in (or create an account) in the popup. If you have no companion yet, adopt one on the website first — the extension's "Adopt your first pet" button opens the adoption page.

Requires Chrome 116+ (Side Panel API). Node 22.5+ is needed only for building.

## What each part does

| Part | Files | What it does |
| --- | --- | --- |
| Toolbar popup | `popup.html`, `src/popup/` | Compact card: animated pet on its room backdrop, mood, hunger/energy/happiness/health bars, warnings, quick actions (Feed from your real food bag, Water, Pet, Sleep/Wake, Medicine when needed), alerts shortcut, "Open Full Game" and "Side Panel" buttons. Signs you in or creates an account (email + password) against your server URL. |
| Side panel | `sidepanel.html`, `src/sidepanel/` | The complete companion experience without the website: pet switcher, room scene, 8 stat bars + XP, all 14 care actions, food picker, AI chat (with usage counter and provider label), bag (foods/items, feed/medicine buttons), daily quests with claim, notifications with mark-as-read, and connection settings. |
| Service worker | `background.js`, `src/background/` | MV3-safe (state lives in `chrome.storage.local`). Alarms: sync every minute, care reminder check every 30 minutes. Handles login/logout, sync, care actions, notifications (care reminders, achievements/evolutions/hatches, seasonal event start, new friend/gift updates, optional startup greeting — all deduplicated), action badge (`!` when your pet needs attention), and overlay injection. |
| Floating companion | `content.js`, `src/content/` | Opt-in overlay rendered inside a closed shadow root so page styles never leak in or out. Draggable pixel pet (position saved), size/opacity/animation energy, click menu: Feed a snack from your real bag, Pet, Water, Open side panel, Hide on this site. Keyboard: Tab to the pet, Enter/Space opens the menu and moves focus to the first action. If Chrome disables or reloads the extension, the old content script removes the overlay from the open page. Gentle idle nudges (after 60 s without input) use only your pet's real stats. Never reads page text, forms, keystrokes or history — only `location.hostname` is checked locally against your exclusion list. |
| Settings page | `options.html`, `src/options/` | Server/website URL, floating companion toggle with permission request, excluded sites, size, transparency, animation energy, gentle nudges, position reset, notification toggles, account sign-out and a plain-language permission table. |

### Floating companion behaviour

- **Off by default.** Turning it on asks for optional site access (`http://*/*`, `https://*/*`). Denying keeps it off.
- **Exclusions:** one hostname per line. `example.com` also covers `sub.example.com`; `*.example.com` does the same. The Chrome Web Store and Chrome's own pages are always excluded.
- **Hide on this site** in the pet's menu adds the current hostname to your exclusion list.
- Adding or removing an exclusion updates open pages immediately (an excluded page gets no content script on its next load).
- Position is stored right/bottom anchored and clamped to the viewport. **Reset companion position** in settings moves the pet back to the bottom-right corner on open pages too.

## Permissions — what and why

| Permission | Why it is needed |
| --- | --- |
| `storage` | Sign-in token, cached pet/inventory/quests, preferences (overlay, exclusions, notifications) in `chrome.storage.local`. |
| `sidePanel` | Shows the side panel experience and opens it from the popup. |
| `notifications` | Care reminders, achievement/evolution notices, event notice, social updates, startup greeting — each toggleable. |
| `alarms` | Wakes the service worker once a minute for pet sync and every 30 minutes for reminders. Chrome's MV3 workers sleep, so alarms are required. |
| `activeTab` | Lets the popup act on the current window (open side panel / website) after a user click. |
| `scripting` | Injects `content.js` into a tab **only** after you enable the floating companion and grant site access. Nothing is injected while it is off. |
| Host permission (local build: `http://localhost:8787/*`, `http://127.0.0.1:8787/*`; store build: only `https://<production-api>/*`) | Lets the worker reach the configured PAWBIT API. The store build replaces the localhost patterns with the production API origin and sets it as the default server URL. |
| Optional host permissions `http://*/*`, `https://*/*` | Requested only when you enable the floating companion (site overlay) or save a different server URL. |

No `tabs`, `history`, `cookies`, `webRequest` or `downloads` permissions are requested. No remote code is loaded; all scripts are bundled locally.

## Server URL and CORS

- Default API URL: `http://localhost:8787` in local development builds. Store builds inject the production API origin as the default at bundle time (`DEFAULT_API_BASE`). The extension uses host permissions for the API origin and `Authorization: Bearer` tokens, so it needs no cookie CORS grant. The server only trusts explicitly listed `EXTENSION_ORIGINS` for browser CORS/CSRF (never a wildcard) and cookie writes still need an allowed origin. Remote servers must use HTTPS; plain HTTP is accepted only for localhost.
- If you change the server URL to another origin, the settings page asks Chrome for permission for that origin when you save. If Chrome applies a CORS check for that origin, add the extension origin to the server's `EXTENSION_ORIGINS`.

## Reliability and limits

- **MV3-safe:** listeners are registered synchronously at the top level; all state persists in `chrome.storage.local`; the worker re-derives everything after being stopped.
- **Timestamps over timers:** between syncs the UI shows a local estimate from the shared `@pawbit/engine` (`simulate` with persisted timestamps). Every care action and every sync replaces the estimate with the server's authoritative state.
- **Offline:** the popup and side panel show the last synced state with an "Offline" banner and a Retry button. Care actions fail with a clear message; nothing is queued or forged locally.
- **Session expiry:** a `401` clears the cached token and shows the sign-in form with "Your session ended. Please sign in again."
- **Notifications only fire while Chrome is running.** Reminders are deduplicated per condition (6–8 h) and the pet is never spammed; sleeping pets and eggs do not trigger care reminders (except "egg ready to hatch").
- **Chat** is done through the server (`/api/pets/:id/chat`), which applies moderation, daily limits and the configured AI provider. When no AI provider is configured the server replies with its built-in character personality engine and the panel labels it "Local personality engine"; with a provider configured it shows "AI connected". The extension never calls an AI provider directly.
- **Local notification toggles** in the extension settings are stored on this device.

## Verification

Checked with Node 24 and Windows:

- `npm run typecheck -w @pawbit/extension` — clean.
- `npm run build -w @pawbit/extension` — bundles popup/sidepanel/options/background/content and validates that every file referenced by `manifest.json` exists in `dist/`.
- `node apps/extension/scripts/smoke-background.mjs` with `PAWBIT_SMOKE_API` and `PAWBIT_SMOKE_DB` pointing at a running server — stubs `chrome.*` and loads the **built** `dist/background.js`: 35/35 checks passed (install defaults, register, sync pet/inventory/quests/notifications/habitat, wake/water/feed care actions with cache + server agreement, too-full refusal keeping the food in cache, wrong-password rejection, quest claim, chat persona reply, open website tab, reminder alarm notification, overlay injection, logout, server session revocation after logout, login, pet switch).
- Store packaging: `PAWBIT_STORE_API_ORIGIN=https://api.pawbit.test npm run package:store -w @pawbit/extension` (test with a dummy HTTPS origin) produced `release/pawbit-extension-1.0.0.zip` with `host_permissions: ["https://api.pawbit.test/*"]`; the test zip was deleted. Missing or `http://` origins fail with exit code 1. The real store package still needs the real production origin and is not built yet.

Checked in a real Chrome 159 window on 2026-12-18, with `apps/extension/dist` loaded unpacked from `chrome://extensions` (Developer mode → Load unpacked) against a local PAWBIT server and a temporary database:

1. **Popup** — sign-in screen, Create account, signed-in pet card (name, stage, level, mood, bars, wallet), Feed picker (foods sorted by favorites, quantity, effects), Feed/Water/Pet care actions with toasts, stat and coin changes, Alerts, Chat, Side Panel and Open Full Game buttons (Alerts/Chat/Details switch the real side panel to that tab), Sync and Sign out.
2. **Side panel** — opened for real from the popup via `chrome.sidePanel.open`; Home care actions (Hug), Chat reply with "Local personality engine" label and usage counter, Bag foods/items and Feed, Quests Claim, Alerts mark-one and Mark all read, Settings connection save.
3. **Options** — connection save with invalid-URL error, excluded-site normalisation, Floating companion toggle with Chrome's native site-access prompt (Deny keeps it off, Allow grants it), size/animation/opacity/gentle nudges, Reset companion position, notification toggles, Sync now, Open PAWBIT, Privacy policy, Sign out with confirm dialog.
4. **Floating companion** — appears on a plain http page after enabling and allowing site access, rendered in a closed shadow root; drag moves it and the position survives reload; the pet menu (Feed snack, Pet, Water, Open side panel, Hide on this site) works with mouse clicks; Hide on this site adds the hostname to exclusions and removes the pet; an excluded host gets no content script on reload; removing the exclusion brings the pet back; Reset companion position moves it back live. A Tab/Enter-only pass works: Tab reaches the pet, Enter opens the menu with focus on the first action, Tab moves through the actions and Enter runs Water. Disabling the extension removes the overlay from open pages (and a page loaded while disabled gets none).
5. **Notifications** — created and deduplicated for an achievement, the seasonal event, care reminders (hungry, sick) and the startup greeting; turning Care reminders off stopped new reminder notifications and turning it back on resumed them; the action badge showed `!` while a warning was active. A friend request and a gift from a second account created the social notification, and the gift toast showed as a Windows notification ("You received a gift! Friendly Fox sent you 1× Wild Berries."); the low-hunger reminder toast showed "Foxy is getting hungry". The reminder click handler was then checked by sending Chrome's own toast activation command line (`chrome.exe --user-data-dir=<test profile> --notification-launch-id=…`) for that reminder to the test profile: `chrome.notifications.onClicked` fired with the reminder id, the notification was cleared and a tab opened at `/dashboard` (the fresh test profile has no website session, so the site redirected to `/login`).
6. **Chrome restart** — token, cached pet, overlay settings and exclusions persisted; the overlay was re-injected; the startup greeting fired once.

Not checked in the Chrome walkthrough: clicking the Windows notification toast with a real mouse in the normal Chrome profile (the input tool could not click the toast window, and a Chrome started with `--user-data-dir=<test profile>` never receives toast clicks because Chrome's `notification_helper` starts `chrome.exe --notification-launch-id=…` without `--user-data-dir`, so Windows activates the default-profile Chrome), and Chrome Web Store submission. When rebuilding unpacked code, click **Reload** on the extension card in `chrome://extensions` — Chrome keeps the previous service worker until then.

Manual checklist for a fresh machine or the store build:

1. Popup opens quickly, shows pet and stats; Feed → picker lists your foods; watering/petting updates stats.
2. Popup "Side Panel" opens the side panel; all six tabs work; Chat replies and shows usage; quest Claim works; Alerts mark-as-read works; Settings saves the server URL.
3. Popup "Open Full Game" opens the website; "Alerts" opens the side panel on the Alerts tab.
4. Options: enabling the floating companion asks for site access; allowing shows the pet on a normal https site; dragging moves it and persists after reload; click opens the menu; Feed/Pet/Water work; "Hide on this site" removes it and adds the hostname to exclusions; excluded sites never show it.
5. Notifications: make the pet hungry (or wait), then confirm the reminder arrives once and clicking it opens the website; achievements/evolution notices appear after care actions.
6. Restart Chrome: the token, cached pet and overlay settings persist; the startup greeting appears once if enabled; the pet continues ageing from server timestamps.
