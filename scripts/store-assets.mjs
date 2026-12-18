#!/usr/bin/env node
// Generates branded PAWBIT Chrome Web Store visual assets with Playwright.
// Usage:
//   node scripts/store-assets.mjs
//   node scripts/store-assets.mjs --capture path/to/real-screenshot.png --title "Care from the side panel" [--subtitle "..."] [--out my-slide.png]
// Requires the local @playwright/test dependency and a browser (installed Chrome on Windows,
// bundled Chromium on Linux). No network access is used; fonts and images are embedded.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'apps', 'extension', 'release', 'store');
const CONTACT_SHEET = join(ROOT, 'docs', 'assets', 'pets-contact-sheet.png');
const ICON_FILE = join(ROOT, 'apps', 'extension', 'assets', 'icons', 'icon128.png');

function fail(message) {
  console.error(`store-assets: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const opts = { capture: null, title: null, subtitle: null, out: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!['--capture', '--title', '--subtitle', '--out'].includes(arg)) fail(`unknown option: ${arg}`);
    const value = argv[++i];
    if (!value || value.startsWith('--')) fail(`missing value for ${arg}`);
    opts[arg.slice(2)] = value;
  }
  if (!opts.capture && (opts.title || opts.subtitle || opts.out)) {
    fail('--title, --subtitle and --out can be used only together with --capture <png>.');
  }
  return opts;
}

function fileToDataUri(file, mime) {
  return `data:${mime};base64,${readFileSync(file).toString('base64')}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fontFace(family, weight, relativePath) {
  const file = join(ROOT, relativePath);
  if (!existsSync(file)) return '';
  return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url(${fileToDataUri(file, 'font/woff2')}) format('woff2');}`;
}

const fontsCss = [
  fontFace('Silkscreen', 700, 'node_modules/@fontsource/silkscreen/files/silkscreen-latin-700-normal.woff2'),
  fontFace('Fredoka', 600, 'node_modules/@fontsource/fredoka/files/fredoka-latin-600-normal.woff2'),
  fontFace('Nunito', 400, 'node_modules/@fontsource/nunito/files/nunito-latin-400-normal.woff2'),
  fontFace('Nunito', 800, 'node_modules/@fontsource/nunito/files/nunito-latin-800-normal.woff2'),
].join('\n');

if (!existsSync(CONTACT_SHEET)) fail(`missing asset: ${relative(ROOT, CONTACT_SHEET)}`);
if (!existsSync(ICON_FILE)) fail(`missing asset: ${relative(ROOT, ICON_FILE)}`);

const sheetUri = fileToDataUri(CONTACT_SHEET, 'image/png');
const iconUri = fileToDataUri(ICON_FILE, 'image/png');

const BASE_CSS = `
${fontsCss}
*{box-sizing:border-box}
html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#120e2b;color:#f7f2ff;font-family:'Nunito','Segoe UI',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
:root{--sheet:url(${sheetUri});--icon:url(${iconUri});--ink:#090618;--bg:#120e2b;--bg2:#1c1548;--text:#f7f2ff;--muted:#c5b9e6;--lav:#c9b8ff;--pink:#ff8fb8;--gold:#ffd166;--mint:#6fe7c8;--sky:#7fd8ff;--coral:#ff7a6b;--purple:#8b6cff}
.slide,.tile,.marquee{position:relative;overflow:hidden;color:var(--text);background:
  radial-gradient(640px 430px at 8% -8%, rgba(139,108,255,.44), transparent 64%),
  radial-gradient(540px 380px at 98% 10%, rgba(255,143,184,.23), transparent 64%),
  linear-gradient(158deg,#120e2b 0%,#1d1649 55%,#141034 100%)}
.grid{position:absolute;inset:0;pointer-events:none;background-image:
  linear-gradient(rgba(201,184,255,.055) 1px,transparent 1px),
  linear-gradient(90deg,rgba(201,184,255,.055) 1px,transparent 1px);
  background-size:32px 32px;mask-image:linear-gradient(180deg,rgba(0,0,0,.75),rgba(0,0,0,.15))}
.stars{position:absolute;inset:0;pointer-events:none;background-image:
  radial-gradient(2px 2px at 12% 18%,rgba(255,255,255,.8),transparent 60%),
  radial-gradient(2px 2px at 32% 70%,rgba(255,209,102,.75),transparent 60%),
  radial-gradient(2px 2px at 58% 14%,rgba(201,184,255,.8),transparent 60%),
  radial-gradient(2px 2px at 78% 42%,rgba(255,255,255,.65),transparent 60%),
  radial-gradient(2px 2px at 90% 80%,rgba(255,143,184,.7),transparent 60%),
  radial-gradient(2px 2px at 22% 90%,rgba(127,216,255,.7),transparent 60%);
  background-size:460px 460px;opacity:.7}
.corner{position:absolute;width:18px;height:18px;background:var(--gold);border:3px solid var(--ink);z-index:20;pointer-events:none}
.corner.tl{top:16px;left:16px;box-shadow:24px 0 0 var(--pink),0 24px 0 var(--pink)}
.corner.tr{top:16px;right:16px;background:var(--mint);box-shadow:-24px 0 0 var(--lav),0 24px 0 var(--lav)}
.corner.bl{bottom:16px;left:16px;background:var(--pink);box-shadow:24px 0 0 var(--gold),0 -24px 0 var(--gold)}
.corner.br{bottom:16px;right:16px;background:var(--sky);box-shadow:-24px 0 0 var(--mint),0 -24px 0 var(--mint)}
.slide{width:1280px;height:800px}
.slide::before{content:'';position:absolute;inset:16px;border:3px solid rgba(201,184,255,.3);border-radius:3px;pointer-events:none;z-index:10}
.topbar{position:relative;z-index:4;height:78px;padding:18px 56px 0;display:flex;align-items:center;justify-content:space-between}
.brand{display:flex;align-items:center;gap:13px}
.brand img{width:48px;height:48px;image-rendering:pixelated;border:3px solid var(--ink);border-radius:9px;box-shadow:3px 3px 0 #070512}
.brand-name{font-family:'Silkscreen','Courier New',monospace;font-size:22px;letter-spacing:2px;line-height:1}
.brand-sub{display:block;margin-top:5px;font-size:11px;font-weight:800;letter-spacing:1.4px;color:var(--lav);text-transform:uppercase}
.top-note{font-family:'Silkscreen','Courier New',monospace;font-size:11px;letter-spacing:1.4px;color:var(--lav);padding:8px 13px;border:2px solid rgba(201,184,255,.36);background:rgba(18,14,43,.6);box-shadow:3px 3px 0 #070512}
.stage{position:relative;z-index:4;height:644px;padding:6px 56px 0;display:flex;align-items:center;gap:44px}
.copy{width:510px;flex:none}
.copy.wide{width:560px}
.eyebrow{font-family:'Silkscreen','Courier New',monospace;font-size:13px;letter-spacing:1.8px;color:var(--gold);margin:0 0 20px;text-transform:uppercase}
.copy h1{margin:0;font-family:'Fredoka','Nunito',sans-serif;font-weight:600;font-size:59px;line-height:1.03;letter-spacing:-1.2px}
.copy h1 .accent{display:block;color:var(--lav)}
.copy h1 .accent.pink{color:var(--pink)}
.copy h1 .accent.mint{color:var(--mint)}
.sub{margin:22px 0 0;font-size:20px;line-height:1.48;font-weight:400;color:#d7cdf2;max-width:500px}
.chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:28px}
.chip{display:inline-flex;align-items:center;gap:8px;padding:9px 13px;border:2px solid rgba(201,184,255,.4);border-radius:8px;background:rgba(255,255,255,.06);box-shadow:3px 3px 0 #070512;font-size:15px;font-weight:800;color:var(--text);white-space:nowrap}
.chip i{display:inline-block;width:10px;height:10px;background:var(--pink);box-shadow:0 0 0 2px rgba(9,6,24,.6)}
.chip.gold i{background:var(--gold)}
.chip.mint i{background:var(--mint)}
.chip.lav i{background:var(--lav)}
.chip.sky i{background:var(--sky)}
.footer{position:relative;z-index:4;height:78px;padding:0 56px 18px;display:flex;align-items:flex-end;justify-content:space-between;gap:20px;color:#a99bcf;font-size:14px;font-weight:800}
.footer .mode{font-family:'Silkscreen','Courier New',monospace;font-size:10px;letter-spacing:1.3px;color:var(--lav);opacity:.9}
.art{position:relative;flex:1;height:100%;display:flex;align-items:center;justify-content:center;min-width:0}
.sprite{width:var(--s);height:var(--s);flex:none;background-image:var(--sheet);background-repeat:no-repeat;background-size:calc(var(--s) * 4) calc(var(--s) * 4);background-position:calc(var(--col) * var(--s) * -1) calc(var(--row) * var(--s) * -1);image-rendering:pixelated;image-rendering:crisp-edges}
.pet-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 8px 12px;border:3px solid var(--ink);border-radius:16px;background:#161130;box-shadow:7px 7px 0 #070512, inset 0 0 0 2px rgba(201,184,255,.26)}
.pet-card .name{font-family:'Fredoka',sans-serif;font-weight:600;font-size:21px;line-height:1.1}
.pet-card .tag{font-size:11px;font-weight:800;letter-spacing:.8px;color:var(--lav);text-transform:uppercase}
.panel{position:relative;border:3px solid var(--ink);border-radius:18px;background:linear-gradient(165deg,#231c55,#171233);box-shadow:9px 9px 0 #070512, inset 0 0 0 2px rgba(201,184,255,.28);overflow:hidden}
.panel::after{content:'';position:absolute;inset:0;pointer-events:none;border-radius:14px;box-shadow:inset 0 0 42px rgba(8,5,24,.35)}
.float-chip{position:absolute;z-index:6;display:inline-flex;align-items:center;gap:8px;padding:8px 11px;border:2px solid var(--ink);border-radius:8px;background:#231c55;box-shadow:4px 4px 0 #070512;font-weight:800;font-size:14px;color:var(--text)}
.float-chip i{width:9px;height:9px;background:var(--gold);display:inline-block}
.mini-label{font-family:'Silkscreen','Courier New',monospace;font-size:10px;letter-spacing:1.2px;color:var(--lav);text-transform:uppercase}
.stat-row{display:flex;align-items:center;gap:11px}
.stat-name{width:94px;font-size:13px;font-weight:800;color:var(--muted)}
.stat-val{width:30px;text-align:right;font-size:13px;font-weight:800;font-variant-numeric:tabular-nums}
.pbar{flex:1;height:15px;border:2px solid #090618;border-radius:4px;background:rgba(8,5,24,.55);overflow:hidden;position:relative}
.pbar span{display:block;height:100%;background:var(--c,var(--pink));box-shadow:inset 0 2px 0 rgba(255,255,255,.25)}
.pbar::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(10% - 2px),rgba(9,6,25,.7) calc(10% - 2px) 10%)}
.action-chip{display:flex;align-items:center;justify-content:center;gap:7px;padding:10px 8px;border:2px solid rgba(201,184,255,.34);border-radius:9px;background:rgba(255,255,255,.055);font-size:13px;font-weight:800;color:var(--text);box-shadow:2px 2px 0 #070512;white-space:nowrap}
.action-chip i{width:9px;height:9px;background:var(--mint);display:inline-block}
.dots{display:flex;gap:5px}
.dots span{width:8px;height:8px;background:rgba(201,184,255,.32);display:block}
.dots span.on{background:var(--pink)}

/* Promo tile */
.tile{width:440px;height:280px;padding:22px 24px;display:flex;align-items:center;gap:18px}
.tile::before{content:'';position:absolute;inset:9px;border:2px solid rgba(201,184,255,.3);pointer-events:none;z-index:10}
.tile-copy{position:relative;z-index:4;flex:1;min-width:0}
.tile-brand{display:flex;align-items:center;gap:9px;margin-bottom:12px}
.tile-brand img{width:30px;height:30px;image-rendering:pixelated;border:2px solid var(--ink);border-radius:6px;box-shadow:2px 2px 0 #070512}
.tile-brand span{font-family:'Silkscreen','Courier New',monospace;font-size:16px;letter-spacing:1.6px}
.tile h2{font-family:'Fredoka',sans-serif;font-size:27px;font-weight:600;line-height:1.04;margin:0;letter-spacing:-.5px}
.tile h2 em{font-style:normal;color:var(--pink);display:block}
.tile p{margin:9px 0 0;font-size:12px;font-weight:800;color:var(--muted);line-height:1.35}
.tile-art{position:relative;z-index:4;width:142px;height:142px;flex:none;display:flex;align-items:center;justify-content:center;border:3px solid var(--ink);border-radius:14px;background:#161130;box-shadow:5px 5px 0 #070512, inset 0 0 0 2px rgba(201,184,255,.26);transform:rotate(2.5deg)}
.tile .corner{width:12px;height:12px;border-width:2px}
.tile .corner.tl{top:8px;left:8px;box-shadow:14px 0 0 var(--pink),0 14px 0 var(--pink)}
.tile .corner.br{bottom:8px;right:8px;box-shadow:-14px 0 0 var(--mint),0 -14px 0 var(--mint)}

/* Marquee */
.marquee{width:1400px;height:560px;padding:46px 64px;display:flex;align-items:center;gap:48px}
.marquee::before{content:'';position:absolute;inset:14px;border:3px solid rgba(201,184,255,.3);pointer-events:none;z-index:10}
.marquee-copy{position:relative;z-index:4;width:650px;flex:none}
.marquee-brand{display:flex;align-items:center;gap:12px;margin-bottom:21px}
.marquee-brand img{width:46px;height:46px;image-rendering:pixelated;border:3px solid var(--ink);border-radius:8px;box-shadow:3px 3px 0 #070512}
.marquee-brand span{font-family:'Silkscreen','Courier New',monospace;font-size:21px;letter-spacing:2px}
.marquee h2{font-family:'Fredoka',sans-serif;font-weight:600;font-size:55px;line-height:1.02;letter-spacing:-1.1px;margin:0}
.marquee h2 em{font-style:normal;color:var(--lav);display:block}
.marquee p{margin:17px 0 0;font-size:20px;line-height:1.45;color:#d7cdf2;max-width:610px}
.marquee .chips{margin-top:24px}
.marquee-art{position:relative;z-index:4;flex:1;height:440px}
.marquee-art .pet-card{position:absolute}
.marquee .corner{width:16px;height:16px}
.marquee .corner.tl{top:12px;left:12px;box-shadow:20px 0 0 var(--pink),0 20px 0 var(--pink)}
.marquee .corner.tr{top:12px;right:12px;box-shadow:-20px 0 0 var(--lav),0 20px 0 var(--lav)}
.marquee .corner.bl{bottom:12px;left:12px;box-shadow:20px 0 0 var(--gold),0 -20px 0 var(--gold)}
.marquee .corner.br{bottom:12px;right:12px;box-shadow:-20px 0 0 var(--mint),0 -20px 0 var(--mint)}
`;

function corners() {
  return '<i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>';
}

function sprite(col, row, size) {
  return `<div class="sprite" style="--s:${size}px;--col:${col};--row:${row}"></div>`;
}

function petCard(col, row, size, name, tag, extraStyle = '') {
  return `<div class="pet-card" style="${extraStyle}">${sprite(col, row, size)}<div class="name">${escapeHtml(name)}</div><div class="tag">${escapeHtml(tag)}</div></div>`;
}

function pageHtml(body, css = '') {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE_CSS}\n${css}</style></head><body>${body}</body></html>`;
}

function slideChrome({ index, note, copy, art, footerLeft, footerRight, slideClass = '' }) {
  return `<div class="slide ${slideClass}">
  <div class="grid"></div><div class="stars"></div>${corners()}
  <header class="topbar">
    <div class="brand"><img src="${iconUri}" alt=""><span><span class="brand-name">PAWBIT</span><span class="brand-sub">A little friend for your browser</span></span></div>
    <span class="top-note">${escapeHtml(note)}</span>
  </header>
  <main class="stage">
    <section class="copy">${copy}</section>
    <section class="art">${art}</section>
  </main>
  <footer class="footer"><span>${escapeHtml(footerLeft)}</span><span class="dots">${[1, 2, 3, 4, 5].map((n) => `<span class="${n === index ? 'on' : ''}"></span>`).join('')}</span><span class="mode">${escapeHtml(footerRight)}</span></footer>
</div>`;
}

// ── Slide 1: companion showcase ───────────────────────────────────────────
const slide1 = slideChrome({
  index: 1,
  note: '01 · LIVING COMPANION',
  copy: `<p class="eyebrow">A little friend, always nearby</p>
    <h1>A living pixel companion <span class="accent pink">in your browser</span></h1>
    <p class="sub">Pick one of twelve original friends, care for them, and watch them grow through six evolution stages — even while Chrome is closed.</p>
    <div class="chips"><span class="chip lav"><i></i>12 companions</span><span class="chip mint"><i></i>6 stages</span><span class="chip gold"><i></i>Offline catch-up</span></div>`,
  art: `<div style="position:relative;width:570px;height:500px">
    <div class="pet-card" style="position:absolute;left:16px;top:44px;transform:rotate(-4deg)">${sprite(0, 0, 218)}<div class="name">Fixo</div><div class="tag">Curious fox</div></div>
    <div class="pet-card" style="position:absolute;left:214px;top:100px;z-index:2;transform:rotate(1.5deg)">${sprite(1, 0, 226)}<div class="name">Mochi</div><div class="tag">Cozy companion</div></div>
    <div class="pet-card" style="position:absolute;left:396px;top:226px;transform:rotate(4deg)">${sprite(3, 2, 190)}<div class="name">Byte</div><div class="tag">Little robot</div></div>
    <span class="float-chip" style="left:0;top:8px"><i style="background:var(--gold)"></i>+25 XP</span>
    <span class="float-chip" style="right:2px;top:26px"><i style="background:var(--pink)"></i>Bond +3</span>
    <span class="float-chip" style="left:166px;bottom:6px"><i style="background:var(--mint)"></i>Lv 12 · Teen stage</span>
  </div>`,
  footerLeft: 'Original pixel art. Real needs. No death mechanic — care always helps.',
  footerRight: 'Screenshot 1 of 5',
});

// ── Slide 2: care board ───────────────────────────────────────────────────
const stat = (name, value, color) => `<div class="stat-row"><span class="stat-name">${name}</span><div class="pbar" style="--c:${color}"><span style="width:${value}%"></span></div><span class="stat-val">${value}</span></div>`;
const slide2 = slideChrome({
  index: 2,
  note: '02 · CARE & PLAY',
  copy: `<p class="eyebrow">Care in one click</p>
    <h1>Feed, play &amp; care <span class="accent mint">from the side panel</span></h1>
    <p class="sub">Keep hunger, energy, happiness and health in view. Quick care actions update your real pet on the server.</p>
    <div class="chips"><span class="chip gold"><i></i>Easy care</span><span class="chip pink"><i></i>Real-time stats</span><span class="chip lav"><i></i>Gentle reminders</span></div>`,
  art: `<div class="panel" style="width:566px;padding:20px;display:flex;flex-direction:column;gap:16px">
    <div style="display:flex;gap:18px;align-items:center">
      <div style="width:190px;height:190px;flex:none;border:3px solid var(--ink);border-radius:14px;background:#161130;box-shadow:4px 4px 0 #070512, inset 0 0 0 2px rgba(201,184,255,.26);display:flex;align-items:center;justify-content:center;transform:rotate(-1.5deg)">${sprite(0, 0, 172)}</div>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><div><div style="font-family:'Fredoka',sans-serif;font-size:25px;font-weight:600;line-height:1">Fixo</div><div class="mini-label" style="margin-top:4px">Teen · Lv 12</div></div><span class="chip mint" style="padding:6px 10px;font-size:12px">Happy to see you</span></div>
        ${stat('Hunger', 78, '#FFB84D')}${stat('Energy', 64, '#FFD166')}${stat('Happiness', 92, '#FF8FB8')}${stat('Health', 88, '#FF7A6B')}
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;border-top:2px dashed rgba(201,184,255,.2);padding-top:14px">
      <span class="action-chip"><i style="background:#FFB84D"></i>Feed</span><span class="action-chip"><i style="background:#7FD8FF"></i>Water</span><span class="action-chip"><i style="background:#FF8FB8"></i>Pet</span><span class="action-chip"><i style="background:#FFD166"></i>Play</span><span class="action-chip"><i style="background:#C9B8FF"></i>Sleep</span>
    </div>
    <span class="float-chip" style="right:-12px;top:-14px"><i style="background:var(--pink)"></i>Care feels rewarding</span>
  </div>`,
  footerLeft: 'Care actions are real server actions. Stats also tick locally between syncs.',
  footerRight: 'Screenshot 2 of 5',
});

const flagCss = `
.page-illus{width:566px;height:452px;border:3px solid var(--ink);border-radius:16px;background:#f7f1ff;box-shadow:9px 9px 0 #070512;overflow:hidden;position:relative}
.page-illus .bar{height:32px;background:#e7ddfb;border-bottom:2px solid #cbbce9;display:flex;align-items:center;gap:6px;padding:0 12px}
.page-illus .bar i{width:9px;height:9px;border-radius:50%;background:#ff8fb8;display:block}
.page-illus .bar i:nth-child(2){background:#ffd166}.page-illus .bar i:nth-child(3){background:#6fe7c8}
.page-illus .bar span{flex:1;height:13px;margin-left:8px;background:#fff;border:1px solid #d6c9f0;border-radius:6px}
.page-illus .body{padding:22px;display:flex;flex-direction:column;gap:12px}
.page-illus .line{height:10px;border-radius:4px;background:#d9cdf2}
.page-illus .line.short{width:42%}.page-illus .line.mid{width:66%}
.page-illus .blocks{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:6px}
.page-illus .blocks span{height:84px;border-radius:10px;background:#ece3ff;border:2px solid #d5c5f2}
.page-illus .float-pet{position:absolute;right:34px;bottom:30px;width:206px;padding:10px 10px 13px;border:3px solid var(--ink);border-radius:16px;background:#161130;box-shadow:7px 7px 0 rgba(9,6,24,.55), inset 0 0 0 2px rgba(201,184,255,.3);display:flex;flex-direction:column;align-items:center;gap:2px;transform:rotate(2deg)}
.page-illus .float-pet .name{font-family:'Fredoka',sans-serif;font-family:'Fredoka',sans-serif;font-size:20px;font-weight:600;color:var(--text)}
.page-illus .float-pet .mini-label{color:var(--lav)}
.page-illus .bubble{position:absolute;left:30px;bottom:56px;padding:10px 13px;border:2px solid var(--ink);border-radius:10px;background:var(--lav);color:#1a1238;font-weight:800;font-size:14px;box-shadow:4px 4px 0 rgba(9,6,24,.4)}
`;
// ── Slide 3: floating friend ──────────────────────────────────────────────
const slideFloating = slideChrome({
  index: 3,
  note: '03 · FLOATING FRIEND',
  copy: `<p class="eyebrow">Only where you invite them</p>
    <h1>A little friend <span class="accent">on the pages you choose</span></h1>
    <p class="sub">Turn on the floating companion for a site and it appears right beside your work. Off by default. Hidden on banking, webmail and password sites.</p>
    <div class="chips"><span class="chip mint"><i></i>Opt-in overlay</span><span class="chip lav"><i></i>No page reading</span><span class="chip pink"><i></i>Easy to hide</span></div>`,
  art: `<div class="page-illus">
    <div class="bar"><i></i><i></i><i></i><span></span></div>
    <div class="body"><div class="line short"></div><div class="line"></div><div class="line mid"></div><div class="blocks"><span></span><span></span><span></span><span></span></div></div>
    <div class="bubble">Hi! Need a little break?</div>
    <div class="float-pet">${sprite(1, 0, 180)}<div class="name">Mochi</div><div class="mini-label">Floating companion</div></div>
  </div>`,
  footerLeft: 'The overlay reads only its own settings and the current hostname to check your exclusion list.',
  footerRight: 'Screenshot 3 of 5',
});

// ── Slide 4: chat, quests, mini-games ─────────────────────────────────────
const featureCard = (title, text, color) => `<div style="display:flex;gap:13px;align-items:flex-start;padding:14px 15px;border:2px solid rgba(201,184,255,.3);border-radius:12px;background:rgba(255,255,255,.055);box-shadow:3px 3px 0 #070512"><span style="width:14px;height:14px;flex:none;margin-top:4px;background:${color};box-shadow:0 0 0 2px #090618"></span><span><strong style="display:block;font-family:'Fredoka',sans-serif;font-size:19px;font-weight:600;line-height:1.15">${title}</strong><span style="display:block;margin-top:4px;font-size:14px;font-weight:800;color:var(--muted);line-height:1.4">${text}</span></span></div>`;
const slide4 = slideChrome({
  index: 4,
  note: '04 · MORE TO SHARE',
  copy: `<p class="eyebrow">Never a dull moment</p>
    <h1>Chat, quests and <span class="accent pink">ten mini-games</span></h1>
    <p class="sub">Talk with a companion that remembers you, collect daily quests and play quick games that reward coins, XP and happiness.</p>
    <div class="chips"><span class="chip pink"><i></i>Local persona fallback</span><span class="chip gold"><i></i>22 achievements</span><span class="chip mint"><i></i>10 mini-games</span></div>`,
  art: `<div class="panel" style="width:566px;padding:20px;display:flex;gap:18px;align-items:center">
    <div style="width:214px;flex:none;display:flex;flex-direction:column;align-items:center;gap:10px">
      <div style="width:196px;height:196px;border:3px solid var(--ink);border-radius:14px;background:#161130;box-shadow:4px 4px 0 #070512, inset 0 0 0 2px rgba(201,184,255,.26);display:flex;align-items:center;justify-content:center;transform:rotate(-1.5deg)">${sprite(3, 2, 176)}</div>
      <span class="mini-label">Byte · always awake</span>
      <div style="padding:9px 12px;border:2px solid var(--ink);border-radius:10px;background:var(--lav);color:#1a1238;font-size:13px;font-weight:800;line-height:1.35;text-align:center">“Running comfort protocol: one beep for sympathy, two for a joke.”</div>
    </div>
    <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:10px">
      ${featureCard('AI chat with memories', 'Replies in your companion’s own voice. Works without an external AI key.', '#FF8FB8')}
      ${featureCard('Daily quests & achievements', 'Small goals, bonus coins and 22 collectible achievements.', '#FFD166')}
      ${featureCard('Ten mini-games', 'Quick arcade rounds with server-checked rewards.', '#6FE7C8')}
      ${featureCard('Six evolution stages', 'Care and play shape one of three adult branches.', '#C9B8FF')}
    </div>
  </div>`,
  footerLeft: 'AI replies are clearly labelled. Chat is fictional and never changes stats.',
  footerRight: 'Screenshot 4 of 5',
});

// ── Slide 5: sync ─────────────────────────────────────────────────────────
const slide5 = slideChrome({
  index: 5,
  note: '05 · SYNC EVERYWHERE',
  copy: `<p class="eyebrow">One account, every screen</p>
    <h1>Sign in and sync <span class="accent mint">across devices</span></h1>
    <p class="sub">Use the popup, the side panel or the full web app. Your companion keeps living while you are away, and picks up where you left off.</p>
    <div class="chips"><span class="chip lav"><i></i>Same pet everywhere</span><span class="chip mint"><i></i>Safe offline progress</span><span class="chip gold"><i></i>Mute any reminder</span></div>`,
  art: `<div style="position:relative;width:570px;height:470px">
    <div class="panel" style="position:absolute;left:4px;top:44px;width:254px;height:330px;padding:16px;display:flex;flex-direction:column;align-items:center;gap:10px;transform:rotate(-2.5deg)">
      <span class="mini-label" style="align-self:flex-start">Side panel</span>
      <div style="width:178px;height:178px;border:3px solid var(--ink);border-radius:14px;background:#161130;box-shadow:4px 4px 0 #070512, inset 0 0 0 2px rgba(201,184,255,.26);display:flex;align-items:center;justify-content:center">${sprite(1, 1, 160)}</div>
      <div style="font-family:'Fredoka',sans-serif;font-weight:600;font-size:21px">Lumi</div>
      <span class="chip mint" style="padding:5px 9px;font-size:11px">Synced just now</span>
    </div>
    <div class="panel" style="position:absolute;right:2px;top:126px;width:264px;height:316px;padding:16px;display:flex;flex-direction:column;align-items:center;gap:10px;transform:rotate(2.5deg)">
      <span class="mini-label" style="align-self:flex-start">Full web app</span>
      <div style="width:178px;height:178px;border:3px solid var(--ink);border-radius:14px;background:#161130;box-shadow:4px 4px 0 #070512, inset 0 0 0 2px rgba(201,184,255,.26);display:flex;align-items:center;justify-content:center">${sprite(0, 1, 160)}</div>
      <div style="font-family:'Fredoka',sans-serif;font-weight:600;font-size:21px">Pingu</div>
      <span class="chip lav" style="padding:5px 9px;font-size:11px">Same account</span>
    </div>
    <span class="float-chip" style="left:186px;top:12px"><i style="background:var(--mint)"></i>Cloud sync</span>
    <span class="float-chip" style="left:180px;bottom:12px"><i style="background:var(--gold)"></i>24 h offline catch-up</span>
  </div>`,
  footerLeft: 'No third-party trackers. Social features are friends-only, with reporting built in.',
  footerRight: 'Screenshot 5 of 5',
});

const slide1Css = '';
const slide2Css = '';
const slide4Css = '';
const slide5Css = '';

// ── Promo tile ────────────────────────────────────────────────────────────
const tileHtml = pageHtml(`<div class="tile">
  <div class="grid"></div><div class="stars"></div>${corners()}
  <div class="tile-copy">
    <div class="tile-brand"><img src="${iconUri}" alt=""><span>PAWBIT</span></div>
    <h2>A little friend <em>for your browser.</em></h2>
    <p>Care · Play · Chat · Collect</p>
  </div>
  <div class="tile-art">${sprite(0, 0, 122)}</div>
</div>`);

// ── Marquee tile ──────────────────────────────────────────────────────────
const marqueeHtml = pageHtml(`<div class="marquee">
  <div class="grid"></div><div class="stars"></div>${corners()}
  <div class="marquee-copy">
    <div class="marquee-brand"><img src="${iconUri}" alt=""><span>PAWBIT</span></div>
    <h2>A living pixel companion <em>for your browser.</em></h2>
    <p>Pick from twelve original friends. Feed, play, chat and watch them grow — from the popup, the side panel or a floating friend.</p>
    <div class="chips"><span class="chip lav"><i></i>12 companions</span><span class="chip pink"><i></i>10 mini-games</span><span class="chip mint"><i></i>Opt-in floating friend</span><span class="chip gold"><i></i>Offline progression</span></div>
  </div>
  <div class="marquee-art">
    <div class="pet-card" style="left:18px;top:8px;transform:rotate(-3deg)">${sprite(0, 0, 146)}<div class="name" style="font-size:18px">Fixo</div><div class="tag">Curious fox</div></div>
    <div class="pet-card" style="left:238px;top:24px;transform:rotate(2deg);z-index:2">${sprite(1, 0, 146)}<div class="name" style="font-size:18px">Mochi</div><div class="tag">Cozy companion</div></div>
    <div class="pet-card" style="left:82px;top:228px;transform:rotate(2deg);z-index:3">${sprite(1, 1, 146)}<div class="name" style="font-size:18px">Lumi</div><div class="tag">Gentle friend</div></div>
    <div class="pet-card" style="left:310px;top:240px;transform:rotate(-2deg);z-index:4">${sprite(3, 2, 146)}<div class="name" style="font-size:18px">Byte</div><div class="tag">Little robot</div></div>
    <span class="float-chip" style="right:-4px;top:2px"><i></i>+25 XP</span>
  </div>
</div>`);

function captureHtml({ title, subtitle, captureUri }) {
  const css = `
  .capture-stage{height:100%;display:flex;align-items:center;gap:40px}
  .capture-copy{width:340px;flex:none}
  .capture-copy h1{font-family:'Fredoka',sans-serif;font-size:43px;line-height:1.04;margin:0;letter-spacing:-.8px}
  .capture-copy h1 em{font-style:normal;color:var(--lav);display:block}
  .capture-copy p{margin:20px 0 0;font-size:18px;line-height:1.48;color:#d7cdf2}
  .capture-frame{flex:1;height:550px;border:3px solid var(--ink);border-radius:16px;background:#0e0a24;box-shadow:9px 9px 0 #070512, inset 0 0 0 2px rgba(201,184,255,.28);padding:14px;display:flex;align-items:center;justify-content:center;overflow:hidden}
  .capture-frame img{max-width:100%;max-height:100%;width:auto;height:auto;display:block;image-rendering:auto;border-radius:8px}
  `;
  return pageHtml(`<div class="slide">
    <div class="grid"></div><div class="stars"></div>${corners()}
    <header class="topbar">
      <div class="brand"><img src="${iconUri}" alt=""><span><span class="brand-name">PAWBIT</span><span class="brand-sub">A little friend for your browser</span></span></div>
      <span class="top-note">CHROME WEB STORE</span>
    </header>
    <main class="stage capture-stage" style="padding:10px 56px 0">
      <section class="capture-copy">
        <p class="eyebrow">PAWBIT companion</p>
        <h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(subtitle || '')}</p>
        <div class="chips"><span class="chip mint"><i></i>Real extension screenshot</span></div>
      </section>
      <section class="capture-frame"><img src="${captureUri}" alt=""></section>
    </main>
    <footer class="footer"><span>Chrome Web Store screenshot frame · 1280×800</span><span class="mode">PAWBIT</span></footer>
  </div>`, css);
}

async function launchBrowser() {
  let playwright;
  try {
    playwright = await import('@playwright/test');
  } catch (err) {
    throw new Error(`@playwright/test is not installed (${err instanceof Error ? err.message : String(err)}). Run "npm install" first.`);
  }
  const { chromium } = playwright;
  const attempts = process.platform === 'win32' ? [{ channel: 'chrome' }, {}] : [{}, { channel: 'chrome' }];
  let lastErr;
  for (const options of attempts) {
    try {
      return await chromium.launch({ headless: true, ...options });
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(
    `no Playwright browser available. On Windows install Chrome; on Linux run "npx playwright install --with-deps chromium". ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`,
  );
}

async function renderPng(page, html, width, height, outPath) {
  await page.setViewportSize({ width, height });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await Promise.all(
      Array.from(document.images).map((img) =>
        img.complete ? Promise.resolve() : new Promise((resolveImg) => { img.onload = resolveImg; img.onerror = resolveImg; }),
      ),
    );
  });
  const buffer = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width, height } });
  if (buffer.length < 24 || buffer.readUInt32BE(0) !== 0x89504e47) throw new Error(`screenshot for ${basename(outPath)} is not a PNG`);
  const w = buffer.readUInt32BE(16);
  const h = buffer.readUInt32BE(20);
  if (w !== width || h !== height) throw new Error(`${basename(outPath)} is ${w}x${h}, expected ${width}x${height}`);
  writeFileSync(outPath, buffer);
  return { path: outPath, width: w, height: h, bytes: buffer.length };
}

function cleanup(paths, createdDir) {
  for (const p of paths) {
    try { rmSync(p, { force: true }); } catch { /* ignore */ }
  }
  if (createdDir) {
    try { rmSync(createdDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let browser;
  const created = [];
  const dirExisted = existsSync(OUT_DIR);
  try {
    browser = await launchBrowser();
    const context = await browser.newContext({ deviceScaleFactor: 1, offline: true });
    await context.route('**/*', (route) => {
      const url = route.request().url();
      if (url.startsWith('data:') || url.startsWith('about:') || url.startsWith('file:')) return route.continue();
      return route.abort();
    });
    const page = await context.newPage();
    mkdirSync(OUT_DIR, { recursive: true });

    const jobs = [];
    if (args.capture) {
      const capturePath = resolve(process.cwd(), args.capture);
      if (!existsSync(capturePath) || !statSync(capturePath).isFile()) {
        throw new Error(`--capture file not found: ${capturePath}`);
      }
      const outName = args.out ? basename(args.out) : `screenshot-${basename(capturePath, /\.(png|jpe?g|webp)$/i)}.png`;
      if (!/\.png$/i.test(outName)) throw new Error('--out must end with .png');
      const html = captureHtml({
        title: args.title || 'PAWBIT in Chrome',
        subtitle: args.subtitle || 'A living pixel companion in your browser.',
        captureUri: fileToDataUri(capturePath, capturePath.toLowerCase().endsWith('.webp') ? 'image/webp' : capturePath.toLowerCase().endsWith('.jpg') || capturePath.toLowerCase().endsWith('.jpeg') ? 'image/jpeg' : 'image/png'),
      });
      jobs.push({ html, width: 1280, height: 800, name: outName });
    } else {
      jobs.push(
        { html: pageHtml(slide1, slide1Css), width: 1280, height: 800, name: 'screenshot-1-companion.png' },
        { html: pageHtml(slide2, slide2Css), width: 1280, height: 800, name: 'screenshot-2-care-side-panel.png' },
        { html: pageHtml(slideFloating, flagCss), width: 1280, height: 800, name: 'screenshot-3-floating-friend.png' },
        { html: pageHtml(slide4, slide4Css), width: 1280, height: 800, name: 'screenshot-4-chat-quests-games.png' },
        { html: pageHtml(slide5, slide5Css), width: 1280, height: 800, name: 'screenshot-5-sync-devices.png' },
        { html: tileHtml, width: 440, height: 280, name: 'promo-small-440x280.png' },
        { html: marqueeHtml, width: 1400, height: 560, name: 'promo-marquee-1400x560.png' },
      );
    }

    const results = [];
    for (const job of jobs) {
      const outPath = join(OUT_DIR, job.name);
      const res = await renderPng(page, job.html, job.width, job.height, outPath);
      created.push(outPath);
      results.push(res);
    }
    await context.close();

    console.log(`Store assets written to ${relative(ROOT, OUT_DIR).split('\\').join('/')}:`);
    for (const r of results) {
      console.log(` - ${basename(r.path)} (${r.width}x${r.height}, ${(r.bytes / 1024).toFixed(1)} KB)`);
    }
    if (args.capture) {
      console.log('Use this real-screenshot slide for the Chrome Web Store listing after checking the capture has no personal data.');
    } else {
      console.log('These are branded promo/layout slides built from real PAWBIT art and accurate feature copy, not raw extension UI captures.');
      console.log('For listing screenshots, frame real extension captures with: node scripts/store-assets.mjs --capture <png> --title "<headline>" [--subtitle "<line>"]');
    }
  } catch (err) {
    cleanup(created, !dirExisted && created.length > 0 && existsSync(OUT_DIR) ? OUT_DIR : null);
    throw err;
  } finally {
    try { await browser?.close(); } catch { /* ignore */ }
  }
}

main().catch((err) => {
  fail(err instanceof Error ? err.message : String(err));
});
