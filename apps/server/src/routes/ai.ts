import { Router } from 'express';
import { z } from 'zod';
import {
  buildSystemPrompt,
  detectIntent,
  extractMemoryCandidates,
  localPersonaReply,
  moderateInput,
  retrieveMemories,
  sanitizeAiOutput,
  type MemoryRecord,
} from '@pawbit/engine';
import { tx, uid } from '../db';
import {
  activityForDay,
  contextFor,
  entitlementsFor,
  getPetRow,
  getSettings,
  rowToPet,
  savePet,
  tickAndSavePet,
  trackAnalytics,
  userTimezone,
} from '../domain';
import { HttpError, RateLimiter, ah, requireAuth } from '../http';
import { type Locale } from '../i18n';
import { cleanText, parseBody, parseParam } from '../validate';
import { callExternalAi } from '../aiProvider';
import type { RouteCtx } from './auth';
import type { CareContext } from '@pawbit/engine';

interface ConversationRow {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  provider: string | null;
  created_at: number;
}

export function aiRouter({ db, env }: RouteCtx): Router {
  const r = Router();
  const chatLimit = new RateLimiter(db, 'ai:chat', 20, 60_000);

  function usage(dbUserId: string, ctx: CareContext): { used: number; limit: number } {
    const ent = entitlementsFor(db, dbUserId);
    db.prepare('INSERT OR IGNORE INTO chat_usage (user_id, day_key, count) VALUES (?, ?, 0)').run(dbUserId, ctx.dateKey);
    const row = db.prepare('SELECT count FROM chat_usage WHERE user_id = ? AND day_key = ?').get(dbUserId, ctx.dateKey) as { count: number };
    return { used: row.count, limit: ent.aiDailyLimit };
  }

  r.get('/pets/:id/chat', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    getPetRow(db, userId, petId);
    const ctx = contextFor(db, userId, env);
    const rows = db
      .prepare('SELECT id, role, content, provider, created_at FROM pet_conversations WHERE pet_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 60')
      .all(petId, userId) as unknown as ConversationRow[];
    const settings = getSettings(db, userId);
    res.json({
      messages: rows.reverse().map((m) => ({ id: m.id, role: m.role, content: m.content, provider: m.provider, createdAt: m.created_at })),
      usage: usage(userId, ctx),
      aiEnabled: settings.ai_enabled !== 0,
      aiConfigured: !!env.aiApiKey,
    });
  }));

  r.post('/pets/:id/chat', requireAuth, ah(async (req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    const lim = chatLimit.check(userId);
    if (!lim.ok) throw new HttpError(429, 'You are chatting very fast! Take a tiny breath.', 'rate_limited', { retryAfterSec: lim.retryAfterSec });
    const body = parseBody(z.object({ message: z.string().trim().min(1, 'Write a message first.').max(1000, 'Messages can have up to 1000 characters.') }), req.body);

    const settings = getSettings(db, userId);
    if (settings.ai_enabled === 0) {
      throw new HttpError(403, 'AI chat is turned off in your settings. Turn it on to chat with your companion.', 'ai_disabled');
    }

    const ctx = contextFor(db, userId, env);
    const row = getPetRow(db, userId, petId);
    const character = (() => {
      const pet = rowToPet(row);
      return { pet };
    })();
    void character;

    // Moderation happens before any provider call.
    const reqLocale = (req.locale as Locale) || 'en';
    const mod = moderateInput(body.message, reqLocale);
    if (!mod.allowed) {
      if (mod.safeReply) {
        const assistantId = uid();
        const now = ctx.now;
        db.prepare('INSERT INTO pet_conversations (id, pet_id, user_id, role, content, provider, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          uid(), petId, userId, 'user', cleanText(body.message, 1000), null, now,
        );
        db.prepare('INSERT INTO pet_conversations (id, pet_id, user_id, role, content, provider, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          assistantId, petId, userId, 'assistant', mod.safeReply, 'safety', now + 1,
        );
        return res.json({
          reply: mod.safeReply,
          provider: 'safety',
          safety: mod.category,
          aiConfigured: !!env.aiApiKey,
          usage: usage(userId, ctx),
          memories: [],
          messageId: assistantId,
        });
      }
      throw new HttpError(400, 'That message cannot be sent. Please write something friendly.', 'moderation');
    }

    const ent = entitlementsFor(db, userId);
    const currentUsage = usage(userId, ctx);
    if (currentUsage.used >= currentUsage.limit) {
      throw new HttpError(429, `You reached today's chat limit (${currentUsage.limit} messages). It resets tomorrow, or Premium raises the limit.`, 'chat_limit', { usage: currentUsage });
    }

    const { pet } = tickAndSavePet(db, userId, rowToPet(row), ctx);

    if (pet.stage === 'egg') {
      throw new HttpError(400, `${pet.name} is still an egg. Chat becomes available after hatching!`, 'egg');
    }

    const char = (await import('@pawbit/engine')).getCharacter(pet.characterId);
    const allMemories = db.prepare('SELECT id, type, content, importance, created_at FROM pet_memories WHERE pet_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 200').all(petId, userId) as {
      id: string;
      type: MemoryRecord['type'];
      content: string;
      importance: number;
      created_at: number;
    }[];
    const memoriesForPrompt = retrieveMemories(
      allMemories.map((m) => ({ ...m, createdAt: m.created_at })),
      body.message,
      ent.memoryDepth,
      ctx.now,
    );
    const recentActivities = activityForDay(db, petId, ctx.dateKey, reqLocale)
      .slice(-6)
      .reverse()
      .map((a) => `${a.text}.`);
    const history = db
      .prepare('SELECT role, content FROM pet_conversations WHERE pet_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 10')
      .all(petId, userId) as { role: 'user' | 'assistant'; content: string }[];
    const recentHistory = history.reverse().filter((m) => m.role === 'user' || m.role === 'assistant');

    const systemPrompt = buildSystemPrompt({ character: char, pet, memories: memoriesForPrompt, recentActivities });

    let reply = '';
    let provider: 'external' | 'local-persona' = 'local-persona';
    let providerError: string | undefined;
    if (env.aiApiKey) {
      const ai = await callExternalAi(db, env, [
        { role: 'system', content: systemPrompt },
        ...recentHistory.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: body.message },
      ]);
      if ('text' in ai) {
        const safe = sanitizeAiOutput(ai.text);
        if (safe) {
          reply = safe;
          provider = 'external';
        } else {
          providerError = 'empty_response';
        }
      } else {
        providerError = ai.error;
      }
    }
    if (!reply) {
      reply = sanitizeAiOutput(
        localPersonaReply({
          character: char,
          pet,
          message: body.message,
          memories: memoriesForPrompt,
          recentActivities,
          locale: reqLocale,
        }),
      );
      provider = 'local-persona';
    }

    const now = ctx.now;
    const userMessageId = uid();
    const assistantMessageId = uid();
    const newMemories = extractMemoryCandidates(body.message);
    tx(db, () => {
      db.prepare('INSERT INTO pet_conversations (id, pet_id, user_id, role, content, provider, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        userMessageId, petId, userId, 'user', cleanText(body.message, 1000), null, now,
      );
      db.prepare('INSERT INTO pet_conversations (id, pet_id, user_id, role, content, provider, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        assistantMessageId, petId, userId, 'assistant', reply, provider === 'external' ? 'external' : providerError ? `local-fallback` : 'local-persona', now + 1,
      );
      db.prepare('UPDATE chat_usage SET count = count + 1 WHERE user_id = ? AND day_key = ?').run(userId, ctx.dateKey);
      for (const mem of newMemories) {
        const exists = db.prepare('SELECT 1 AS x FROM pet_memories WHERE pet_id = ? AND content = ?').get(petId, mem.content);
        if (!exists) {
          db.prepare('INSERT INTO pet_memories (id, pet_id, user_id, type, content, importance, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
            uid(), petId, userId, mem.type, mem.content, mem.importance, now,
          );
        }
      }
      // Keep long-term memory bounded: keep the newest 200 per pet.
      db.prepare(
        'DELETE FROM pet_memories WHERE pet_id = ? AND id NOT IN (SELECT id FROM pet_memories WHERE pet_id = ? ORDER BY created_at DESC LIMIT 200)',
      ).run(petId, petId);
    });
    trackAnalytics(db, userId, 'ai_chat', { provider, ...(providerError ? { fallback: true } : {}) });
    savePet(db, pet, userId);

    res.json({
      reply,
      provider,
      providerError: providerError && env.nodeEnv !== 'production' ? providerError : undefined,
      aiConfigured: !!env.aiApiKey,
      usage: usage(userId, ctx),
      memoriesUsed: memoriesForPrompt.map((m) => m.content),
      newMemories: newMemories.map((m) => m.content),
      messageId: assistantMessageId,
      intent: detectIntent(body.message),
    });
  }));

  r.get('/pets/:id/memories', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    getPetRow(db, userId, petId);
    const rows = db.prepare('SELECT id, type, content, importance, created_at FROM pet_memories WHERE pet_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 200').all(petId, userId) as {
      id: string;
      type: string;
      content: string;
      importance: number;
      created_at: number;
    }[];
    res.json({ memories: rows.map((m) => ({ id: m.id, type: m.type, content: m.content, importance: m.importance, createdAt: m.created_at })) });
  }));

  r.post('/pets/:id/memories', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    getPetRow(db, userId, petId);
    const body = parseBody(z.object({ content: z.string().trim().min(2).max(160), type: z.enum(['fact', 'preference', 'moment', 'milestone', 'date']).optional() }), req.body);
    const id = uid();
    db.prepare('INSERT INTO pet_memories (id, pet_id, user_id, type, content, importance, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      id, petId, userId, body.type || 'fact', cleanText(body.content, 160), 4, Date.now(),
    );
    res.status(201).json({ ok: true, memory: { id, type: body.type || 'fact', content: cleanText(body.content, 160), importance: 4, createdAt: Date.now() } });
  }));

  r.delete('/pets/:id/memories/:memoryId', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    const memoryId = parseParam(req.params.memoryId, 'memory id');
    getPetRow(db, userId, petId);
    db.prepare('DELETE FROM pet_memories WHERE id = ? AND pet_id = ? AND user_id = ?').run(memoryId, petId, userId);
    res.json({ ok: true });
  }));

  r.delete('/pets/:id/memories', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    getPetRow(db, userId, petId);
    db.prepare('DELETE FROM pet_memories WHERE pet_id = ? AND user_id = ?').run(petId, userId);
    res.json({ ok: true });
  }));

  r.delete('/pets/:id/chat', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const petId = parseParam(req.params.id, 'pet id');
    getPetRow(db, userId, petId);
    db.prepare('DELETE FROM pet_conversations WHERE pet_id = ? AND user_id = ?').run(petId, userId);
    res.json({ ok: true });
  }));

  void userTimezone;
  return r;
}
