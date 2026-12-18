// Lightweight CSS backgrounds for the pet's room in the extension UI. The full
// pixel-art room lives on the website; the extension uses the same wallpaper and
// flooring ids for a consistent look.
import { FOODS, getItem, type Season } from '@pawbit/engine';

export const WALL_STYLES: Record<string, string> = {
  'wall-starlight':
    'radial-gradient(2px 2px at 18% 28%, rgba(255,255,255,.85), transparent 60%), radial-gradient(2px 2px at 62% 18%, rgba(255,209,102,.8), transparent 60%), radial-gradient(1.5px 1.5px at 82% 52%, rgba(201,184,255,.85), transparent 60%), radial-gradient(1.5px 1.5px at 36% 62%, rgba(255,143,184,.7), transparent 60%), linear-gradient(180deg, #1d1650, #32247a)',
  'wall-lavender': 'linear-gradient(180deg,#cdb8ff,#e8dcff 70%,#f4ecff)',
  'wall-peach': 'linear-gradient(180deg,#ffd2b8,#ffe9d9 65%,#fff5ec)',
  'wall-forest': 'radial-gradient(circle at 15% 70%, rgba(63,138,85,.55) 0 18%, transparent 19%), linear-gradient(180deg,#2f5d46,#4c8a63 70%,#7fb98a)',
  'wall-ocean': 'radial-gradient(120% 60% at 50% 100%, rgba(127,216,255,.55), transparent 60%), linear-gradient(180deg,#1d4f7a,#2f7fae 70%,#68b8d8)',
  'wall-winter': 'radial-gradient(2px 2px at 20% 30%, #fff, transparent 60%), radial-gradient(1.5px 1.5px at 45% 60%, #fff, transparent 60%), linear-gradient(180deg,#7fb6e0,#bfe3ff 70%,#eaf6ff)',
  'wall-spooky': 'radial-gradient(60px 40px at 78% 26%, rgba(255,209,102,.75), transparent 70%), linear-gradient(180deg,#2a1548,#4a2470 70%,#6a3a8a)',
  'wall-holiday': 'repeating-linear-gradient(90deg, rgba(232,80,74,.16) 0 18px, transparent 18px 36px), linear-gradient(180deg,#fff3e2,#ffe6d0 70%,#fff7ec)',
  'wall-aurora': 'radial-gradient(90% 55% at 25% 20%, rgba(111,231,200,.5), transparent 60%), radial-gradient(80% 50% at 75% 30%, rgba(255,143,184,.42), transparent 60%), linear-gradient(180deg,#12103a,#26205e 65%,#3a2f7a)',
};

export const FLOOR_STYLES: Record<string, string> = {
  'floor-wood': 'repeating-linear-gradient(90deg, rgba(0,0,0,.12) 0 2px, transparent 2px 48px), linear-gradient(180deg,#c98f5f,#a9703f)',
  'floor-meadow': 'linear-gradient(180deg,#6bc078,#4fa562)',
  'floor-tile': 'repeating-conic-gradient(rgba(0,0,0,.06) 0% 25%, transparent 0% 50%) 0 0 / 36px 36px, linear-gradient(180deg,#fff3dd,#f3e2c4)',
  'floor-cloud': 'radial-gradient(circle at 20% 40%, rgba(255,255,255,.9) 0 12%, transparent 13%), radial-gradient(circle at 55% 70%, rgba(255,255,255,.8) 0 16%, transparent 17%), linear-gradient(180deg,#dff1ff,#bcdcff)',
  'floor-starlight': 'radial-gradient(2px 2px at 15% 30%, #fff, transparent 60%), radial-gradient(2px 2px at 55% 65%, #FFE066, transparent 60%), linear-gradient(180deg,#2a2260,#191440)',
};

export function roomCss(wallpaper?: string, flooring?: string): { wall: string; floor: string } {
  return {
    wall: WALL_STYLES[wallpaper || 'wall-starlight'] || WALL_STYLES['wall-starlight'],
    floor: FLOOR_STYLES[flooring || 'floor-wood'] || FLOOR_STYLES['floor-wood'],
  };
}

export type RoomSeason = Season;

export function isNightHour(date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= 21 || hour < 6;
}

export const SEASON_AMBIENT: Record<RoomSeason, { glyph: string; count: number }> = {
  winter: { glyph: '✦', count: 5 },
  spring: { glyph: '✿', count: 4 },
  summer: { glyph: '✧', count: 4 },
  autumn: { glyph: '❦', count: 4 },
};

export function itemInfo(id: string): { name: string; icon: string; palette: readonly string[]; category: string } | null {
  try {
    const item = getItem(id);
    if (!item) return null;
    return { name: item.name, icon: item.icon, palette: item.palette || [], category: item.category };
  } catch {
    return null;
  }
}

export function foodMeta(id: string): { icon: string; palette: readonly string[]; hunger: number; thirst: number; happiness: number } | null {
  const f = FOODS.find((x) => x.id === id);
  if (!f) return null;
  return { icon: f.icon, palette: f.palette || [], hunger: f.hunger, thirst: f.thirst, happiness: f.happiness };
}
