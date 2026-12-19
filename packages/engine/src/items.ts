import type { ShopItem } from './types';
import { localizedArray, localizedRecord } from './locale';
import { localizeItemData } from './localizeCharacters';

/** Shop catalogue: furniture, room themes, clothing, toys, medicine, collectibles and specials. */
const RAW_ITEMS: ShopItem[] = [
  // ── Starter habitat ────────────────────────────────────────────────
  { id: 'cozy-mat', name: 'Cozy Mat', category: 'furniture', subtype: 'bed', description: 'A soft round mat for naps. Every pet starts with one.', price: 30, currency: 'coins', rarity: 'common', icon: 'bed', palette: ['#C9A7FF', '#8A6BD6', '#FFF7E0'], slot: 'bed', spriteKey: 'cozy-mat' },
  { id: 'leafy-plant', name: 'Leafy Plant', category: 'furniture', subtype: 'plant', description: 'A cheerful potted plant that brightens any corner.', price: 45, currency: 'coins', rarity: 'common', icon: 'plant', palette: ['#7CC576', '#3F8A55', '#E8A85B'], slot: 'decor', spriteKey: 'leafy-plant' },

  // ── Beds ───────────────────────────────────────────────────────────
  { id: 'cloud-bed', name: 'Cloud Bed', category: 'furniture', subtype: 'bed', description: 'A fluffy cloud-shaped bed for dreamy sleep.', price: 120, currency: 'coins', rarity: 'uncommon', icon: 'bed', palette: ['#FFF7FB', '#BDEBFF', '#C9A7FF'], slot: 'bed', spriteKey: 'cloud-bed' },
  { id: 'royal-bed', name: 'Royal Dream Bed', category: 'furniture', subtype: 'bed', description: 'A plush bed with a golden frame and a tiny crown.', price: 480, currency: 'coins', rarity: 'rare', icon: 'bed', palette: ['#FFE066', '#C9631F', '#FF9EB5'], slot: 'bed', spriteKey: 'royal-bed' },
  { id: 'starlight-bed', name: 'Starlight Bed', category: 'furniture', subtype: 'bed', description: 'A magical bed that glows softly at night.', price: 5, currency: 'gems', rarity: 'epic', icon: 'bed', palette: ['#6C52A6', '#3A2E59', '#FFE066'], slot: 'bed', spriteKey: 'starlight-bed' },

  // ── Rugs ───────────────────────────────────────────────────────────
  { id: 'sunny-rug', name: 'Sunny Rug', category: 'furniture', subtype: 'rug', description: 'A warm yellow rug with a soft fringe.', price: 60, currency: 'coins', rarity: 'common', icon: 'rug', palette: ['#FFD166', '#FFB84D', '#FFF7E0'], slot: 'rug', spriteKey: 'sunny-rug' },
  { id: 'moon-rug', name: 'Moon Rug', category: 'furniture', subtype: 'rug', description: 'A crescent-shaped rug in twilight colours.', price: 140, currency: 'coins', rarity: 'uncommon', icon: 'rug', palette: ['#6C52A6', '#C9A7FF', '#FFE066'], slot: 'rug', spriteKey: 'moon-rug' },
  { id: 'ice-rug', name: 'Ice Rug', category: 'furniture', subtype: 'rug', description: 'A cool blue rug that looks like frozen water.', price: 160, currency: 'coins', rarity: 'uncommon', icon: 'rug', palette: ['#BDEBFF', '#6FD3FF', '#FFFFFF'], slot: 'rug', spriteKey: 'ice-rug' },

  // ── Decor ──────────────────────────────────────────────────────────
  { id: 'lamp', name: 'Warm Lamp', category: 'furniture', subtype: 'lamp', description: 'A little lamp that makes evenings cozy.', price: 70, currency: 'coins', rarity: 'common', icon: 'lamp', palette: ['#FFE066', '#C99A1B', '#8B5A2B'], slot: 'decor', spriteKey: 'lamp' },
  { id: 'bookcase', name: 'Story Bookcase', category: 'furniture', subtype: 'bookcase', description: 'A small shelf full of bedtime stories.', price: 150, currency: 'coins', rarity: 'uncommon', icon: 'bookcase', palette: ['#C98A5B', '#8B5A2B', '#8ED081'], slot: 'decor', spriteKey: 'bookcase' },
  { id: 'fire-lantern', name: 'Fire Lantern', category: 'furniture', subtype: 'fire', description: 'A warm lantern for fiery friends. It never burns anything.', price: 170, currency: 'coins', rarity: 'uncommon', icon: 'lantern', palette: ['#FF9B3D', '#E8504A', '#FFE066'], slot: 'decor', spriteKey: 'fire-lantern' },
  { id: 'ice-sculpture', name: 'Ice Sculpture', category: 'furniture', subtype: 'ice', description: 'A glittering ice sculpture shaped like a fish.', price: 180, currency: 'coins', rarity: 'uncommon', icon: 'ice', palette: ['#BDEBFF', '#6FD3FF', '#FFFFFF'], slot: 'decor', spriteKey: 'ice-sculpture' },
  { id: 'computer', name: 'Tiny Computer', category: 'furniture', subtype: 'tech', description: 'A cute retro computer with a glowing screen.', price: 240, currency: 'coins', rarity: 'rare', icon: 'computer', palette: ['#A9BCD4', '#4DE3C1', '#2A3550'], slot: 'decor', spriteKey: 'computer' },
  { id: 'window', name: 'Round Window', category: 'furniture', subtype: 'window', description: 'A round window that shows the sky outside.', price: 90, currency: 'coins', rarity: 'common', icon: 'window', palette: ['#BDEBFF', '#6FA8FF', '#FFF7E0'], slot: 'decor', spriteKey: 'window' },
  { id: 'plush-bunny', name: 'Plush Bunny', category: 'furniture', subtype: 'plush', description: 'A huggable plush toy and a loyal room buddy.', price: 110, currency: 'coins', rarity: 'common', icon: 'plush', palette: ['#F3E3D3', '#FF9EB5', '#8A6F5C'], slot: 'decor', spriteKey: 'plush-bunny' },
  { id: 'music-box', name: 'Music Box', category: 'furniture', subtype: 'music', description: 'Plays a soft lullaby at bedtime.', price: 130, currency: 'coins', rarity: 'uncommon', icon: 'music', palette: ['#FF9AD5', '#C9A7FF', '#FFE066'], slot: 'decor', spriteKey: 'music-box' },
  { id: 'winter-tree', name: 'Snowy Tree', category: 'furniture', subtype: 'seasonal', description: 'A tiny decorated tree for winter celebrations.', price: 150, currency: 'coins', rarity: 'uncommon', icon: 'tree', palette: ['#3F8A55', '#FFFFFF', '#E8504A'], slot: 'decor', spriteKey: 'winter-tree', event: 'christmas-celebration' },
  { id: 'pumpkin-lantern', name: 'Friendly Pumpkin', category: 'furniture', subtype: 'seasonal', description: 'A smiling pumpkin lantern for spooky season.', price: 140, currency: 'coins', rarity: 'uncommon', icon: 'pumpkin', palette: ['#FF9B3D', '#C9631F', '#FFE066'], slot: 'decor', spriteKey: 'pumpkin-lantern', event: 'halloween-night' },
  // ── Toys ───────────────────────────────────────────────────────────
  { id: 'ball-toy', name: 'Bouncy Ball', category: 'toy', subtype: 'ball', description: 'A bouncy ball that rolls around the room.', price: 35, currency: 'coins', rarity: 'common', icon: 'ball', palette: ['#FF8FB3', '#7FD8FF', '#FFE066'], slot: 'toy', spriteKey: 'ball-toy' },
  { id: 'puzzle-cube', name: 'Puzzle Cube', category: 'toy', subtype: 'puzzle', description: 'A colorful logic cube for clever paws.', price: 80, currency: 'coins', rarity: 'uncommon', icon: 'cube', palette: ['#FFE066', '#FF8FB3', '#7FD8FF'], slot: 'toy', spriteKey: 'puzzle-cube' },
  { id: 'carrot-plush', name: 'Plush Carrot', category: 'toy', subtype: 'plush', description: 'A soft orange carrot that is fun to toss.', price: 60, currency: 'coins', rarity: 'common', icon: 'carrot', palette: ['#FF8A3C', '#D9601F', '#7CC576'], slot: 'toy', spriteKey: 'carrot-plush' },
  { id: 'bubble-machine', name: 'Bubble Machine', category: 'toy', subtype: 'bubbles', description: 'Blows shiny floating bubbles all day long.', price: 190, currency: 'coins', rarity: 'rare', icon: 'bubbles', palette: ['#7FD8FF', '#FF9AD5', '#FFFFFF'], slot: 'toy', spriteKey: 'bubble-machine' },

  // ── Wallpapers ─────────────────────────────────────────────────────
  { id: 'wall-starlight', name: 'Starlight Wall', category: 'wallpaper', subtype: 'stars', description: 'Deep violet walls with tiny golden stars.', price: 0, currency: 'coins', rarity: 'common', icon: 'wall', palette: ['#2C2352', '#6C52A6', '#FFE066'], room: { base: '#2C2352', accent: '#FFE066', pattern: 'stars' } },
  { id: 'wall-lavender', name: 'Lavender Dream', category: 'wallpaper', subtype: 'dots', description: 'Soft lavender walls with cream dots.', price: 60, currency: 'coins', rarity: 'common', icon: 'wall', palette: ['#E7DDFB', '#C9A7FF', '#FFF7E0'], room: { base: '#E7DDFB', accent: '#FFFFFF', pattern: 'dots' } },
  { id: 'wall-peach', name: 'Peach Sunrise', category: 'wallpaper', subtype: 'stripes', description: 'Warm peach stripes for a happy room.', price: 60, currency: 'coins', rarity: 'common', icon: 'wall', palette: ['#FFE3D3', '#FFB38A', '#FFF7E0'], room: { base: '#FFE3D3', accent: '#FFC4A3', pattern: 'stripes' } },
  { id: 'wall-forest', name: 'Forest Whisper', category: 'wallpaper', subtype: 'clouds', description: 'Mossy green walls with soft leaf shapes.', price: 90, currency: 'coins', rarity: 'uncommon', icon: 'wall', palette: ['#DCEFD5', '#8ED081', '#FFF7E0'], room: { base: '#DCEFD5', accent: '#B6DFA8', pattern: 'clouds' } },
  { id: 'wall-ocean', name: 'Ocean Breeze', category: 'wallpaper', subtype: 'waves', description: 'Calm blue walls with gentle wave lines.', price: 120, currency: 'coins', rarity: 'uncommon', icon: 'wall', palette: ['#CFEFFF', '#7FD8FF', '#FFFFFF'], room: { base: '#CFEFFF', accent: '#A7E4FF', pattern: 'waves' } },
  { id: 'wall-winter', name: 'Winter Wonderland Wall', category: 'wallpaper', subtype: 'snow', description: 'Icy walls with softly falling snow.', price: 160, currency: 'coins', rarity: 'rare', icon: 'wall', palette: ['#DDEBFF', '#FFFFFF', '#6FA8FF'], room: { base: '#DDEBFF', accent: '#FFFFFF', pattern: 'dots' }, event: 'winter-wonderland' },
  { id: 'wall-spooky', name: 'Halloween Night Wall', category: 'wallpaper', subtype: 'spooky', description: 'Twilit purple walls with tiny bats and moons.', price: 160, currency: 'coins', rarity: 'rare', icon: 'wall', palette: ['#2E1F47', '#FF9B3D', '#C9A7FF'], room: { base: '#2E1F47', accent: '#FF9B3D', pattern: 'spooky' }, event: 'halloween-night' },
  { id: 'wall-holiday', name: 'Holiday Warmth Wall', category: 'wallpaper', subtype: 'holiday', description: 'Cream walls with festive red and green details.', price: 180, currency: 'coins', rarity: 'rare', icon: 'wall', palette: ['#FFF2E0', '#E8504A', '#3F8A55'], room: { base: '#FFF2E0', accent: '#E8504A', pattern: 'holiday' }, event: 'christmas-celebration' },
  { id: 'wall-aurora', name: 'Aurora Sky Wall', category: 'wallpaper', subtype: 'aurora', description: 'An animated aurora borealis in your own room.', price: 5, currency: 'gems', rarity: 'epic', icon: 'wall', palette: ['#1B2A4A', '#4DE3C1', '#FF9AD5'], room: { base: '#1B2A4A', accent: '#4DE3C1', pattern: 'waves' } },

  // ── Flooring ───────────────────────────────────────────────────────
  { id: 'floor-wood', name: 'Warm Wood Floor', category: 'flooring', subtype: 'planks', description: 'Classic honey-coloured wooden planks.', price: 0, currency: 'coins', rarity: 'common', icon: 'floor', palette: ['#B9824F', '#8B5A2B', '#E8B36B'], room: { base: '#C9935E', accent: '#A8743F', pattern: 'planks' } },
  { id: 'floor-meadow', name: 'Meadow Grass', category: 'flooring', subtype: 'meadow', description: 'Soft green grass for outdoor vibes.', price: 70, currency: 'coins', rarity: 'common', icon: 'floor', palette: ['#A8E6A1', '#7CC576', '#DDF7D5'], room: { base: '#A8E6A1', accent: '#7CC576', pattern: 'dots' } },
  { id: 'floor-tile', name: 'Cream Tile', category: 'flooring', subtype: 'tiles', description: 'Clean cream tiles with soft grout lines.', price: 70, currency: 'coins', rarity: 'common', icon: 'floor', palette: ['#FFF7E0', '#E8D9B8', '#D9C7A1'], room: { base: '#F7EBD2', accent: '#E2CFAE', pattern: 'tiles' } },
  { id: 'floor-cloud', name: 'Cloud Nine Floor', category: 'flooring', subtype: 'clouds', description: 'Fluffy white clouds under your paws.', price: 110, currency: 'coins', rarity: 'uncommon', icon: 'floor', palette: ['#F4F9FF', '#CFE6FF', '#FFFFFF'], room: { base: '#EAF4FF', accent: '#FFFFFF', pattern: 'clouds' } },
  { id: 'floor-starlight', name: 'Starlight Floor', category: 'flooring', subtype: 'stars', description: 'A glossy midnight floor with twinkling stars.', price: 6, currency: 'gems', rarity: 'epic', icon: 'floor', palette: ['#2C2352', '#FFE066', '#6C52A6'], room: { base: '#2C2352', accent: '#FFE066', pattern: 'stars' } },

  // ── Clothing ───────────────────────────────────────────────────────
  { id: 'party-hat', name: 'Party Hat', category: 'clothing', subtype: 'hat', description: 'A festive striped hat for every little celebration.', price: 90, currency: 'coins', rarity: 'common', icon: 'hat', palette: ['#FF8FB3', '#FFE066', '#7FD8FF'], layer: 'hat', spriteKey: 'party-hat' },
  { id: 'wizard-hat', name: 'Starry Wizard Hat', category: 'clothing', subtype: 'hat', description: 'A pointy purple hat with golden stars.', price: 220, currency: 'coins', rarity: 'rare', icon: 'hat', palette: ['#6C52A6', '#FFE066', '#3A2E59'], layer: 'hat', spriteKey: 'wizard-hat' },
  { id: 'flower-crown', name: 'Flower Crown', category: 'clothing', subtype: 'hat', description: 'A ring of tiny pastel blossoms.', price: 140, currency: 'coins', rarity: 'uncommon', icon: 'hat', palette: ['#FF9EB5', '#FFE066', '#8ED081'], layer: 'hat', spriteKey: 'flower-crown' },
  { id: 'crown', name: 'Golden Crown', category: 'clothing', subtype: 'hat', description: 'A shiny crown for a truly legendary companion.', price: 8, currency: 'gems', rarity: 'legendary', icon: 'hat', palette: ['#FFE066', '#FFB84D', '#E8504A'], layer: 'hat', spriteKey: 'crown' },
  { id: 'santa-hat', name: 'Santa Hat', category: 'clothing', subtype: 'hat', description: 'A fluffy red hat for holiday cheer.', price: 160, currency: 'coins', rarity: 'rare', icon: 'hat', palette: ['#E8504A', '#FFFFFF', '#FFE066'], layer: 'hat', spriteKey: 'santa-hat', event: 'christmas-celebration' },
  { id: 'snow-beanie', name: 'Snow Beanie', category: 'clothing', subtype: 'hat', description: 'A cozy knit beanie with a pom-pom.', price: 150, currency: 'coins', rarity: 'rare', icon: 'hat', palette: ['#6FA8FF', '#FFFFFF', '#FF9EB5'], layer: 'hat', spriteKey: 'snow-beanie', event: 'winter-wonderland' },
  { id: 'round-glasses', name: 'Round Glasses', category: 'clothing', subtype: 'glasses', description: 'Clever little round glasses.', price: 100, currency: 'coins', rarity: 'common', icon: 'glasses', palette: ['#8B5A2B', '#BDEBFF', '#2A1B3D'], layer: 'glasses', spriteKey: 'round-glasses' },
  { id: 'star-shades', name: 'Star Shades', category: 'clothing', subtype: 'glasses', description: 'Star-shaped sunglasses for instant cool.', price: 130, currency: 'coins', rarity: 'uncommon', icon: 'glasses', palette: ['#FFE066', '#FF8FB3', '#2A1B3D'], layer: 'glasses', spriteKey: 'star-shades' },
  { id: 'tech-visor', name: 'Tech Visor', category: 'clothing', subtype: 'glasses', description: 'A glowing visor with a friendly status display.', price: 260, currency: 'coins', rarity: 'rare', icon: 'glasses', palette: ['#4DE3C1', '#2A3550', '#BDEBFF'], layer: 'glasses', spriteKey: 'tech-visor' },
  { id: 'red-scarf', name: 'Cozy Red Scarf', category: 'clothing', subtype: 'neck', description: 'A long soft scarf for chilly evenings.', price: 110, currency: 'coins', rarity: 'common', icon: 'scarf', palette: ['#E8504A', '#FFE066', '#FFF7E0'], layer: 'neck', spriteKey: 'red-scarf' },
  { id: 'bow-tie', name: 'Dapper Bow Tie', category: 'clothing', subtype: 'neck', description: 'A tiny bow tie for special occasions.', price: 80, currency: 'coins', rarity: 'common', icon: 'bow', palette: ['#6C52A6', '#FFE066', '#C9A7FF'], layer: 'neck', spriteKey: 'bow-tie' },
  { id: 'bell-collar', name: 'Bell Collar', category: 'clothing', subtype: 'neck', description: 'A soft collar with a shiny golden bell.', price: 120, currency: 'coins', rarity: 'uncommon', icon: 'collar', palette: ['#E8504A', '#FFE066', '#FFF7E0'], layer: 'neck', spriteKey: 'bell-collar' },
  { id: 'cozy-hoodie', name: 'Cozy Hoodie', category: 'clothing', subtype: 'body', description: 'A soft pastel hoodie with a little pocket.', price: 180, currency: 'coins', rarity: 'rare', icon: 'hoodie', palette: ['#7FD8FF', '#FFFFFF', '#FF9AD5'], layer: 'body', spriteKey: 'cozy-hoodie' },
  { id: 'raincoat', name: 'Sunny Raincoat', category: 'clothing', subtype: 'body', description: 'A bright yellow raincoat for puddle days.', price: 160, currency: 'coins', rarity: 'uncommon', icon: 'hoodie', palette: ['#FFD44D', '#E8A81B', '#7FD8FF'], layer: 'body', spriteKey: 'raincoat' },
  { id: 'rain-boots', name: 'Rain Boots', category: 'clothing', subtype: 'feet', description: 'Little boots for splashing in puddles.', price: 120, currency: 'coins', rarity: 'uncommon', icon: 'boots', palette: ['#FFD44D', '#E8504A', '#8B5A2B'], layer: 'feet', spriteKey: 'rain-boots' },
  { id: 'fairy-wings', name: 'Fairy Wings', category: 'clothing', subtype: 'back', description: 'Translucent wings that shimmer in the light.', price: 6, currency: 'gems', rarity: 'epic', icon: 'wings', palette: ['#BDEBFF', '#FF9AD5', '#FFFFFF'], layer: 'back', spriteKey: 'fairy-wings' },
  { id: 'jetpack', name: 'Mini Jetpack', category: 'clothing', subtype: 'back', description: 'A tiny gadget jetpack with harmless sparkles.', price: 7, currency: 'gems', rarity: 'epic', icon: 'jetpack', palette: ['#A9BCD4', '#4DE3C1', '#FFB24A'], layer: 'back', spriteKey: 'jetpack' },

  // ── Care items ─────────────────────────────────────────────────────
  { id: 'medicine', name: 'Care Drops', category: 'medicine', subtype: 'medicine', description: 'Gentle medicine that helps a sick pet feel better.', price: 25, currency: 'coins', rarity: 'common', icon: 'medicine', palette: ['#7FD8FF', '#FFFFFF', '#FF8FB3'] },
  { id: 'vitamins', name: 'Sunny Vitamins', category: 'medicine', subtype: 'vitamins', description: 'A daily boost that raises health a little.', price: 45, currency: 'coins', rarity: 'uncommon', icon: 'vitamin', palette: ['#FFD166', '#FF8FB3', '#FFFFFF'] },

  // ── Collectibles ───────────────────────────────────────────────────
  { id: 'moon-pebble', name: 'Moon Pebble', category: 'collectible', subtype: 'curio', description: 'A smooth pebble that glows faintly at night.', price: 250, currency: 'coins', rarity: 'rare', icon: 'moon', palette: ['#FFE9A8', '#8FA8FF', '#3A2E59'] },
  { id: 'sunny-shell', name: 'Sunny Shell', category: 'collectible', subtype: 'curio', description: 'A spiral shell that holds the sound of the sea.', price: 250, currency: 'coins', rarity: 'rare', icon: 'shell', palette: ['#FFD9B8', '#FF9B6B', '#FFF7E0'] },
  { id: 'dragon-scale', name: 'Glowing Scale', category: 'collectible', subtype: 'curio', description: 'A warm, iridescent scale found on adventures.', price: 3, currency: 'gems', rarity: 'epic', icon: 'scale', palette: ['#E4584F', '#FFB24A', '#FFE066'] },
  { id: 'stardust-vial', name: 'Stardust Vial', category: 'collectible', subtype: 'curio', description: 'A tiny bottle of swirling starlight.', price: 4, currency: 'gems', rarity: 'epic', icon: 'vial', palette: ['#C9A7FF', '#FFE066', '#BDEBFF'] },

  // ── Specials ───────────────────────────────────────────────────────
  { id: 'pet-slot-token', name: 'Extra Pet Slot', category: 'special', subtype: 'pet-slot', description: 'Opens one more cozy spot in your home for a new companion.', price: 800, currency: 'coins', rarity: 'rare', icon: 'ticket', palette: ['#FF9AD5', '#C9A7FF', '#FFE066'] },
];

const RAW_ITEM_MAP: Record<string, ShopItem> = Object.fromEntries(RAW_ITEMS.map((i) => [i.id, i]));

/** Localize a shop item by object or id. Uses the active engine locale when omitted. */
export function localizeItem(itemOrId: ShopItem | string, locale?: string): ShopItem {
  const raw = typeof itemOrId === 'string' ? RAW_ITEM_MAP[itemOrId] : itemOrId;
  if (!raw) throw new Error(`Unknown item: ${itemOrId}`);
  return localizeItemData(raw, locale);
}

export const ITEMS: ShopItem[] = localizedArray(RAW_ITEMS, (item) => localizeItemData(item));

export const ITEM_MAP: Record<string, ShopItem> = localizedRecord(RAW_ITEM_MAP, (item) => localizeItemData(item));

export function getItem(id: string): ShopItem | undefined {
  return ITEM_MAP[id];
}

/** Items every new account owns. */
export const STARTER_ITEMS: { itemId: string; quantity: number }[] = [
  { itemId: 'cozy-mat', quantity: 1 },
  { itemId: 'leafy-plant', quantity: 1 },
  { itemId: 'wall-starlight', quantity: 1 },
  { itemId: 'floor-wood', quantity: 1 },
];

/** Items a pet can wear. */
export const CLOTHING_ITEMS = localizedArray(RAW_ITEMS.filter((i) => i.category === 'clothing'), (item) => localizeItemData(item));

/** Room layout defaults for a new habitat. */
export const DEFAULT_HABITAT = {
  wallpaper: 'wall-starlight',
  flooring: 'floor-wood',
  placed: ['cozy-mat', 'leafy-plant'] as string[],
  maxDecor: 5,
};
