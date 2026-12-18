/**
 * Dev tool: render a contact sheet PNG of all companion sprites + an egg and clothing overlay.
 * Usage: npx tsx scripts/contact-sheet.ts [outfile]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { deflateSync } from 'node:zlib';
import { petOps, type DrawOp } from '../packages/engine/src/art/render';
import { CHARACTERS } from '../packages/engine/src/characters';

const out = process.argv[2] || 'docs/assets/pets-contact-sheet.png';
const CELL = 8; // px per virtual cell
const SHEET_CELL = 20 * CELL; // 160
const COLS = 4;
const ROWS = 4;
const W = COLS * SHEET_CELL;
const H = ROWS * SHEET_CELL;

const buf = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  buf[i * 4] = 23;
  buf[i * 4 + 1] = 18;
  buf[i * 4 + 2] = 48;
  buf[i * 4 + 3] = 255;
}
// soft vertical gradient
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    buf[i] = 23 + Math.round((y / H) * 14);
    buf[i + 1] = 18 + Math.round((y / H) * 8);
    buf[i + 2] = 48 + Math.round((x / W) * 20);
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function blend(x: number, y: number, c: string, a: number) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const [r, g, b] = hexToRgb(c);
  const i = (y * W + x) * 4;
  buf[i] = Math.round(buf[i] * (1 - a) + r * a);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + g * a);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + b * a);
}

function rasterize(ops: DrawOp[], ox: number, oy: number) {
  for (const op of ops) {
    if (op.c === 'transparent') continue;
    const x0 = Math.round(ox + op.x * CELL);
    const y0 = Math.round(oy + op.y * CELL);
    const x1 = Math.round(ox + (op.x + op.w) * CELL);
    const y1 = Math.round(oy + (op.y + op.h) * CELL);
    const r = op.r ? Math.min(op.r * CELL, (x1 - x0) / 2, (y1 - y0) / 2) : 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (r > 0) {
          const dx = Math.max(x0 + r - x, 0, x - (x1 - r - 1));
          const dy = Math.max(y0 + r - y, 0, y - (y1 - r - 1));
          if (dx * dx + dy * dy > r * r) continue;
        }
        blend(x, y, op.c, op.a ?? 1);
      }
    }
  }
}

CHARACTERS.forEach((ch, idx) => {
  const cx = (idx % COLS) * SHEET_CELL;
  const cy = Math.floor(idx / COLS) * SHEET_CELL;
  const ops = petOps({ characterId: ch.id, stage: 'adult', time: (idx % 3) * 900 + 200, particles: idx % 2 === 0 });
  rasterize(ops, cx, cy);
});
// last cell: legendary with accessory previews on mochi
{
  const cx = ((CHARACTERS.length) % COLS) * SHEET_CELL;
  const cy = Math.floor((CHARACTERS.length) / COLS) * SHEET_CELL;
  rasterize(petOps({ characterId: 'mochi', stage: 'legendary', branchId: 'whisker-waltz', equipped: ['party-hat', 'round-glasses', 'red-scarf'], time: 500 }), cx, cy);
}
{
  const cx = ((CHARACTERS.length + 1) % COLS) * SHEET_CELL;
  const cy = Math.floor((CHARACTERS.length + 1) / COLS) * SHEET_CELL;
  rasterize(petOps({ characterId: 'fixo', stage: 'egg', time: 300 }), cx, cy);
}
{
  const cx = ((CHARACTERS.length + 2) % COLS) * SHEET_CELL;
  const cy = Math.floor((CHARACTERS.length + 2) / COLS) * SHEET_CELL;
  rasterize(petOps({ characterId: 'byte', stage: 'baby', equipped: ['snow-beanie', 'cozy-hoodie', 'fairy-wings'], time: 400 }), cx, cy);
}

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
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;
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
console.log('wrote', out, W + 'x' + H);
