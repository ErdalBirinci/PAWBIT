/**
 * Dev tool: render a contact sheet PNG of every pixel icon at its catalogue palette.
 * Usage: npx tsx scripts/icon-contact-sheet.ts [outfile]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { deflateSync } from 'node:zlib';
import { iconOps, ICON_NAMES, type IconPalette } from '../packages/engine/src/art/icons';
import { FOODS } from '../packages/engine/src/foods';
import { ITEMS } from '../packages/engine/src/items';
import { ACHIEVEMENTS } from '../packages/engine/src/quests';

const out = process.argv[2] || 'docs/assets/icons-contact-sheet.png';
const CELL = 4; // px per icon pixel (32 grid -> 128 px tile)
const TILE = 32 * CELL;
const COLS = 8;
const PAD = 14;
const LABEL = 20;
const ROW_H = TILE + LABEL + PAD;
const W = COLS * (TILE + PAD) + PAD;

const DEFAULT_PAL: IconPalette = ['#FFD166', '#FF8FB8', '#8B6CFF'];
const GOLD_PAL: IconPalette = ['#FFE066', '#FFB84D', '#FF8FB8'];

const entries: { icon: string; palette: IconPalette }[] = [];
const seen = new Set<string>();
const add = (icon: string, palette: string[] | undefined) => {
  if (seen.has(icon)) return;
  seen.add(icon);
  entries.push({ icon, palette: [(palette?.[0] || DEFAULT_PAL[0]) as string, (palette?.[1] || DEFAULT_PAL[1]) as string, (palette?.[2] || DEFAULT_PAL[2]) as string] });
};
for (const f of FOODS) add(f.icon, f.palette);
for (const i of ITEMS) add(i.icon, i.palette);
for (const a of ACHIEVEMENTS) add(a.icon, a.icon === 'heart' || a.icon === 'bowl' ? undefined : GOLD_PAL);
for (const n of ICON_NAMES) add(n, undefined);

const ROWS = Math.ceil(entries.length / COLS);
const H = PAD + ROWS * ROW_H;

const buf = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    buf[i] = 20 + Math.round((y / H) * 14);
    buf[i + 1] = 15 + Math.round((y / H) * 8);
    buf[i + 2] = 42 + Math.round((x / W) * 20);
    buf[i + 3] = 255;
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(f, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function fill(x: number, y: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  buf[i] = 221;
  buf[i + 1] = 208;
  buf[i + 2] = 255;
  buf[i + 3] = 255;
}
function rect(x0: number, y0: number, w: number, h: number, c: string): void {
  const [r, g, b] = hexToRgb(c);
  const x1 = Math.min(W, x0 + w), y1 = Math.min(H, y0 + h);
  for (let y = Math.max(0, y0); y < y1; y++) {
    for (let x = Math.max(0, x0); x < x1; x++) {
      const i = (y * W + x) * 4;
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
      buf[i + 3] = 255;
    }
  }
}

// 3x5 pixel font for the icon labels (A-Z, 0-9, dash).
const FONT: Record<string, string[]> = {
  A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'], F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'], H: ['101', '101', '111', '101', '101'], I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'], K: ['101', '101', '110', '101', '101'], L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'], N: ['101', '111', '111', '111', '101'], O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'], Q: ['010', '101', '101', '111', '011'], R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'], U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'], W: ['101', '101', '111', '111', '101'], X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'],
  '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['110', '001', '010', '100', '111'],
  '3': ['110', '001', '010', '001', '110'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '110', '001', '110'],
  '6': ['011', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '110'], '-': ['000', '000', '111', '000', '000'],
};
function label(text: string, cx: number, y0: number, scale = 2): void {
  const s = text.toUpperCase();
  const w = s.length * 4 * scale - scale;
  let x = Math.round(cx - w / 2);
  for (const ch of s) {
    const g = FONT[ch];
    if (g) {
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r][c] === '1') {
        for (let yy = 0; yy < scale; yy++) for (let xx = 0; xx < scale; xx++) fill(x + c * scale + xx, y0 + r * scale + yy);
      }
    }
    x += 4 * scale;
  }
}

entries.forEach((e, idx) => {
  const cx = PAD + (idx % COLS) * (TILE + PAD);
  const cy = PAD + Math.floor(idx / COLS) * ROW_H;
  // tile background
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const i = ((cy + y) * W + (cx + x)) * 4;
    buf[i] = 34; buf[i + 1] = 29; buf[i + 2] = 66; buf[i + 3] = 255;
  }
  for (const op of iconOps(e.icon, e.palette)) {
    rect(cx + op.x * CELL, cy + op.y * CELL, op.w * CELL, op.h * CELL, op.c);
  }
  label(e.icon, cx + TILE / 2, cy + TILE + 6);
});

// PNG encode
function crc32(data: Buffer): number {
  let c: number;
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const raw = Buffer.alloc((W * 4 + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (W * 4 + 1)] = 0;
  buf.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
}
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
console.log('wrote', out, `${W}x${H}`, entries.length, 'icons:', entries.map((e) => e.icon).join(' '));
