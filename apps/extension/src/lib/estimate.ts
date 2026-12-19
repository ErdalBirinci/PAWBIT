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
  type PetAnimation,
  type PetMood,
  type PetState,
  type Stage,
  type StatKey,
} from '@pawbit/engine';
import { translate, type Locale } from './i18n';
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

const STAGE_KEYS: Record<string, string> = {
  egg: 'helper.stage.egg',
  baby: 'helper.stage.baby',
  child: 'helper.stage.child',
  teen: 'helper.stage.teen',
  adult: 'helper.stage.adult',
  legendary: 'helper.stage.legendary',
};

export function stageLabel(stage: Stage | string, locale: Locale = 'en'): string {
  const key = STAGE_KEYS[String(stage)];
  if (key) return translate(locale, key);
  return (STAGE_LABELS as Record<string, string>)[stage] || String(stage);
}

const MOOD_KEYS: Record<string, string> = {
  egg: 'helper.mood.egg',
  ecstatic: 'helper.mood.ecstatic',
  happy: 'helper.mood.happy',
  content: 'helper.mood.content',
  neutral: 'helper.mood.neutral',
  sad: 'helper.mood.sad',
  hungry: 'helper.mood.hungry',
  thirsty: 'helper.mood.thirsty',
  dirty: 'helper.mood.dirty',
  sleepy: 'helper.mood.sleepy',
  sleeping: 'helper.mood.sleeping',
  sick: 'helper.mood.sick',
  tired: 'helper.mood.tired',
};

export function moodLabel(pet: PetState | null, locale: Locale = 'en'): string {
  if (!pet) return '';
  const mood: PetMood = pet.stage === 'egg' ? 'egg' : pet.sleeping ? 'sleeping' : pet.sick ? 'sick' : requireMood(pet);
  return translate(locale, MOOD_KEYS[mood] || 'helper.mood.neutral');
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

export function warningText(key: StatKey, locale: Locale = 'en'): string {
  const k = `helper.warning.${key}`;
  const translated = translate(locale, k);
  return translated === k ? translate(locale, 'helper.warning.default') : translated;
}

export function warningSentence(petName: string, key: StatKey, locale: Locale = 'en'): string {
  return translate(locale, 'helper.warning.sentence', { name: petName, text: warningText(key, locale) });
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

