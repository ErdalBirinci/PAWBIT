# PAWBIT – GitHub Research and License Report

Research date: 2026-12-17 (December 2026).
Method: GitHub repository listings, file trees, `package.json` / `manifest.json` files and README excerpts were captured into a local research snapshot (`docs/research/.tmp/repos.json`, temporary). The snapshot contains **file listings, package manifests and README excerpts only**. It does **not** contain repository stars, fork counts, primary language or last-push dates. Where a fact was not in the snapshot, this report says so and does not invent it.

## 1. Summary of conclusions

- No code, artwork, sprites, sounds, text or data files from any repository below were copied into PAWBIT. PAWBIT is an original TypeScript implementation inspired only by common patterns of the virtual-pet genre (decaying needs, care actions, evolution, mini-games, virtual currency).
- Repositories **without a license file** are marked **"No reuse"**. Their default copyright applies (all rights reserved by the authors).
- Repositories with a **MIT license** could be reused with attribution and a license notice. PAWBIT did **not** reuse them; they were studied for ideas only.
- Two repositories contain third-party intellectual property (Tamagotchi / Digimon character names) and were excluded from reuse for that reason as well.
- All 12 PAWBIT companions, their names, sprite grids, icons, layout, copy and code were produced specifically for PAWBIT.

## 2. Candidate repositories

### 2.1 Tech-aficionado/Tamagochi---Open-Source-Game
- **URL:** https://github.com/Tech-aficionado/Tamagochi---Open-Source-Game
- **License:** MIT (`LICENSE` file present; `package.json` declares `"license": "MIT"`).
- **Technology:** React 19, TypeScript, Vite 8, three.js (`@react-three/fiber`, `@react-three/drei`), Zustand, `vite-plugin-pwa`, ESLint. 46 files.
- **Useful features (from README/file tree):** original low-poly companion "Mori"; five needs and six care actions; bonding, stories, personality (Gentle / Playful / Curious) and incidents; progression Seedling → Bloom → Luminary; two mini-games (Star Catch, Signal Memory); Sparks currency; cosmetic wearables and room keepsakes; four pocket worlds; story memories; save export/restore ("Pocket Vault"); PWA/offline; Cozy vs Classic difficulty.
- **Code quality / architecture (observed):** clear separation into `src/game/` (progression, save, store, stories, transfer, types), `src/ui/` (arcade, tutorial, growth studio, vault), `src/scene/` (3D rendering) and `src/audio/chiptune.ts`. TypeScript throughout. Good modular layout.
- **Security concerns:** purely client-side game; saves live in the browser; no account, backend, or server-side validation. Any competitive or economic layer would need server authority.
- **Integration possibilities (ideas only):** personality branches driven by play style; explicit save export; chiptune sound layer; PWA installability.
- **Reuse restriction:** MIT — attribution and license text required if code were reused. None was reused.

### 2.2 yxin530/Tamagotchi
- **URL:** https://github.com/yxin530/Tamagotchi
- **License:** LICENSE file present (MIT per research metadata). Verify the exact license text on GitHub.
- **Technology:** React 19, TypeScript, Vite, Tailwind CSS v4, Motion, `lucide-react`, `@google/genai`, Express/dotenv in the manifest. 10 files; almost all game code in `src/App.tsx`.
- **Useful features (from README):** real-time decay of fullness, happiness and energy; care mistakes and health loss; egg → baby → teen → adult evolution with a good/bad adult branch based on care quality; offline progress via `localStorage`; 16×16 CSS-grid pixel art with blinking; Gemini-powered in-character chat; Web Audio 8-bit sound; "PET_LOG.EXE" event log.
- **Code quality / architecture (observed):** very compact demo (single main component). No server source file appears in the file listing, yet `@google/genai` is a client dependency — API keys in a browser bundle are a real risk.
- **Security concerns:** client-side AI API key exposure; client-trusted save state; no authentication.
- **Integration possibilities (ideas only):** care-mistake tracking, branch by care quality, timestamped pet log (PAWBIT records activity rows used for diary and AI context).
- **Reuse restriction:** MIT attribution if reused. None reused.

### 2.3 Chromagotchi/chromagotchi
- **URL:** https://github.com/Chromagotchi/chromagotchi
- **License:** LICENSE file present (MIT per research metadata). Verify the exact license text on GitHub.
- **Technology:** Chrome extension, **Manifest V2**, jQuery, `jquery.spritely`, vendored scripts, content scripts on `<all_urls>`, popup scripts. 45 files. Built at hackTECH '14.
- **Useful features (from README/file tree):** a virtual pet that "lives in the browser"; content-script companion with draggable sprites, beds, bowls, balls; neglect causes the pet to "eat and distort" page content; popup UI; background page.
- **Code quality / architecture (observed):** hackathon code with global scripts (`content/*.js`, `popup/popup.js`, `jquery.min.js`), `all_frames: true`, no modules or tests. Dated architecture.
- **Security concerns:** broad `<all_urls>` access, Manifest V2 (deprecated in Chrome), vendored old jQuery, modifies page content. Not a safe base for a modern extension.
- **Integration possibilities (ideas only):** the product idea of an opt-in floating companion on pages. PAWBIT implemented its own Manifest V3 content script with user exclusions and no page-content reading.
- **Reuse restriction:** MIT attribution if reused. None reused.

### 2.4 iamwillie/companion
- **URL:** https://github.com/iamwillie/companion
- **License:** LICENSE file present. The license text is not in the snapshot — verify on GitHub.
- **Technology:** single-file HTML/CSS/JavaScript, no dependencies, PWA-installable. 3 files (`index.html`, `README.md`, `LICENSE`).
- **Useful features (from README):** egg incubation and hatching; Baby → Juvenile → Adult → Elder lifecycle; five species with different lifespan, likes and traits (Luma Fox, Mossling, Byte Cat, Spark Bot, Moon Bun); autonomous movement; feed/play/pet actions; fullness, happiness, energy; `localStorage` persistence.
- **Code quality / architecture (observed):** intentionally minimal single file; not inspected line by line.
- **Security concerns:** local only, no accounts or network.
- **Integration possibilities (ideas only):** species traits that modify decay and affection rates (PAWBIT uses `CharacterModifiers`).
- **Reuse restriction:** license verification required before any reuse. None reused.

### 2.5 swarmclawai/tamago-ai
- **URL:** https://github.com/swarmclawai/tamago-ai
- **License:** **no LICENSE file in the repository listing → no reuse.** All rights remain with the authors.
- **Technology:** Next.js 16, React 19, Tailwind CSS v4, Electron (`electron-builder`), TypeScript. Server route `src/app/api/chat/route.ts`. 56 files.
- **Useful features (from README):** AI-driven personality using an LLM (Ollama Cloud, configurable URL/key/model through env); three species (Blob, Cat, Mech) with pixel art; five stages (egg → baby → child → teen → adult) with distinct communication styles; hunger, happiness, energy, hygiene; LCD device frame with scanlines and chiptune; offline catch-up decay and evolution; Electron desktop app with tray and native notifications.
- **Code quality / architecture (observed):** structured components (device frame, screens, HUD, chat drawer, pet sprite, evolution animation), data modules (species, food items, evolution stages, play activities) and logic modules (game engine, personality, prompts, stat decay, sounds). Server-side AI route keeps the key off the client.
- **Security concerns:** unknown dependency freshness; Electron adds attack surface (preload/main). Environment-based keys are the right pattern.
- **Integration possibilities (thought reference only):** prompt shaping by personality, native notification pattern.
- **Reuse restriction:** **No reuse** (no license).

### 2.6 oosuhada/retro-tamagotchi-clone
- **URL:** https://github.com/oosuhada/retro-tamagotchi-clone
- **License:** **no LICENSE file in the repository listing → no reuse.**
- **Technology:** Phaser (vendored `js/phaser.js`), plain JavaScript modules, static site. 36 files including Piskel art sources and sprite sheets.
- **Useful features (from README):** recreation of the original P1 virtual-pet loop; P1 character profiles for wake/sleep schedules and minimum weight; character-specific hunger/happiness decay timing; attention deadline and care/discipline mistakes; meal and snack behavior; five-round left/right game; sickness timing and medicine; sleep/light, waste, aging, death; three-button A/B/C navigation; local save.
- **Code quality / architecture (observed):** sensible domain split (`domain/p1-device-engine.js`, `domain/p1-character-profiles.js`, `care/`, `ui/`, `system/save-storage.js`) but tied to a specific commercial device's rules and characters.
- **Security concerns:** static client; vendored engine; **third-party IP** (`js/domain/digimon-partners.js`, P1 character profiles, Piskel art). Cannot be reused.
- **Integration possibilities (ideas only):** character-specific sleep windows and decay timing (PAWBIT has per-character `sleep` and `modifiers`). PAWBIT deliberately has **no death** — needs floor instead.
- **Reuse restriction:** **No reuse** (no license, third-party IP).

### 2.7 cconsta1/tamagotchi
- **URL:** https://github.com/cconsta1/tamagotchi
- **License:** LICENSE file present (MIT per research metadata). Verify on GitHub.
- **Technology:** three.js, GSAP, lil-gui, Vite, plain JavaScript with a Node test. 41 files; includes a `CLAUDE.md`.
- **Useful features (from file tree):** 3D scene with camera/renderer/sizes/time/resources; `PetState.js`; world entities (food, mess, gift box, island, pet); a BoltCatch mini-game; particle effects; sound and local storage utilities; `tests/PetState.test.js` run by `node --test`.
- **Code quality / architecture (observed):** classic three.js "Experience" class structure; the pet state is isolated in its own module with a unit test — good separation. README was not captured in the snapshot.
- **Security concerns:** static, local-only build. The bundled GLB models (RobotExpressive) come from third-party sources — check their licenses before any reuse.
- **Integration possibilities (ideas only):** keeping simulation state in a pure, testable module (PAWBIT's `packages/engine` follows this principle).
- **Reuse restriction:** verify license and asset terms before reuse. None reused.

### 2.8 ClemPera/tamagochi
- **URL:** https://github.com/ClemPera/tamagochi
- **License:** LICENSE file present (MIT per research metadata). Verify on GitHub.
- **Technology:** vanilla HTML/CSS/JavaScript ES modules, zero dependencies, no build step. 12 files (`docs/app.js`, `creature.js`, `engine.js`, `sound.js`, `style.css`).
- **Useful features (from README):** "A small friend" — name your friend, make one promise; share a snack (drag/tap/Enter); hide-and-find; sun-flecks midday game; sit close; breathe together (press and hold); tuck in at night; waits while the tab is closed (up to 12 simulated hours); grows through seasons; remembers shared history. The README states it was built with AI and cites attachment-research motivations.
- **Code quality / architecture (observed):** tiny, readable module split (engine vs creature vs app). Not inspected line by line.
- **Security concerns:** static, offline.
- **Integration possibilities (ideas only):** gentle, non-punishing interaction framing and a calming "breathe together" action (PAWBIT has a non-punitive "comfort" action and stat floors).
- **Reuse restriction:** MIT attribution if reused. None reused.

### 2.9 flynn-chen/chromagotchi (additional finding)
- **URL:** https://github.com/flynn-chen/chromagotchi
- **License:** **no LICENSE file in the repository listing → no reuse.**
- **Technology:** Chrome extension Manifest V2, new-tab override, popup + background script, plain JS.
- **Useful features (from README/file tree):** pet in a popup/new tab; meters 0–100; rock-paper-scissors game; pet can die when meters run out.
- **Code quality / architecture (observed):** small student project; Manifest V2; host permission for Google Fonts.
- **Security concerns:** MV2 is not accepted for new Chrome Web Store uploads; host permission for fonts is unnecessary.
- **Integration possibilities:** none adopted (PAWBIT does not override the new tab and does not request font host permissions).
- **Reuse restriction:** **No reuse** (no license).

### 2.10 usik/tamagotchi (additional finding)
- **URL:** https://github.com/usik/tamagotchi
- **License:** MIT (`package.json` declares `"license": "MIT"`, LICENSE file present).
- **Technology:** Python 3.12 terminal UI, published to PyPI and npm via a Node wrapper (`bin/tama.js`), plugin adapters for Claude Code, Aider and Goose; `uv` tooling. 69 files.
- **Useful features (from README):** hunger, happiness, weight, discipline, health, poop, sickness, lights/sleep; six life stages (Egg → Baby → Child → Teen → Adult → Elder); three care paths (Good / Normal / Poor); real-time aging; animated ASCII sprites; AI-agent plugins; shareable ASCII card.
- **Code quality / architecture (observed):** core (pet, evolution, persistence), UI screens/widgets, plugins, tests. Product-marketing documents included (`GTM.md`, `PLAN.md`).
- **Security concerns:** npm `postinstall` script (`bin/postinstall.js`) executes on install — a supply-chain consideration; irrelevant to PAWBIT because nothing was installed.
- **Integration possibilities (ideas only):** care-path classification similar to PAWBIT's care score and branch selection.
- **Reuse restriction:** MIT attribution if reused. None reused.

### 2.11 ykhli/AI-tamago (additional finding)
- **URL:** https://github.com/ykhli/AI-tamago
- **License:** LICENSE file present (MIT per research metadata). Verify on GitHub.
- **Technology:** Next.js 13, Supabase (pgvector), Clerk auth, Inngest scheduled functions, LangChain.js, Ollama/OpenAI/Replicate, rate limiting. 45 files including `supabase/migrations`.
- **Useful features (from README/file tree):** LLM-generated ASCII pet with thoughts and feelings; tick/interact/getState API routes; vector memory (`utils/memory.ts`); rate limit utility; sign-in/sign-up pages; Docker image.
- **Code quality / architecture (observed):** clear API/utility separation with a managed database and background job runner. Stack is older (Next 13, LangChain 0.0.198).
- **Security concerns:** needs several third-party services and secrets; pgvector memory stores full embeddings. PAWBIT stores explicit user-reviewable memory rows instead of embeddings.
- **Integration possibilities (ideas only):** scheduled background tick and memory retrieval (PAWBIT computes offline time deterministically from timestamps and retrieves memories by keyword/importance).
- **Reuse restriction:** MIT attribution if reused. None reused.

### 2.12 Metadata gaps
The research snapshot did not capture these fields for any repository: star count, fork count, watchers, primary language, last push date, open issues, or security advisories. They are marked **"not captured — verify on GitHub"**. The license statements above come from the LICENSE file presence in the file listing and, where noted, the `package.json` `license` field; the full license text was not included in the snapshot.

| Repository | LICENSE file in listing | Declared in package.json | License used in this report | Reuse decision |
| --- | --- | --- | --- | --- |
| Tech-aficionado/Tamagochi---Open-Source-Game | Yes | MIT | MIT | Ideas only |
| yxin530/Tamagotchi | Yes | not declared | MIT (per research metadata; verify) | Ideas only |
| Chromagotchi/chromagotchi | Yes | n/a | MIT (per research metadata; verify) | Ideas only |
| iamwillie/companion | Yes | n/a | verify on GitHub | Ideas only |
| swarmclawai/tamago-ai | No | private | No license | **No reuse** |
| oosuhada/retro-tamagotchi-clone | No | n/a | No license | **No reuse** (also third-party IP) |
| cconsta1/tamagotchi | Yes | not declared | MIT (per research metadata; verify) | Ideas only |
| ClemPera/tamagochi | Yes | n/a | MIT (per research metadata; verify) | Ideas only |
| flynn-chen/chromagotchi | No | n/a | No license | **No reuse** |
| usik/tamagotchi | Yes | MIT | MIT | Ideas only |
| ykhli/AI-tamago | Yes | not declared | MIT (per research metadata; verify) | Ideas only |

## 3. Feature comparison

Legend: ✓ = present per README/file listing; – = not evidenced in the research snapshot; *partial* = present but limited.

| Capability | PAWBIT | Tech-aficionado | yxin530 | Chromagotchi | iamwillie | tamago-ai | oosuhada | cconsta1 | ClemPera | flynn-chen | usik | AI-tamago |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Real accounts + server-side data | ✓ | – | – | – | – | – | – | – | – | – | – | ✓ (Clerk/Supabase) |
| Multi-device sync | ✓ | – | – | – | – | – | – | – | – | – | – | ✓ |
| Offline time simulation | ✓ | (local play; PWA) | ✓ localStorage | – | – | ✓ | ✓ | – | ✓ (12 h cap) | – | ✓ | ✓ (scheduled) |
| Needs / stats decay | ✓ 9 stats | ✓ 5 needs | ✓ 3 stats | *partial* | ✓ 3 stats | ✓ 4 stats | ✓ classic set | ✓ | ✓ | ✓ 3 meters | ✓ | ✓ |
| No death (stat floors) | ✓ | – | – (health loss) | – (neglect hurts pages) | – | – (game-over screen) | – (death) | – | – | – (dies) | – (graveyard) | – |
| Evolution with branches | ✓ 6 stages, 3 branches/char | ✓ 3 stages | ✓ good/bad adult | – | ✓ stages | ✓ 5 stages | ✓ classic stages | – | ✓ seasons | – | ✓ 6 stages, 3 paths | ✓ 5 stages |
| 12 original characters | ✓ | – (1 pet) | – | – (1 pet) | ✓ 5 species | ✓ 3 species | – (P1 cast) | – (1 robot) | – (1 creature) | – | – | – (1 pet) |
| Care actions | ✓ 14 actions | ✓ 6 actions | *partial* | ✓ | ✓ 3 | ✓ | ✓ | ✓ | ✓ 5 | ✓ | ✓ | ✓ |
| Food catalogue | ✓ 45 foods | – | – | – | – | ✓ (food items data) | – | ✓ | – | – | – | – |
| Mini-games | ✓ 10 | ✓ 2 | – | – | – | – | ✓ 1 | ✓ 1 | ✓ 1 | ✓ 1 | – | – |
| Rule-based personality chat | ✓ local persona engine | – | – | – | – | – | – | – | – | – | – | – |
| External LLM (optional, server-side key) | ✓ OpenAI-compatible | – | ✓ Gemini (client dep) | – | – | ✓ Ollama Cloud | – | – | – | – | ✓ (agent plugins) | ✓ Ollama/OpenAI/Replicate |
| Long-term memory, user can review/delete | ✓ | – | – | – | – | – | – | – | ✓ (shared history) | – | – | ✓ (vector) |
| Daily diary from real events | ✓ | ✓ stories | ✓ log window | – | – | – | – | – | – | – | – | – |
| Habitat / room customisation | ✓ | ✓ worlds + keepsakes | – | ✓ page props | – | – | – | ✓ island/items | – | – | – | – |
| Wearable outfits rendered on sprite | ✓ 17 items | ✓ wearables | – | – | – | – | – | – | – | – | – | – |
| Shop + soft currency, server-validated | ✓ | ✓ Sparks (local) | – | – | – | – | – | ✓ shop | – | – | – | – |
| Quests + achievements | ✓ 7 daily + 22 achievements | – | – | – | – | – | – | – | – | – | – | – |
| Seasonal events | ✓ 6 configurable | – | – | – | – | – | – | – | – | – | – | – |
| Social (friends, visits, gifts, feed) | ✓ async | – | – | – | – | – | – | – | – | – | ✓ (share card) | – |
| Real-time multiplayer mini-games | – (not built) | – | – | – | – | – | – | – | – | – | – | – |
| Chrome extension | ✓ MV3 (popup, side panel, worker, optional overlay) | – (PWA) | – | ✓ MV2 | – | – (Electron) | – | – | – | ✓ MV2 | – | – |
| Premium membership + payment interface | ✓ Stripe interface + dev switch | – | – | – | – | – | – | – | – | – | – | – |
| Admin panel + audit log | ✓ | – | – | – | – | – | – | – | – | – | – | – |
| GDPR export / deletion | ✓ | – | – | – | – | – | – | – | – | – | – | – |
| i18n (6 languages) | ✓ core UI | – | – | – | – | – | – | – | – | – | – | – |
| Automated tests | ✓ engine + API suites | – | – | – | – | – | – | ✓ 1 test file | – | – | ✓ core tests | – |

## 4. What PAWBIT implemented independently, and why

| Area | Decision | Reason |
| --- | --- | --- |
| Engine (`packages/engine`) | Original data-driven `CharacterConfig` + pure simulation functions (`simulate`, `applyAction`, `applyGameResult`). | One engine for 12 characters; new characters are config only. No repository offered a shared configurable engine with server-authoritative simulation. |
| Art | Original 16×16 sprite grids painted through `petOps → paintOps`, plus procedural eggs, clothing layers and ~66 procedural icons. | No third-party art could be reused safely (licensing and third-party IP). Rendering to canvas keeps the extension light (no image files). |
| Persistence & auth | Node/TypeScript API (Express + zod) with SQLite (`node:sqlite`), scrypt password hashes, hashed session tokens, httpOnly cookies + bearer tokens for the extension. | Candidate projects were local-storage demos or depended on several external services. PAWBIT needs real ownership checks and multi-device sync. |
| AI | Server-side OpenAI-compatible provider behind env config (`AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`), with a deterministic local persona engine as a labelled fallback and a safety layer. | Keeps keys off the client (a flaw seen in a candidate); the game stays usable without credentials. |
| Memory | Explicit memory rows (fact / preference / moment / milestone / date), keyword + importance retrieval, user review and deletion, bounded to 200 per pet. | Transparent, reviewable, token-efficient; avoids sending full history. |
| Economy | Server-side wallets, ledger table, transactional purchases, single-use game sessions with duration/score/daily caps. | None of the local-first candidates had server-validated economy; PAWBIT requires it. |
| Chrome extension | Original Manifest V3 extension (popup, side panel, service worker, opt-in content-script companion with exclusions). | Old candidates use deprecated Manifest V2 and broad host permissions. |
| Social | Async friends, visits, gifts, postcards, reactions, reports, privacy switch. | Kept moderation-simple: no public chat, no DMs. |
| Docs & ops | This report, architecture, security/privacy, deployment, store release, readiness and status docs. | Required for an honest production hand-off. |

## 5. Reuse restrictions we respect

1. No third-party source code is present in the PAWBIT repository. If any MIT-licensed snippet is ever added, its copyright notice and permission notice must be preserved in a `THIRD_PARTY_NOTICES` file.
2. Repositories without a license (`swarmclawai/tamago-ai`, `oosuhada/retro-tamagotchi-clone`, `flynn-chen/chromagotchi`) must not be copied in any form.
3. No Tamagotchi, Digimon or other commercial characters, names, sounds or artwork are used. "PAWBIT" and all 12 companions are original.
4. If a future contributor wants to reuse a repository, they must re-verify the license text on GitHub first, because this snapshot only recorded file listings, manifests and README excerpts.
