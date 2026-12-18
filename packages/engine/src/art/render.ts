import { getCharacter } from '../characters';
import { getItem } from '../items';
import { STAGES } from '../types';
import type { FlairId, Stage } from '../types';
import { EGG_ROWS, GRID, LAYOUT, PET_SPRITES, parseSprite } from './pets';

/** A single rectangle in a 20×20 virtual pixel grid (2 cells of margin around the 16-unit pet footprint). */
export interface DrawOp {
  x: number;
  y: number;
  w: number;
  h: number;
  c: string;
  a?: number;
  /** Rounded corners for smooth aura/highlight rectangles. */
  r?: number;
}

export type PetAnimation = 'idle' | 'happy' | 'eat' | 'play' | 'love' | 'sad' | 'sick' | 'evolve' | 'sleep';

export interface PetRenderOptions {
  characterId: string;
  stage: Stage;
  branchId?: string | null;
  animation?: PetAnimation;
  /** Milliseconds; drives bob, blink and particles. */
  time?: number;
  sleeping?: boolean;
  equipped?: string[];
  particles?: boolean;
  reducedMotion?: boolean;
  /** Deterministic seed so two canvases with the same pet look alike. */
  seed?: string;
}

const WHITE = '#FFFFFF';
const PINK = '#FF8FB3';
const EYE = '#1B1430';

function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${[ch(16), ch(8), ch(0)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Deep outline tinted from the character's own shade colour. */
function outlineFor(palette: { shade: string }): string {
  return mixHex(palette.shade, '#1A1026', 0.72);
}

const STAGE_SCALE: Record<Stage, number> = {
  egg: 0.9,
  baby: 0.8,
  child: 0.9,
  teen: 0.98,
  adult: 1.04,
  legendary: 1.08,
};
const STAGE_OFFSET: Record<Stage, number> = {
  egg: 0.5,
  baby: 1.6,
  child: 1.0,
  teen: 0.5,
  adult: 0.2,
  legendary: 0,
};

function symbolColor(
  sym: string,
  palette: { body: string; shade: string; light: string; accent: string; extra: string },
  outline: string,
  branchAccent?: string | null,
): string | null {
  switch (sym) {
    case 'k':
      return outline;
    case 'b':
      return palette.body;
    case 's':
      return palette.shade;
    case 'l':
      return palette.light;
    case 'a':
      return branchAccent || palette.accent;
    case 'g':
      return palette.extra;
    case 'w':
      return WHITE;
    case 'p':
      return palette.accent === '#FFE066' ? '#FFB3C7' : PINK;
    case 'e':
      return EYE;
    default:
      return null;
  }
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** Build the complete ordered draw operations for a pet. Pure and deterministic. */
export function petOps(opts: PetRenderOptions): DrawOp[] {
  const character = getCharacter(opts.characterId);
  const ops: DrawOp[] = [];
  const time = opts.reducedMotion ? 0 : opts.time ?? 0;
  const palette = character.palette;
  const branch = opts.branchId ? character.branches.find((b) => b.id === opts.branchId) : null;
  const branchAccent = branch?.accent ?? null;
  const anim = opts.sleeping ? 'sleep' : opts.animation ?? 'idle';
  const stageIdx = Math.max(0, STAGES.indexOf(opts.stage));
  const cell = STAGE_SCALE[opts.stage] ?? 1;
  const scale = 1; // overall cell size; applied later
  const ox = 2 + ((1 - cell) * LAYOUT) / 2;
  const oyBase = 2 + ((1 - cell) * LAYOUT) / 2 + STAGE_OFFSET[opts.stage];
  const outline = outlineFor(palette);

  // Stage animation offsets (in virtual cells).
  let bob = 0;
  let xoff = 0;
  let yoff = 0;
  const wave = Math.sin(time / 380);
  if (anim === 'idle') bob = wave > 0.72 ? Math.round(wave) : 0;
  if (anim === 'happy' || anim === 'love' || anim === 'play') bob = -Math.abs(Math.round(Math.sin(time / 170)));
  if (anim === 'eat') bob = Math.round(Math.sin(time / 110));
  if (anim === 'sad' || anim === 'sick') bob = 0;
  if (anim === 'evolve') bob = -Math.abs(Math.round(Math.sin(time / 240) * 2));
  if (opts.sleeping) bob = 0;
  if (wave > 0.985 && anim === 'idle') xoff = 0;

  // Shadow.
  ops.push({ x: 6.2, y: 16.6, w: 7.6, h: 1.3, c: '#141024', a: 0.22, r: 0.65 });

  // Legendary aura.
  if (opts.stage === 'legendary') {
    const pulse = 0.15 + 0.05 * Math.sin(time / 500);
    ops.push({ x: 0.4, y: 1.2, w: 19.2, h: 17.6, c: branchAccent || palette.accent, a: pulse, r: 8.8 });
    ops.push({ x: 2.4, y: 3.2, w: 15.2, h: 13.6, c: WHITE, a: pulse * 0.55, r: 6.8 });
  } else if (opts.stage === 'egg') {
    ops.push({ x: 3.2, y: 3.4, w: 13.6, h: 13.6, c: palette.accent, a: 0.14, r: 6 });
  }

  const layerCell = cell * scale;

  // ── Back accessories (wings, jetpack) ─────────────────────────────
  const equipped = (opts.equipped || []).map((id) => getItem(id)).filter(Boolean);
  for (const item of equipped) {
    if (!item || item.category !== 'clothing') continue;
    const [c0, c1, c2] = item.palette;
    if (item.spriteKey === 'fairy-wings') {
      const flap = opts.reducedMotion ? 0 : Math.sin(time / 220) * 0.5;
      ops.push({ x: ox + 0.2, y: oyBase + 6.6 - flap + bob, w: 3.4, h: 5.4, c: c0, a: 0.85, r: 1 });
      ops.push({ x: ox + 12.4, y: oyBase + 6.6 - flap + bob, w: 3.4, h: 5.4, c: c0, a: 0.85, r: 1 });
      ops.push({ x: ox + 0.9, y: oyBase + 7.6 - flap + bob, w: 1.6, h: 2.4, c: c2, a: 0.9, r: 0.6 });
      ops.push({ x: ox + 13.5, y: oyBase + 7.6 - flap + bob, w: 1.6, h: 2.4, c: c2, a: 0.9, r: 0.6 });
    }
    if (item.spriteKey === 'jetpack') {
      ops.push({ x: ox + 11.4, y: oyBase + 7.4 + bob, w: 2.6, h: 4.6, c: c0, r: 0.5 });
      ops.push({ x: ox + 11.8, y: oyBase + 8.1 + bob, w: 1.8, h: 0.8, c: c1 });
      ops.push({ x: ox + 11.8, y: oyBase + 10.2 + bob, w: 1.8, h: 0.8, c: c1 });
      if (!opts.reducedMotion) {
        const flame = mod(Math.floor(time / 80), 2);
        ops.push({ x: ox + 11.7, y: oyBase + 12 + bob, w: 2, h: 0.7 + flame * 0.6, c: c2, a: 0.9, r: 0.3 });
      }
    }
  }

  // ── Egg ───────────────────────────────────────────────────────────
  if (opts.stage === 'egg') {
    const wobble = opts.reducedMotion ? 0 : Math.round(Math.sin(time / 520) * 0.25);
    const eggY = (row: number) => oyBase + row - 0.6;
    for (const [row, start, width] of EGG_ROWS) {
      const inset = row >= 11 ? 0.3 : 0;
      const rr = row <= 4 || row >= 12 ? 0.35 : 0;
      ops.push({ x: ox + start + wobble + inset, y: eggY(row), w: width - inset * 2, h: 0.98, c: outline, r: rr });
    }
    for (const [row, start, width] of EGG_ROWS) {
      const inset = row >= 11 ? 0.3 : 0;
      const inner = 0.9;
      const rx = ox + start + inner + wobble + inset;
      const rw = width - inner * 2 - inset * 2;
      const rr = row <= 4 || row >= 12 ? 0.3 : 0;
      ops.push({ x: rx, y: eggY(row) - 0.06, w: rw, h: 1.1, c: palette.body, r: rr });
      if (row >= 9) ops.push({ x: rx, y: eggY(row) - 0.06, w: rw, h: 1.1, c: palette.shade, a: 0.3 + (row - 9) * 0.12, r: rr });
      if (row <= 6) ops.push({ x: rx, y: eggY(row) - 0.06, w: rw, h: 1.1, c: palette.light, a: 0.42 - (row - 3) * 0.1, r: rr });
    }
    // Soft gloss and shell marks.
    ops.push({ x: ox + 4.6 + wobble, y: eggY(4.6), w: 2.1, h: 1.7, c: WHITE, a: 0.55, r: 0.9 });
    ops.push({ x: ox + 10.4 + wobble, y: eggY(8.6), w: 1.1, h: 0.9, c: WHITE, a: 0.3, r: 0.45 });
    const spots: [number, number, number, number][] = [
      [5.1, 6.4, 1.6, 1.4],
      [9.2, 5.6, 1.3, 1.1],
      [7.3, 9.6, 2, 1.7],
      [4.5, 10.4, 1.2, 1.1],
      [10.2, 10, 1.1, 1.3],
    ];
    spots.forEach(([sx, sy, sw, sh], i) => {
      ops.push({ x: ox + sx + wobble, y: eggY(sy), w: sw, h: sh, c: i % 2 === 0 ? palette.accent : palette.extra, a: 0.85, r: 0.55 });
    });
    return ops;
  }

  // ── Pet sprite ────────────────────────────────────────────────────
  const sprite = parseSprite(PET_SPRITES[character.spriteKey] || PET_SPRITES.fixo);
  const blink = !opts.reducedMotion && mod(Math.floor(time / 100), 46) === 0;
  const closedEyes = opts.sleeping || blink;
  const evolvedEmblem = opts.stage === 'legendary' || opts.stage === 'adult' ? branchAccent : null;
  const emblemCell = (r: number, c: number) =>
    (r === 22 && (c === 15 || c === 16)) ||
    (r === 23 && c >= 14 && c <= 17) ||
    (r === 24 && (c === 15 || c === 16));
  const colorAt = (r: number, c: number): string | null => {
    let sym = sprite[r][c];
    if (sym === '.') return null;
    if (sym === 'e' && closedEyes) sym = 'k';
    if (sym === 'l' && evolvedEmblem && emblemCell(r, c)) return evolvedEmblem;
    return symbolColor(sym, palette, outline, branchAccent);
  };
  // One sprite pixel is half a layout cell; merge equal-colour runs into single ops.
  const px = (cell * LAYOUT) / GRID;
  for (let r = 0; r < GRID; r++) {
    let c = 0;
    while (c < GRID) {
      const color = colorAt(r, c);
      if (!color) {
        c++;
        continue;
      }
      let end = c + 1;
      while (end < GRID && colorAt(r, end) === color) end++;
      ops.push({
        x: ox + (c + xoff) * px,
        y: oyBase + r * px + bob,
        w: (end - c) * px,
        h: px,
        c: color,
      });
      c = end;
    }
  }

  // Extra expression details (sprite pixel units).
  if (anim === 'happy' || anim === 'love') {
    // Extra rosy cheeks.
    ops.push({ x: ox + 5.5 * px, y: oyBase + 16.5 * px + bob, w: 2.5 * px, h: 0.9 * px, c: PINK, a: 0.7, r: 0.3 });
    ops.push({ x: ox + 23 * px, y: oyBase + 16.5 * px + bob, w: 2.5 * px, h: 0.9 * px, c: PINK, a: 0.7, r: 0.3 });
  }
  if (anim === 'eat') {
    // Crumb particles near the mouth.
    const m = mod(Math.floor(time / 150), 3);
    ops.push({ x: ox + (19 + m) * px, y: oyBase + (19 + m * 0.6) * px + bob, w: px, h: px, c: palette.accent });
  }
  if (anim === 'sick') {
    ops.push({ x: ox + 25 * px, y: oyBase + 3 * px, w: 2 * px, h: 2 * px, c: '#8ED081', r: 0.6 });
    ops.push({ x: ox + 26 * px, y: oyBase + 1.4 * px, w: px, h: px * 1.6, c: '#8ED081', r: 0.4 });
  }

  // Sleep Zzz.
  if (opts.sleeping) {
    const phase = opts.reducedMotion ? 0 : mod(time / 1400, 1);
    const zx = ox + 12.6 * cell + phase * cell;
    const zy = oyBase + 2 * cell - phase * 2 * cell;
    ops.push({ x: zx, y: zy, w: cell * 1.2, h: cell * 0.3, c: '#C9D8FF', a: 0.95 });
    ops.push({ x: zx + cell * 0.9, y: zy, w: cell * 0.3, h: cell * 1.1, c: '#C9D8FF', a: 0.95 });
    ops.push({ x: zx, y: zy + cell * 0.85, w: cell * 1.2, h: cell * 0.3, c: '#C9D8FF', a: 0.95 });
  }

  // ── Front accessories ─────────────────────────────────────────────
  for (const item of equipped) {
    if (!item || item.category !== 'clothing') continue;
    const [c0, c1, c2] = item.palette;
    const gx = ox;
    const gy = oyBase + bob;
    const R = (c: number, r: number, w: number, h: number, col: string, rr = 0, a?: number) =>
      ops.push({ x: gx + c * cell, y: gy + r * cell, w: w * cell, h: h * cell, c: col, r: rr * cell, a });
    switch (item.spriteKey) {
      case 'party-hat':
        R(7.2, -0.2, 1.6, 1, c2, 0.4);
        R(6.4, 0.8, 3.2, 1, c0);
        R(5.6, 1.8, 4.8, 1, c1);
        R(5.2, 2.8, 5.6, 0.8, c0, 0.3);
        break;
      case 'wizard-hat':
        R(7.3, -1.2, 1.4, 1.4, c0, 0.3);
        R(6.4, -0.1, 3.2, 1.7, c0, 0.2);
        R(5.4, 1.2, 5.2, 1.8, c0, 0.2);
        R(7.6, 0.4, 0.9, 0.9, c1, 0.4);
        R(6.2, 2.4, 4.2, 0.7, c1, 0.2);
        R(4.6, 2.9, 7, 0.8, c2, 0.3);
        break;
      case 'flower-crown':
        R(4.4, 2.2, 7.2, 1, c2, 0.4);
        R(5, 2.1, 1.2, 1.1, c0, 0.5);
        R(7.4, 2, 1.2, 1.1, c1, 0.5);
        R(9.8, 2.1, 1.2, 1.1, c0, 0.5);
        R(6.3, 2.6, 0.8, 0.8, c2, 0.4);
        R(8.9, 2.6, 0.8, 0.8, c2, 0.4);
        break;
      case 'crown':
        R(5, 1.4, 0.7, 1.2, c0);
        R(7.6, 0.8, 0.8, 1.8, c0);
        R(10.3, 1.4, 0.7, 1.2, c0);
        R(5, 2.2, 6, 1.2, c1, 0.2);
        R(7.8, 2.5, 0.7, 0.7, c2, 0.3);
        R(5.6, 2.5, 0.6, 0.6, c2, 0.3);
        R(9.8, 2.5, 0.6, 0.6, c2, 0.3);
        break;
      case 'santa-hat':
        R(7.4, -0.8, 1.6, 1.6, c1, 0.8);
        R(6.2, 0.2, 3.4, 1.3, c0, 0.3);
        R(5.2, 1.2, 5.4, 1.4, c0, 0.3);
        R(4.4, 2.2, 7, 0.9, c1, 0.4);
        break;
      case 'snow-beanie':
        R(7.2, -0.8, 1.6, 1.6, c1, 0.8);
        R(5.4, 0.4, 5.4, 1.8, c0, 0.7);
        R(4.6, 2.1, 6.8, 1.1, c1, 0.4);
        R(6.6, 1.1, 0.7, 0.5, c2, 0.2);
        R(8.6, 1.1, 0.7, 0.5, c2, 0.2);
        break;
      case 'round-glasses':
        R(3.8, 6.2, 2.7, 2.3, c2, 0.9);
        R(4.2, 6.5, 1.9, 1.7, c1, 0.7, 0.85);
        R(9.5, 6.2, 2.7, 2.3, c2, 0.9);
        R(9.9, 6.5, 1.9, 1.7, c1, 0.7, 0.85);
        R(6.5, 7, 3, 0.5, c2, 0.2);
        break;
      case 'star-shades':
        R(3.9, 6.3, 2.7, 2.1, c0, 0.6);
        R(9.4, 6.3, 2.7, 2.1, c0, 0.6);
        R(6.6, 7, 2.8, 0.45, c2);
        R(4.9, 6.9, 0.8, 0.5, c1, 0.2);
        R(10.4, 6.9, 0.8, 0.5, c1, 0.2);
        break;
      case 'tech-visor':
        R(4.2, 6.1, 7.6, 2.1, c1, 0.8);
        R(4.8, 6.5, 6.4, 1.2, c0, 0.5, 0.95);
        R(5.8, 6.9, 0.8, 0.4, c2);
        R(8.6, 6.9, 1.8, 0.4, c2);
        break;
      case 'red-scarf':
        R(4.6, 9, 6.8, 1.3, c0, 0.5);
        R(5, 9.3, 6, 0.4, c2, 0.2, 0.8);
        R(9.6, 9.8, 1.8, 2.6, c0, 0.4);
        R(9.8, 10.6, 1.4, 0.4, c1);
        break;
      case 'bow-tie':
        R(5.6, 9.3, 2, 1.6, c0, 0.4);
        R(8.4, 9.3, 2, 1.6, c0, 0.4);
        R(7.2, 9.5, 1.6, 1.2, c1, 0.4);
        R(7.7, 9.8, 0.6, 0.6, c2, 0.3);
        break;
      case 'bell-collar':
        R(4.8, 9, 6.4, 1.1, c0, 0.5);
        R(7.1, 9.9, 1.8, 1.7, c1, 0.8);
        R(7.7, 10.5, 0.5, 0.5, c0, 0.2);
        break;
      case 'cozy-hoodie':
      case 'raincoat':
        R(4, 9.9, 8, 4.2, c0, 0.9, 0.96);
        R(4.2, 10.2, 1.8, 2.8, c0, 0.8, 0.96);
        R(10, 10.2, 1.8, 2.8, c0, 0.8, 0.96);
        R(6.4, 11.4, 3.2, 1.6, c1, 0.5, 0.85);
        R(5, 9.6, 6, 0.6, c1, 0.3, 0.7);
        if (item.spriteKey === 'cozy-hoodie') R(7.2, 10.1, 1.6, 0.9, c2, 0.3);
        break;
      case 'rain-boots':
        R(4.2, 13.2, 2.2, 2, c0, 0.5);
        R(9.8, 13.2, 2.2, 2, c0, 0.5);
        R(4, 15, 2.6, 0.6, c1, 0.2);
        R(9.6, 15, 2.6, 0.6, c1, 0.2);
        break;
      default:
        break;
    }
  }

  // ── Flair particles (unique ambient effect per character) ─────────
  if (opts.particles !== false) {
    addFlair(ops, character.flair, palette, time, opts.reducedMotion === true, ox, oyBase, cell, opts.stage);
  }

  return ops;
}

function addFlair(
  ops: DrawOp[],
  flair: FlairId,
  palette: { body: string; shade: string; light: string; accent: string; extra: string },
  time: number,
  reduced: boolean,
  ox: number,
  oy: number,
  cell: number,
  stage: Stage,
): void {
  if (reduced || stage === 'egg') return;
  const count = 5;
  for (let i = 0; i < count; i++) {
    const phase = i * 1.7;
    const t = time / 1000 + phase;
    let px: number;
    let py: number;
    let color: string;
    let size = cell * 0.55;
    switch (flair) {
      case 'leaves':
        px = 8 + Math.sin(t * 0.7 + i) * 7.2;
        py = 5 + ((t * 0.6 + i * 2.3) % 10) + Math.sin(t) * 0.8;
        color = i % 2 ? '#FFB84D' : palette.accent;
        break;
      case 'hearts': {
        px = 10 + Math.sin(t * 0.8 + i) * 6.5;
        py = 8 - ((t * 0.8 + i * 2.1) % 9);
        color = i % 2 ? PINK : '#FFC2D6';
        size = cell * 0.75;
        break;
      }
      case 'embers':
        px = 10 + Math.sin(t * 2 + i) * 5;
        py = 12 - ((t * 1.6 + i * 1.7) % 11);
        color = i % 2 ? '#FFB24A' : '#FF6B3D';
        size = cell * 0.5;
        break;
      case 'bamboo':
        px = 4 + ((i * 3.1 + Math.sin(t * 0.4) * 0.6 + 16) % 12);
        py = 13 - ((t * 0.5 + i * 2.2) % 11);
        color = i % 2 ? '#8ED081' : '#C9F2B8';
        size = cell * 0.65;
        break;
      case 'snow':
        px = 3 + ((i * 3.6 + Math.sin(t * 0.5 + i) * 0.8 + 16) % 13);
        py = 2 + ((t * 0.9 + i * 2.4) % 13);
        color = i % 2 ? WHITE : '#BDEBFF';
        break;
      case 'clovers':
        px = 9 + Math.sin(t * 0.6 + i) * 7;
        py = 9 - ((t * 0.5 + i * 2.2) % 8);
        color = i % 2 ? '#8ED081' : '#FFD166';
        break;
      case 'stars':
        px = 3 + ((i * 3.3 + 16) % 13);
        py = 3 + ((i * 2.7 + Math.sin(t + i) * 0.7 + 13) % 11);
        color = i % 2 ? '#FFE066' : '#FFFFFF';
        size = cell * (0.5 + 0.3 * Math.abs(Math.sin(t * 2 + i)));
        break;
      case 'bubbles':
        px = 4 + ((i * 2.9 + Math.sin(t + i) * 0.6 + 14) % 12);
        py = 15 - ((t * 1.1 + i * 2.3) % 13);
        color = i % 2 ? '#BDEBFF' : '#7FD8FF';
        size = cell * 0.8;
        break;
      case 'moons':
        px = 3 + ((i * 3.4 + 16) % 13);
        py = 2 + ((i * 2.2 + Math.sin(t * 0.6 + i) * 0.6 + 12) % 10);
        color = i % 2 ? '#FFE9A8' : '#C9A7FF';
        break;
      case 'petals':
        px = 8 + Math.sin(t * 0.9 + i) * 7;
        py = 4 + ((t * 0.5 + i * 2.5) % 11);
        color = i % 2 ? '#FFB3C7' : '#FFE3EC';
        break;
      case 'sparkles':
        px = 3 + ((i * 3.2 + 16) % 13);
        py = 3 + ((i * 2.9 + 12) % 11);
        color = ['#FF9AD5', '#7FD8FF', '#FFE066', '#C9A7FF', '#FFFFFF'][i % 5];
        size = cell * (0.45 + 0.45 * Math.abs(Math.sin(t * 2.4 + i)));
        break;
      case 'bits':
        px = 6 + ((i * 3.1 + Math.sin(t * 0.8 + i) * 1.2 + 16) % 10);
        py = 8 - ((t * 0.9 + i * 2) % 7);
        color = i % 2 ? '#4DE3C1' : '#BDEBFF';
        size = cell * 0.45;
        break;
      default:
        px = 5;
        py = 5;
        color = palette.accent;
    }
    ops.push({ x: ox + (px - 2) * cell, y: oy + (py - 2) * cell, w: size, h: size, c: color, a: 0.85, r: size * 0.35 });
  }
}

/** Paint ops onto a 2D canvas context already sized to the target pixel square. */
export function paintOps(ctx: CanvasRenderingContext2D, ops: DrawOp[], sizePx: number, gridCells = 20): void {
  const cell = sizePx / gridCells;
  ctx.clearRect(0, 0, sizePx, sizePx);
  for (const op of ops) {
    if (op.c === 'transparent') continue;
    ctx.globalAlpha = op.a ?? 1;
    ctx.fillStyle = op.c;
    const x = Math.round(op.x * cell);
    const y = Math.round(op.y * cell);
    const w = Math.max(1, Math.round((op.x + op.w) * cell) - x);
    const h = Math.max(1, Math.round((op.y + op.h) * cell) - y);
    if (op.r && op.r > 0) {
      const rad = Math.min(w, h) * Math.min(0.5, op.r / Math.max(op.w, op.h, 0.001));
      roundRect(ctx, x, y, w, h, rad);
      ctx.fill();
    } else {
      ctx.fillRect(x, y, w, h);
    }
  }
  ctx.globalAlpha = 1;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export interface CanvasPetOptions extends Omit<PetRenderOptions, 'time'> {
  /** CSS pixel size of the square canvas. */
  size: number;
  time?: number;
}

/** Render a pet to a DOM canvas (works in the web app and the extension content script). */
export function renderPet(canvas: HTMLCanvasElement, opts: CanvasPetOptions): void {
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  // The CSS box keeps the requested size so layouts stay exact at every pet size.
  // The backing store is the nearest multiple of 40 device pixels (even cell) so each
  // half-cell sprite pixel lands on whole backing pixels; the browser then scales it.
  const cssSize = Math.max(1, Math.round(opts.size));
  const steps = Math.max(1, Math.round((cssSize * dpr) / 40));
  const sizePx = steps * 40;
  if (canvas.width !== sizePx || canvas.height !== sizePx) {
    canvas.width = sizePx;
    canvas.height = sizePx;
  }
  canvas.style.width = `${cssSize}px`;
  canvas.style.height = `${cssSize}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const ops = petOps({ ...opts, time: opts.time ?? 0 });
  paintOps(ctx, ops, sizePx);
}

export { STAGE_SCALE };
