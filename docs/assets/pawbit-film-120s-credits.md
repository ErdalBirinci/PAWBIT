# PAWBIT — A Little Friend. A Whole New World.
## 120-Second Cinematic Brand & Product Launch Film — Credits, Licenses & Technical Record

Official website: https://erdalbirinci.github.io/PAWBIT/

| Deliverable | File |
|---|---|
| Final film (MP4, 4K UHD, 24 fps, 120.000 s) | `docs/assets/pawbit-film-120s.mp4` |
| Poster / thumbnail (3840×2160 still from the final logo reveal) | `docs/assets/pawbit-film-120s-poster.jpg` |
| 8-scene overview sheet | `docs/assets/pawbit-film-120s-scenes.jpg` |
| This credits & licensing record | `docs/assets/pawbit-film-120s-credits.md` |

No subtitle, caption or transcript files are provided, and the film contains none.

---

## 1. Technical specification (as encoded and verified)

| Property | Value |
|---|---|
| Container / format | MP4 (ISO BMFF, fast-start) |
| Duration | **120.000 s** (2:00) |
| Picture | **3840 × 2160 (4K UHD)**, 16:9, square pixels |
| Frame rate | **24.000 fps** constant (2880 frames) |
| Video codec | H.264 High@L5.2, yuv420p, BT.709 limited range, CRF 23 / preset slow, ≈ 6.28 Mbps |
| Audio codec | AAC-LC, 48 kHz, stereo, 320 kbps (≈ 325 kbps), 120.000 s |
| Integrated loudness | **−13.4 LUFS** (EBU R128 / ITU-R BS.1770-4) |
| Loudness range | 4.4 LU |
| True peak | **−1.0 dBFS** |
| File size | ≈ 94.5 MiB (99,099,517 bytes) |
| Captions / subtitles | None (no subtitle streams, no burned-in narration text) |
| Burned-in counters / slide numbers | None |

Production note: the film is an HTML/CSS/JavaScript timeline (1920×1080 design stage rendered at 2× = 3840×2160),
captured in real time with headless Chrome (Playwright video capture, 4K, 25 fps), conformed to 24 fps and muxed with
the mastered audio in ffmpeg. Capture smoothness was measured on the raw recording (≈7% duplicate frames, 0% in the
motion-heavy character and evolution scenes); no timing drift was detected across the full 120 s.

---

## 2. Narration (voiceover)

- **Voice:** synthetic neural text-to-speech voice **`en-US-AndrewMultilingualNeural`** (American English, warm
  conversational male voice), generated with the open-source `edge-tts` tool against Microsoft's Edge neural TTS voice.
- **Nature of the recording:** AI-generated narration. No human voice actor recording and no third-party voice clip is
  used. The spoken lines are the narration script supplied in the creative brief (reproduced in section 6).
- **Assembly:** eight segments generated separately, levelled and placed at their scene timings, then mixed over the
  ducked music bed (sidechain ducking).
- **Licensing note:** narration was generated with Microsoft's neural TTS service. For unpaid/organic promotion this is
  the intended use; if the film is later used in **paid advertising**, review Microsoft's Azure/Edge speech terms or
  re-record the same script with a licensed voice actor.

---

## 3. Music and sound design — 100% original

- **Composer / producer:** original score written and synthesized from scratch for this film in a custom Node.js
  synthesis script (`music.mjs`, additive/subtractive/FM synthesis and noise shaping; no DAW presets, no sample packs,
  no loops, no third-party tracks, no copyrighted or recognizable melodies).
- **Specification:** 120.000 s, 48 kHz stereo, 120 BPM, arranged to the 8-scene structure:
  mysterious/nostalgic intro (0–15) → warm, magical introduction (15–30) → playful uplifting companion showcase
  (30–50) → emotional connection (50–70) → energetic evolution & games (70–90) → bright tech-pop browser section
  (90–105) → cinematic uplift (105–115) → C-major climax and resolve (115–120).
- **Instrumentation (all synthesized):** ambient pads, warm analogue-style plucks, bell/piano-like tones, arpeggios,
  bass, soft percussion and risers; original sound design: pixel blips, UI ticks, hatch/evolution bursts, sparkle
  clusters, logo chime, whooshes, all created in the same script and baked into the stem.
- **Mix:** voiceover mixed on top with sidechain-ducked music; master −13.4 LUFS integrated, −1.0 dBFS true peak.
- **License:** original work created for PAWBIT for this production. **No external license, royalty or attribution is
  required**; copyright in the composition and recording belongs to the PAWBIT project. No Content ID registration has
  been made, so no third-party claim is expected, but no automated Content ID clearance was run.

---

## 4. Visuals and assets

- **Product visuals:** every application screen shown is the real PAWBIT product, built from this repository and
  captured locally (English UI): landing website, companion adoption grid, play room / care interactions, AI chat with
  memories panel, evolution, mini-games arcade and the Bubble Pop game, shop (furniture / clothing), habitat, sticker
  album, quests, friends & visits, Chrome extension popup and side panel. No fictional app screens are used.
- **Pixel-art companions:** rendered live with PAWBIT's own engine (`packages/engine`) — the 12 game characters
  (Fixo, Mochi, Drako, Bambu, Pingu, Nibbles, Rexy, Bloop, Hoot, Piko, Lumi, Byte), six evolution stages
  (Egg → Baby → Child → Teen → Adult → Legendary) and adult branches for Fixo, Mochi, Drako and Lumi.
- **Chrome extension:** shown as currently distributed — a crafted Chrome browser frame with the real PAWBIT website
  video playing inside, the official icon in the toolbar, and real screenshots of the installed extension popup and
  side panel (quick care actions). The film makes no claim that the extension is installed from the Chrome Web Store in
  one click.
- **Branding:** official PAWBIT icon (`icon128.png` / repository icon), wordmark in Silkscreen, tagline
  "A LITTLE FRIEND. A WHOLE NEW WORLD.", website URL `https://erdalbirinci.github.io/PAWBIT/`.
- **No stock footage, stock photos, AI image generators or third-party artwork** are used anywhere in the film.

### Fonts (embedded in the film graphics, not distributed separately)

| Font | Use | License |
|---|---|---|
| Silkscreen (Jason Kottke) | Wordmark, taglines, stage and character labels | SIL Open Font License 1.1 |
| Fredoka (The Fredoka Project Authors) | Character species, sheet titles | SIL Open Font License 1.1 |
| Nunito (The Nunito Project Authors) | URL pill, meta line, browser chrome, UI labels | SIL Open Font License 1.1 |

---

## 5. Scene map, timings and on-screen text

| # | Time | Scene | Real product content | On-screen text (allowed brand / product text only) |
|---|---|---|---|---|
| 1 | 0:00–0:15 | A Little World of Your Own | Pixel egg (Fixo, Egg stage) in a nebula with particles, rings and light | None |
| 2 | 0:15–0:30 | Meet PAWBIT | Hatch into Baby Fixo; official logo reveal; real PAWBIT website in a browser window, then full-bleed real website scroll | PAWBIT logo + "A LITTLE FRIEND. A WHOLE NEW WORLD."; real website UI |
| 3 | 0:30–0:50 | Meet Your Companion | Real adoption grid; 12 individual companion reveals with real names, species and animations; 12-companion ensemble | Character names + species; "TWELVE FRIENDS. TWELVE PERSONALITIES." |
| 4 | 0:50–1:10 | Build a Real Connection | Cinematic Fixo portrait; real play room, care actions (petting, water, feeding modal); real AI chat with personality replies, typing input and saved Memories | Real app UI text only |
| 5 | 1:10–1:30 | Grow, Play and Explore | Fixo evolving Egg → Baby → Child → Teen → Adult → Legendary; real arcade, Bubble Pop gameplay, shop (furniture, clothing), habitat, sticker album, quests, friends & visits | Stage names EGG, BABY, CHILD, TEEN, ADULT, LEGENDARY; real app UI text |
| 6 | 1:30–1:45 | Always Close, Right in Your Browser | Real website in a Chrome frame; cursor clicks the PAWBIT toolbar icon; real extension popup opens; Water care click; real side panel slides in, then pushes into the pet room and stats | Real browser / extension UI text, URL |
| 7 | 1:45–1:55 | A Whole New World | Pixel-art night world: moon, aurora, mountains, lantern, all 12 companions together in adult/teen/child stages | None |
| 8 | 1:55–2:00 | The Final Brand Reveal | Official icon reveal, staggered PAWBIT wordmark, tagline, URL pill, capability line, fade to black | PAWBIT; "A LITTLE FRIEND. A WHOLE NEW WORLD."; https://erdalbirinci.github.io/PAWBIT/; "Web app · Chrome extension · 6 languages" |

There are no subtitles, no spoken-sentence transcripts, no corner numbers, no scene counters, no progress indicators and
no presentation-slide elements anywhere in the film.

---

## 6. Narration script (spoken voiceover, American English)

1. **0:00–0:15** — "Remember when something small could bring a little happiness to your entire day? A little companion. A little adventure. A world of your own."
2. **0:15–0:30** — "Meet PAWBIT. A new generation of virtual companions, bringing personality, interaction and adventure right into your browser."
3. **0:30–0:50** — "Choose your companion from twelve unique characters, each with its own personality and charm. Whether playful, curious, adventurous or simply adorable, there's a little friend waiting to meet you."
4. **0:50–1:10** — "But PAWBIT is more than a virtual pet. It's a companion that reacts, remembers and develops its own personality. Feed it, play with it, talk to it and discover how your little friendship grows over time."
5. **1:10–1:30** — "Every interaction becomes part of the journey. Play mini-games, discover new experiences, personalize your companion's world and watch it evolve through six exciting stages."
6. **1:30–1:45** — "And with its browser integration, your little friend is never far away. A familiar companion, just a click away, ready whenever you are."
7. **1:45–1:55** — "Discover new personalities. Create your own adventures. Build a little world that feels uniquely yours."
8. **1:55–2:00** — "PAWBIT. A little friend. A whole new world."

---

## 7. Quality control performed

- Container verified with ffprobe: 120.000 s, 2880 frames, 24/1 fps, 3840×2160, H.264 High, AAC stereo 48 kHz, 120.000 s.
- Full decode with ffmpeg: zero errors. Fast-start (`moov` at front) enabled.
- Audio measured on the final MP4: −13.4 LUFS integrated, LRA 4.4 LU, true peak −1.0 dBFS.
- Timing/sync check on the final MP4: first light appears at 0:00.42 (film cue 0:00.50, audio shifted by the measured 0.080 s
  capture lead), hatch flash peaks at 0:14.92, scene flashes at 0:29.83, 0:33.12, 0:45.71, 0:49.92, 1:09.75, 1:17.00,
  1:26.92, 1:29.67, 1:44.50; fade to black completes by 1:59.83. No cumulative drift.
- 59 frames extracted across all scenes from the final MP4 and reviewed visually (interfaces, all 12 companions,
  six evolution stages, extension popup and side panel, final lockup, fades).
- Not verified: the audio was measured, not auditioned by ear (no listening check of voice pronunciation, musical
  balance or SFX levels); the film was not played through external TV/broadcast hardware or third-party players;
  Content ID clearance was not run.
