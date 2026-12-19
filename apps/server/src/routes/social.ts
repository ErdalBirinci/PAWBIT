import { Router } from 'express';
import { z } from 'zod';
import { socialHappinessMult, getCharacter, getFood, getItem, levelFromXp, localizeCharacter, localizeFood, localizeItemData, simulate } from '@pawbit/engine';
import { tx, uid } from '../db';
import {
  addItem,
  clientPet,
  consumeItem,
  contextFor,
  evaluateAchievements,
  firstPetRow,
  getProfile,
  getWallet,
  inventoryRows,
  itemCount,
  listPetRows,
  logActivity,
  notify,
  petSummary,
  rowToPet,
  savePet,
  trackAnalytics,
  trackQuest,
  type PetRow,
} from '../domain';
import { HttpError, ah, requireAuth } from '../http';
import { activityText, reactionLabel, type Locale } from '../i18n';
import { cleanText, parseBody, parseParam } from '../validate';
import type { RouteCtx } from './auth';

function requestLocale(req: { locale?: string }): Locale {
  return (req.locale as Locale) || 'en';
}

function areFriends(db: RouteCtx['db'], a: string, b: string): boolean {
  return !!db.prepare('SELECT 1 AS x FROM friendships WHERE user_id = ? AND friend_id = ?').get(a, b);
}

function pendingBetween(db: RouteCtx['db'], a: string, b: string): { id: string; from_user_id: string; to_user_id: string } | undefined {
  return db
    .prepare("SELECT id, from_user_id, to_user_id FROM friend_requests WHERE status = 'pending' AND ((from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?))")
    .get(a, b, b, a) as { id: string; from_user_id: string; to_user_id: string } | undefined;
}

export function socialRouter({ db, env }: RouteCtx): Router {
  const r = Router();

  function publicProfile(userId: string, viewerId: string): Record<string, unknown> {
    const user = db.prepare('SELECT id, display_name, created_at FROM users WHERE id = ?').get(userId) as { id: string; display_name: string; created_at: number } | undefined;
    if (!user) throw new HttpError(404, 'Player not found.', 'not_found');
    const profile = getProfile(db, userId);
    const friend = viewerId === userId ? true : areFriends(db, viewerId, userId);
    if (!friend && !profile.discoverable) throw new HttpError(404, 'Player not found.', 'not_found');
    const pets = listPetRows(db, userId).map((row) => {
      const summary = petSummary(db, row);
      if (!friend) return { ...summary, habitat: null, equipped: [] };
      const habitatRow = db.prepare('SELECT wallpaper, flooring, placed_json FROM habitats WHERE pet_id = ?').get(row.id) as
        | { wallpaper: string; flooring: string; placed_json: string }
        | undefined;
      return {
        ...summary,
        habitat: habitatRow ? { wallpaper: habitatRow.wallpaper, flooring: habitatRow.flooring, placed: JSON.parse(habitatRow.placed_json || '[]') } : null,
        equipped: (db.prepare('SELECT item_id FROM equipment WHERE pet_id = ?').all(row.id) as { item_id: string }[]).map((e) => e.item_id),
      };
    });
    return {
      id: user.id,
      displayName: user.display_name,
      bio: profile.bio,
      joinedAt: user.created_at,
      relation: viewerId === userId ? 'self' : friend ? 'friend' : pendingBetween(db, viewerId, userId)?.from_user_id === viewerId ? 'outgoing' : pendingBetween(db, viewerId, userId) ? 'incoming' : 'none',
      pets,
      showFullProfile: friend,
    };
  }

  r.get('/social/overview', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const friendsRows = db
      .prepare(
        `SELECT u.id, u.display_name, p.bio, p.discoverable FROM friendships f JOIN users u ON u.id = f.friend_id JOIN user_profiles p ON p.user_id = u.id
         WHERE f.user_id = ? ORDER BY u.display_name COLLATE NOCASE LIMIT 100`,
      )
      .all(userId) as { id: string; display_name: string; bio: string; discoverable: number }[];
    const friends = friendsRows.map((f) => {
      const row = firstPetRow(db, f.id);
      return {
        id: f.id,
        displayName: f.display_name,
        bio: f.bio,
        online: false,
        pet: row ? { ...petSummary(db, row), characterName: localizeCharacter(row.character_id, locale).name } : null,
      };
    });
    const incomingRows = db
      .prepare(
        `SELECT fr.id, fr.from_user_id, fr.created_at, u.display_name FROM friend_requests fr JOIN users u ON u.id = fr.from_user_id
         WHERE fr.to_user_id = ? AND fr.status = 'pending' ORDER BY fr.created_at DESC LIMIT 30`,
      )
      .all(userId) as { id: string; from_user_id: string; created_at: number; display_name: string }[];
    const outgoingRows = db
      .prepare(
        `SELECT fr.id, fr.to_user_id, fr.created_at, u.display_name FROM friend_requests fr JOIN users u ON u.id = fr.to_user_id
         WHERE fr.from_user_id = ? AND fr.status = 'pending' ORDER BY fr.created_at DESC LIMIT 30`,
      )
      .all(userId) as { id: string; to_user_id: string; created_at: number; display_name: string }[];
    const friendIds = new Set(friends.map((f) => f.id));
    const pendingIds = new Set<string>([...incomingRows.map((x) => x.from_user_id), ...outgoingRows.map((x) => x.to_user_id)]);
    const suggestions = (
      db
        .prepare(
          `SELECT u.id, u.display_name, p.bio FROM users u JOIN user_profiles p ON p.user_id = u.id
           WHERE u.id != ? AND p.discoverable = 1 AND u.disabled = 0 ORDER BY u.created_at DESC LIMIT 24`,
        )
        .all(userId) as { id: string; display_name: string; bio: string }[]
    )
      .filter((u) => !friendIds.has(u.id) && !pendingIds.has(u.id))
      .slice(0, 8)
      .map((u) => {
        const row = firstPetRow(db, u.id);
        return { id: u.id, displayName: u.display_name, bio: u.bio, pet: row ? { ...petSummary(db, row), characterName: localizeCharacter(row.character_id, locale).name } : null };
      });
    const sentGiftRows = db
      .prepare(
        `SELECT g.id, g.from_user_id, g.to_user_id, g.kind, g.item_id, g.quantity, g.message, g.status, g.created_at, u.display_name AS to_name
         FROM gifts g JOIN users u ON u.id = g.to_user_id WHERE g.from_user_id = ? AND g.status = 'claimed' ORDER BY g.created_at DESC LIMIT 10`,
      )
      .all(userId) as { id: string; from_user_id: string; to_user_id: string; kind: string; item_id: string; quantity: number; message: string; status: string; created_at: number; to_name: string }[];
    const giftsSent = sentGiftRows
      .map((g) => {
        const food = getFood(g.item_id);
        const item = food ? undefined : getItem(g.item_id);
        return { ...g, def: food ? localizeFood(food, locale) : item ? localizeItemData(item, locale) : null };
      })
      .filter((g) => g.def);
    const feedIds = [userId, ...friendIds];
    const placeholders = feedIds.map(() => '?').join(',');
    const posts = db
      .prepare(
        `SELECT fp.id, fp.user_id, fp.pet_id, fp.kind, fp.text, fp.created_at, u.display_name AS author_name
         FROM feed_posts fp JOIN users u ON u.id = fp.user_id
         WHERE fp.user_id IN (${placeholders}) ORDER BY fp.created_at DESC LIMIT 30`,
      )
      .all(...feedIds) as { id: string; user_id: string; pet_id: string | null; kind: string; text: string; created_at: number; author_name: string }[];
    const feed = posts.map((p) => {
      const petRow = p.pet_id ? (db.prepare('SELECT * FROM pets WHERE id = ? AND user_id = ?').get(p.pet_id, p.user_id) as PetRow | undefined) : undefined;
      return {
        id: p.id,
        userId: p.user_id,
        authorName: p.author_name,
        kind: p.kind,
        text: p.text,
        createdAt: p.created_at,
        pet: petRow ? { ...petSummary(db, petRow), characterName: localizeCharacter(petRow.character_id, locale).name } : null,
      };
    });
    const giftRows = db
      .prepare(
        `SELECT g.id, g.from_user_id, g.kind, g.item_id, g.quantity, g.message, g.status, g.created_at, u.display_name AS from_name
         FROM gifts g JOIN users u ON u.id = g.from_user_id WHERE g.to_user_id = ? ORDER BY g.created_at DESC LIMIT 20`,
      )
      .all(userId) as { id: string; from_user_id: string; kind: string; item_id: string; quantity: number; message: string; status: string; created_at: number; from_name: string }[];
    const gifts = giftRows
      .map((g) => {
        const food = getFood(g.item_id);
        const item = food ? undefined : getItem(g.item_id);
        return { ...g, def: food ? localizeFood(food, locale) : item ? localizeItemData(item, locale) : null };
      })
      .filter((g) => g.def);
    res.json({
      friends,
      incoming: incomingRows.map((x) => ({ id: x.id, userId: x.from_user_id, displayName: x.display_name, createdAt: x.created_at })),
      outgoing: outgoingRows.map((x) => ({ id: x.id, userId: x.to_user_id, displayName: x.display_name, createdAt: x.created_at })),
      suggestions,
      feed,
      giftsReceived: gifts.filter((g) => g.status === 'sent'),
      giftsSent,
      wallet: getWallet(db, userId),
    });
  }));

  r.get('/social/search', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const q = cleanText(String(req.query.q || ''), 30);
    if (q.length < 2) return res.json({ results: [] });
    const rows = db
      .prepare(
        `SELECT u.id, u.display_name, p.bio FROM users u JOIN user_profiles p ON p.user_id = u.id
         WHERE u.id != ? AND p.discoverable = 1 AND u.disabled = 0 AND u.display_name LIKE ? ESCAPE '\\' ORDER BY u.display_name COLLATE NOCASE LIMIT 20`,
      )
      .all(userId, `%${q.replace(/[%_\\]/g, '\\$&')}%`) as { id: string; display_name: string; bio: string }[];
    res.json({
      results: rows.map((u) => {
        const row = firstPetRow(db, u.id);
        const pending = pendingBetween(db, userId, u.id);
        return {
          id: u.id,
          displayName: u.display_name,
          bio: u.bio,
          relation: areFriends(db, userId, u.id) ? 'friend' : pending ? (pending.from_user_id === userId ? 'outgoing' : 'incoming') : 'none',
          pet: row ? { ...petSummary(db, row), characterName: localizeCharacter(row.character_id, locale).name } : null,
        };
      }),
    });
  }));

  r.get('/social/users/:id', requireAuth, ah((req, res) => {
    const viewerId = req.userId!;
    const targetId = parseParam(req.params.id, 'user id');
    res.json({ profile: publicProfile(targetId, viewerId) });
  }));

  r.post('/social/requests', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const body = parseBody(z.object({ toUserId: z.string().min(1).max(60) }), req.body);
    if (body.toUserId === userId) throw new HttpError(400, 'You cannot add yourself.', 'validation');
    const target = db.prepare('SELECT u.id, u.display_name, p.discoverable FROM users u JOIN user_profiles p ON p.user_id = u.id WHERE u.id = ? AND u.disabled = 0').get(body.toUserId) as
      | { id: string; display_name: string; discoverable: number }
      | undefined;
    if (!target) throw new HttpError(404, 'Player not found.', 'not_found');
    if (!target.discoverable) throw new HttpError(403, 'This player has turned off friend requests.', 'private');
    if (areFriends(db, userId, body.toUserId)) throw new HttpError(409, 'You are already friends.', 'already_friends');
    if (pendingBetween(db, userId, body.toUserId)) throw new HttpError(409, 'There is already a pending friend request.', 'pending');
    const existingCount = (db.prepare("SELECT COUNT(*) AS c FROM friend_requests WHERE from_user_id = ? AND status = 'pending'").get(userId) as { c: number }).c;
    if (existingCount >= 20) throw new HttpError(429, 'You have too many pending friend requests.', 'limit');
    const id = uid();
    const now = Date.now();
    db.prepare("INSERT INTO friend_requests (id, from_user_id, to_user_id, status, created_at) VALUES (?, ?, ?, 'pending', ?)").run(id, userId, body.toUserId, now);
    const me = db.prepare('SELECT display_name FROM users WHERE id = ?').get(userId) as { display_name: string };
    notify(db, body.toUserId, 'friend', 'New friend request', `${me.display_name} would like to be friends!`, { requestId: id, userId }, { key: 'friendRequest.title', bodyKey: 'friendRequest.body', params: { name: me.display_name } });
    trackAnalytics(db, userId, 'friend_request_sent', {});
    res.status(201).json({ ok: true, requestId: id });
  }));

  r.post('/social/requests/:id/respond', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const requestId = parseParam(req.params.id, 'request id');
    const body = parseBody(z.object({ accept: z.boolean() }), req.body);
    const result = tx(db, () => {
      const request = db.prepare('SELECT id, from_user_id, to_user_id, status FROM friend_requests WHERE id = ?').get(requestId) as
        | { id: string; from_user_id: string; to_user_id: string; status: string }
        | undefined;
      if (!request || request.to_user_id !== userId) throw new HttpError(404, 'Friend request not found.', 'not_found');
      if (request.status !== 'pending') throw new HttpError(409, 'This request was already answered.', 'already_answered');
      const now = Date.now();
      db.prepare('UPDATE friend_requests SET status = ?, responded_at = ? WHERE id = ?').run(body.accept ? 'accepted' : 'declined', now, requestId);
      if (body.accept) {
        db.prepare('INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)').run(request.from_user_id, userId, now);
        db.prepare('INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)').run(userId, request.from_user_id, now);
        const me = db.prepare('SELECT display_name FROM users WHERE id = ?').get(userId) as { display_name: string };
        notify(db, request.from_user_id, 'friend', 'Friend request accepted', `${me.display_name} accepted your friend request!`, { userId }, { key: 'friendAccepted.title', bodyKey: 'friendAccepted.body', params: { name: me.display_name } });
      }
      return { ok: true, accepted: body.accept };
    });
    res.json(result);
  }));

  r.delete('/social/friends/:id', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const friendId = parseParam(req.params.id, 'user id');
    db.prepare('DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)').run(userId, friendId, friendId, userId);
    res.json({ ok: true });
  }));

  // ── Visiting a friend's habitat ───────────────────────────────────
  r.post('/social/visit/:id', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const hostId = parseParam(req.params.id, 'user id');
    if (hostId === userId) throw new HttpError(400, 'This is your own home! Visit a friend instead.', 'validation');
    if (!areFriends(db, userId, hostId)) throw new HttpError(403, 'You can only visit friends. Send a friend request first.', 'not_friends');
    const ctx = contextFor(db, userId, env);
    const result = tx(db, () => {
      const hostRow = firstPetRow(db, hostId);
      if (!hostRow) throw new HttpError(404, 'Your friend has not adopted a pet yet.', 'no_host_pet');
      const visitorRow = firstPetRow(db, userId);
      if (!visitorRow) throw new HttpError(400, 'Adopt a companion first so you can visit together.', 'no_pet');
      const last = db.prepare('SELECT created_at FROM pet_visits WHERE visitor_user_id = ? AND host_user_id = ? ORDER BY created_at DESC LIMIT 1').get(userId, hostId) as
        | { created_at: number }
        | undefined;
      if (last && ctx.now - last.created_at < 5 * 60_000) {
        throw new HttpError(429, 'You just visited! Give your friend a little time to tidy up.', 'cooldown');
      }

      const visitorChar = getCharacter(visitorRow.character_id);
      const hostChar = localizeCharacter(hostRow.character_id, locale);
      const beforeVisitor = rowToPet(visitorRow);
      const visitor = simulate(beforeVisitor, ctx);
      const host = simulate(rowToPet(hostRow), ctx);
      if (visitor.stage === 'egg' || visitor.sleeping) throw new HttpError(400, `${visitor.name} cannot visit right now.`, 'unavailable');

      const happy = 7 * socialHappinessMult(visitorChar, 'visit');
      visitor.stats.happiness = Math.min(100, visitor.stats.happiness + happy);
      visitor.stats.friendship = Math.min(100, visitor.stats.friendship + 2 * visitorChar.modifiers.friendshipGain);
      visitor.affinity.social = Math.round((visitor.affinity.social + 2.5) * 10) / 10;
      visitor.experience += 6;
      visitor.level = levelFromXp(visitor.experience);
      visitor.careScore = Math.min(100, visitor.careScore + 0.5);
      host.stats.happiness = Math.min(100, host.stats.happiness + 5);
      host.stats.friendship = Math.min(100, host.stats.friendship + 1);

      db.prepare('INSERT INTO pet_visits (visitor_user_id, host_user_id, host_pet_id, created_at) VALUES (?, ?, ?, ?)').run(userId, hostId, host.id, ctx.now);
      logActivity(db, { petId: visitor.id, userId, dateKey: ctx.dateKey, kind: 'visit', text: `Visited ${host.name}'s home`, i18n: { key: 'visit', params: { host: host.name } }, xp: 6, at: ctx.now });
      logActivity(db, { petId: host.id, userId: hostId, dateKey: ctx.dateKey, kind: 'visit', text: `${visitor.name} came to visit`, i18n: { key: 'visitedBy', params: { visitor: visitor.name } }, at: ctx.now });
      trackQuest(db, userId, ctx.dateKey, ['visit']);
      const unlocked = evaluateAchievements(db, userId, visitor, ctx, locale);
      savePet(db, visitor, userId);
      savePet(db, host, hostId);
      const hostOwner = db.prepare('SELECT display_name FROM users WHERE id = ?').get(hostId) as { display_name: string };
      const visitorOwner = db.prepare('SELECT display_name FROM users WHERE id = ?').get(userId) as { display_name: string };
      notify(db, hostId, 'social', `${visitor.name} visited!`, `${visitorOwner.display_name}'s companion stopped by ${host.name}'s room.`, { petId: host.id }, { key: 'visit.title', bodyKey: 'visit.body', params: { visitor: visitor.name, owner: visitorOwner.display_name, host: host.name, characterId: hostRow.character_id } });
      const habitatRow = db.prepare('SELECT wallpaper, flooring, placed_json FROM habitats WHERE pet_id = ?').get(host.id) as
        | { wallpaper: string; flooring: string; placed_json: string }
        | undefined;
      trackAnalytics(db, userId, 'pet_visit', {});
      return {
        ok: true,
        message: `${visitor.name} had a lovely visit with ${host.name} (${hostOwner.display_name}'s ${hostChar.species})! +${Math.round(happy)} happiness, +6 XP.`,
        host: {
          ownerName: hostOwner.display_name,
          pet: { ...petSummary(db, { ...hostRow, stats_json: JSON.stringify(host.stats), stage: host.stage, branch: host.branch, level: host.level }), equipped: [] },
          habitat: habitatRow ? { wallpaper: habitatRow.wallpaper, flooring: habitatRow.flooring, placed: JSON.parse(habitatRow.placed_json || '[]') } : null,
          equipped: (db.prepare('SELECT item_id FROM equipment WHERE pet_id = ?').all(host.id) as { item_id: string }[]).map((e) => e.item_id),
        },
        pet: clientPet(db, userId, visitor),
        wallet: getWallet(db, userId),
        unlocked,
        quests: undefined,
      };
    });
    res.json(result);
  }));

  // ── Gifts ─────────────────────────────────────────────────────────
  r.post('/social/gifts', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const body = parseBody(
      z.object({
        toUserId: z.string().min(1).max(60),
        itemId: z.string().min(1).max(40),
        quantity: z.number().int().min(1).max(5).optional(),
        message: z.string().max(140).optional(),
      }),
      req.body,
    );
    if (!areFriends(db, userId, body.toUserId)) throw new HttpError(403, 'You can only send gifts to friends.', 'not_friends');
    const rawFood = getFood(body.itemId);
    if (!rawFood) throw new HttpError(400, 'You can only gift food items.', 'invalid_item');
    const food = localizeFood(rawFood, locale);
    const qty = body.quantity || 1;
    const ctx = contextFor(db, userId, env);
    const result = tx(db, () => {
      const fromPet = firstPetRow(db, userId);
      if (!consumeItem(db, userId, 'food', food.id, qty)) throw new HttpError(400, `You do not have ${qty}× ${localizeFood(rawFood, locale).name} to give.`, 'not_owned');
      const id = uid();
      db.prepare('INSERT INTO gifts (id, from_user_id, to_user_id, kind, item_id, quantity, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        id, userId, body.toUserId, 'food', food.id, qty, cleanText(body.message || '', 140), 'sent', ctx.now,
      );
      const me = db.prepare('SELECT display_name FROM users WHERE id = ?').get(userId) as { display_name: string };
      notify(db, body.toUserId, 'gift', 'You received a gift!', `${me.display_name} sent you ${qty}× ${food.name}.`, { giftId: id }, { key: 'gift.title', bodyKey: 'gift.body', params: { name: me.display_name, qty, foodId: food.id } });
      if (fromPet) {
        logActivity(db, { petId: fromPet.id, userId, dateKey: ctx.dateKey, kind: 'gift', text: `Sent ${qty}× ${food.name} as a gift`, i18n: { key: 'giftSent', params: { qty, foodId: food.id } }, at: ctx.now });
      }
      trackQuest(db, userId, ctx.dateKey, ['gift']);
      trackAnalytics(db, userId, 'gift_sent', { foodId: food.id });
      return { ok: true, giftId: id, inventory: inventoryRows(db, userId), wallet: getWallet(db, userId) };
    });
    res.status(201).json(result);
  }));

  r.post('/social/gifts/:id/claim', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const giftId = parseParam(req.params.id, 'gift id');
    const ctx = contextFor(db, userId, env);
    const result = tx(db, () => {
      const gift = db.prepare('SELECT id, from_user_id, to_user_id, kind, item_id, quantity, status FROM gifts WHERE id = ?').get(giftId) as
        | { id: string; from_user_id: string; to_user_id: string; kind: string; item_id: string; quantity: number; status: string }
        | undefined;
      if (!gift || gift.to_user_id !== userId) throw new HttpError(404, 'Gift not found.', 'not_found');
      if (gift.status !== 'sent') throw new HttpError(409, 'This gift was already claimed.', 'already_claimed');
      const rawGiftFood = getFood(gift.item_id);
      if (!rawGiftFood) throw new HttpError(400, 'Unknown gift.', 'invalid_item');
      const food = localizeFood(rawGiftFood, locale);
      db.prepare("UPDATE gifts SET status = 'claimed', claimed_at = ? WHERE id = ?").run(ctx.now, gift.id);
      addItem(db, userId, 'food', food.id, gift.quantity);
      let petOut = null;
      const petRow = firstPetRow(db, userId);
      if (petRow) {
        const pet = simulate(rowToPet(petRow), ctx);
        pet.experience += 4;
        pet.level = levelFromXp(pet.experience);
        pet.stats.happiness = Math.min(100, pet.stats.happiness + 4);
        pet.affinity.social = Math.round((pet.affinity.social + 1) * 10) / 10;
        savePet(db, pet, userId);
        petOut = { id: pet.id, name: pet.name, mood: petSummary(db, { ...petRow, stats_json: JSON.stringify(pet.stats), level: pet.level }).mood };
        const fromName = db.prepare('SELECT display_name FROM users WHERE id = ?').get(gift.from_user_id) as { display_name: string } | undefined;
        logActivity(db, {
          petId: pet.id,
          userId,
          dateKey: ctx.dateKey,
          kind: 'gift',
          text: `Opened a gift of ${food.name} from ${fromName?.display_name || 'a friend'}`,
          i18n: { key: 'giftOpened', params: { foodId: food.id, ...(fromName?.display_name ? { from: fromName.display_name } : {}) } },
          at: ctx.now,
        });
      }
      return { ok: true, message: `You opened the gift: ${gift.quantity}× ${food.name}!`, inventory: inventoryRows(db, userId), pet: petOut };
    });
    res.json(result);
  }));

  // ── Postcards (generated pet "photos") and reactions ──────────────
  r.post('/social/posts', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = requestLocale(req);
    const body = parseBody(z.object({ caption: z.string().max(140).optional() }), req.body);
    const petRow = firstPetRow(db, userId);
    if (!petRow) throw new HttpError(400, 'Adopt a companion before sharing a postcard.', 'no_pet');
    const pet = rowToPet(petRow);
    const character = localizeCharacter(pet.characterId, locale);
    const caption = cleanText(body.caption || '', 140);
    const text = caption || activityText(locale, 'postcard', { name: pet.name, species: character.species, level: pet.level });
    const id = uid();
    db.prepare('INSERT INTO feed_posts (id, user_id, pet_id, kind, text, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, userId, petRow.id, 'postcard', text, Date.now());
    res.status(201).json({ ok: true, post: { id, text, kind: 'postcard', createdAt: Date.now(), petId: petRow.id } });
  }));

  r.post('/social/reactions', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const body = parseBody(z.object({ toUserId: z.string().min(1).max(60), reaction: z.enum(['wave', 'heart', 'star', 'party']) }), req.body);
    if (!areFriends(db, userId, body.toUserId)) throw new HttpError(403, 'You can only send reactions to friends.', 'not_friends');
    const me = db.prepare('SELECT display_name FROM users WHERE id = ?').get(userId) as { display_name: string };
    const label = reactionLabel('en', body.reaction);
    notify(db, body.toUserId, 'social', `${me.display_name} sent a reaction`, `${me.display_name} sent you ${label}.`, { reaction: body.reaction, from: userId }, { key: 'reaction.title', bodyKey: 'reaction.body', params: { name: me.display_name, reactionKey: body.reaction } });
    const petRow = firstPetRow(db, userId);
    if (petRow) {
      const pet = rowToPet(petRow);
      pet.stats.happiness = Math.min(100, pet.stats.happiness + 2);
      savePet(db, pet, userId);
    }
    res.json({ ok: true });
  }));

  r.post('/social/reports', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const body = parseBody(
      z.object({
        targetType: z.enum(['user', 'post', 'pet', 'message']),
        targetUserId: z.string().max(60).optional(),
        targetId: z.string().max(80).optional(),
        reason: z.string().trim().min(3).max(300),
      }),
      req.body,
    );
    const id = uid();
    db.prepare('INSERT INTO reports (id, reporter_user_id, target_user_id, target_type, target_id, reason, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      id, userId, body.targetUserId || null, body.targetType, body.targetId || null, cleanText(body.reason, 300), 'open', Date.now(),
    );
    res.status(201).json({ ok: true, message: 'Thank you. Our moderators will review this report.' });
  }));

  void itemCount;
  void getItem;
  return r;
}
