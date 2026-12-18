/** Shared PAWBIT domain types. Pure data – no framework or platform imports. */

export type Stage = 'egg' | 'baby' | 'child' | 'teen' | 'adult' | 'legendary';

export const STAGES: Stage[] = ['egg', 'baby', 'child', 'teen', 'adult', 'legendary'];

export type StatKey =
  | 'hunger'
  | 'happiness'
  | 'energy'
  | 'health'
  | 'hygiene'
  | 'thirst'
  | 'friendship'
  | 'intelligence'
  | 'discipline';

export const STAT_KEYS: StatKey[] = [
  'hunger',
  'happiness',
  'energy',
  'health',
  'hygiene',
  'thirst',
  'friendship',
  'intelligence',
  'discipline',
];

export interface CoreStats {
  /** Fullness, 0 = starving, 100 = full. */
  hunger: number;
  happiness: number;
  energy: number;
  health: number;
  hygiene: number;
  /** Hydration, 0 = parched, 100 = refreshed. */
  thirst: number;
  friendship: number;
  intelligence: number;
  discipline: number;
}

export type AffinityKey = 'care' | 'play' | 'explore' | 'learn' | 'social' | 'art';

export interface Branch {
  id: string;
  title: string;
  description: string;
  accent: string;
  bias: AffinityKey;
}

export type AbilityId =
  | 'discovery'
  | 'bonding'
  | 'fireBurst'
  | 'energyConservation'
  | 'socialHappiness'
  | 'speed'
  | 'strength'
  | 'happinessRecovery'
  | 'learning'
  | 'loyalty'
  | 'magic'
  | 'technology';

export type FlairId =
  | 'leaves'
  | 'hearts'
  | 'embers'
  | 'bamboo'
  | 'snow'
  | 'clovers'
  | 'stars'
  | 'bubbles'
  | 'moons'
  | 'petals'
  | 'sparkles'
  | 'bits';

export interface CharacterModifiers {
  hungerDecay: number;
  thirstDecay: number;
  energyDecay: number;
  happinessDecay: number;
  hygieneDecay: number;
  healthRecovery: number;
  sleepRecovery: number;
  friendshipGain: number;
  xpGain: number;
}

export type UnlockRule =
  | { type: 'starter' }
  | { type: 'additional'; level: number; coins: number };

export interface CharacterConfig {
  id: string;
  name: string;
  species: string;
  title: string;
  bio: string;
  personality: string[];
  careStyle: string;
  difficulty: 1 | 2 | 3;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  unlock: UnlockRule;
  palette: {
    body: string;
    shade: string;
    light: string;
    accent: string;
    extra: string;
  };
  ability: { id: AbilityId; name: string; description: string };
  baseStats: CoreStats;
  modifiers: CharacterModifiers;
  sleep: { start: number; end: number; nocturnal: boolean };
  preferredFoods: string[];
  dislikedFoods: string[];
  favoriteGames: string[];
  careTips: string[];
  dialogue: {
    style: string;
    tone: string;
    greeting: string;
    quirks: string[];
  };
  branches: Branch[];
  personalAchievement: { id: string; name: string; description: string; gameId: string; count: number };
  sound: { pitch: number; wave: 'square' | 'triangle' | 'sine' | 'sawtooth'; tempo: number };
  flair: FlairId;
  spriteKey: string;
  aiPersona: string;
}

export type GameCategory = 'active' | 'puzzle' | 'social' | 'creative';

export interface GameMeta {
  id: string;
  name: string;
  tagline: string;
  instructions: string;
  controls: string;
  category: GameCategory;
  maxScore: number;
  /** Server-side score sanity bound used to validate submitted scores. */
  scoreCap: number;
  baseCoins: number;
  maxCoins: number;
  baseXp: number;
  maxXp: number;
  energyCost: number;
  happiness: number;
  affinity: AffinityKey;
  icon: string;
}

export interface FoodItem {
  id: string;
  name: string;
  category: 'fruit' | 'vegetable' | 'snack' | 'dessert' | 'meal' | 'treat' | 'magical' | 'seasonal';
  description: string;
  price: number;
  currency: 'coins' | 'gems';
  rarity: 'common' | 'uncommon' | 'rare' | 'epic';
  hunger: number;
  thirst: number;
  happiness: number;
  health: number;
  energy: number;
  icon: string;
  palette: [string, string, string];
  event?: string;
}

export type ItemCategory =
  | 'furniture'
  | 'wallpaper'
  | 'flooring'
  | 'clothing'
  | 'toy'
  | 'medicine'
  | 'collectible'
  | 'special';

export type AccessoryLayer = 'hat' | 'glasses' | 'neck' | 'body' | 'feet' | 'back';

export interface ShopItem {
  id: string;
  name: string;
  category: ItemCategory;
  subtype: string;
  description: string;
  price: number;
  currency: 'coins' | 'gems';
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  icon: string;
  palette: [string, string, string];
  event?: string;
  slot?: 'bed' | 'rug' | 'decor' | 'wall' | 'toy';
  /** CSS-ready room colours for wallpapers and flooring. */
  room?: { base: string; accent: string; pattern: 'stars' | 'dots' | 'stripes' | 'plain' | 'bricks' | 'waves' | 'grid' | 'planks' | 'tiles' | 'clouds' | 'spooky' | 'holiday' };
  layer?: AccessoryLayer;
  spriteKey?: string;
}

export interface Affinities {
  care: number;
  play: number;
  explore: number;
  learn: number;
  social: number;
  art: number;
}

export interface PetState {
  id: string;
  characterId: string;
  name: string;
  stage: Stage;
  branch: string | null;
  stats: CoreStats;
  experience: number;
  level: number;
  bornAt: number;
  adoptedAt: number;
  lastTickAt: number;
  hatchAt: number | null;
  sleeping: boolean;
  sick: boolean;
  sickSince: number | null;
  careScore: number;
  careCounts: Record<string, number>;
  affinity: Affinities;
  todayKey: string;
  todayGood: number;
  todayBad: number;
  wakeUntil: number;
  perfectDays: number;
  lastPerfectDayKey: string | null;
  lastEvolutionAt: number | null;
  gamePlays: number;
  gameCounts: Record<string, number>;
  totalCareActions: number;
}

export interface CareContext {
  now: number;
  /** Local hour of the user (0-23, fractional) in their own time zone. */
  localHour: number;
  /** Local date key YYYY-MM-DD in the user's time zone. */
  dateKey: string;
  growthSpeed?: number;
}

export type PetMood =
  | 'egg'
  | 'ecstatic'
  | 'happy'
  | 'content'
  | 'neutral'
  | 'sad'
  | 'hungry'
  | 'thirsty'
  | 'dirty'
  | 'sleepy'
  | 'sleeping'
  | 'sick'
  | 'tired';

export type CareAction =
  | 'feed'
  | 'water'
  | 'bathe'
  | 'brush'
  | 'clean-room'
  | 'medicine'
  | 'sleep'
  | 'wake'
  | 'pet'
  | 'hug'
  | 'play'
  | 'train'
  | 'reward'
  | 'comfort'
  | 'hatch';

export interface ActionLogEntry {
  at: number;
  action: string;
  detail?: string;
  xp?: number;
  coins?: number;
}

export interface ActionOutcome {
  ok: boolean;
  reason?: string;
  message: string;
  pet: PetState;
  xpGained: number;
  coinsGained: number;
  careDelta: number;
  evolvedTo?: Stage;
  hatched?: boolean;
  reaction?: 'love' | 'like' | 'neutral' | 'dislike' | 'full' | 'refuse';
}

export type EntitlementTier = 'free' | 'premium';

export interface Entitlements {
  tier: EntitlementTier;
  petSlots: number;
  aiDailyLimit: number;
  diaryHistoryDays: number;
  premiumOutfits: boolean;
  premiumHabitats: boolean;
  voice: boolean;
  advancedStats: boolean;
  exclusiveEvents: boolean;
  memoryDepth: number;
}
