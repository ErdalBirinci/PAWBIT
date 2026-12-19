import {
  ACHIEVEMENTS,
  CHARACTERS,
  DAILY_QUESTS,
  getFood,
  localizeAchievement,
  localizeCharacter,
  localizeQuest,
  DEFAULT_HABITAT,
  type AchievementCondition,
  type CareContext,
  type CharacterConfig,
  type Entitlements,
  type PetState,
  type Stage,
  getCharacter,
  getEntitlements,
  levelFromXp,
  makeContext,
  normalizeTimezone,
  simulate,
  type PetMood,
  getMood,
} from '@pawbit/engine';
import type { DB } from './db';
import { uid } from './db';
import type { Env } from './env';
import { HttpError } from './http';
import { localizeActivityText, tMessage, type Locale } from './i18n';

export type Tier = 'free' | 'premium';

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  role: string;
  email_verified: number;
  disabled: number;
  extra_pet_slots: number;
  created_at: number;
  updated_at: number;
}

export interface PetRow {
  id: string;
  user_id: string;
  character_id: string;
  name: string;
  stage: string;
  branch: string | null;
  stats_json: string;
  experience: number;
  level: number;
  born_at: number;
  adopted_at: number;
  last_tick_at: number;
  hatch_at: number | null;
  sleeping: number;
  sick: number;
  sick_since: number | null;
  care_score: number;
  care_counts_json: string;
  affinity_json: string;
  today_key: string;
  today_good: number;
  today_bad: number;
  wake_until: number;
  perfect_days: number;
  last_perfect_day_key: string | null;
  last_evolution_at: number | null;
  game_plays: number;
  game_counts_json: string;
  total_care_actions: number;
  created_at: number;
  updated_at: number;
}

export function parseJson<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

// ── Settings and entitlements ─────────────────────────────────────────

export function getAdminSetting<T>(db: DB, key: string, fallback: T): T {
  const row = db.prepare('SELECT value_json FROM admin_settings WHERE key = ?').get(key) as { value_json: string } | undefined;
  return row ? parseJson<T>(row.value_json, fallback) : fallback;
}

export function setAdminSetting(db: DB, key: string, value: unknown): void {
  db.prepare(
    'INSERT INTO admin_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at',
  ).run(key, JSON.stringify(value), Date.now());
}

export function getProfile(db: DB, userId: string): { bio: string; timezone: string; locale: string; theme: string; discoverable: number } {
  const row = db.prepare('SELECT bio, timezone, locale, theme, discoverable FROM user_profiles WHERE user_id = ?').get(userId) as
    | { bio: string; timezone: string; locale: string; theme: string; discoverable: number }
    | undefined;
  return row || { bio: '', timezone: 'UTC', locale: 'en', theme: 'dark', discoverable: 1 };
}

export function getSettings(db: DB, userId: string): Record<string, unknown> {
  const row = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(userId) as Record<string, unknown> | undefined;
  return row || {};
}

export function userTimezone(db: DB, userId: string): string {
  return normalizeTimezone(getProfile(db, userId).timezone);
}

export function contextFor(db: DB, userId: string, env: Env, now = Date.now()): CareContext {
  const growth = getAdminSetting<number>(db, 'growth_speed', env.growthSpeed);
  return makeContext(now, userTimezone(db, userId), Number(growth) > 0 ? Number(growth) : 1);
}

/** Active tier is derived from the subscription row. Never trust client claims. */
export function tierFor(db: DB, userId: string, now = Date.now()): Tier {
  const sub = db.prepare('SELECT tier, status, current_period_end FROM subscriptions WHERE user_id = ?').get(userId) as
    | { tier: string; status: string; current_period_end: number | null }
    | undefined;
  if (!sub) return 'free';
  if (sub.tier !== 'premium') return 'free';
  if (!['active', 'trialing'].includes(sub.status)) return 'free';
  if (sub.current_period_end !== null && sub.current_period_end < now) return 'free';
  return 'premium';
}

export function entitlementsFor(db: DB, userId: string): Entitlements {
  const ent = getEntitlements(tierFor(db, userId));
  const freeLimit = Number(getAdminSetting<number>(db, 'ai_limit_free', ent.tier === 'free' ? ent.aiDailyLimit : 20));
  const premiumLimit = Number(getAdminSetting<number>(db, 'ai_limit_premium', ent.tier === 'premium' ? ent.aiDailyLimit : 200));
  return { ...ent, aiDailyLimit: ent.tier === 'premium' ? premiumLimit : freeLimit };
}

export function publicUser(db: DB, userId: string): Record<string, unknown> | null {
  const u = db.prepare('SELECT id, email, display_name, role, email_verified, created_at, extra_pet_slots, age_band, terms_version, privacy_version, terms_accepted_at, privacy_accepted_at, parental_consent_at FROM users WHERE id = ?').get(userId) as
    | { id: string; email: string; display_name: string; role: string; email_verified: number; created_at: number; extra_pet_slots: number; age_band: string; terms_version: string; privacy_version: string; terms_accepted_at: number | null; privacy_accepted_at: number | null; parental_consent_at: number | null }
    | undefined;
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    displayName: u.display_name,
    role: u.role,
    emailVerified: !!u.email_verified,
    createdAt: u.created_at,
    extraPetSlots: u.extra_pet_slots,
    ageBand: u.age_band,
    termsVersion: u.terms_version || null,
    privacyVersion: u.privacy_version || null,
    termsAcceptedAt: u.terms_accepted_at,
    privacyAcceptedAt: u.privacy_accepted_at,
    parentalConsentAt: u.parental_consent_at,
  };
}

// ── Wallet & inventory ────────────────────────────────────────────────

export interface Wallet {
  coins: number;
  gems: number;
}

export function getWallet(db: DB, userId: string): Wallet {
  const row = db.prepare('SELECT coins, gems FROM wallets WHERE user_id = ?').get(userId) as Wallet | undefined;
  if (!row) {
    db.prepare('INSERT OR IGNORE INTO wallets (user_id, coins, gems) VALUES (?, 150, 5)').run(userId);
    return { coins: 150, gems: 5 };
  }
  return { coins: row.coins, gems: row.gems };
}

/** Add or subtract currency. Never allows a negative balance. Call inside a transaction. */
export function addCurrency(
  db: DB,
  userId: string,
  currency: 'coins' | 'gems',
  delta: number,
  kind: string,
  meta: Record<string, unknown> = {},
): Wallet {
  const wallet = getWallet(db, userId);
  const next = wallet[currency] + delta;
  if (next < 0) throw new HttpError(400, `Not enough ${currency}.`, 'insufficient_funds');
  db.prepare(`UPDATE wallets SET ${currency} = ? WHERE user_id = ?`).run(next, userId);
  db.prepare('INSERT INTO transactions (user_id, kind, currency, amount, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    userId,
    kind,
    currency,
    delta,
    JSON.stringify(meta),
    Date.now(),
  );
  return { ...wallet, [currency]: next };
}

export function inventoryRows(db: DB, userId: string): { kind: string; item_id: string; quantity: number }[] {
  return db.prepare('SELECT kind, item_id, quantity FROM inventory WHERE user_id = ? AND quantity > 0 ORDER BY item_id').all(userId) as {
    kind: string;
    item_id: string;
    quantity: number;
  }[];
}

export function itemCount(db: DB, userId: string, kind: 'food' | 'item', itemId: string): number {
  const row = db.prepare('SELECT quantity FROM inventory WHERE user_id = ? AND kind = ? AND item_id = ?').get(userId, kind, itemId) as
    | { quantity: number }
    | undefined;
  return row?.quantity || 0;
}

export function addItem(db: DB, userId: string, kind: 'food' | 'item', itemId: string, quantity: number): number {
  db.prepare(
    `INSERT INTO inventory (user_id, kind, item_id, quantity) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, kind, item_id) DO UPDATE SET quantity = quantity + excluded.quantity`,
  ).run(userId, kind, itemId, quantity);
  return itemCount(db, userId, kind, itemId);
}

/** Consume items if enough exist. Returns false when the user does not own enough. */
export function consumeItem(db: DB, userId: string, kind: 'food' | 'item', itemId: string, quantity = 1): boolean {
  const have = itemCount(db, userId, kind, itemId);
  if (have < quantity) return false;
  db.prepare('UPDATE inventory SET quantity = quantity - ? WHERE user_id = ? AND kind = ? AND item_id = ?').run(quantity, userId, kind, itemId);
  return true;
}

// ── Notifications, activity, analytics ───────────────────────────────

export interface NotifyI18n {
  key: string;
  bodyKey?: string;
  params?: Record<string, string | number>;
}

export function notify(
  db: DB,
  userId: string,
  kind: 'achievement' | 'evolution' | 'social' | 'event' | 'reminder' | 'system' | 'gift' | 'friend',
  title: string,
  body: string,
  data: Record<string, unknown> = {},
  i18n?: NotifyI18n,
): void {
  const settings = getSettings(db, userId);
  const gate: Record<string, string | undefined> = {
    achievement: 'notif_achievements',
    evolution: 'notif_achievements',
    social: 'notif_social',
    gift: 'notif_social',
    friend: 'notif_social',
    event: 'notif_events',
    reminder: 'notif_reminders',
  };
  const key = gate[kind];
  if (key && settings[key] === 0 && kind !== 'evolution') return;
  const stored = i18n ? { ...data, __i18n: i18n } : data;
  db.prepare('INSERT INTO notifications (user_id, kind, title, body, data_json, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    userId,
    kind,
    title,
    body,
    JSON.stringify(stored),
    Date.now(),
  );
}

export function logActivity(
  db: DB,
  entry: {
    petId: string;
    userId: string;
    dateKey: string;
    kind: string;
    text: string;
    i18n?: { key: string; params?: Record<string, string | number> };
    xp?: number;
    coins?: number;
    at?: number;
  },
): void {
  const stored = entry.i18n ? JSON.stringify({ __pawbitActivity: true, en: entry.text, i18n: entry.i18n }) : entry.text;
  db.prepare('INSERT INTO activity_log (pet_id, user_id, date_key, kind, text, xp, coins, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    entry.petId,
    entry.userId,
    entry.dateKey,
    entry.kind,
    stored,
    entry.xp || 0,
    entry.coins || 0,
    entry.at || Date.now(),
  );
}

export function trackAnalytics(db: DB, userId: string | null, name: string, props: Record<string, unknown> = {}): void {
  try {
    // Non-essential product analytics are strictly opt-in: no account, no event; opt-out, no event.
    if (!userId) return;
    const settings = getSettings(db, userId);
    if (settings.analytics_opt_in !== 1) return;
    db.prepare('INSERT INTO analytics_events (user_id, name, props_json, created_at) VALUES (?, ?, ?, ?)').run(
      userId,
      name.slice(0, 60),
      JSON.stringify(props).slice(0, 2000),
      Date.now(),
    );
  } catch {
    /* analytics must never break a request */
  }
}

// ── Pets ──────────────────────────────────────────────────────────────

export function rowToPet(row: PetRow): PetState {
  const fallbackAffinity = { care: 0, play: 0, explore: 0, learn: 0, social: 0, art: 0 };
  const character = getCharacter(row.character_id);
  return {
    id: row.id,
    characterId: row.character_id,
    name: row.name,
    stage: row.stage as Stage,
    branch: row.branch,
    stats: { ...character.baseStats, ...parseJson(row.stats_json, {}) },
    experience: row.experience,
    level: row.level,
    bornAt: row.born_at,
    adoptedAt: row.adopted_at,
    lastTickAt: row.last_tick_at,
    hatchAt: row.hatch_at,
    sleeping: !!row.sleeping,
    sick: !!row.sick,
    sickSince: row.sick_since,
    careScore: row.care_score,
    careCounts: parseJson(row.care_counts_json, {}),
    affinity: { ...fallbackAffinity, ...parseJson(row.affinity_json, {}) },
    todayKey: row.today_key,
    todayGood: row.today_good,
    todayBad: row.today_bad,
    wakeUntil: row.wake_until || 0,
    perfectDays: row.perfect_days || 0,
    lastPerfectDayKey: row.last_perfect_day_key,
    lastEvolutionAt: row.last_evolution_at,
    gamePlays: row.game_plays,
    gameCounts: parseJson(row.game_counts_json, {}),
    totalCareActions: row.total_care_actions,
  };
}

export function insertPet(db: DB, pet: PetState, userId: string): void {
  const now = Date.now();
  db.prepare(
    `INSERT INTO pets (id, user_id, character_id, name, stage, branch, stats_json, experience, level, born_at, adopted_at, last_tick_at, hatch_at,
      sleeping, sick, sick_since, care_score, care_counts_json, affinity_json, today_key, today_good, today_bad, wake_until, perfect_days,
      last_perfect_day_key, last_evolution_at, game_plays, game_counts_json, total_care_actions, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    pet.id,
    userId,
    pet.characterId,
    pet.name,
    pet.stage,
    pet.branch,
    JSON.stringify(pet.stats),
    pet.experience,
    pet.level,
    pet.bornAt,
    pet.adoptedAt,
    pet.lastTickAt,
    pet.hatchAt,
    pet.sleeping ? 1 : 0,
    pet.sick ? 1 : 0,
    pet.sickSince,
    pet.careScore,
    JSON.stringify(pet.careCounts),
    JSON.stringify(pet.affinity),
    pet.todayKey,
    pet.todayGood,
    pet.todayBad,
    pet.wakeUntil,
    pet.perfectDays,
    pet.lastPerfectDayKey,
    pet.lastEvolutionAt,
    pet.gamePlays,
    JSON.stringify(pet.gameCounts),
    pet.totalCareActions,
    now,
    now,
  );
}

export function savePet(db: DB, pet: PetState, userId: string): void {
  db.prepare(
    `UPDATE pets SET name = ?, stage = ?, branch = ?, stats_json = ?, experience = ?, level = ?, last_tick_at = ?, hatch_at = ?, sleeping = ?, sick = ?,
      sick_since = ?, care_score = ?, care_counts_json = ?, affinity_json = ?, today_key = ?, today_good = ?, today_bad = ?, wake_until = ?,
      perfect_days = ?, last_perfect_day_key = ?, last_evolution_at = ?, game_plays = ?, game_counts_json = ?, total_care_actions = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
  ).run(
    pet.name,
    pet.stage,
    pet.branch,
    JSON.stringify(pet.stats),
    pet.experience,
    pet.level,
    pet.lastTickAt,
    pet.hatchAt,
    pet.sleeping ? 1 : 0,
    pet.sick ? 1 : 0,
    pet.sickSince,
    pet.careScore,
    JSON.stringify(pet.careCounts),
    JSON.stringify(pet.affinity),
    pet.todayKey,
    pet.todayGood,
    pet.todayBad,
    pet.wakeUntil,
    pet.perfectDays,
    pet.lastPerfectDayKey,
    pet.lastEvolutionAt,
    pet.gamePlays,
    JSON.stringify(pet.gameCounts),
    pet.totalCareActions,
    Date.now(),
    pet.id,
    userId,
  );
}

export function getPetRow(db: DB, userId: string, petId: string): PetRow {
  const row = db.prepare('SELECT * FROM pets WHERE id = ? AND user_id = ?').get(petId, userId) as PetRow | undefined;
  if (!row) throw new HttpError(404, 'Pet not found.', 'not_found');
  return row;
}

export function listPetRows(db: DB, userId: string): PetRow[] {
  return db.prepare('SELECT * FROM pets WHERE user_id = ? ORDER BY adopted_at ASC').all(userId) as unknown as PetRow[];
}

export function firstPetRow(db: DB, userId: string): PetRow | undefined {
  return db.prepare('SELECT * FROM pets WHERE user_id = ? ORDER BY adopted_at ASC LIMIT 1').get(userId) as PetRow | undefined;
}

export function petAgeLabel(stage: string): string {
  const map: Record<string, string> = { egg: 'Egg', baby: 'Baby', child: 'Child', teen: 'Teen', adult: 'Adult', legendary: 'Legendary' };
  return map[stage] || stage;
}

/** Simulate and save a pet, recording evolution history and notifications. */
export function tickAndSavePet(
  db: DB,
  userId: string,
  pet: PetState,
  ctx: CareContext,
): { pet: PetState; evolved: { from: string; to: string; branch: string | null } | null } {
  const before = rowToPet(getPetRow(db, userId, pet.id));
  const after = simulate(pet, ctx);
  let evolved: { from: string; to: string; branch: string | null } | null = null;
  if (after.stage !== before.stage) {
    evolved = { from: before.stage, to: after.stage, branch: after.branch };
    recordEvolution(db, userId, after, evolved, ctx);
  }
  savePet(db, after, userId);
  return { pet: after, evolved };
}

export function recordEvolution(
  db: DB,
  userId: string,
  pet: PetState,
  evo: { from: string; to: string; branch: string | null },
  ctx: CareContext,
): void {
  db.prepare('INSERT INTO pet_evolution_history (pet_id, from_stage, to_stage, branch, at) VALUES (?, ?, ?, ?, ?)').run(
    pet.id,
    evo.from,
    evo.to,
    evo.branch,
    ctx.now,
  );
  const title = evo.to === 'baby' ? `${pet.name} hatched!` : `${pet.name} evolved into a ${evo.to}!`;
  notify(db, userId, 'evolution', title, evo.branch ? `A new path opened: ${pet.name} has chosen the ${evo.branch} branch.` : `${pet.name} is growing up so fast.`, {
    petId: pet.id,
    stage: evo.to,
    branch: evo.branch,
  }, {
    key: evo.to === 'baby' ? 'hatched.title' : 'evolved.title',
    bodyKey: evo.branch ? 'evolved.branchBody' : 'evolved.growBody',
    params: { name: pet.name, stage: evo.to, branch: evo.branch || '', branchId: evo.branch || '', characterId: pet.characterId },
  });
  logActivity(db, {
    petId: pet.id,
    userId,
    dateKey: ctx.dateKey,
    kind: 'evolve',
    text: evo.to === 'baby' ? 'Hatched from the egg!' : `Evolved into a ${evo.to}${evo.branch ? ` (${evo.branch})` : ''}!`,
    i18n: evo.to === 'baby' ? { key: 'hatch' } : { key: evo.branch ? 'evolveBranch' : 'evolve', params: { stage: evo.to, branchId: evo.branch || '', characterId: pet.characterId } },
    at: ctx.now,
  });
  notify(db, userId, 'event', `${pet.name} grew up!`, 'Tap to watch the evolution celebration.', { petId: pet.id, stage: evo.to }, { key: 'grewUp.title', bodyKey: 'grewUp.body', params: { name: pet.name } });
}

export function petEquipped(db: DB, petId: string): string[] {
  return (db.prepare('SELECT item_id FROM equipment WHERE pet_id = ?').all(petId) as { item_id: string }[]).map((r) => r.item_id);
}

export function ensureHabitat(db: DB, petId: string, userId: string): { wallpaper: string; flooring: string; placed: string[] } {
  const row = db.prepare('SELECT wallpaper, flooring, placed_json FROM habitats WHERE pet_id = ?').get(petId) as
    | { wallpaper: string; flooring: string; placed_json: string }
    | undefined;
  if (!row) {
    db.prepare('INSERT INTO habitats (pet_id, user_id, wallpaper, flooring, placed_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      petId,
      userId,
      DEFAULT_HABITAT.wallpaper,
      DEFAULT_HABITAT.flooring,
      JSON.stringify(DEFAULT_HABITAT.placed),
      Date.now(),
    );
    return { wallpaper: DEFAULT_HABITAT.wallpaper, flooring: DEFAULT_HABITAT.flooring, placed: [...DEFAULT_HABITAT.placed] };
  }
  return { wallpaper: row.wallpaper, flooring: row.flooring, placed: parseJson<string[]>(row.placed_json, []) };
}

export function petSummary(db: DB, row: PetRow): Record<string, unknown> {
  const pet = rowToPet(row);
  return {
    id: pet.id,
    name: pet.name,
    characterId: pet.characterId,
    stage: pet.stage,
    branch: pet.branch,
    level: pet.level,
    mood: getMood(pet) as PetMood,
    friendship: Math.round(pet.stats.friendship),
    sleeping: pet.sleeping,
    sick: pet.sick,
  };
}

export function clientPet(db: DB, userId: string, pet: PetState): Record<string, unknown> {
  return {
    ...pet,
    equipped: petEquipped(db, pet.id),
    mood: getMood(pet),
    ageHours: Math.max(0, (Date.now() - pet.bornAt) / 3_600_000),
  };
}

// ── Quests and achievements ───────────────────────────────────────────

export function trackQuest(db: DB, userId: string, dateKey: string, tracks: string[]): void {
  if (tracks.length === 0) return;
  for (const quest of DAILY_QUESTS) {
    if (!quest.tracks.some((t) => tracks.includes(t))) continue;
    const row = db.prepare('SELECT progress, claimed_at FROM quest_progress WHERE user_id = ? AND quest_date = ? AND quest_id = ?').get(userId, dateKey, quest.id) as
      | { progress: number; claimed_at: number | null }
      | undefined;
    if (row?.claimed_at) continue;
    const next = Math.min(quest.target, (row?.progress || 0) + 1);
    db.prepare(
      `INSERT INTO quest_progress (user_id, quest_date, quest_id, progress) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, quest_date, quest_id) DO UPDATE SET progress = excluded.progress`,
    ).run(userId, dateKey, quest.id, next);
  }
}

export function questsFor(db: DB, userId: string, dateKey: string, locale: Locale = 'en'): Record<string, unknown>[] {
  const rows = db.prepare('SELECT quest_id, progress, claimed_at FROM quest_progress WHERE user_id = ? AND quest_date = ?').all(userId, dateKey) as {
    quest_id: string;
    progress: number;
    claimed_at: number | null;
  }[];
  const map = new Map(rows.map((r) => [r.quest_id, r]));
  return DAILY_QUESTS.map((q) => {
    const r = map.get(q.id);
    const progress = Math.min(q.target, r?.progress || 0);
    const localized = localizeQuest(q, locale);
    return {
      id: q.id,
      name: localized.name,
      description: localized.description,
      target: q.target,
      progress,
      coins: q.coins,
      xp: q.xp,
      complete: progress >= q.target,
      claimed: !!r?.claimed_at,
    };
  });
}

export interface AchievementView {
  id: string;
  name: string;
  description: string;
  icon: string;
  coins: number;
  gems: number;
  xp: number;
  scope: 'pet' | 'account' | 'character';
  characterId?: string;
  condition: AchievementCondition;
  unlockedAt: number | null;
}

export function allAchievementDefs(locale: Locale = 'en'): AchievementView[] {
  const base: AchievementView[] = ACHIEVEMENTS.map((a) => ({ ...localizeAchievement(a, locale), unlockedAt: null }));
  const personal: AchievementView[] = CHARACTERS.map((raw) => {
    const c = localizeCharacter(raw.id, locale);
    return {
    id: c.personalAchievement.id,
    name: c.personalAchievement.name,
    description: c.personalAchievement.description,
    icon: 'trophy',
    coins: 30,
    gems: 1,
    xp: 20,
    scope: 'character' as const,
    characterId: c.id,
    condition: { type: 'character_game' as const, characterId: c.id, gameId: c.personalAchievement.gameId, count: c.personalAchievement.count },
    unlockedAt: null,
    };
  });
  return [...base, ...personal];
}

export function achievementsFor(db: DB, userId: string, locale: Locale = 'en'): AchievementView[] {
  const unlocked = db.prepare('SELECT achievement_id, unlocked_at FROM user_achievements WHERE user_id = ?').all(userId) as {
    achievement_id: string;
    unlocked_at: number;
  }[];
  const map = new Map(unlocked.map((u) => [u.achievement_id, u.unlocked_at]));
  return allAchievementDefs(locale).map((d) => ({ ...d, unlockedAt: map.get(d.id) ?? null }));
}

/** Evaluate every achievement for the user and their pets. Awards are idempotent via the unique key. */
export function evaluateAchievements(
  db: DB,
  userId: string,
  activePet: PetState | null,
  ctx: CareContext,
  locale: Locale = 'en',
): { id: string; name: string; coins: number; gems: number; xp: number }[] {
  const already = new Set((db.prepare('SELECT achievement_id FROM user_achievements WHERE user_id = ?').all(userId) as { achievement_id: string }[]).map((r) => r.achievement_id));
  const defs = allAchievementDefs(locale).filter((d) => !already.has(d.id));
  if (defs.length === 0) return [];

  const petRow = activePet ? getPetRow(db, userId, activePet.id) : undefined;
  const pet = activePet && petRow ? activePet : null;
  const pets = listPetRows(db, userId).map(rowToPet);
  const candidates = pet ? [pet] : pets;
  const itemKinds = (db.prepare('SELECT COUNT(*) AS c FROM inventory WHERE user_id = ? AND quantity > 0').get(userId) as { c: number }).c;

  const petSatisfies = (cond: AchievementCondition, p: PetState): boolean => {
    switch (cond.type) {
      case 'care_count':
        return (p.careCounts[cond.action] || 0) >= cond.count;
      case 'game_count':
        return p.gamePlays >= cond.count;
      case 'game_count_specific':
        return (p.gameCounts[cond.gameId] || 0) >= cond.count;
      case 'evolve':
        return (p.careCounts['evolve'] || 0) >= 1;
      case 'stage':
        return p.stage === cond.stage;
      case 'friendship':
        return p.stats.friendship >= cond.value;
      case 'perfect_day':
        return p.lastPerfectDayKey !== null;
      case 'distinct_games':
        return Object.keys(p.gameCounts).length >= cond.count;
      case 'high_score': {
        const rows = db.prepare('SELECT game_id, MAX(score) AS best FROM game_scores WHERE pet_id = ? GROUP BY game_id').all(p.id) as {
          game_id: string;
          best: number;
        }[];
        return rows.filter((r) => r.best >= cond.value).length >= cond.games;
      }
      case 'character_game':
        return p.characterId === cond.characterId && (p.gameCounts[cond.gameId] || 0) >= cond.count;
      case 'care_score':
        return p.careScore >= cond.value;
      default:
        return false;
    }
  };

  const newly: { id: string; name: string; coins: number; gems: number; xp: number }[] = [];
  for (const def of defs) {
    let satisfied = false;
    let awardedPet: PetState | null = null;
    if (def.scope === 'account') {
      if (def.condition.type === 'adopt') satisfied = pets.length > 0;
      else if (def.condition.type === 'item_count') satisfied = itemKinds >= def.condition.count;
    } else {
      for (const p of candidates) {
        if (petSatisfies(def.condition, p)) {
          satisfied = true;
          awardedPet = p;
          break;
        }
      }
    }
    if (!satisfied) continue;
    db.prepare('INSERT OR IGNORE INTO user_achievements (user_id, pet_id, achievement_id, unlocked_at) VALUES (?, ?, ?, ?)').run(
      userId,
      awardedPet?.id || null,
      def.id,
      ctx.now,
    );
    if (def.coins > 0) addCurrency(db, userId, 'coins', def.coins, 'achievement', { achievementId: def.id });
    if (def.gems > 0) addCurrency(db, userId, 'gems', def.gems, 'achievement', { achievementId: def.id });
    if (def.xp > 0) {
      if (awardedPet && awardedPet !== activePet) {
        // Award XP to the pet that earned it.
        awardedPet.experience += def.xp;
        awardedPet.level = levelFromXp(awardedPet.experience);
        savePet(db, awardedPet, userId);
      } else if (activePet) {
        activePet.experience += def.xp;
        activePet.level = levelFromXp(activePet.experience);
      }
    }
    const englishName = localizeAchievement(def.id, 'en')?.name || CHARACTERS.find((c) => c.personalAchievement.id === def.id)?.personalAchievement.name || def.name;
    notify(db, userId, 'achievement', `Achievement unlocked: ${englishName}`, def.description, { achievementId: def.id }, { key: 'achievement.title', bodyKey: 'achievement.body', params: { name: englishName, achievementId: def.id } });
    trackAnalytics(db, userId, 'achievement_unlocked', { achievementId: def.id });
    newly.push({ id: def.id, name: def.name, coins: def.coins, gems: def.gems, xp: def.xp });
  }
  return newly;
}

// ── Slots and adoption helpers ────────────────────────────────────────

export function petSlotsFor(db: DB, userId: string): number {
  const ent = entitlementsFor(db, userId);
  const user = db.prepare('SELECT extra_pet_slots FROM users WHERE id = ?').get(userId) as { extra_pet_slots: number } | undefined;
  return ent.petSlots + (user?.extra_pet_slots || 0);
}

export function characterUnlockInfo(db: DB, userId: string, character: CharacterConfig, petCount: number, locale: Locale = 'en'): { owned: boolean; canAdopt: boolean; reason?: string; coins: number; level: number } {
  const owned = !!db.prepare('SELECT 1 AS x FROM pets WHERE user_id = ? AND character_id = ?').get(userId, character.id);
  const slots = petSlotsFor(db, userId);
  const pets = listPetRows(db, userId).map(rowToPet);
  const maxLevel = pets.reduce((m, p) => Math.max(m, p.level), 0);
  if (owned) return { owned: true, canAdopt: false, reason: tMessage(locale, 'You already adopted this companion.'), coins: 0, level: 0 };
  if (petCount === 0) return { owned: false, canAdopt: true, coins: 0, level: 0 };
  if (petCount >= slots) {
    const ent = entitlementsFor(db, userId);
    return {
      owned: false,
      canAdopt: false,
      reason: tMessage(locale, `Your home has ${slots} pet slot${slots === 1 ? '' : 's'}. Unlock more with an Extra Pet Slot or Premium (${ent.petSlots} slots).`),
      coins: 0,
      level: 0,
    };
  }
  if (character.unlock.type === 'starter') return { owned: false, canAdopt: true, coins: 0, level: 0 };
  const req = character.unlock;
  const wallet = getWallet(db, userId);
  if (wallet.coins < req.coins) return { owned: false, canAdopt: false, reason: tMessage(locale, `Needs ${req.coins} coins.`), coins: req.coins, level: req.level };
  if (maxLevel < req.level) return { owned: false, canAdopt: false, reason: tMessage(locale, `Needs a companion at level ${req.level}.`), coins: req.coins, level: req.level };
  return { owned: false, canAdopt: true, coins: req.coins, level: req.level };
}

// ── Diary ─────────────────────────────────────────────────────────────

export function activityForDay(db: DB, petId: string, dateKey: string, locale: Locale = 'en'): { at: number; kind: string; text: string }[] {
  const rows = db.prepare('SELECT at, kind, text FROM activity_log WHERE pet_id = ? AND date_key = ? ORDER BY at ASC').all(petId, dateKey) as {
    at: number;
    kind: string;
    text: string;
  }[];
  return rows.map((r) => ({ ...r, text: localizeActivityText(locale, r.text) }));
}

export function listDateKeys(now: number, tz: string, days: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < days; i++) {
    out.push(makeContext(now - i * 86_400_000, tz).dateKey);
  }
  return out;
}

export function getUnreadNotifications(db: DB, userId: string): number {
  const row = db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL').get(userId) as { c: number };
  return row.c;
}

export function makeId(): string {
  return uid();
}

export function petEvolutionHistory(db: DB, petId: string): Record<string, unknown>[] {
  return db.prepare('SELECT from_stage, to_stage, branch, at FROM pet_evolution_history WHERE pet_id = ? ORDER BY at ASC').all(petId) as Record<string, unknown>[];
}

export function safeCharacter(id: string): CharacterConfig | null {
  try {
    return getCharacter(id);
  } catch {
    return null;
  }
}
