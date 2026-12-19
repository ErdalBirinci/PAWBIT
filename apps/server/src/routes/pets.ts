import { Router } from 'express';
import { z } from 'zod';
import {
  CHARACTERS,
  DEFAULT_HABITAT,
  GAMES,
  STAGES,
  ageHours,
  applyAction,
  composeDiaryEntry,
  createPet,
  getFood,
  getItem,
  localizeCharacter,
  localizeFood,
  localizeGame,
  nextStageRequirement,
  simulate,
  type CareAction,
} from '@pawbit/engine';
import { tx, uid } from '../db';
import {
  activityForDay,
  addCurrency,
  characterUnlockInfo,
  clientPet,
  consumeItem,
  contextFor,
  ensureHabitat,
  entitlementsFor,
  evaluateAchievements,
  getPetRow,
  insertPet,
  itemCount,
  listDateKeys,
  listPetRows,
  logActivity,
  notify,
  petEquipped,
  petEvolutionHistory,
  petSlotsFor,
  questsFor,
  recordEvolution,
  rowToPet,
  savePet,
  getWallet,
  tierFor,
  trackAnalytics,
  trackQuest,
  userTimezone,
} from '../domain';
import { HttpError, ah, requireAuth } from '../http';
import { type Locale } from '../i18n';
import { cleanText, parseBody, parseParam } from '../validate';
import type { RouteCtx } from './auth';

const ACTION_TEXTS: Record<string, (detail?: string) => string> = {
  feed: (d) => `Ate ${d || 'a snack'}`,
  water: () => 'Drank fresh water',
  bathe: () => 'Took a bubble bath',
  brush: () => 'Got a gentle brushing',
  'clean-room': () => 'Room was cleaned',
  medicine: (d) => `Took ${d === 'vitamins' ? 'Sunny Vitamins' : 'Care Drops'}`,
  sleep: () => 'Curled up for a nap',
  wake: () => 'Woke up',
  pet: () => 'Got gentle pets',
  hug: () => 'Got a warm hug',
  comfort: () => 'Was comforted',
  play: () => 'Played together',
  train: () => 'Practiced a new trick',
  reward: () => 'Got praised',
  hatch: () => 'Hatched from the egg',
};

function requestLocale(req: { locale?: string }): Locale {
  return (req.locale as Locale) || 'en';
}

export function petsRouter({ db, env }: RouteCtx): Router {
  const r = Router();

  // Public catalogue used by the landing page and character selection.
  r.get('/characters', (req, res) => {
    const locale = requestLocale(req);
    res.json({
      characters: CHARACTERS.map((c) => localizeCharacter(c, locale)),
      stages: STAGES,
      games: GAMES.map((g) => {
        const lg = localizeGame(g, locale);
        return { id: g.id, name: lg.name, tagline: lg.tagline, category: g.category };
      }),
    });
  });

  r.get('/adoption/options', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const rows = listPetRows(db, userId);
    const options = CHARACTERS.map((c) => ({ character: localizeCharacter(c, locale), unlock: characterUnlockInfo(db, userId, c, rows.length, locale) }));
    res.json({
      options,
      petCount: rows.length,
      slots: petSlotsFor(db, userId),
      tier: tierFor(db, userId),
      wallet: getWallet(db, userId),
      entitlements: entitlementsFor(db, userId),
    });
  }));

  r.post('/pets/adopt', requireAuth, ah((req, res) => {
    const locale = requestLocale(req);
    const body = parseBody(z.object({ characterId: z.string().min(1).max(30), name: z.string().trim().min(1, 'Give your companion a name.').max(24, 'Name must be 24 characters or fewer.') }), req.body);
    const character = CHARACTERS.find((c) => c.id === body.characterId);
    if (!character) throw new HttpError(404, 'Unknown companion.', 'not_found');
    const userId = req.userId!;
    const ctx = contextFor(db, userId, env);
    const result = tx(db, () => {
      const rows = listPetRows(db, userId);
      const info = characterUnlockInfo(db, userId, character, rows.length, locale);
      if (!info.canAdopt) throw new HttpError(400, info.reason || 'You cannot adopt this companion yet.', 'cannot_adopt', { unlock: info });
      if (rows.length > 0 && info.coins > 0) {
        addCurrency(db, userId, 'coins', -info.coins, 'adopt', { characterId: character.id });
      }
      const pet = createPet(character.id, cleanText(body.name, 24) || character.name, ctx.now, uid(), ctx.dateKey);
      insertPet(db, pet, userId);
      ensureHabitat(db, pet.id, userId);
      logActivity(db, {
        petId: pet.id,
        userId,
        dateKey: ctx.dateKey,
        kind: 'adopt',
        text: `Adopted ${pet.name} the ${character.species}!`,
        i18n: { key: 'adopt', params: { name: pet.name, characterId: character.id } },
        at: ctx.now,
      });
      const unlocked = evaluateAchievements(db, userId, pet, ctx, locale);
      savePet(db, pet, userId);
      notify(db, userId, 'system', `${pet.name} joined your home!`, `${character.title} is settling in. The egg will hatch in about 20 seconds.`, { petId: pet.id }, { key: 'joined.title', bodyKey: 'joined.body', params: { name: pet.name, characterId: character.id } });
      trackAnalytics(db, userId, 'pet_adoption', { characterId: character.id, isFirst: rows.length === 0 });
      return { pet, unlocked };
    });
    res.status(201).json({
      pet: clientPet(db, userId, result.pet),
      unlocked: result.unlocked,
      wallet: getWallet(db, userId),
      quests: questsFor(db, userId, ctx.dateKey, locale),
    });
  }));

  r.get('/pets', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const ctx = contextFor(db, userId, env);
    const pets = tx(db, () =>
      listPetRows(db, userId).map((row) => {
        const original = rowToPet(row);
        const next = simulate(original, ctx);
        if (next.stage !== original.stage) {
          recordEvolution(db, userId, next, { from: original.stage, to: next.stage, branch: next.branch }, ctx);
        }
        savePet(db, next, userId);
        const lc = localizeCharacter(next.characterId, locale);
        return {
          ...clientPet(db, userId, next),
          character: { name: lc.name, species: lc.species, title: lc.title },
          habitat: ensureHabitat(db, next.id, userId),
        };
      }),
    );
    res.json({ pets, slots: petSlotsFor(db, userId), tier: tierFor(db, userId), unlockedCharacters: listPetRows(db, userId).map((p) => p.character_id) });
  }));

  r.get('/pets/:id', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const petId = parseParam(req.params.id, 'pet id');
    const ctx = contextFor(db, userId, env);
    const pet = tx(db, () => {
      const row = getPetRow(db, userId, petId);
      const original = rowToPet(row);
      const next = simulate(original, ctx);
      if (next.stage !== original.stage) {
        recordEvolution(db, userId, next, { from: original.stage, to: next.stage, branch: next.branch }, ctx);
      }
      savePet(db, next, userId);
      return next;
    });
    const character = localizeCharacter(pet.characterId, locale);
    res.json({
      pet: clientPet(db, userId, pet),
      character: { id: character.id, name: character.name, species: character.species, title: character.title, ability: character.ability, sleep: character.sleep, careTips: character.careTips },
      habitat: ensureHabitat(db, petId, userId),
      equipped: petEquipped(db, petId),
      evolution: petEvolutionHistory(db, petId),
      nextEvolution: nextStageRequirement(character, pet, ctx.now, ctx.growthSpeed),
      ageHours: ageHours(pet, ctx.now, ctx.growthSpeed),
      wallet: getWallet(db, userId),
      quests: questsFor(db, userId, ctx.dateKey, locale),
      dateKey: ctx.dateKey,
      localHour: ctx.localHour,
    });
  }));

  r.post('/pets/:id/actions', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const petId = parseParam(req.params.id, 'pet id');
    const body = parseBody(
      z.object({
        action: z.enum(['feed', 'water', 'bathe', 'brush', 'clean-room', 'medicine', 'sleep', 'wake', 'pet', 'hug', 'play', 'train', 'reward', 'comfort', 'hatch']),
        foodId: z.string().max(40).optional(),
        itemId: z.string().max(40).optional(),
      }),
      req.body,
    );
    const action = body.action as CareAction;
    const ctx = contextFor(db, userId, env);

    const result = tx(db, () => {
      const row = getPetRow(db, userId, petId);
      const original = rowToPet(row);
      const before = simulate(original, ctx);

      // Validate and consume inventory only for valid food / medicine actions.
      let foodName: string | undefined;
      let medId: string | undefined;
      if (action === 'feed') {
        const food = body.foodId ? getFood(body.foodId) : undefined;
        if (!food) throw new HttpError(400, 'Choose a food from your bag.', 'no_food');
        if (itemCount(db, userId, 'food', food.id) < 1) throw new HttpError(400, `You do not have any ${localizeFood(food, locale).name}. Visit the food shop!`, 'not_owned');
        foodName = food.name;
      }
      if (action === 'medicine') {
        medId = body.itemId === 'vitamins' ? 'vitamins' : 'medicine';
        if (itemCount(db, userId, 'item', medId) < 1) throw new HttpError(400, 'You have no medicine in your bag. Visit the shop or let your pet rest.', 'not_owned');
      }

      // Capture any evolution that happened during catch-up simulation.
      if (before.stage !== original.stage) {
        recordEvolution(db, userId, before, { from: original.stage, to: before.stage, branch: before.branch }, ctx);
      }

      const outcome = applyAction(before, action, { foodId: body.foodId, itemId: medId }, ctx, locale);
      const pet = outcome.pet;

      if (!outcome.ok) {
        savePet(db, pet, userId);
        return { ok: false, reason: outcome.reason, message: outcome.message, pet: clientPet(db, userId, pet), wallet: getWallet(db, userId) };
      }

      // A pet that is too full (reason 'full') refuses the snack, so the food stays in the bag.
      if (action === 'feed' && body.foodId && outcome.reason !== 'full') consumeItem(db, userId, 'food', body.foodId, 1);
      if (action === 'medicine' && medId) consumeItem(db, userId, 'item', medId, 1);

      if (pet.stage !== before.stage) {
        recordEvolution(db, userId, pet, { from: before.stage, to: pet.stage, branch: pet.branch }, ctx);
        notify(db, userId, 'system', 'A new chapter!', 'Open the evolution gallery to see how your companion has grown.', { petId }, { key: 'newChapter.title', bodyKey: 'newChapter.body' });
      }

      if (outcome.coinsGained > 0) addCurrency(db, userId, 'coins', outcome.coinsGained, 'care', { action });

      const detail = action === 'feed' ? foodName : medId;
      const templates = ACTION_TEXTS[action];
      const activityParams: Record<string, string | number> = {};
      if (action === 'feed' && body.foodId) activityParams.foodId = body.foodId;
      if (action === 'medicine') activityParams.medicineKey = medId || 'medicine';
      logActivity(db, {
        petId,
        userId,
        dateKey: ctx.dateKey,
        kind: action,
        text: templates ? templates(detail) : action,
        i18n: { key: action, params: activityParams },
        xp: outcome.xpGained,
        at: ctx.now,
      });

      const tracks = [action];
      if (action === 'train') tracks.push('train');
      trackQuest(db, userId, ctx.dateKey, tracks);

      const unlocked = evaluateAchievements(db, userId, pet, ctx, locale);
      savePet(db, pet, userId);
      trackAnalytics(db, userId, 'care_action', { action });
      return {
        ok: true,
        message: outcome.message,
        reaction: outcome.reaction,
        // Why a successful action was limited, e.g. 'full' (snack refused) vs 'overfed' (snack eaten).
        reason: outcome.reason,
        xpGained: outcome.xpGained,
        coinsGained: outcome.coinsGained,
        evolvedTo: outcome.evolvedTo,
        hatched: outcome.hatched,
        pet: clientPet(db, userId, pet),
        wallet: getWallet(db, userId),
        quests: questsFor(db, userId, ctx.dateKey, locale),
        achievements: unlocked,
        dateKey: ctx.dateKey,
      };
    });
    res.json(result);
  }));

  r.post('/pets/:id/hatch', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const petId = parseParam(req.params.id, 'pet id');
    const ctx = contextFor(db, userId, env);
    const result = tx(db, () => {
      const row = getPetRow(db, userId, petId);
      const original = rowToPet(row);
      const outcome = applyAction(original, 'hatch', {}, ctx, locale);
      if (outcome.ok) {
        recordEvolution(db, userId, outcome.pet, { from: 'egg', to: 'baby', branch: null }, ctx);
        const unlocked = evaluateAchievements(db, userId, outcome.pet, ctx, locale);
        savePet(db, outcome.pet, userId);
        return { ok: true, hatched: true, message: outcome.message, pet: clientPet(db, userId, outcome.pet), unlocked };
      }
      const next = simulate(original, ctx);
      savePet(db, next, userId);
      return { ok: false, reason: outcome.reason, message: outcome.message, pet: clientPet(db, userId, next) };
    });
    res.json(result);
  }));

  // ── Habitats, equipment, evolution, diary ──────────────────────────
  r.get('/pets/:id/habitat', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    getPetRow(db, userId, petId);
    res.json({ habitat: ensureHabitat(db, petId, userId), maxDecor: DEFAULT_HABITAT.maxDecor });
  }));

  r.put('/pets/:id/habitat', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    getPetRow(db, userId, petId);
    const body = parseBody(z.object({ wallpaper: z.string().max(40), flooring: z.string().max(40), placed: z.array(z.string().max(40)).max(10) }), req.body);
    const wall = getItem(body.wallpaper);
    const floor = getItem(body.flooring);
    if (!wall || wall.category !== 'wallpaper' || itemCount(db, userId, 'item', wall.id) < 1) throw new HttpError(400, 'You do not own that wallpaper.', 'not_owned');
    if (!floor || floor.category !== 'flooring' || itemCount(db, userId, 'item', floor.id) < 1) throw new HttpError(400, 'You do not own that flooring.', 'not_owned');
    const seen = new Set<string>();
    const counts: Record<string, number> = { bed: 0, rug: 0, toy: 0, decor: 0 };
    const cleaned: string[] = [];
    for (const id of body.placed) {
      if (seen.has(id)) continue;
      seen.add(id);
      const item = getItem(id);
      if (!item || !['furniture', 'toy'].includes(item.category) || itemCount(db, userId, 'item', id) < 1) throw new HttpError(400, 'You can only place furniture you own.', 'not_owned');
      const slot = item.slot || 'decor';
      counts[slot] = (counts[slot] || 0) + 1;
      const limit = slot === 'decor' ? DEFAULT_HABITAT.maxDecor : 1;
      if (counts[slot] > limit) throw new HttpError(400, slot === 'decor' ? `A room can hold ${DEFAULT_HABITAT.maxDecor} decorations.` : `Only one ${slot} fits in the room.`, 'slot_full');
      cleaned.push(id);
    }
    db.prepare(
      `INSERT INTO habitats (pet_id, user_id, wallpaper, flooring, placed_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(pet_id) DO UPDATE SET wallpaper = excluded.wallpaper, flooring = excluded.flooring, placed_json = excluded.placed_json, updated_at = excluded.updated_at`,
    ).run(petId, userId, wall.id, floor.id, JSON.stringify(cleaned), Date.now());
    res.json({ ok: true, habitat: { wallpaper: wall.id, flooring: floor.id, placed: cleaned } });
  }));

  r.put('/pets/:id/equipment', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    getPetRow(db, userId, petId);
    const body = parseBody(z.object({ equipped: z.array(z.string().max(40)).max(8) }), req.body);
    const layers = new Set<string>();
    const rows: { id: string; layer: string }[] = [];
    for (const id of new Set(body.equipped)) {
      const item = getItem(id);
      if (!item || item.category !== 'clothing' || !item.layer) throw new HttpError(400, 'That item cannot be worn.', 'invalid_item');
      if (itemCount(db, userId, 'item', id) < 1) throw new HttpError(400, 'You do not own that outfit.', 'not_owned');
      if (layers.has(item.layer)) throw new HttpError(400, `Only one ${item.layer} item can be worn at a time.`, 'slot_full');
      layers.add(item.layer);
      rows.push({ id, layer: item.layer });
    }
    tx(db, () => {
      db.prepare('DELETE FROM equipment WHERE pet_id = ?').run(petId);
      for (const row of rows) db.prepare('INSERT INTO equipment (pet_id, item_id, layer) VALUES (?, ?, ?)').run(petId, row.id, row.layer);
    });
    res.json({ ok: true, equipped: rows.map((x) => x.id) });
  }));

  r.get('/pets/:id/evolution', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    const row = getPetRow(db, userId, petId);
    const pet = rowToPet(row);
    const locale = requestLocale(req);
    const character = localizeCharacter(pet.characterId, locale);
    const ctx = contextFor(db, userId, env);
    res.json({
      stage: pet.stage,
      branch: pet.branch,
      level: pet.level,
      experience: pet.experience,
      ageHours: ageHours(pet, ctx.now, ctx.growthSpeed),
      careScore: pet.careScore,
      friendship: pet.stats.friendship,
      next: nextStageRequirement(character, pet, ctx.now, ctx.growthSpeed),
      history: petEvolutionHistory(db, petId),
      branches: character.branches,
      allStages: STAGES,
    });
  }));

  r.get('/pets/:id/diary', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    const row = getPetRow(db, userId, petId);
    const pet = rowToPet(row);
    const ctx = contextFor(db, userId, env);
    const ent = entitlementsFor(db, userId);
    const requested = Math.max(1, Math.min(60, Number(req.query.days) || 14));
    const days = Math.min(requested, Math.max(1, Math.min(60, ent.diaryHistoryDays)));
    const keys = listDateKeys(ctx.now, userTimezone(db, userId), days);
    const locale = requestLocale(req);
    const entries = tx(db, () => {
      const out: Record<string, unknown>[] = [];
      for (const dateKey of keys) {
        const events = activityForDay(db, petId, dateKey, locale);
        const existing = db.prepare('SELECT * FROM pet_diary_entries WHERE pet_id = ? AND date_key = ?').get(petId, dateKey) as Record<string, unknown> | undefined;
        const isToday = dateKey === ctx.dateKey;
        if (!isToday && events.length === 0 && !existing) continue;
        if (events.length === 0 && !existing && isToday) {
          // Today with no events yet: return a gentle placeholder without storing it.
          const draft = composeDiaryEntry(pet, dateKey, [], locale);
          out.push({ ...draft, createdAt: ctx.now, updatedAt: ctx.now, eventCount: 0 });
          continue;
        }
        const draft = composeDiaryEntry(pet, dateKey, events, locale);
        const id = uid();
        db.prepare(
          `INSERT INTO pet_diary_entries (id, pet_id, user_id, date_key, title, body, highlights_json, mood, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(pet_id, date_key) DO UPDATE SET title = excluded.title, body = excluded.body, highlights_json = excluded.highlights_json, mood = excluded.mood, updated_at = excluded.updated_at`,
        ).run(id, petId, userId, dateKey, draft.title, draft.body, JSON.stringify(draft.highlights), draft.mood, ctx.now, ctx.now);
        const saved = db.prepare('SELECT id, date_key, title, body, highlights_json, mood, created_at, updated_at FROM pet_diary_entries WHERE pet_id = ? AND date_key = ?').get(petId, dateKey) as Record<string, unknown>;
        out.push({
          id: saved.id,
          dateKey: saved.date_key,
          title: saved.title,
          body: saved.body,
          highlights: JSON.parse(String(saved.highlights_json || '[]')),
          mood: saved.mood,
          createdAt: saved.created_at,
          updatedAt: saved.updated_at,
          eventCount: events.length,
        });
      }
      return out;
    });
    res.json({ entries: entries.reverse(), days, maxDays: ent.diaryHistoryDays });
  }));

  // ── Evolution gallery across all pets ──────────────────────────────
  r.get('/evolution/gallery', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const pets = listPetRows(db, userId).map((row) => {
      const p = rowToPet(row);
      return {
        petId: p.id,
        characterId: p.characterId,
        name: p.name,
        stage: p.stage,
        branch: p.branch,
        level: p.level,
        history: petEvolutionHistory(db, p.id),
        branches: localizeCharacter(p.characterId, locale).branches,
      };
    });
    res.json({ pets, stages: STAGES, characters: CHARACTERS.map((c) => { const lc = localizeCharacter(c, locale); return { id: c.id, name: lc.name, branches: lc.branches }; }) });
  }));

  return r;
}
