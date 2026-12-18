import { getCharacter } from './characters';
import { getFood } from './foods';
import { getGame } from './games';
import { HOUR_MS, MINUTE_MS, levelFromXp, progressEvolution } from './progression';
import type {
  ActionOutcome,
  AffinityKey,
  CareAction,
  CareContext,
  CharacterConfig,
  CoreStats,
  Entitlements,
  FoodItem,
  PetMood,
  PetState,
  StatKey,
} from './types';
import { STAT_KEYS } from './types';

export const OFFLINE_CAP_MS = 24 * HOUR_MS;

/** Per-hour awake decay at modifier 1.0. */
export const BASE_DECAY: Record<'hunger' | 'thirst' | 'hygiene' | 'happiness' | 'energy', number> = {
  hunger: 4.2,
  thirst: 4.8,
  hygiene: 2.4,
  happiness: 3.6,
  energy: 4.2,
};

/** Minimum values the simulation allows so a pet can never reach an impossible state. */
const FLOORS: CoreStats = {
  hunger: 8,
  happiness: 8,
  energy: 8,
  health: 10,
  hygiene: 8,
  thirst: 8,
  friendship: 0,
  intelligence: 0,
  discipline: 0,
};

const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

function clampStats(s: CoreStats): CoreStats {
  s.hunger = clamp(s.hunger, FLOORS.hunger, 100);
  s.happiness = clamp(s.happiness, FLOORS.happiness, 100);
  s.energy = clamp(s.energy, FLOORS.energy, 100);
  s.health = clamp(s.health, FLOORS.health, 100);
  s.hygiene = clamp(s.hygiene, FLOORS.hygiene, 100);
  s.thirst = clamp(s.thirst, FLOORS.thirst, 100);
  s.friendship = clamp(s.friendship, 0, 100);
  s.intelligence = clamp(s.intelligence, 0, 200);
  s.discipline = clamp(s.discipline, 0, 100);
  return s;
}

const ALL_TIMEZONES = (() => {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return [] as string[];
  }
})();

export function normalizeTimezone(tz: string | undefined | null): string {
  if (!tz) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return 'UTC';
  }
}

/** Local hour (0-24, fractional) for a moment in an IANA time zone. */
export function localHourFor(now: number, timezone: string): number {
  const tz = normalizeTimezone(timezone);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(now));
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return (h % 24) + m / 60;
}

/** Local calendar date key YYYY-MM-DD in an IANA time zone. */
export function dateKeyFor(now: number, timezone: string): string {
  const tz = normalizeTimezone(timezone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(now));
  const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function makeContext(now: number, timezone: string, growthSpeed = 1): CareContext {
  return { now, localHour: localHourFor(now, timezone), dateKey: dateKeyFor(now, timezone), growthSpeed };
}

export function isInSleepWindow(sleep: CharacterConfig['sleep'], localHour: number): boolean {
  const h = ((localHour % 24) + 24) % 24;
  if (sleep.start === sleep.end) return false;
  if (sleep.start < sleep.end) return h >= sleep.start && h < sleep.end;
  return h >= sleep.start || h < sleep.end;
}

export function createPet(
  characterId: string,
  name: string,
  now: number,
  id: string,
  dateKey: string,
): PetState {
  const character = getCharacter(characterId);
  return {
    id,
    characterId,
    name: name.trim().slice(0, 24) || character.name,
    stage: 'egg',
    branch: null,
    stats: { ...character.baseStats },
    experience: 0,
    level: 1,
    bornAt: now,
    adoptedAt: now,
    lastTickAt: now,
    hatchAt: now + 20_000,
    sleeping: false,
    sick: false,
    sickSince: null,
    careScore: 60,
    careCounts: {},
    affinity: { care: 0, play: 0, explore: 0, learn: 0, social: 0, art: 0 },
    todayKey: dateKey,
    todayGood: 0,
    todayBad: 0,
    wakeUntil: 0,
    perfectDays: 0,
    lastPerfectDayKey: null,
    lastEvolutionAt: null,
    gamePlays: 0,
    gameCounts: {},
    totalCareActions: 0,
  };
}

/** Deterministic pseudo-random value in [0, 1). Keeps server simulation reproducible. */
export function hash01(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function applyXp(pet: PetState, xp: number): number {
  if (xp <= 0) return 0;
  const before = pet.level;
  pet.experience += xp;
  pet.level = levelFromXp(pet.experience);
  return pet.level - before;
}

function rollDay(pet: PetState): void {
  if (pet.todayKey && pet.todayGood >= 20 && pet.todayBad <= 2) {
    pet.perfectDays += 1;
    pet.lastPerfectDayKey = pet.todayKey;
    pet.careScore = clamp(pet.careScore + 4);
  } else if (pet.todayKey && pet.todayBad >= 8) {
    pet.careScore = clamp(pet.careScore - 3);
  } else if (pet.todayKey && pet.todayGood >= 12) {
    pet.careScore = clamp(pet.careScore + 1.5);
  }
  pet.todayGood = 0;
  pet.todayBad = 0;
}

function needsAreGood(s: CoreStats): boolean {
  return s.hunger > 45 && s.thirst > 45 && s.hygiene > 40 && s.happiness > 40 && s.health > 40;
}

/**
 * Advance a pet's simulation to ctx.now using deterministic, timestamp-based rules.
 * Handles offline time (capped at 24 hours), sleep schedules, day rollover, illness and evolution.
 * Returns a NEW pet object.
 */
export function simulate(input: PetState, ctx: CareContext): PetState {
  const pet: PetState = { ...input, stats: { ...input.stats }, careCounts: { ...input.careCounts }, affinity: { ...input.affinity }, gameCounts: { ...input.gameCounts } };
  const character = getCharacter(pet.characterId);
  const growthSpeed = ctx.growthSpeed ?? 1;
  const now = ctx.now;

  if (pet.todayKey !== ctx.dateKey) {
    rollDay(pet);
    pet.todayKey = ctx.dateKey;
  }

  if (pet.stage === 'egg') {
    if (pet.hatchAt !== null && now >= pet.hatchAt) {
      pet.stage = 'baby';
      pet.hatchAt = null;
      pet.lastEvolutionAt = now;
      pet.lastTickAt = now;
      pet.stats.happiness = clamp(pet.stats.happiness + 6);
    } else {
      pet.lastTickAt = now;
    }
    return pet;
  }

  const elapsedMs = Math.max(0, Math.min(now - pet.lastTickAt, OFFLINE_CAP_MS));
  pet.lastTickAt = now;
  if (elapsedMs < 1000) return pet;

  const elapsedH = elapsedMs / HOUR_MS;
  const stepH = 0.25;
  const steps = Math.max(1, Math.round(elapsedH / stepH));
  const actualStepH = elapsedH / steps;
  // Local hour was ctx.localHour at `now`; walk back to the start of the elapsed span.
  const startHour = ctx.localHour - elapsedH;
  const mods = character.modifiers;
  const s = pet.stats;

  for (let i = 0; i < steps; i++) {
    const stepNow = now - elapsedMs + (i + 1) * actualStepH * HOUR_MS;
    const hourAt = (((startHour + (i + 0.5) * actualStepH) % 24) + 24) % 24;
    const inWindow = isInSleepWindow(character.sleep, hourAt);

    if (inWindow && pet.stats.energy < 65 && stepNow >= pet.wakeUntil) pet.sleeping = true;
    if (pet.sleeping && (pet.stats.energy >= 99.5 || (!inWindow && pet.stats.energy >= 60))) pet.sleeping = false;

    const asleep = pet.sleeping;
    const decay = asleep
      ? { hunger: 0.55, thirst: 0.7, hygiene: 0.35, happiness: 0.25 }
      : { hunger: 1, thirst: 1, hygiene: 1, happiness: 1 };

    s.hunger -= BASE_DECAY.hunger * mods.hungerDecay * decay.hunger * actualStepH;
    s.thirst -= BASE_DECAY.thirst * mods.thirstDecay * decay.thirst * actualStepH;
    s.hygiene -= BASE_DECAY.hygiene * mods.hygieneDecay * decay.hygiene * actualStepH;
    s.happiness -= BASE_DECAY.happiness * mods.happinessDecay * decay.happiness * actualStepH;
    if (asleep) {
      s.energy += 15 * mods.sleepRecovery * actualStepH;
    } else {
      s.energy -= BASE_DECAY.energy * mods.energyDecay * actualStepH;
    }

    // Bloop-style ability: slowly recovers happiness when sad.
    if (!asleep && character.ability.id === 'happinessRecovery' && s.happiness < 40) {
      s.happiness += 2 * actualStepH;
    }

    // Health effects.
    let healthDelta = 0;
    const suffering = s.hunger < 20 || s.thirst < 15 || s.hygiene < 15;
    if (s.hunger < 20) healthDelta -= 2 * actualStepH;
    if (s.thirst < 15) healthDelta -= 2 * actualStepH;
    if (s.hygiene < 15) healthDelta -= 1 * actualStepH;
    if (pet.sick) healthDelta -= 1.2 * actualStepH;
    if (!suffering && !pet.sick && s.hunger > 55 && s.thirst > 55 && s.hygiene > 50 && s.happiness > 45) {
      healthDelta += 1.1 * mods.healthRecovery * (asleep ? 1.3 : 1) * actualStepH;
    }
    s.health += healthDelta;

    // Care score drift & daily care tracking (once per whole hour).
    if (i % 4 === 0) {
      const good = needsAreGood(s) || (asleep && s.hunger > 30 && s.thirst > 30 && s.health > 40);
      if (good) {
        pet.todayGood += 1;
        pet.careScore = clamp(pet.careScore + 0.08);
      } else {
        pet.todayBad += 1;
        pet.careScore = clamp(pet.careScore - 0.35);
      }
      if (pet.todayBad >= 6) pet.careScore = clamp(pet.careScore - 0.6);
    }

    // Deterministic illness check once per simulated hour.
    if (i % 4 === 0 && !pet.sick) {
      const risky = s.hygiene < 35 || s.health < 40 || s.hunger < 25 || s.thirst < 20;
      if (risky) {
        const hourBucket = Math.floor(stepNow / HOUR_MS);
        const roll = hash01(`${pet.id}:ill:${hourBucket}`);
        if (roll < 0.07) {
          pet.sick = true;
          pet.sickSince = stepNow;
        }
      }
    }
    // Natural recovery after 16 hours of illness with good care.
    if (pet.sick && pet.sickSince !== null && stepNow - pet.sickSince >= 16 * HOUR_MS) {
      if (s.hunger > 55 && s.thirst > 55 && s.hygiene > 55) {
        pet.sick = false;
        pet.sickSince = null;
      }
    }
    clampStats(s);
  }

  // Day rollover can happen inside a long offline span.
  const endKey = ctx.dateKey;
  if (pet.todayKey !== endKey) {
    rollDay(pet);
    pet.todayKey = endKey;
  }

  // Evolution (one step per simulate call; adoption/celebration flows call again).
  const evo = evaluateAndApply(pet, now, growthSpeed);
  // A pet that evolved inside the same tick keeps its new stage.
  if (evo) pet.lastEvolutionAt = now;

  clampStats(pet.stats);
  pet.level = levelFromXp(pet.experience);
  void round1;
  return pet;
}

function evaluateAndApply(pet: PetState, now: number, growthSpeed: number) {
  // Try up to two stages if a pet was offline for a long time (capped elsewhere).
  const first = progressEvolution(pet, now, growthSpeed);
  if (!first) return null;
  if (first.to !== 'legendary') progressEvolution(pet, now, growthSpeed);
  return first;
}

export function getMood(pet: PetState): PetMood {
  if (pet.stage === 'egg') return 'egg';
  if (pet.sick) return 'sick';
  const s = pet.stats;
  if (pet.sleeping) return 'sleeping';
  if (s.hunger < 25) return 'hungry';
  if (s.thirst < 20) return 'thirsty';
  if (s.hygiene < 25) return 'dirty';
  if (s.energy < 20) return 'tired';
  if (s.happiness < 30) return 'sad';
  const avg = (s.hunger + s.happiness + s.energy + s.hygiene + s.thirst) / 5;
  if (avg >= 82) return 'ecstatic';
  if (avg >= 65) return 'happy';
  if (avg >= 48) return 'content';
  return 'neutral';
}

export interface AbilityGameMults {
  coinMult: number;
  xpMult: number;
  gemChance: number;
  happinessMult: number;
  energyCostMult: number;
}

/** Ability multipliers that apply to mini-game rewards. */
export function abilityMultsForGame(character: CharacterConfig, gameId: string): AbilityGameMults {
  let coinMult = 1;
  let xpMult = 1;
  let gemChance = 0;
  let happinessMult = 1;
  let energyCostMult = 1;
  if (character.favoriteGames.includes(gameId)) {
    coinMult *= 1.1;
    happinessMult *= 1.15;
  }
  switch (character.ability.id) {
    case 'discovery':
      if (['treasure-hunt', 'memory-match', 'catch-ball'].includes(gameId)) coinMult *= 1.25;
      break;
    case 'fireBurst':
      happinessMult *= 1.2;
      energyCostMult *= 0.8;
      break;
    case 'speed':
      if (['jump-challenge', 'pet-racing'].includes(gameId)) coinMult *= 1.3;
      break;
    case 'strength':
      if (['whack-a-mole', 'catch-ball'].includes(gameId)) coinMult *= 1.25;
      xpMult *= 1.15;
      break;
    case 'learning':
      if (['puzzle-quest', 'memory-match'].includes(gameId)) coinMult *= 1.3;
      break;
    case 'magic':
      coinMult *= 1.2;
      gemChance += 0.08;
      break;
    case 'technology':
      xpMult *= 1.25;
      if (['puzzle-quest', 'memory-match'].includes(gameId)) coinMult *= 1.2;
      break;
    case 'socialHappiness':
      if (gameId === 'rhythm-dance') {
        happinessMult *= 1.3;
        coinMult *= 1.15;
      }
      break;
    case 'bonding':
      happinessMult *= 1.05;
      break;
    default:
      break;
  }
  return { coinMult, xpMult, gemChance, happinessMult, energyCostMult };
}

/** Friendship gain after modifiers and the Loyalty ability. */
export function friendshipGain(character: CharacterConfig, pet: PetState, base: number): number {
  let gain = base * character.modifiers.friendshipGain;
  if (character.ability.id === 'loyalty' && pet.stats.friendship >= 60) gain *= 1.4;
  return gain;
}

/** Social happiness multiplier (visits, gifts, reactions). */
export function socialHappinessMult(character: CharacterConfig, kind: 'visit' | 'gift' | 'reaction' | 'dance'): number {
  if (character.ability.id === 'socialHappiness') return kind === 'dance' ? 1.3 : 1.3;
  if (character.ability.id === 'happinessRecovery' && kind === 'visit') return 1.25;
  return 1;
}

export interface FeedPreview {
  favorite: boolean;
  disliked: boolean;
  hunger: number;
  happiness: number;
  health: number;
  energy: number;
  thirst: number;
}

export function previewFood(food: FoodItem, character: CharacterConfig, pet: PetState): FeedPreview {
  const favorite = character.preferredFoods.includes(food.id);
  const disliked = character.dislikedFoods.includes(food.id);
  let hunger = food.hunger * (favorite ? 1.25 : disliked ? 0.5 : 1);
  let happiness = food.happiness * (favorite ? 1.5 : disliked ? 0.4 : 1);
  if (character.ability.id === 'bonding') happiness *= 1.1;
  // Cannot overfeed past full.
  hunger = Math.min(hunger, Math.max(0, 100 - pet.stats.hunger));
  if (pet.stats.hunger >= 92) hunger = 0;
  void favorite;
  void disliked;
  return {
    favorite,
    disliked,
    hunger: Math.round(hunger),
    happiness: Math.round(happiness),
    health: food.health,
    energy: food.energy,
    thirst: food.thirst,
  };
}

export interface ActionPayload {
  foodId?: string;
  itemId?: string;
}

function outcome(
  pet: PetState,
  partial: Partial<ActionOutcome> & { ok: boolean; message: string },
): ActionOutcome {
  return {
    pet,
    xpGained: 0,
    coinsGained: 0,
    careDelta: 0,
    ...partial,
  };
}

function bumpAffinity(pet: PetState, key: AffinityKey, amount: number) {
  pet.affinity[key] = round1((pet.affinity[key] || 0) + amount);
}

const ACTIONS_REQUIRING_AWAKE: CareAction[] = [
  'feed', 'water', 'bathe', 'brush', 'clean-room', 'medicine', 'pet', 'hug', 'play', 'train', 'reward', 'comfort',
];

/**
 * Apply one care action. The server must validate inventory, then call this and persist the result.
 */
export function applyAction(
  input: PetState,
  action: CareAction,
  payload: ActionPayload,
  ctx: CareContext,
): ActionOutcome {
  const character = getCharacter(input.characterId);
  let pet = simulate(input, ctx);
  const now = ctx.now;
  const name = pet.name;

  if (pet.stage === 'egg') {
    if (action === 'hatch') {
      if (pet.hatchAt !== null && now >= pet.hatchAt) {
        pet.stage = 'baby';
        pet.hatchAt = null;
        pet.lastEvolutionAt = now;
        pet.stats.happiness = clamp(pet.stats.happiness + 6);
        return outcome(pet, { ok: true, message: `${name} hatched! Hello, little friend!`, hatched: true, evolvedTo: 'baby', careDelta: 2 });
      }
      return outcome(pet, { ok: false, reason: 'not-ready', message: `${name}'s egg is still wobbling. It will hatch very soon!` });
    }
    return outcome(pet, { ok: false, reason: 'egg', message: `${name} is still an egg. Wait for it to hatch!` });
  }

  if (action === 'hatch') {
    return outcome(pet, { ok: false, reason: 'already-hatched', message: `${name} has already hatched.` });
  }

  if (pet.sleeping && ACTIONS_REQUIRING_AWAKE.includes(action)) {
    return outcome(pet, { ok: false, reason: 'sleeping', message: `Shhh… ${name} is sleeping. Wake them first, or let them rest.` });
  }

  const s = pet.stats;
  const mods = character.modifiers;
  const xpMult = mods.xpGain * (character.ability.id === 'loyalty' && s.friendship >= 60 ? 1.1 : 1);
  let xp = 0;
  let coins = 0;
  let message = '';
  let reaction: ActionOutcome['reaction'];
  let careDelta = 0;
  let affectionHappinessMult = 1;
  if (character.ability.id === 'bonding') affectionHappinessMult = 1.25;
  if (character.ability.id === 'fireBurst' && action === 'play') affectionHappinessMult *= 1.2;

  const finish = (ok = true, reason?: string): ActionOutcome => {
    const xpGained = Math.max(0, Math.round(xp * xpMult));
    if (ok && xpGained > 0) {
      applyXp(pet, xpGained);
      s.happiness = clamp(s.happiness + 0.3);
    }
    clampStats(s);
    pet.level = levelFromXp(pet.experience);
    const evo = progressEvolution(pet, now, ctx.growthSpeed ?? 1);
    if (evo) {
      pet.lastEvolutionAt = now;
    }
    return outcome(pet, {
      ok,
      reason,
      message,
      xpGained: ok ? xpGained : 0,
      coinsGained: ok ? coins : 0,
      careDelta: ok ? careDelta : 0,
      reaction,
      evolvedTo: evo?.to,
    });
  };

  switch (action) {
    case 'feed': {
      const food = payload.foodId ? getFood(payload.foodId) : undefined;
      if (!food) return outcome(pet, { ok: false, reason: 'no-food', message: 'That food is not in your bag.' });
      if (s.hunger >= 96) {
        s.health = clamp(s.health - 3);
        s.happiness = clamp(s.happiness - 4);
        message = `${name} is much too full and feels a little uncomfortable. Let's wait before the next snack.`;
        reaction = 'full';
        return finish(true, 'full');
      }
      if (s.hunger >= 92) {
        s.health = clamp(s.health - 4);
        s.happiness = clamp(s.happiness - 4);
        message = `${name} ate a little too much and now has a tummy ache. A short rest will help.`;
        reaction = 'full';
        careDelta = -1;
        return finish(true, 'overfed');
      }
      const favorite = character.preferredFoods.includes(food.id);
      const disliked = character.dislikedFoods.includes(food.id);
      const mult = favorite ? 1.25 : disliked ? 0.5 : 1;
      s.hunger = clamp(s.hunger + food.hunger * mult);
      s.thirst = clamp(s.thirst + food.thirst);
      let happy = food.happiness * (favorite ? 1.5 : disliked ? 0.4 : 1) * affectionHappinessMult;
      if (character.ability.id === 'bonding') happy *= 1.1;
      s.happiness = clamp(s.happiness + happy);
      s.health = clamp(s.health + food.health);
      s.energy = clamp(s.energy + food.energy);
      s.friendship = clamp(s.friendship + friendshipGain(character, pet, favorite ? 0.9 : 0.4));
      xp = 3 + (favorite ? 2 : 0);
      bumpAffinity(pet, 'care', 1);
      pet.careCounts.feed = (pet.careCounts.feed || 0) + 1;
      pet.totalCareActions += 1;
      pet.todayGood += 0.2;
      reaction = favorite ? 'love' : disliked ? 'dislike' : 'like';
      careDelta = 1;
      if (favorite) message = `${name} loves ${food.name}! That was a perfect choice.`;
      else if (disliked) message = `${name} nibbles ${food.name} politely but makes a funny face. Not a favorite.`;
      else message = `${name} happily eats the ${food.name}.`;
      break;
    }
    case 'water': {
      s.thirst = clamp(s.thirst + 34);
      s.health = clamp(s.health + 1);
      s.happiness = clamp(s.happiness + 2);
      xp = 2;
      bumpAffinity(pet, 'care', 0.5);
      pet.careCounts.water = (pet.careCounts.water || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 0.5;
      message = `${name} takes a cool, refreshing drink.`;
      reaction = 'like';
      break;
    }
    case 'bathe': {
      s.hygiene = clamp(s.hygiene + 48);
      s.happiness = clamp(s.happiness + 3 * affectionHappinessMult);
      s.energy = clamp(s.energy - 4);
      s.friendship = clamp(s.friendship + friendshipGain(character, pet, 0.4));
      if (character.ability.id === 'happinessRecovery') s.happiness = clamp(s.happiness + 5);
      xp = 4;
      bumpAffinity(pet, 'care', 1);
      pet.careCounts.bathe = (pet.careCounts.bathe || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 1;
      message = `${name} is squeaky clean and smells like fresh bubbles!`;
      reaction = 'like';
      break;
    }
    case 'brush': {
      s.hygiene = clamp(s.hygiene + 18);
      s.happiness = clamp(s.happiness + 3 * affectionHappinessMult);
      s.friendship = clamp(s.friendship + friendshipGain(character, pet, 1.2));
      xp = 3;
      bumpAffinity(pet, 'care', 0.8);
      pet.careCounts.brush = (pet.careCounts.brush || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 0.8;
      message = `You gently brush ${name}'s coat. So soft!`;
      reaction = 'like';
      break;
    }
    case 'clean-room': {
      s.hygiene = clamp(s.hygiene + 10);
      s.happiness = clamp(s.happiness + 2);
      s.energy = clamp(s.energy - 3);
      xp = 3;
      bumpAffinity(pet, 'care', 1);
      pet.careCounts['clean-room'] = (pet.careCounts['clean-room'] || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 0.7;
      message = `The room is tidy and fresh. ${name} looks pleased.`;
      break;
    }
    case 'medicine': {
      const itemId = payload.itemId === 'vitamins' ? 'vitamins' : 'medicine';
      if (itemId === 'medicine') {
        if (pet.sick) {
          pet.sick = false;
          pet.sickSince = null;
          s.health = clamp(s.health + 28);
          message = `${name} takes the Care Drops and starts to feel much better!`;
        } else {
          s.health = clamp(s.health + 8);
          message = `${name} takes the Care Drops. A little boost of health!`;
        }
      } else {
        s.health = clamp(s.health + 12);
        s.energy = clamp(s.energy + 4);
        message = `${name} takes the Sunny Vitamins and feels stronger.`;
      }
      xp = 4;
      bumpAffinity(pet, 'care', 0.8);
      pet.careCounts.medicine = (pet.careCounts.medicine || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 1;
      reaction = 'like';
      break;
    }
    case 'sleep': {
      if (pet.sleeping) {
        message = `${name} is already fast asleep.`;
        return finish(false, 'already-sleeping');
      }
      if (s.energy >= 98) {
        message = `${name} is full of energy and not sleepy at all!`;
        return finish(false, 'not-sleepy');
      }
      pet.sleeping = true;
      pet.wakeUntil = 0;
      message = `${name} curls up and drifts off to sleep. Sweet dreams!`;
      break;
    }
    case 'wake': {
      if (!pet.sleeping) {
        message = `${name} is already awake.`;
        return finish(false, 'already-awake');
      }
      pet.sleeping = false;
      pet.wakeUntil = now + 3 * HOUR_MS;
      s.happiness = clamp(s.happiness + 1);
      xp = 1;
      message = `${name} wakes up with a big stretch and a tiny yawn.`;
      break;
    }
    case 'pet': {
      s.happiness = clamp(s.happiness + 7 * affectionHappinessMult);
      s.friendship = clamp(s.friendship + friendshipGain(character, pet, 1));
      xp = 2;
      bumpAffinity(pet, 'care', 0.6);
      pet.careCounts.pet = (pet.careCounts.pet || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 0.5;
      reaction = 'love';
      message = `You pet ${name} gently. ${name} leans into your hand.`;
      break;
    }
    case 'hug': {
      s.happiness = clamp(s.happiness + 10 * affectionHappinessMult);
      s.friendship = clamp(s.friendship + friendshipGain(character, pet, 1.5));
      s.energy = clamp(s.energy + 1);
      xp = 3;
      bumpAffinity(pet, 'care', 0.8);
      pet.careCounts.hug = (pet.careCounts.hug || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 0.7;
      reaction = 'love';
      message = `You give ${name} a warm hug. ${name} feels safe and loved.`;
      break;
    }
    case 'comfort': {
      s.happiness = clamp(s.happiness + 12 * affectionHappinessMult);
      s.friendship = clamp(s.friendship + friendshipGain(character, pet, 1.2));
      s.health = clamp(s.health + 2);
      xp = 3;
      bumpAffinity(pet, 'care', 0.8);
      pet.careCounts.comfort = (pet.careCounts.comfort || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 0.8;
      reaction = 'love';
      message = `You sit close and comfort ${name}. Everything feels a little better now.`;
      break;
    }
    case 'play': {
      if (s.energy < 10) return outcome(pet, { ok: false, reason: 'tired', message: `${name} is too tired to play. A nap will help!` });
      s.energy = clamp(s.energy - 6);
      s.happiness = clamp(s.happiness + 10 * affectionHappinessMult);
      s.friendship = clamp(s.friendship + friendshipGain(character, pet, 0.8));
      xp = 4;
      bumpAffinity(pet, 'play', 1.5);
      pet.careCounts.play = (pet.careCounts.play || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 0.8;
      reaction = 'love';
      message = `You and ${name} play a quick game together. What fun!`;
      break;
    }
    case 'train': {
      if (s.energy < 10) return outcome(pet, { ok: false, reason: 'tired', message: `${name} is too tired to train. A nap will help!` });
      s.energy = clamp(s.energy - 8);
      s.discipline = clamp(s.discipline + 3);
      const intel = character.ability.id === 'learning' ? 3 : 2;
      s.intelligence = clamp(s.intelligence + intel);
      s.happiness = clamp(s.happiness + 2);
      s.friendship = clamp(s.friendship + friendshipGain(character, pet, 0.5));
      xp = 6;
      bumpAffinity(pet, 'learn', 2);
      pet.careCounts.train = (pet.careCounts.train || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 0.6;
      reaction = 'like';
      message = `${name} practices a new trick and learns something new. Good job!`;
      break;
    }
    case 'reward': {
      s.happiness = clamp(s.happiness + 8 * affectionHappinessMult);
      s.discipline = clamp(s.discipline + 1.5);
      s.friendship = clamp(s.friendship + friendshipGain(character, pet, 0.8));
      xp = 3;
      bumpAffinity(pet, 'play', 0.4);
      pet.careCounts.reward = (pet.careCounts.reward || 0) + 1;
      pet.totalCareActions += 1;
      careDelta = 0.5;
      reaction = 'love';
      message = `You praise ${name} for doing so well. ${name} glows with pride!`;
      break;
    }
    default:
      return outcome(pet, { ok: false, reason: 'unknown', message: 'That action is not available.' });
  }

  // Small care bonus for consistent, appropriate care.
  if (careDelta > 0) pet.careScore = clamp(pet.careScore + careDelta * 0.35);
  if (careDelta < 0) pet.careScore = clamp(pet.careScore + careDelta * 0.6);
  return finish(true);
}

export interface GameResultInput {
  gameId: string;
  score: number;
  /** Uniform random number in [0,1), supplied by the server for gem rolls. */
  gemRoll?: number;
  /** Optional server-measured duration, used only for anti-cheat heuristics. */
  durationMs?: number;
}

export interface GameOutcome {
  ok: boolean;
  reason?: string;
  message: string;
  pet: PetState;
  coins: number;
  gems: number;
  xp: number;
  happinessDelta: number;
  evolvedTo?: string;
}

/** Compute and apply mini-game rewards. The server validates the session and score bounds first. */
export function applyGameResult(input: PetState, params: GameResultInput, ctx: CareContext): GameOutcome {
  const character = getCharacter(input.characterId);
  const meta = getGame(params.gameId);
  if (!meta) {
    return { ok: false, reason: 'unknown-game', message: 'Unknown mini-game.', pet: input, coins: 0, gems: 0, xp: 0, happinessDelta: 0 };
  }
  const pet = simulate(input, ctx);
  if (pet.stage === 'egg') {
    return { ok: false, reason: 'egg', message: `${pet.name} is still an egg and cannot play yet.`, pet, coins: 0, gems: 0, xp: 0, happinessDelta: 0 };
  }
  if (pet.sleeping) {
    return { ok: false, reason: 'sleeping', message: `${pet.name} is sleeping. Wake them before playing.`, pet, coins: 0, gems: 0, xp: 0, happinessDelta: 0 };
  }
  if (pet.stats.energy < 8) {
    return { ok: false, reason: 'tired', message: `${pet.name} is too tired to play. A nap will restore energy.`, pet, coins: 0, gems: 0, xp: 0, happinessDelta: 0 };
  }

  const score = Math.max(0, Math.min(meta.scoreCap, Math.floor(params.score || 0)));
  const mults = abilityMultsForGame(character, meta.id);
  const ratio = Math.min(1, score / meta.scoreCap);
  const rawCoins = meta.baseCoins + (meta.maxCoins - meta.baseCoins) * Math.pow(ratio, 0.7);
  const coins = score > 0 ? Math.max(2, Math.round(rawCoins * mults.coinMult)) : 0;
  const rawXp = meta.baseXp + (meta.maxXp - meta.baseXp) * ratio;
  const xp = Math.round(rawXp * mults.xpMult * character.modifiers.xpGain);
  const energyCost = Math.max(2, Math.round(meta.energyCost * mults.energyCostMult));
  const fav = character.favoriteGames.includes(meta.id);
  const happinessDelta = Math.round(meta.happiness * mults.happinessMult * (fav ? 1 : 1));
  const gems = mults.gemChance > 0 && (params.gemRoll ?? 1) < mults.gemChance ? 1 : 0;

  pet.stats.energy = clamp(pet.stats.energy - energyCost);
  pet.stats.happiness = clamp(pet.stats.happiness + happinessDelta);
  pet.stats.hunger = clamp(pet.stats.hunger - 2);
  pet.stats.thirst = clamp(pet.stats.thirst - 2);
  pet.stats.hygiene = clamp(pet.stats.hygiene - 2);
  pet.stats.friendship = clamp(pet.stats.friendship + friendshipGain(character, pet, 0.7));
  if (meta.affinity === 'learn') pet.stats.intelligence = clamp(pet.stats.intelligence + 1.5);
  if (meta.id === 'rhythm-dance') pet.stats.happiness = clamp(pet.stats.happiness + 0);
  const beforeLevel = pet.level;
  applyXp(pet, xp);
  pet.careScore = clamp(pet.careScore + 0.3);
  pet.todayGood += 0.2;
  bumpAffinity(pet, meta.affinity, 2 + (fav ? 1 : 0));
  bumpAffinity(pet, 'play', 0.6);
  pet.careCounts.game = (pet.careCounts.game || 0) + 1;
  pet.careCounts[`game:${meta.id}`] = (pet.careCounts[`game:${meta.id}`] || 0) + 1;
  pet.gamePlays += 1;
  pet.gameCounts[meta.id] = (pet.gameCounts[meta.id] || 0) + 1;
  pet.totalCareActions += 1;
  clampStats(pet.stats);
  pet.level = levelFromXp(pet.experience);
  const evo = progressEvolution(pet, ctx.now, ctx.growthSpeed ?? 1);
  if (evo) pet.lastEvolutionAt = ctx.now;
  const levelMsg = pet.level > beforeLevel ? ` ${pet.name} reached level ${pet.level}!` : '';
  return {
    ok: true,
    message: score > 0 ? `${meta.name} finished with ${score} points! +${coins} coins, +${xp} XP.${levelMsg}` : `${meta.name} ended with 0 points. Give it another try!${levelMsg}`,
    pet,
    coins,
    gems,
    xp,
    happinessDelta,
    evolvedTo: evo?.to,
  };
}

/** Entitlements for free and premium tiers. Core care is never gated. */
export function getEntitlements(tier: 'free' | 'premium'): Entitlements {
  if (tier === 'premium') {
    return {
      tier: 'premium',
      petSlots: 6,
      aiDailyLimit: 200,
      diaryHistoryDays: 3650,
      premiumOutfits: true,
      premiumHabitats: true,
      voice: true,
      advancedStats: true,
      exclusiveEvents: true,
      memoryDepth: 12,
    };
  }
  return {
    tier: 'free',
    petSlots: 2,
    aiDailyLimit: 20,
    diaryHistoryDays: 14,
    premiumOutfits: false,
    premiumHabitats: false,
    voice: false,
    advancedStats: false,
    exclusiveEvents: false,
    memoryDepth: 6,
  };
}

/** Rate at which needs are flagged for the UI. */
export function getWarnings(pet: PetState): { key: StatKey; severity: 'low' | 'critical' }[] {
  const out: { key: StatKey; severity: 'low' | 'critical' }[] = [];
  const s = pet.stats;
  const push = (key: StatKey, low: number, critical: number) => {
    if (key === 'intelligence' || key === 'discipline' || key === 'friendship') return;
    const v = s[key];
    if (v <= critical) out.push({ key, severity: 'critical' });
    else if (v <= low) out.push({ key, severity: 'low' });
  };
  push('hunger', 35, 20);
  push('thirst', 35, 18);
  push('happiness', 35, 20);
  push('energy', 25, 12);
  push('hygiene', 30, 15);
  push('health', 45, 25);
  return out;
}

export { STAT_KEYS, MINUTE_MS, HOUR_MS };
