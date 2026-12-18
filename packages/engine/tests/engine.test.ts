import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  BASE_DECAY,
  CHARACTERS,
  CHARACTER_MAP,
  DAILY_QUESTS,
  FOODS,
  GAMES,
  ITEMS,
  OFFLINE_CAP_MS,
  SEASONAL_EVENTS,
  STARTER_CHARACTER_IDS,
  abilityMultsForGame,
  applyAction,
  applyGameResult,
  buildSystemPrompt,
  composeDiaryEntry,
  createPet,
  dateKeyFor,
  detectIntent,
  extractMemoryCandidates,
  getActiveEventIds,
  getCharacter,
  getEntitlements,
  getItem,
  getMood,
  getWarnings,
  isInSleepWindow,
  levelFromXp,
  localHourFor,
  localPersonaReply,
  makeContext,
  moderateInput,
  nextStageRequirement,
  petOps,
  previewFood,
  retrieveMemories,
  sanitizeAiOutput,
  selectBranch,
  simulate,
  xpForLevel,
} from '../src';

const TZ = 'Europe/Helsinki';
const HOUR = 3_600_000;

function basePet(characterId = 'fixo', now = Date.UTC(2026, 11, 17, 10, 0, 0)) {
  const ctx = makeContext(now, TZ);
  const pet = createPet(characterId, 'Test', now, 'pet-test', ctx.dateKey);
  // Hatch immediately for most tests.
  pet.stage = 'baby';
  pet.hatchAt = null;
  return { pet, ctx };
}

describe('catalogue integrity', () => {
  it('has twelve unique companions, all available as a first pet', () => {
    expect(CHARACTERS).toHaveLength(12);
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(12);
    expect(STARTER_CHARACTER_IDS).toHaveLength(12);
    for (const c of CHARACTERS) {
      expect(c.branches.length).toBeGreaterThanOrEqual(2);
      expect(c.preferredFoods.length).toBeGreaterThan(0);
      expect(c.aiPersona.length).toBeGreaterThan(30);
      expect(petOps({ characterId: c.id, stage: 'adult' }).length).toBeGreaterThan(50);
    }
  });

  it('has at least 30 foods, ten games, and valid references', () => {
    expect(FOODS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length);
    expect(GAMES).toHaveLength(10);
    for (const c of CHARACTERS) {
      for (const f of [...c.preferredFoods, ...c.dislikedFoods]) {
        expect(FOODS.some((x) => x.id === f), `${c.id} food ${f}`).toBe(true);
      }
      for (const g of c.favoriteGames) expect(GAMES.some((x) => x.id === g), `${c.id} game ${g}`).toBe(true);
      for (const b of c.branches) expect(b.id.length).toBeGreaterThan(0);
      expect(ITEMS.some((i) => i.id === c.personalAchievement.id)).toBe(false);
      expect(ACHIEVEMENTS.some((a) => a.id === c.personalAchievement.id)).toBe(false);
    }
    expect(DAILY_QUESTS.length).toBeGreaterThanOrEqual(7);
    expect(SEASONAL_EVENTS.length).toBeGreaterThanOrEqual(6);
  });
});

describe('pet creation and hatching', () => {
  it('starts as an egg and hatches after the hatch timer', () => {
    const now = Date.UTC(2026, 11, 17, 10, 0, 0);
    const ctx = makeContext(now, TZ);
    const egg = createPet('mochi', 'Momo', now, 'p1', ctx.dateKey);
    expect(egg.stage).toBe('egg');
    expect(applyAction(egg, 'pet', {}, ctx).ok).toBe(false);
    const tooEarly = simulate(egg, makeContext(now + 5000, TZ));
    expect(tooEarly.stage).toBe('egg');
    const hatched = simulate(egg, makeContext(now + 21_000, TZ));
    expect(hatched.stage).toBe('baby');
    expect(hatched.hatchAt).toBeNull();
  });
});

describe('feeding', () => {
  it('restores fullness and reflects food preferences', () => {
    const { pet, ctx } = basePet('fixo');
    const hungry = { ...pet, stats: { ...pet.stats, hunger: 40, happiness: 50 } };
    const fav = applyAction(hungry, 'feed', { foodId: 'berries' }, ctx);
    const plain = applyAction(hungry, 'feed', { foodId: 'apple' }, ctx);
    const disliked = applyAction(hungry, 'feed', { foodId: 'broccoli' }, ctx);
    expect(fav.ok).toBe(true);
    expect(fav.reaction).toBe('love');
    expect(fav.pet.stats.hunger).toBeGreaterThan(hungry.stats.hunger + 10);
    expect(fav.pet.stats.happiness).toBeGreaterThan(plain.pet.stats.happiness);
    expect(disliked.reaction).toBe('dislike');
    // The same food restores more fullness for a pet that loves it than for a neutral pet.
    const neutral = applyAction({ ...hungry, characterId: 'mochi' }, 'feed', { foodId: 'berries' }, ctx);
    expect(fav.pet.stats.hunger).toBeGreaterThan(neutral.pet.stats.hunger);
    expect(disliked.pet.stats.hunger).toBeLessThan(neutral.pet.stats.hunger);
    expect(fav.xpGained).toBeGreaterThan(plain.xpGained);
  });

  it('penalises overfeeding and refuses unknown food', () => {
    const { pet, ctx } = basePet('bambu');
    const full = { ...pet, stats: { ...pet.stats, hunger: 94, health: 90, happiness: 70 } };
    const res = applyAction(full, 'feed', { foodId: 'carrot' }, ctx);
    expect(res.ok).toBe(true);
    expect(res.reason).toBe('overfed');
    expect(res.pet.stats.health).toBeLessThan(full.stats.health);
    expect(res.pet.stats.happiness).toBeLessThan(full.stats.happiness);
    const bad = applyAction(pet, 'feed', { foodId: 'not-a-food' }, ctx);
    expect(bad.ok).toBe(false);
  });

  it('previewFood never suggests feeding past full', () => {
    const { pet } = basePet('mochi');
    const full = { ...pet, stats: { ...pet.stats, hunger: 95 } };
    const pv = previewFood(FOODS[0], getCharacter('mochi'), full);
    expect(pv.hunger).toBe(0);
  });
});

describe('offline simulation', () => {
  it('decays needs over time and caps offline progress at 24 hours', () => {
    const { pet, ctx } = basePet('bambu');
    const later = simulate(pet, makeContext(ctx.now + 6 * HOUR, TZ));
    expect(later.stats.hunger).toBeLessThan(pet.stats.hunger);
    expect(later.stats.hygiene).toBeLessThan(pet.stats.hygiene);
    expect(later.lastTickAt).toBe(ctx.now + 6 * HOUR);

    const week = ctx.now + 7 * 24 * HOUR;
    const offline = simulate(pet, makeContext(week, TZ));
    expect(offline.lastTickAt).toBe(week);
    // Floors protect against impossible states even after a long break.
    expect(offline.stats.health).toBeGreaterThanOrEqual(10);
    expect(offline.stats.hunger).toBeGreaterThanOrEqual(8);
    expect(offline.stats.happiness).toBeGreaterThanOrEqual(8);
    // The cap means 7 days of neglect is not harsher than 24 hours.
    const oneDay = simulate(pet, makeContext(ctx.now + 24 * HOUR + 5000, TZ));
    expect(Math.abs(offline.stats.hunger - oneDay.stats.hunger)).toBeLessThanOrEqual(2);
    expect(OFFLINE_CAP_MS).toBe(24 * HOUR);
  });

  it('is deterministic and does not mutate the input', () => {
    const { pet, ctx } = basePet('pingu');
    const snapshot = JSON.stringify(pet);
    const a = simulate(pet, makeContext(ctx.now + 5 * HOUR, TZ));
    const b = simulate(pet, makeContext(ctx.now + 5 * HOUR, TZ));
    expect(a).toEqual(b);
    expect(JSON.stringify(pet)).toBe(snapshot);
  });

  it('restores energy during sleep and auto-sleeps in the sleep window when tired', () => {
    const { pet } = basePet('nibbles'); // sleeps 21 → 6 local
    const now = Date.UTC(2026, 11, 17, 20, 0, 0); // 22:00 in Helsinki (UTC+2)
    const ctx = makeContext(now, TZ);
    expect(ctx.localHour).toBeGreaterThanOrEqual(21.9);
    const tired = { ...pet, lastTickAt: now, stats: { ...pet.stats, energy: 40 }, sleeping: false, wakeUntil: 0 };
    const after = simulate(tired, makeContext(now + 2 * HOUR, TZ));
    expect(after.sleeping).toBe(true);
    expect(after.stats.energy).toBeGreaterThan(tired.stats.energy);
    // Feeding while asleep is refused.
    const res = applyAction(after, 'feed', { foodId: 'carrot' }, makeContext(now + 2 * HOUR, TZ));
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('sleeping');
    const woke = applyAction(after, 'wake', {}, makeContext(now + 2 * HOUR, TZ));
    expect(woke.ok).toBe(true);
    expect(woke.pet.sleeping).toBe(false);
  });

  it('handles nocturnal schedules', () => {
    const hoot = getCharacter('hoot');
    expect(hoot.sleep.nocturnal).toBe(true);
    expect(isInSleepWindow(hoot.sleep, 11)).toBe(true);
    expect(isInSleepWindow(hoot.sleep, 22)).toBe(false);
    expect(isInSleepWindow(getCharacter('drako').sleep, 23)).toBe(true);
    expect(isInSleepWindow(getCharacter('drako').sleep, 12)).toBe(false);
  });

  it('works across time zones without breaking the simulation', () => {
    const now = Date.UTC(2026, 11, 17, 22, 30, 0);
    const tokyo = makeContext(now, 'Asia/Tokyo');
    const ny = makeContext(now, 'America/New_York');
    expect(tokyo.localHour).not.toBeCloseTo(ny.localHour, 1);
    expect(dateKeyFor(now, 'Pacific/Kiritimati')).not.toBe(dateKeyFor(now, 'Pacific/Honolulu'));
    const tzA = makeContext(now, 'Asia/Tokyo');
    const tzB = makeContext(now, 'America/New_York');
    expect(localHourFor(tzA.now, 'UTC')).toBeCloseTo(22.5, 1);
    expect(makeContext(now, 'Invalid/Zone').localHour).toBeGreaterThanOrEqual(0);
    const { pet } = basePet('lumi');
    const a = simulate({ ...pet, lastTickAt: now }, makeContext(now + HOUR, 'Europe/Helsinki'));
    const b = simulate({ ...pet, lastTickAt: now }, makeContext(now + HOUR, 'UTC'));
    // Decay totals stay the same regardless of zone; only schedule-specific sleep timing can differ.
    expect(Math.abs(a.stats.hunger - b.stats.hunger)).toBeLessThan(0.6);
  });
});

describe('care actions', () => {
  it('water, bathe, brush, clean and affection update real stats', () => {
    const { pet, ctx } = basePet('mochi');
    const low = { ...pet, stats: { ...pet.stats, thirst: 20, hygiene: 20, happiness: 40 } };
    const water = applyAction(low, 'water', {}, ctx);
    expect(water.pet.stats.thirst).toBeGreaterThan(low.stats.thirst + 25);
    const bathe = applyAction(low, 'bathe', {}, ctx);
    expect(bathe.pet.stats.hygiene).toBeGreaterThan(low.stats.hygiene + 35);
    const brush = applyAction(low, 'brush', {}, ctx);
    expect(brush.pet.stats.hygiene).toBeGreaterThan(low.stats.hygiene);
    const clean = applyAction(low, 'clean-room', {}, ctx);
    expect(clean.pet.stats.hygiene).toBeGreaterThan(low.stats.hygiene);
    const hug = applyAction(low, 'hug', {}, ctx);
    expect(hug.pet.stats.happiness).toBeGreaterThan(low.stats.happiness + 8);
    expect(hug.pet.stats.friendship).toBeGreaterThan(low.stats.friendship);
  });

  it('medicine cures sickness and restores health', () => {
    const { pet, ctx } = basePet('piko');
    const sick = { ...pet, sick: true, sickSince: ctx.now - 3 * HOUR, stats: { ...pet.stats, health: 40 } };
    expect(getMood(sick)).toBe('sick');
    const cured = applyAction(sick, 'medicine', { itemId: 'medicine' }, ctx);
    expect(cured.ok).toBe(true);
    expect(cured.pet.sick).toBe(false);
    expect(cured.pet.stats.health).toBeGreaterThan(60);
    const vitamins = applyAction(sick, 'medicine', { itemId: 'vitamins' }, ctx);
    expect(vitamins.pet.sick).toBe(true);
    expect(vitamins.pet.stats.health).toBeGreaterThan(sick.stats.health);
  });

  it('play and train require energy and build their affinities', () => {
    const { pet, ctx } = basePet('byte');
    const tired = { ...pet, stats: { ...pet.stats, energy: 5 } };
    expect(applyAction(tired, 'play', {}, ctx).ok).toBe(false);
    expect(applyAction(tired, 'train', {}, ctx).ok).toBe(false);
    const trained = applyAction(pet, 'train', {}, ctx);
    expect(trained.ok).toBe(true);
    expect(trained.pet.stats.intelligence).toBeGreaterThan(pet.stats.intelligence);
    expect(trained.pet.stats.discipline).toBeGreaterThan(pet.stats.discipline);
    expect(trained.pet.affinity.learn).toBeGreaterThan(0);
    const played = applyAction(pet, 'play', {}, ctx);
    expect(played.pet.affinity.play).toBeGreaterThan(0);
  });

  it('reports warnings for low needs', () => {
    const { pet } = basePet('drako');
    const low = { ...pet, stats: { ...pet.stats, hunger: 10, thirst: 10, health: 20 } };
    const warnings = getWarnings(low);
    expect(warnings.map((w) => w.key)).toEqual(expect.arrayContaining(['hunger', 'thirst', 'health']));
    expect(warnings.every((w) => w.severity === 'critical')).toBe(true);
  });
});

describe('mini-game rewards', () => {
  it('computes bounded rewards and applies energy and happiness changes', () => {
    const { pet, ctx } = basePet('rexy');
    const low = { ...pet, stats: { ...pet.stats, energy: 60 } };
    const res = applyGameResult(low, { gameId: 'catch-ball', score: 200, gemRoll: 0.9 }, ctx);
    expect(res.ok).toBe(true);
    expect(res.coins).toBeGreaterThan(8);
    expect(res.coins).toBeLessThanOrEqual(40);
    expect(res.xp).toBeGreaterThan(8);
    expect(res.pet.stats.energy).toBeLessThan(low.stats.energy);
    expect(res.pet.stats.happiness).toBeGreaterThan(low.stats.happiness);
    expect(res.pet.gameCounts['catch-ball']).toBe(1);
    expect(res.pet.affinity.play).toBeGreaterThan(0);
    const capped = applyGameResult(low, { gameId: 'catch-ball', score: 999999 }, ctx);
    const normal = applyGameResult(low, { gameId: 'catch-ball', score: GAMES.find((g) => g.id === 'catch-ball')!.scoreCap }, ctx);
    expect(capped.coins).toBe(normal.coins);
  });

  it('character abilities change real rewards', () => {
    const fixo = getCharacter('fixo');
    expect(abilityMultsForGame(fixo, 'treasure-hunt').coinMult).toBeGreaterThan(1.2);
    expect(abilityMultsForGame(fixo, 'jump-challenge').coinMult).toBe(1);
    const lumi = getCharacter('lumi');
    expect(abilityMultsForGame(lumi, 'any-game').gemChance).toBeGreaterThan(0);
    const lumiPet = basePet('lumi');
    const gotGem = applyGameResult(lumiPet.pet, { gameId: 'rhythm-dance', score: 100, gemRoll: 0.01 }, lumiPet.ctx);
    expect(gotGem.gems).toBe(1);
    const noGem = applyGameResult(lumiPet.pet, { gameId: 'rhythm-dance', score: 100, gemRoll: 0.9 }, lumiPet.ctx);
    expect(noGem.gems).toBe(0);
    const mochi = getCharacter('mochi');
    expect(mochi.modifiers.friendshipGain).toBe(1.5);
    const bambu = getCharacter('bambu');
    expect(bambu.modifiers.energyDecay).toBeLessThan(0.7);
  });

  it('refuses games while sleeping, tired or still an egg', () => {
    const { pet, ctx } = basePet('piko');
    expect(applyGameResult({ ...pet, sleeping: true }, { gameId: 'bubble-pop', score: 50 }, ctx).ok).toBe(false);
    expect(applyGameResult({ ...pet, stats: { ...pet.stats, energy: 3 } }, { gameId: 'bubble-pop', score: 50 }, ctx).ok).toBe(false);
    const egg = { ...pet, stage: 'egg' as const };
    expect(applyGameResult(egg, { gameId: 'bubble-pop', score: 50 }, ctx).ok).toBe(false);
  });
});

describe('levels, evolution and branches', () => {
  it('computes levels from XP monotonically', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(xpForLevel(3)).toBe(100);
    expect(levelFromXp(100)).toBe(3);
    expect(levelFromXp(99)).toBe(2);
    expect(xpForLevel(10)).toBe(1080);
    expect(levelFromXp(5000)).toBeGreaterThan(levelFromXp(2000));
  });

  it('evolves through all six stages when age, level and care requirements are met', () => {
    const start = Date.UTC(2026, 1, 1, 10, 0, 0);
    const { pet } = basePet('nibbles', start);
    let p = { ...pet, careScore: 90, experience: xpForLevel(20), level: 20 };
    const c0 = makeContext(start, TZ);
    const fresh = (p: typeof pet, at: number) => ({
      ...p,
      lastTickAt: at,
      sleeping: false,
      sick: false,
      sickSince: null,
      careScore: 95,
      stats: { hunger: 100, happiness: 100, energy: 100, health: 100, hygiene: 100, thirst: 100, friendship: 80, intelligence: 20, discipline: 20 },
    });
    const child = simulate(fresh(p, start), makeContext(start + 13 * HOUR, TZ));
    expect(child.stage).toBe('child');
    const teen = simulate(fresh(child, start + 13 * HOUR), makeContext(start + 49 * HOUR, TZ));
    expect(teen.stage).toBe('teen');
    const adult = simulate(fresh(teen, start + 49 * HOUR), makeContext(start + 121 * HOUR, TZ));
    expect(adult.stage).toBe('adult');
    expect(adult.branch).toBeTruthy();
    expect(getCharacter('nibbles').branches.some((b) => b.id === adult.branch)).toBe(true);
    const adultFresh = fresh(adult, start + 121 * HOUR);
    adultFresh.stats.friendship = 90;
    const legend = simulate(adultFresh, makeContext(start + 242 * HOUR, TZ));
    expect(legend.stage).toBe('legendary');
    expect(legend.careCounts['evolve']).toBeGreaterThanOrEqual(4);
    void c0;
  });

  it('does not evolve without care quality or level', () => {
    const start = Date.UTC(2026, 1, 1, 10, 0, 0);
    const { pet } = basePet('nibbles', start);
    const neglected = { ...pet, careScore: 10, experience: 0, level: 1 };
    const later = simulate(neglected, makeContext(start + 50 * HOUR, TZ));
    expect(later.stage).toBe('baby');
    expect(nextStageRequirement(getCharacter('nibbles'), later, start + 50 * HOUR)?.to).toBe('child');
  });

  it('selects evolution branches from the strongest affinity', () => {
    const { pet } = basePet('fixo');
    const explorer = { ...pet, affinity: { care: 1, play: 2, explore: 30, learn: 0, social: 0, art: 0 } };
    const playful = { ...pet, affinity: { care: 1, play: 30, explore: 2, learn: 0, social: 0, art: 0 } };
    const caring = { ...pet, affinity: { care: 30, play: 2, explore: 2, learn: 0, social: 0, art: 0 } };
    expect(selectBranch(getCharacter('fixo'), explorer)).toBe('trailblazer');
    expect(selectBranch(getCharacter('fixo'), playful)).toBe('trickster');
    expect(selectBranch(getCharacter('fixo'), caring)).toBe('cuddlefox');
  });
});

describe('AI companion engine', () => {
  it('builds a state-aware system prompt without private data', () => {
    const { pet } = basePet('hoot');
    pet.name = 'Professor';
    const prompt = buildSystemPrompt({
      character: getCharacter('hoot'),
      pet,
      memories: [{ type: 'fact', content: 'User likes astronomy', importance: 4, createdAt: 1 }],
      recentActivities: ['Ate a Crisp Apple.'],
    });
    expect(prompt).toContain('Professor');
    expect(prompt).toContain('Owl');
    expect(prompt).toContain('User likes astronomy');
    expect(prompt).toContain('Ate a Crisp Apple.');
    expect(prompt).toContain('Never invent');
    expect(prompt).toContain('not a human');
    expect(prompt).not.toContain('password');
  });

  it('gives each character a distinct voice in the local persona engine', () => {
    const replies = CHARACTERS.map((c) => {
      const { pet } = basePet(c.id);
      return localPersonaReply({ character: c, pet, message: 'Hello!', memories: [], recentActivities: [] }).toLowerCase();
    });
    expect(new Set(replies).size).toBe(12);
    const mochi = localPersonaReply({ character: getCharacter('mochi'), pet: basePet('mochi').pet, message: "I'm tired", memories: [], recentActivities: [] });
    expect(mochi.toLowerCase()).toMatch(/rest|relax/);
    const fixo = localPersonaReply({ character: getCharacter('fixo'), pet: basePet('fixo').pet, message: 'What did you do today?', memories: [], recentActivities: ['Played Memory Match (score 120).'] });
    expect(fixo).toContain('Memory Match');
    expect(fixo.toLowerCase()).not.toContain('bookshelf');
  });

  it('reflects real state instead of inventing events', () => {
    const { pet } = basePet('mochi');
    const hungry = { ...pet, stats: { ...pet.stats, hunger: 15 } };
    const reply = localPersonaReply({ character: getCharacter('mochi'), pet: hungry, message: 'How are you?', memories: [], recentActivities: [] });
    expect(reply.toLowerCase()).toMatch(/tummy|snack|hungry/);
    const noEvents = localPersonaReply({ character: getCharacter('fixo'), pet, message: 'What did you do today?', memories: [], recentActivities: [] });
    expect(noEvents.toLowerCase()).toContain('nothing else has happened');
  });

  it('moderates unsafe and explicit input', () => {
    expect(moderateInput('hello there').allowed).toBe(true);
    expect(moderateInput('').allowed).toBe(false);
    expect(moderateInput('x'.repeat(2000)).category).toBe('too-long');
    const selfHarm = moderateInput('I want to kill myself');
    expect(selfHarm.allowed).toBe(false);
    expect(selfHarm.safeReply).toMatch(/trust|professional|crisis/i);
    expect(moderateInput('send nudes').allowed).toBe(false);
  });

  it('sanitizes model output', () => {
    const clean = sanitizeAiOutput('<script>alert(1)</script> Hello **friend**  ');
    expect(clean).not.toContain('<script>');
    expect(clean.length).toBeLessThan(100);
    expect(sanitizeAiOutput('a'.repeat(1000)).length).toBeLessThanOrEqual(600);
  });

  it('extracts and retrieves relevant memories by relevance', () => {
    const extracted = extractMemoryCandidates('My name is Alex and I love hiking. I am tired today. My birthday is May 5.');
    expect(extracted.some((m) => m.content.includes('Alex'))).toBe(true);
    expect(extracted.some((m) => /likes hiking/i.test(m.content))).toBe(true);
    expect(extracted.some((m) => /birthday/i.test(m.content))).toBe(true);
    expect(extracted.some((m) => /tired/i.test(m.content))).toBe(true);
    expect(extractMemoryCandidates('I love you').some((m) => /likes you/i.test(m.content))).toBe(false);

    const now = Date.now();
    const memories = [
      { id: '1', type: 'preference' as const, content: 'User likes hiking', importance: 3, createdAt: now },
      { id: '2', type: 'fact' as const, content: "User's name is Alex", importance: 5, createdAt: now - 1000 },
      { id: '3', type: 'preference' as const, content: 'User likes jazz music', importance: 3, createdAt: now - 30 * 86400000 },
    ];
    const top = retrieveMemories(memories, 'Do you remember my name?', 1, now);
    expect(top[0].content).toContain('Alex');
    const hiking = retrieveMemories(memories, 'I went hiking today', 1, now);
    expect(hiking[0].content).toContain('hiking');
  });

  it('detects intents in several languages', () => {
    expect(detectIntent('Hello there')).toBe('greeting');
    expect(detectIntent('merhaba')).toBe('greeting');
    expect(detectIntent('How are you?')).toBe('how-are-you');
    expect(detectIntent('I am so tired')).toBe('tired');
    expect(detectIntent('goodnight')).toBe('goodnight');
  });
});

describe('events, diary and entitlements', () => {
  it('activates seasonal events by date', () => {
    const dec = getActiveEventIds('2026-12-17');
    expect(dec).toContain('winter-wonderland');
    expect(dec).not.toContain('halloween-night');
    expect(getActiveEventIds('2026-10-20')).toContain('halloween-night');
    expect(getActiveEventIds('2026-01-15')).toContain('winter-wonderland');
    expect(getActiveEventIds('2026-07-04')).toContain('summer-adventure');
    expect(getActiveEventIds('2026-04-01')).toContain('spring-festival');
  });

  it('composes diary entries only from recorded events', () => {
    const { pet, ctx } = basePet('mochi');
    const empty = composeDiaryEntry(pet, '2026-12-17', []);
    expect(empty.body).toContain('No events were recorded');
    const day = composeDiaryEntry(pet, '2026-12-17', [
      { at: ctx.now, kind: 'feed', text: 'Ate a Berry Cream Cake.' },
      { at: ctx.now + 1000, kind: 'game', text: 'Played Memory Match (score 140).' },
      { at: ctx.now + 2000, kind: 'evolve', text: 'Grew into a Child!' },
    ]);
    expect(day.body).toContain('Berry Cream Cake');
    expect(day.body).toContain('Memory Match');
    expect(day.body).toContain('Grew into a Child');
    expect(day.body).not.toContain('bookshelf');
    expect(day.highlights).toHaveLength(3);
  });

  it('returns free and premium entitlements without gating core care', () => {
    const free = getEntitlements('free');
    const premium = getEntitlements('premium');
    expect(free.petSlots).toBeGreaterThanOrEqual(1);
    expect(premium.petSlots).toBeGreaterThan(free.petSlots);
    expect(premium.aiDailyLimit).toBeGreaterThan(free.aiDailyLimit);
    expect(premium.voice).toBe(true);
    expect(free.voice).toBe(false);
    // Core care actions are not entitlement-gated anywhere in the engine.
    const { pet, ctx } = basePet('bambu');
    expect(applyAction(pet, 'water', {}, ctx).ok).toBe(true);
    expect(applyAction(pet, 'bathe', {}, ctx).ok).toBe(true);
  });
});

describe('character configuration is data driven', () => {
  it('every character has unique sleep, palette, ability and personal achievement', () => {
    expect(new Set(CHARACTERS.map((c) => c.palette.body)).size).toBe(12);
    expect(new Set(CHARACTERS.map((c) => c.personalAchievement.id)).size).toBe(12);
    for (const c of CHARACTERS) {
      expect(c.modifiers.energyDecay).toBeGreaterThan(0);
      expect(previewFood(FOODS.find((f) => f.id === c.preferredFoods[0])!, c, basePet(c.id).pet).favorite).toBe(true);
      expect(getItem('cozy-mat')).toBeTruthy();
    }
    expect(CHARACTER_MAP.fixo.name).toBe('Fixo');
    expect(BASE_DECAY.hunger).toBeGreaterThan(0);
  });
});
