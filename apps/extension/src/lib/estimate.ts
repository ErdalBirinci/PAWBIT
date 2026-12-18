// Client-side estimates built from the shared PAWBIT engine. The server always
// stays authoritative: estimates are only shown between syncs and replaced by
// the server response after every action or sync.
import {
  STAGE_LABELS,
  getCharacter,
  getMood as getMoodSafe,
  getWarnings,
  makeContext,
  simulate,
  type CareContext,
  type CoreStats,
  type PetAnimation,
  type PetMood,
  type PetState,
  type Stage,
  type StatKey,
} from '@pawbit/engine';
import type { FoodEntry, PetClient, PetDetail } from './types';

export function contextNow(tz?: string, growthSpeed = 1): CareContext {
  let zone = tz || 'UTC';
  if (!tz) {
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      zone = 'UTC';
    }
  }
  return makeContext(Date.now(), zone, growthSpeed);
}

/** Estimate the pet's current state at this moment using persisted timestamps. */
export function estimatePet(pet: PetClient, tz?: string, growthSpeed = 1): PetState {
  try {
    const next = simulate(pet as PetState, contextNow(tz, growthSpeed));
    // Keep the cached presentation mood in step with the simulated stage/stats (e.g. right after hatching).
    return { ...next, mood: getMoodSafe(next) } as PetState;
  } catch {
    return pet as PetState;
  }
}

export function estimateFromDetail(detail: PetDetail | null, tz?: string): { pet: PetState | null } {
  if (!detail || !detail.pet) return { pet: null };
  return { pet: estimatePet(detail.pet, tz) };
}

export function stageLabel(stage: Stage | string): string {
  return (STAGE_LABELS as Record<string, string>)[stage] || String(stage);
}

export function moodLabel(pet: PetState | null): string {
  if (!pet) return '';
  const mood: PetMood = pet.stage === 'egg' ? 'egg' : pet.sleeping ? 'sleeping' : pet.sick ? 'sick' : requireMood(pet);
  switch (mood) {
    case 'egg':
      return 'Cozy in the egg';
    case 'ecstatic':
      return 'Over the moon';
    case 'happy':
      return 'Happy';
    case 'content':
      return 'Content';
    case 'neutral':
      return 'Doing okay';
    case 'sad':
      return 'A little down';
    case 'hungry':
      return 'Hungry';
    case 'thirsty':
      return 'Thirsty';
    case 'dirty':
      return 'Needs a bath';
    case 'sleepy':
      return 'Sleepy';
    case 'sleeping':
      return 'Fast asleep';
    case 'sick':
      return 'Not feeling well';
    case 'tired':
      return 'Tired';
    default:
      return 'Doing okay';
  }
}

function requireMood(pet: PetState): PetMood {
  try {
    // getMood is the engine's own mood heuristic.
    return getMoodSafe(pet);
  } catch {
    return 'neutral';
  }
}

const CARE_ANIMATIONS: Record<string, PetAnimation> = {
  feed: 'eat',
  water: 'happy',
  bathe: 'happy',
  brush: 'happy',
  'clean-room': 'happy',
  medicine: 'happy',
  pet: 'love',
  hug: 'love',
  comfort: 'love',
  reward: 'happy',
  play: 'play',
  train: 'happy',
  hatch: 'happy',
  wake: 'idle',
};

/** Animation shown right after a care action succeeds in the popup and side panel. */
export function careAnimation(action: string): PetAnimation {
  return action === 'sleep' ? 'sleep' : CARE_ANIMATIONS[action] || 'happy';
}

export function petAnimation(pet: PetState | null): 'idle' | 'happy' | 'sad' | 'sick' | 'sleep' {
  if (!pet) return 'idle';
  if (pet.sleeping) return 'sleep';
  if (pet.sick) return 'sick';
  const mood = requireMood(pet);
  if (mood === 'sad' || mood === 'hungry' || mood === 'thirsty' || mood === 'dirty' || mood === 'tired') return 'sad';
  if (mood === 'happy' || mood === 'ecstatic') return 'happy';
  return 'idle';
}

export const STAT_META: { key: StatKey; label: string; color: string }[] = [
  { key: 'hunger', label: 'Hunger', color: '#FFB84D' },
  { key: 'thirst', label: 'Thirst', color: '#7FD8FF' },
  { key: 'happiness', label: 'Happiness', color: '#FF8FB8' },
  { key: 'energy', label: 'Energy', color: '#FFE066' },
  { key: 'hygiene', label: 'Hygiene', color: '#6FE7C8' },
  { key: 'health', label: 'Health', color: '#FF7A6B' },
  { key: 'friendship', label: 'Friendship', color: '#C9B8FF' },
];

export const WARNING_TEXT: Record<string, string> = {
  hunger: 'is getting hungry',
  thirst: 'could use some water',
  happiness: 'misses you',
  energy: 'is sleepy',
  hygiene: 'could use a bath',
  health: 'is not feeling well',
};

export function warningSentence(petName: string, key: StatKey): string {
  return `${petName} ${WARNING_TEXT[key] || 'needs a little care'}`;
}

export function warningsFor(pet: PetState | null): { key: StatKey; severity: 'low' | 'critical' }[] {
  if (!pet || pet.stage === 'egg') return [];
  try {
    return getWarnings(pet);
  } catch {
    return [];
  }
}

/** Choose the snack the floating companion offers: a favorite food first, then anything owned. */
export function pickSnack(foods: FoodEntry[] | undefined | null, characterId: string): FoodEntry | null {
  const owned = (foods || []).filter((f) => f.quantity > 0);
  if (owned.length === 0) return null;
  try {
    const char = getCharacter(characterId);
    const fav = owned.find((f) => char.preferredFoods.includes(f.id));
    if (fav) return fav;
    const liked = owned.filter((f) => !char.dislikedFoods.includes(f.id));
    return liked[0] || owned[0];
  } catch {
    return owned[0];
  }
}

export function characterName(characterId: string): string {
  try {
    return getCharacter(characterId).name;
  } catch {
    return characterId;
  }
}

export function statsSummary(stats: CoreStats): string {
  return `H ${Math.round(stats.hunger)} · T ${Math.round(stats.thirst)} · E ${Math.round(stats.energy)} · Joy ${Math.round(stats.happiness)}`;
}

export const STAT_KEYS_SHORT = ['hunger', 'thirst', 'happiness', 'energy', 'hygiene', 'health'] as const;
