import { Router } from 'express';
import { z } from 'zod';
import {
  ACHIEVEMENTS,
  CHARACTERS,
  DAILY_QUESTS,
  FOODS,
  GAMES,
  ITEMS,
  SEASONAL_EVENTS,
  localizeCharacter,
  localizeEventData,
  localizeFood,
  localizeGame,
  localizeItemData,
  localizeQuest,
} from '@pawbit/engine';
import type { DB } from '../db';
import {
  allAchievementDefs,
  entitlementsFor,
  getAdminSetting,
  setAdminSetting,
  tierFor,
} from '../domain';
import { HttpError, ah, requireAdmin } from '../http';
import { requestLocale, tText, type Locale } from '../i18n';
import { cleanText, parseBody, parseParam } from '../validate';
import type { RouteCtx } from './auth';

function audit(db: DB, adminId: string, action: string, target: string, meta: Record<string, unknown> = {}): void {
  db.prepare('INSERT INTO admin_audit_log (admin_user_id, action, target, meta_json, created_at) VALUES (?, ?, ?, ?, ?)').run(
    adminId, action, target, JSON.stringify(meta), Date.now(),
  );
}

const SETTING_DEFS: Record<string, { label: string; type: 'number' | 'boolean' | 'string'; min?: number; max?: number }> = {
  growth_speed: { label: 'Growth speed multiplier', type: 'number', min: 0.1, max: 1000 },
  ai_enabled: { label: 'AI provider calls enabled', type: 'boolean' },
  ai_model: { label: 'AI model name', type: 'string' },
  ai_base_url: { label: 'AI API base URL (OpenAI-compatible)', type: 'string' },
  ai_limit_free: { label: 'Free daily AI chat limit', type: 'number', min: 1, max: 1000 },
  ai_limit_premium: { label: 'Premium daily AI chat limit', type: 'number', min: 1, max: 5000 },
};

export function adminRouter({ db, env }: RouteCtx): Router {
  const r = Router();
  r.use(requireAdmin);

  r.get('/overview', ah((_req, res) => {
    const now = Date.now();
    const count = (sql: string, ...params: (string | number)[]) => (db.prepare(sql).get(...params) as { c: number }).c;
    const topGames = db.prepare('SELECT game_id, COUNT(*) AS plays, MAX(score) AS best, AVG(score) AS avg FROM game_scores GROUP BY game_id ORDER BY plays DESC').all() as {
      game_id: string;
      plays: number;
      best: number;
      avg: number;
    }[];
    const registrations = db
      .prepare("SELECT substr(created_at / 1000, 1, 10) AS day, COUNT(*) AS c FROM users WHERE created_at > ? GROUP BY day ORDER BY day")
      .all(now - 14 * 86_400_000) as { day: number; c: number }[];
    const evolutions = db
      .prepare('SELECT to_stage, COUNT(*) AS c FROM pet_evolution_history GROUP BY to_stage')
      .all() as { to_stage: string; c: number }[];
    const analyticsAgg = db
      .prepare('SELECT name, COUNT(*) AS c FROM analytics_events WHERE created_at > ? GROUP BY name ORDER BY c DESC LIMIT 20')
      .all(now - 30 * 86_400_000) as { name: string; c: number }[];
    res.json({
      users: {
        total: count('SELECT COUNT(*) AS c FROM users'),
        verified: count('SELECT COUNT(*) AS c FROM users WHERE email_verified = 1'),
        disabled: count('SELECT COUNT(*) AS c FROM users WHERE disabled = 1'),
        new7d: count('SELECT COUNT(*) AS c FROM users WHERE created_at > ?', now - 7 * 86_400_000),
        active7d: count('SELECT COUNT(DISTINCT user_id) AS c FROM sessions WHERE last_used_at > ?', now - 7 * 86_400_000),
      },
      pets: {
        total: count('SELECT COUNT(*) AS c FROM pets'),
        eggs: count("SELECT COUNT(*) AS c FROM pets WHERE stage = 'egg'"),
        adults: count("SELECT COUNT(*) AS c FROM pets WHERE stage IN ('adult','legendary')"),
        byCharacter: db.prepare('SELECT character_id, COUNT(*) AS c FROM pets GROUP BY character_id ORDER BY c DESC').all(),
      },
      gameplay: {
        gamesPlayed: count('SELECT COUNT(*) AS c FROM game_scores'),
        careActions: count('SELECT COUNT(*) AS c FROM activity_log'),
        topGames,
        evolutions,
        activeSubscriptions: count("SELECT COUNT(*) AS c FROM subscriptions WHERE tier = 'premium' AND status IN ('active','trialing') AND (current_period_end IS NULL OR current_period_end > ?)", now),
        aiChats30d: count("SELECT COUNT(*) AS c FROM analytics_events WHERE name = 'ai_chat' AND created_at > ?", now - 30 * 86_400_000),
        openReports: count("SELECT COUNT(*) AS c FROM reports WHERE status = 'open'"),
      },
      registrations,
      analytics: analyticsAgg,
      server: {
        nodeEnv: env.nodeEnv,
        aiConfigured: !!env.aiApiKey,
        stripeConfigured: !!(env.stripeSecretKey && env.stripePriceId),
        emailMode: env.emailMode,
        growthSpeed: getAdminSetting(db, 'growth_speed', env.growthSpeed),
      },
    });
  }));

  r.get('/users', ah((req, res) => {
    const q = cleanText(String(req.query.q || ''), 60);
    const rows = db
      .prepare(
        `SELECT u.id, u.email, u.display_name, u.role, u.email_verified, u.disabled, u.created_at, u.extra_pet_slots,
                (SELECT COUNT(*) FROM pets p WHERE p.user_id = u.id) AS pet_count,
                (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.revoked_at IS NULL AND s.expires_at > ?) AS sessions
         FROM users u WHERE (? = '' OR u.email LIKE ? OR u.display_name LIKE ?) ORDER BY u.created_at DESC LIMIT 100`,
      )
      .all(Date.now(), q, `%${q}%`, `%${q}%`) as Record<string, unknown>[];
    res.json({
      users: rows.map((u) => ({
        id: u.id,
        email: u.email,
        displayName: u.display_name,
        role: u.role,
        emailVerified: !!u.email_verified,
        disabled: !!u.disabled,
        createdAt: u.created_at,
        extraPetSlots: u.extra_pet_slots,
        petCount: u.pet_count,
        activeSessions: u.sessions,
        tier: tierFor(db, String(u.id)),
      })),
    });
  }));

  r.patch('/users/:id', ah((req, res) => {
    const adminId = req.userId!;
    const targetId = parseParam(req.params.id, 'user id');
    const body = parseBody(z.object({ role: z.enum(['user', 'moderator', 'admin']).optional(), disabled: z.boolean().optional(), tier: z.enum(['free', 'premium']).optional() }), req.body);
    const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(targetId) as { id: string; role: string } | undefined;
    if (!target) throw new HttpError(404, 'User not found.', 'not_found');
    if (targetId === adminId && (body.role === 'user' || body.disabled === true)) throw new HttpError(400, 'You cannot demote or disable your own admin account.', 'validation');
    const now = Date.now();
    if (body.role !== undefined) db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(body.role, now, targetId);
    if (body.disabled !== undefined) {
      db.prepare('UPDATE users SET disabled = ?, updated_at = ? WHERE id = ?').run(body.disabled ? 1 : 0, now, targetId);
      if (body.disabled) db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, targetId);
    }
    if (body.tier !== undefined) {
      db.prepare(
        `INSERT INTO subscriptions (user_id, tier, status, provider, current_period_end, updated_at) VALUES (?, ?, ?, 'admin', ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET tier = excluded.tier, status = excluded.status, provider = 'admin', current_period_end = excluded.current_period_end, updated_at = excluded.updated_at`,
      ).run(targetId, body.tier, body.tier === 'premium' ? 'active' : 'inactive', body.tier === 'premium' ? now + 365 * 86_400_000 : null, now);
      db.prepare('INSERT INTO subscription_events (user_id, type, payload_json, created_at) VALUES (?, ?, ?, ?)').run(targetId, 'admin_tier_change', JSON.stringify({ tier: body.tier, adminId }), now);
    }
    audit(db, adminId, 'user_update', targetId, body);
    res.json({ ok: true, tier: tierFor(db, targetId) });
  }));

  r.get('/catalogue', ah((req, res) => {
    const locale = (req.locale as Locale) || 'en';
    res.json({
      characters: CHARACTERS.map((raw) => { const c = localizeCharacter(raw, locale); return { id: c.id, name: c.name, species: c.species, rarity: c.rarity, difficulty: c.difficulty, ability: c.ability, modifiers: c.modifiers, sleep: c.sleep, preferredFoods: c.preferredFoods, dislikedFoods: c.dislikedFoods }; }),
      foods: FOODS.map((f) => localizeFood(f, locale)),
      items: ITEMS.map((i) => localizeItemData(i, locale)),
      games: GAMES.map((g) => localizeGame(g, locale)),
      quests: DAILY_QUESTS.map((q) => localizeQuest(q, locale)),
      achievements: allAchievementDefs(locale),
      events: SEASONAL_EVENTS.map((e) => localizeEventData(e, locale)),
      counts: { characters: CHARACTERS.length, foods: FOODS.length, items: ITEMS.length, games: GAMES.length, quests: DAILY_QUESTS.length, achievements: ACHIEVEMENTS.length + CHARACTERS.length, events: SEASONAL_EVENTS.length },
    });
  }));

  r.get('/settings', ah((req, res) => {
    const locale: Locale = ((req as unknown as { locale?: Locale }).locale) || requestLocale(req, db);
    const values: Record<string, unknown> = {};
    for (const [key, def] of Object.entries(SETTING_DEFS)) {
      const fallback =
        key === 'growth_speed' ? getAdminSetting(db, 'growth_speed', env.growthSpeed)
        : key === 'ai_enabled' ? getAdminSetting(db, 'ai_enabled', true)
        : key === 'ai_model' ? getAdminSetting(db, 'ai_model', env.aiModel)
        : key === 'ai_base_url' ? getAdminSetting(db, 'ai_base_url', env.aiBaseUrl)
        : key === 'ai_limit_free' ? getAdminSetting(db, 'ai_limit_free', 20)
        : getAdminSetting(db, 'ai_limit_premium', 200);
      values[key] = { ...def, label: tText(locale, def.label), value: fallback };
    }
    res.json({ settings: values, note: 'AI provider API keys and Stripe secrets are read only from server environment variables.' });
  }));

  r.patch('/settings', ah((req, res) => {
    const adminId = req.userId!;
    const locale = ((req.locale as Locale) || requestLocale(req, db));
    const raw = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const changed: Record<string, unknown> = {};
    for (const [key, def] of Object.entries(SETTING_DEFS)) {
      if (!(key in raw)) continue;
      const value = raw[key];
      if (def.type === 'number') {
        const n = Number(value);
        if (!Number.isFinite(n) || n < (def.min ?? -Infinity) || n > (def.max ?? Infinity)) throw new HttpError(400, `${tText(locale, def.label)} must be between ${def.min} and ${def.max}.`, 'validation');
        setAdminSetting(db, key, n);
        changed[key] = n;
      } else if (def.type === 'boolean') {
        setAdminSetting(db, key, !!value);
        changed[key] = !!value;
      } else {
        const s = String(value ?? '').trim();
        if (key === 'ai_base_url' && !/^https?:\/\//.test(s)) throw new HttpError(400, 'AI base URL must start with http:// or https://', 'validation');
        if (s.length > 200) throw new HttpError(400, 'Value is too long.', 'validation');
        setAdminSetting(db, key, s);
        changed[key] = s;
      }
    }
    audit(db, adminId, 'settings_update', 'admin_settings', changed);
    res.json({ ok: true, changed });
  }));

  r.get('/reports', ah((_req, res) => {
    const rows = db
      .prepare(
        `SELECT r.id, r.reporter_user_id, r.target_user_id, r.target_type, r.target_id, r.reason, r.status, r.created_at,
                ru.display_name AS reporter_name, tu.display_name AS target_name
         FROM reports r
         LEFT JOIN users ru ON ru.id = r.reporter_user_id
         LEFT JOIN users tu ON tu.id = r.target_user_id
         ORDER BY r.created_at DESC LIMIT 100`,
      )
      .all() as Record<string, unknown>[];
    res.json({
      reports: rows.map((x) => ({
        id: x.id,
        reporterUserId: x.reporter_user_id,
        reporterName: x.reporter_name || null,
        targetUserId: x.target_user_id,
        targetName: x.target_name || null,
        targetType: x.target_type,
        targetId: x.target_id,
        reason: x.reason,
        status: x.status,
        createdAt: x.created_at,
      })),
    });
  }));

  r.patch('/reports/:id', ah((req, res) => {
    const adminId = req.userId!;
    const id = parseParam(req.params.id, 'report id');
    const body = parseBody(z.object({ status: z.enum(['open', 'resolved', 'dismissed']) }), req.body);
    const row = db.prepare('SELECT id FROM reports WHERE id = ?').get(id);
    if (!row) throw new HttpError(404, 'Report not found.', 'not_found');
    db.prepare('UPDATE reports SET status = ? WHERE id = ?').run(body.status, id);
    audit(db, adminId, 'report_update', id, body);
    res.json({ ok: true });
  }));

  r.get('/audit', ah((_req, res) => {
    const rows = db.prepare('SELECT id, admin_user_id, action, target, meta_json, created_at FROM admin_audit_log ORDER BY created_at DESC LIMIT 100').all() as Record<string, unknown>[];
    res.json({
      audit: rows.map((x) => ({ id: x.id, adminUserId: x.admin_user_id, action: x.action, target: x.target, meta: JSON.parse(String(x.meta_json || '{}')), createdAt: x.created_at })),
    });
  }));

  r.get('/subscriptions', ah((_req, res) => {
    const rows = db
      .prepare(
        `SELECT s.user_id, u.email, u.display_name, s.tier, s.status, s.provider, s.current_period_end, s.updated_at
         FROM subscriptions s JOIN users u ON u.id = s.user_id WHERE s.tier != 'free' OR s.provider != 'none' ORDER BY s.updated_at DESC LIMIT 100`,
      )
      .all() as Record<string, unknown>[];
    res.json({
      subscriptions: rows.map((s) => ({
        userId: s.user_id,
        email: s.email,
        displayName: s.display_name,
        tier: s.tier,
        status: s.status,
        provider: s.provider,
        currentPeriodEnd: s.current_period_end,
        entitlements: entitlementsFor(db, String(s.user_id)),
        updatedAt: s.updated_at,
      })),
    });
  }));

  r.get('/characters/:id', ah((req, res) => {
    const id = parseParam(req.params.id, 'character id');
    const locale = (req.locale as Locale) || 'en';
    try {
      res.json({ character: localizeCharacter(id, locale) });
    } catch {
      throw new HttpError(404, 'Character not found.', 'not_found');
    }
  }));

  return r;
}
