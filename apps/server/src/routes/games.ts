import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { GAMES, applyGameResult, getGame, getCharacter, levelFromXp, localizeGame, simulate } from '@pawbit/engine';
import { tx, uid } from '../db';
import {
  addCurrency,
  clientPet,
  contextFor,
  evaluateAchievements,
  getPetRow,
  getWallet,
  logActivity,
  notify,
  questsFor,
  recordEvolution,
  rowToPet,
  savePet,
  tickAndSavePet,
  trackAnalytics,
  trackQuest,
} from '../domain';
import { HttpError, ah, requireAuth } from '../http';
import { type Locale } from '../i18n';
import { parseBody, parseParam } from '../validate';
import type { RouteCtx } from './auth';

const REWARDED_GAMES_PER_24H = 40;
const MIN_SESSION_MS = 1500;

export function gamesRouter({ db, env }: RouteCtx): Router {
  const r = Router();

  r.get('/games', (req, res) => {
    const locale = (req.locale as Locale) || 'en';
    res.json({ games: GAMES.map((g) => localizeGame(g, locale)) });
  });

  r.post('/games/sessions', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const body = parseBody(z.object({ petId: z.string().min(1).max(60), gameId: z.string().min(1).max(40) }), req.body);
    const meta = getGame(body.gameId);
    if (!meta) throw new HttpError(404, 'Unknown mini-game.', 'not_found');
    const ctx = contextFor(db, userId, env);
    const result = tx(db, () => {
      const row = getPetRow(db, userId, body.petId);
      const { pet } = tickAndSavePet(db, userId, rowToPet(row), ctx);
      if (pet.stage === 'egg') throw new HttpError(400, `${pet.name} is still an egg and cannot play yet.`, 'egg');
      if (pet.sleeping) throw new HttpError(400, `${pet.name} is sleeping. Wake them first!`, 'sleeping');
      if (pet.stats.energy < 8) throw new HttpError(400, `${pet.name} is too tired to play. A nap will restore energy.`, 'tired');

      const recentCount = (db.prepare('SELECT COUNT(*) AS c FROM game_scores WHERE user_id = ? AND played_at > ?').get(userId, ctx.now - 86_400_000) as { c: number }).c;
      if (recentCount >= REWARDED_GAMES_PER_24H) {
        throw new HttpError(429, 'Your companion has played a lot today! Rewards pause for a little while so everyone can rest.', 'daily_game_limit');
      }
      const last = db.prepare('SELECT created_at FROM game_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(userId) as { created_at: number } | undefined;
      if (last && ctx.now - last.created_at < 1200) throw new HttpError(429, 'One moment — getting the game ready.', 'cooldown');

      const id = uid();
      const expiresAt = ctx.now + 10 * 60_000;
      db.prepare('INSERT INTO game_sessions (id, user_id, pet_id, game_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        id, userId, body.petId, meta.id, ctx.now, expiresAt,
      );
      return { sessionId: id, gameId: meta.id, expiresAt, energyBefore: Math.round(pet.stats.energy) };
    });
    res.status(201).json(result);
  }));

  r.post('/games/sessions/:id/complete', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = (req.locale as Locale) || 'en';
    const sessionId = parseParam(req.params.id, 'session id');
    const body = parseBody(
      z.object({
        score: z.number().finite().min(0),
        durationMs: z.number().finite().min(0).max(3_600_000).optional(),
      }),
      req.body,
    );
    const ctx = contextFor(db, userId, env);
    const metaGuess = db.prepare('SELECT game_id FROM game_sessions WHERE id = ? AND user_id = ?').get(sessionId, userId) as { game_id: string } | undefined;
    if (!metaGuess) throw new HttpError(404, 'Game session not found.', 'not_found');
    const meta = getGame(metaGuess.game_id);
    if (!meta) throw new HttpError(404, 'Unknown mini-game.', 'not_found');
    if (!Number.isInteger(body.score)) throw new HttpError(400, 'Score must be a whole number.', 'validation');
    if (body.score > meta.scoreCap) throw new HttpError(400, 'Score is outside the valid range for this game.', 'invalid_score');

    const result = tx(db, () => {
      const session = db.prepare('SELECT * FROM game_sessions WHERE id = ? AND user_id = ?').get(sessionId, userId) as {
        id: string;
        pet_id: string;
        game_id: string;
        created_at: number;
        expires_at: number;
        consumed_at: number | null;
        status: string;
      };
      if (session.consumed_at) throw new HttpError(409, 'This game session was already completed.', 'already_completed');
      if (session.expires_at < ctx.now) {
        db.prepare('UPDATE game_sessions SET consumed_at = ?, status = ? WHERE id = ?').run(ctx.now, 'expired', sessionId);
        throw new HttpError(410, 'This game session timed out. Start a new game!', 'session_expired');
      }
      if (body.score > 0 && ctx.now - session.created_at < MIN_SESSION_MS) {
        throw new HttpError(400, 'That was too fast! Play the game and try again.', 'too_fast');
      }

      const row = getPetRow(db, userId, session.pet_id);
      const original = rowToPet(row);
      const gemRoll = randomInt(0, 1_000_000) / 1_000_000;
      const outcome = applyGameResult(original, { gameId: meta.id, score: body.score, gemRoll }, ctx, locale);
      const pet = outcome.pet;

      if (!outcome.ok) {
        db.prepare('UPDATE game_sessions SET consumed_at = ?, score = ?, status = ? WHERE id = ?').run(ctx.now, 0, 'rejected', sessionId);
        savePet(db, pet, userId);
        return { ok: false, reason: outcome.reason, message: outcome.message, pet: clientPet(db, userId, pet), wallet: getWallet(db, userId), gameId: meta.id };
      }

      db.prepare('UPDATE game_sessions SET consumed_at = ?, score = ?, status = ? WHERE id = ?').run(ctx.now, body.score, 'completed', sessionId);
      if (outcome.coins > 0) addCurrency(db, userId, 'coins', outcome.coins, 'game_reward', { gameId: meta.id, score: body.score, sessionId });
      if (outcome.gems > 0) addCurrency(db, userId, 'gems', outcome.gems, 'game_bonus', { gameId: meta.id, score: body.score, sessionId });
      db.prepare('INSERT INTO game_scores (user_id, pet_id, game_id, score, coins, xp, played_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        userId, pet.id, meta.id, body.score, outcome.coins + outcome.gems * 0, outcome.xp, ctx.now,
      );
      // Evolution may have happened during the game (XP gain).
      if (pet.stage !== original.stage) {
        recordEvolution(db, userId, pet, { from: original.stage, to: pet.stage, branch: pet.branch }, ctx);
      }
      logActivity(db, {
        petId: pet.id,
        userId,
        dateKey: ctx.dateKey,
        kind: 'game',
        text: `Played ${meta.name} (score ${body.score})`,
        i18n: { key: 'game', params: { gameId: meta.id, score: body.score } },
        xp: outcome.xp,
        coins: outcome.coins,
        at: ctx.now,
      });
      trackQuest(db, userId, ctx.dateKey, ['game', `game:${meta.id}`]);
      const beforeLevel = original.level;
      const unlocked = evaluateAchievements(db, userId, pet, ctx, locale);
      pet.level = levelFromXp(pet.experience);
      savePet(db, pet, userId);
      if (pet.level > beforeLevel) {
        notify(db, userId, 'system', `${pet.name} reached level ${pet.level}!`, 'Keep caring for your companion to unlock new evolutions and rewards.', { petId: pet.id, level: pet.level }, { key: 'level.title', bodyKey: 'level.body', params: { name: pet.name, level: pet.level } });
      }
      const best = db.prepare('SELECT MAX(score) AS best FROM game_scores WHERE user_id = ? AND game_id = ?').get(userId, meta.id) as { best: number };
      trackAnalytics(db, userId, 'game_completed', { gameId: meta.id, score: body.score });
      return {
        ok: true,
        gameId: meta.id,
        gameName: localizeGame(meta, locale).name,
        score: body.score,
        coins: outcome.coins,
        gems: outcome.gems,
        xp: outcome.xp,
        happinessDelta: outcome.happinessDelta,
        message: outcome.message as string,
        evolvedTo: outcome.evolvedTo,
        personalBest: best.best,
        pet: clientPet(db, userId, pet),
        wallet: getWallet(db, userId),
        quests: questsFor(db, userId, ctx.dateKey, locale),
        achievements: unlocked,
      };
    });
    res.json(result);
  }));

  r.get('/games/history', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = (req.locale as Locale) || 'en';
    const rows = db
      .prepare(
        `SELECT g.id, g.game_id, g.score, g.coins, g.xp, g.played_at, p.name AS pet_name, p.character_id
         FROM game_scores g JOIN pets p ON p.id = g.pet_id WHERE g.user_id = ? ORDER BY g.played_at DESC LIMIT 40`,
      )
      .all(userId) as Record<string, unknown>[];
    res.json({
      history: rows.map((x) => ({
        id: x.id,
        gameId: x.game_id,
        gameName: (getGame(String(x.game_id)) && localizeGame(String(x.game_id), locale)?.name) || x.game_id,
        score: x.score,
        coins: x.coins,
        xp: x.xp,
        playedAt: x.played_at,
        petName: x.pet_name,
        characterId: x.character_id,
      })),
    });
  }));

  r.get('/games/highscores', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = (req.locale as Locale) || 'en';
    const rows = db.prepare('SELECT game_id, MAX(score) AS best, COUNT(*) AS plays FROM game_scores WHERE user_id = ? GROUP BY game_id').all(userId) as {
      game_id: string;
      best: number;
      plays: number;
    }[];
    const map = new Map(rows.map((x) => [x.game_id, x]));
    res.json({
      highscores: GAMES.map((g) => ({ gameId: g.id, name: localizeGame(g, locale).name, best: map.get(g.id)?.best ?? null, plays: map.get(g.id)?.plays ?? 0, scoreCap: g.scoreCap })),
    });
  }));

  void simulate;
  void getCharacter;
  void tickAndSavePet;
  return r;
}
