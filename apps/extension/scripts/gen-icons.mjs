// Generates PAWBIT extension icons (16/32/48/128 px PNG) with no dependencies.
// A rounded purple badge with a pink pixel paw and a small gold sparkle.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'assets', 'icons');
mkdirSync(outDir, { recursive: true });

const MASTER = 128;

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
}

function roundedRect(x, y, x0, y0, w, h, r) {
  const cx = Math.max(x0 + r, Math.min(x, x0 + w - r));
  const cy = Math.max(y0 + r, Math.min(y, y0 + h - r));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

function ellipse(x, y, cx, cy, rx, ry) {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

function drawMaster() {
  const buf = new Uint8Array(MASTER * MASTER * 4);
  const top = hexToRgb('#7A5CF0');
  const bottom = hexToRgb('#32237A');
  const border = hexToRgb('#1B1440');
  const pad = hexToRgb('#FF9EC4');
  const padLight = hexToRgb('#FFC7DE');
  const padShade = hexToRgb('#E8669A');
  const gold = hexToRgb('#FFE066');
  const white = [255, 255, 255];

  const put = (x, y, rgb, a = 255) => {
    const i = (y * MASTER + x) * 4;
    buf[i] = rgb[0];
    buf[i + 1] = rgb[1];
    buf[i + 2] = rgb[2];
    buf[i + 3] = a;
  };

  // Paws: 4 toes + 1 pad (computed before background check for layering).
  const inPaw = (x, y) => {
    if (ellipse(x, y, 34, 52, 11.5, 14)) return 'pad'; // toe 1
    if (ellipse(x, y, 64, 44, 12, 15)) return 'pad'; // toe 2 (tallest)
    if (ellipse(x, y, 94, 52, 11.5, 14)) return 'pad'; // toe 3
    if (ellipse(x, y, 47, 86, 24, 20)) return 'pad'; // main pad left lobe
    if (ellipse(x, y, 81, 86, 24, 20)) return 'pad'; // main pad right lobe
    if (ellipse(x, y, 64, 80, 24, 22)) return 'pad'; // main pad centre
    return null;
  };

  // Sparkle: 4-point star at top-right.
  const inSparkle = (x, y) => {
    const sx = 104;
    const sy = 24;
    const dx = Math.abs(x - sx);
    const dy = Math.abs(y - sy);
    return dx + dy <= 11 && dx <= 3.2 && dy <= 3.2 ? dx + dy <= 9 : dx * dy <= 12 && dx + dy <= 12;
  };

  for (let y = 0; y < MASTER; y++) {
    for (let x = 0; x < MASTER; x++) {
      // Rounded square with a transparent margin and a dark outline.
      if (!roundedRect(x + 0.5, y + 0.5, 4, 4, 120, 120, 30)) continue;
      if (!roundedRect(x + 0.5, y + 0.5, 9, 9, 110, 110, 26)) {
        put(x, y, border);
        continue;
      }
      // Background gradient.
      const t = y / MASTER;
      let color = mix(top, bottom, t);
      // Soft top highlight.
      if (roundedRect(x + 0.5, y + 0.5, 18, 12, 92, 20, 10)) color = mix(color, white, 0.2);

      const paw = inPaw(x, y);
      if (paw) {
        color = pad;
        // shading toward bottom of each blob
        if (y > 80 && y < 106) color = mix(pad, padShade, Math.min(1, (y - 80) / 30) * 0.55);
        // highlight on top-left of toes and pad
        if (ellipse(x, y, 60, 37, 4.5, 5)) color = padLight;
        if (ellipse(x, y, 31, 46, 3.2, 4)) color = padLight;
        if (ellipse(x, y, 91, 46, 3.2, 4)) color = padLight;
        if (ellipse(x, y, 54, 70, 5, 4)) color = padLight;
      }
      if (inSparkle(x, y) && (x + 0.5 > 82 || y + 0.5 < 52)) {
        color = gold;
        if (Math.abs(x - 104) <= 2 && Math.abs(y - 24) <= 2) color = white;
      }
      // Small dot sparkles.
      if (ellipse(x, y, 24, 28, 2.2, 2.2) || ellipse(x, y, 106, 100, 2.4, 2.4)) color = gold;

      put(x, y, color);
    }
  }
  return buf;
}

const master = drawMaster();

function sample(masterBuf, size) {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = Math.min(MASTER - 1, Math.floor(((x + 0.5) / size) * MASTER));
      const sy = Math.min(MASTER - 1, Math.floor(((y + 0.5) / size) * MASTER));
      const si = (sy * MASTER + sx) * 4;
      const di = (y * size + x) * 4;
      out[di] = masterBuf[si];
      out[di + 1] = masterBuf[si + 1];
      out[di + 2] = masterBuf[si + 2];
      out[di + 3] = masterBuf[si + 3];
    }
  }
  return out;
}

// ── Minimal PNG encoder ────────────────────────────────────────────────
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    for (let x = 0; x < width * 4; x++) raw[y * (width * 4 + 1) + 1 + x] = rgba[y * width * 4 + x];
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

for (const size of [16, 32, 48, 128]) {
  const rgba = sample(master, size);
  const png = encodePng(size, size, rgba);
  const file = join(outDir, `icon${size}.png`);
  writeFileSync(file, png);
  console.log(`wrote ${file} (${png.length} bytes)`);
}
