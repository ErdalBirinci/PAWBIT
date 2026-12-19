import { getCharacter } from './characters';
import { getEngineLocale, normalizeEngineLocale } from './locale';
import { formatLocaleText } from './locales/dynamic';
import type { CharacterConfig, PetState, Stage } from './types';

export const HOUR_MS = 3_600_000;
export const MINUTE_MS = 60_000;

/** Total XP needed to reach a level. Level 1 starts at 0 XP. */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  const n = level - 1;
  return 40 * n + 10 * n * (n - 1);
}

export function levelFromXp(xp: number): number {
  let level = 1;
  while (level < 60 && xp >= xpForLevel(level + 1)) level++;
  return level;
}

/** XP still needed for the next level and progress ratio. */
export function levelProgress(xp: number): { level: number; into: number; need: number; ratio: number } {
  const level = levelFromXp(xp);
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const into = xp - base;
  const need = next - base;
  return { level, into, need, ratio: Math.max(0, Math.min(1, into / need)) };
}

export interface EvolutionRules {
  hatchMs: number;
  childAgeH: number;
  teenAgeH: number;
  adultAgeH: number;
  legendaryAgeH: number;
  childLevel: number;
  teenLevel: number;
  adultLevel: number;
  legendaryLevel: number;
  minCare: Record<Exclude<Stage, 'egg'>, number>;
  legendaryFriendship: number;
}

export const DEFAULT_EVOLUTION_RULES: EvolutionRules = {
  hatchMs: 20_000,
  childAgeH: 12,
  teenAgeH: 48,
  adultAgeH: 120,
  legendaryAgeH: 240,
  childLevel: 3,
  teenLevel: 6,
  adultLevel: 10,
  legendaryLevel: 16,
  minCare: { baby: 0, child: 40, teen: 45, adult: 50, legendary: 65 },
  legendaryFriendship: 70,
};

/** Growth speed can be raised for demos or lowered for long-lived servers. */
export function growthSpeedFromEnv(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.PAWBIT_GROWTH_SPEED);
  return Number.isFinite(n) && n > 0 ? Math.min(1000, n) : 1;
}

export function ageHours(pet: Pick<PetState, 'bornAt'>, now: number, growthSpeed = 1): number {
  return Math.max(0, ((now - pet.bornAt) / HOUR_MS) * growthSpeed);
}

/** Pick the evolution branch with the strongest affinity, weighted by the character's nature. */
export function selectBranch(character: CharacterConfig, pet: PetState): string {
  let best = character.branches[0];
  let bestScore = -Infinity;
  for (const branch of character.branches) {
    const biasWeight = branch.bias === 'play' && character.personality.includes('Playful') ? 1.15 : 1;
    const score = (pet.affinity[branch.bias] || 0) * biasWeight;
    if (score > bestScore) {
      bestScore = score;
      best = branch;
    }
  }
  return best.id;
}

export interface EvolutionResult {
  from: Stage;
  to: Stage;
  branch: string | null;
}

export function nextStageRequirement(
  character: CharacterConfig,
  pet: PetState,
  now: number,
  growthSpeed = 1,
): { to: Stage; ageH: number; level: number; care: number; friendship?: number } | null {
  const r = DEFAULT_EVOLUTION_RULES;
  const age = ageHours(pet, now, growthSpeed);
  void character;
  switch (pet.stage) {
    case 'egg':
      return { to: 'baby', ageH: 0, level: 1, care: 0 };
    case 'baby':
      return { to: 'child', ageH: r.childAgeH, level: r.childLevel, care: r.minCare.child };
    case 'child':
      return { to: 'teen', ageH: r.teenAgeH, level: r.teenLevel, care: r.minCare.teen };
    case 'teen':
      return { to: 'adult', ageH: r.adultAgeH, level: r.adultLevel, care: r.minCare.adult };
    case 'adult':
      return {
        to: 'legendary',
        ageH: r.legendaryAgeH,
        level: r.legendaryLevel,
        care: r.minCare.legendary,
        friendship: r.legendaryFriendship,
      };
    default:
      return null;
  }
}

/** Evaluate the next evolution for a pet. Returns null if the pet cannot evolve yet. */
export function evaluateEvolution(
  character: CharacterConfig,
  pet: PetState,
  now: number,
  growthSpeed = 1,
): EvolutionResult | null {
  const r = DEFAULT_EVOLUTION_RULES;
  if (pet.stage === 'egg') {
    if (pet.hatchAt !== null && now >= pet.hatchAt) return { from: 'egg', to: 'baby', branch: null };
    return null;
  }
  const age = ageHours(pet, now, growthSpeed);
  const care = pet.careScore;
  const level = pet.level;
  if (pet.stage === 'baby' && age >= r.childAgeH && level >= r.childLevel && care >= r.minCare.child) {
    return { from: 'baby', to: 'child', branch: null };
  }
  if (pet.stage === 'child' && age >= r.teenAgeH && level >= r.teenLevel && care >= r.minCare.teen) {
    return { from: 'child', to: 'teen', branch: null };
  }
  if (pet.stage === 'teen' && age >= r.adultAgeH && level >= r.adultLevel && care >= r.minCare.adult) {
    return { from: 'teen', to: 'adult', branch: selectBranch(character, pet) };
  }
  if (
    pet.stage === 'adult' &&
    age >= r.legendaryAgeH &&
    level >= r.legendaryLevel &&
    care >= r.minCare.legendary &&
    pet.stats.friendship >= r.legendaryFriendship
  ) {
    return { from: 'adult', to: 'legendary', branch: pet.branch ?? selectBranch(character, pet) };
  }
  return null;
}

/** Apply level/age based growth to a pet state. Mutates and returns evolution info. */
export function progressEvolution(pet: PetState, now: number, growthSpeed = 1): EvolutionResult | null {
  const character = getCharacter(pet.characterId);
  const result = evaluateEvolution(character, pet, now, growthSpeed);
  if (!result) return null;
  pet.stage = result.to;
  if (result.branch) pet.branch = result.branch;
  pet.lastEvolutionAt = now;
  pet.careCounts['evolve'] = (pet.careCounts['evolve'] || 0) + 1;
  if (result.to !== 'egg') pet.hatchAt = null;
  return result;
}

export const STAGE_LABELS: Record<Stage, string> = {
  egg: 'Egg',
  baby: 'Baby',
  child: 'Child',
  teen: 'Teen',
  adult: 'Adult',
  legendary: 'Legendary',
};

export const STAGE_ORDER: Stage[] = ['egg', 'baby', 'child', 'teen', 'adult', 'legendary'];

/** Localized stage name. English output equals STAGE_LABELS. */
export function localizeStage(stage: Stage, localeInput?: string): string {
  const locale = normalizeEngineLocale(localeInput ?? getEngineLocale());
  return formatLocaleText(locale, `stage.${stage}`);
}
