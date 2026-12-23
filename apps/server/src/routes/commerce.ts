import { Router } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import {
  FOODS,
  FOOD_MAP,
  ITEMS,
  ITEM_MAP,
  SEASONAL_EVENTS,
  DAILY_QUESTS,
  getActiveEventIds,
  getActiveEvents,
  getCharacter,
  getFood,
  getItem,
  isEventActive,
  localizeEventData,
  localizeFood,
  localizeItemData,
  localizeQuest,
  isItemAvailable,
  levelFromXp,
  simulate,
} from '@pawbit/engine';
import { tx } from '../db';
import {
  achievementsFor,
  addCurrency,
  addItem,
  contextFor,
  entitlementsFor,
  evaluateAchievements,
  firstPetRow,
  getPetRow,
  getSettings,
  getWallet,
  inventoryRows,
  notify,
  questsFor,
  rowToPet,
  savePet,
  tierFor,
  trackAnalytics,
  trackQuest,
  userTimezone,
} from '../domain';
import { HttpError, ah, requireAuth } from '../http';
import { notifText, type Locale } from '../i18n';
import { cleanText, parseBody, parseParam } from '../validate';
import type { RouteCtx } from './auth';

function publicUserEmail(db: RouteCtx['db'], userId: string): string {
  const row = db.prepare('SELECT email FROM users WHERE id = ?').get(userId) as { email: string } | undefined;
  return row?.email || '';
}

async function stripeRequest(secretKey: string, path: string, params: URLSearchParams): Promise<Record<string, unknown>> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err = (data.error as { message?: string } | undefined)?.message || `Stripe request failed (${res.status})`;
    throw new HttpError(502, err, 'stripe_error');
  }
  return data;
}

export function commerceRouter({ db, env }: RouteCtx): Router {
  const r = Router();

  // ── Catalogue & shop ────────────────────────────────────────────────
  r.get('/shop', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = (req.locale as Locale) || 'en';
    const ctx = contextFor(db, userId, env);
    const activeEvents = getActiveEvents(ctx.dateKey);
    const localeEvents = (list: typeof activeEvents) => list.map((e) => localizeEventData(e, locale));
    const localizedEvents = localeEvents(activeEvents);
    res.json({
      foods: FOODS.map((f) => ({ ...localizeFood(f, locale), available: isItemAvailable(f, ctx.dateKey) })),
      items: ITEMS.map((i) => ({ ...localizeItemData(i, locale), available: isItemAvailable(i, ctx.dateKey) })),
      events: localizedEvents.map((e) => ({ id: e.id, name: e.name, tagline: e.tagline, description: e.description, accent: e.accent, accent2: e.accent2, foodIds: e.foodIds, itemIds: e.itemIds, quest: e.quest })),
      allEvents: SEASONAL_EVENTS.map((raw) => {
        const e = localizeEventData(raw, locale);
        const fmtDate = (d: { month: number; day: number }) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(Date.UTC(2026, d.month - 1, d.day)));
        return { id: e.id, name: e.name, start: fmtDate(e.start), end: fmtDate(e.end), active: activeEvents.some((a) => a.id === e.id) };
      }),
      wallet: getWallet(db, userId),
      dateKey: ctx.dateKey,
    });
  }));

  r.post('/shop/buy', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const body = parseBody(z.object({ itemId: z.string().min(1).max(60), quantity: z.number().int().min(1).max(20).optional() }), req.body);
    const ctx = contextFor(db, userId, env);
    const food = getFood(body.itemId);
    const item = food ? undefined : getItem(body.itemId);
    if (!food && !item) throw new HttpError(404, 'That item is not in the shop.', 'not_found');
    const def = (food || item)!;
    const quantity = body.quantity || 1;
    if (!food && quantity > 1 && !['medicine', 'vitamins'].includes(def.id)) {
      throw new HttpError(400, 'You can only buy one of this item at a time.', 'validation');
    }
    if (food && quantity > 20) throw new HttpError(400, 'Too many at once.', 'validation');
    if (!isItemAvailable(def as { event?: string }, ctx.dateKey)) {
      throw new HttpError(400, 'This item is only available during its seasonal event.', 'event_only');
    }

    const result = tx(db, () => {
      const wallet = getWallet(db, userId);
      const total = def.price * quantity;
      if (wallet[def.currency] < total) throw new HttpError(400, `Not enough ${def.currency}.`, 'insufficient_funds');
      if (def.id === 'pet-slot-token') {
        const user = db.prepare('SELECT extra_pet_slots FROM users WHERE id = ?').get(userId) as { extra_pet_slots: number };
        if (user.extra_pet_slots >= 2) throw new HttpError(400, 'You already bought the maximum number of extra pet slots.', 'limit_reached');
        db.prepare('UPDATE users SET extra_pet_slots = extra_pet_slots + 1, updated_at = ? WHERE id = ?').run(Date.now(), userId);
      } else if (food) {
        addItem(db, userId, 'food', food.id, quantity);
      } else if (item) {
        addItem(db, userId, 'item', item.id, quantity);
      }
      const after = addCurrency(db, userId, def.currency, -total, 'shop_purchase', { itemId: def.id, quantity, name: def.name });
      trackAnalytics(db, userId, 'shop_purchase', { itemId: def.id, category: 'category' in def ? def.category : 'food', currency: def.currency, total });
      return { wallet: after, inventory: inventoryRows(db, userId) };
    });
    res.status(201).json({ ok: true, ...result, itemId: def.id, quantity });
  }));

  r.get('/inventory', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = (req.locale as Locale) || 'en';
    const rows = inventoryRows(db, userId);
    const equippedRows = db
      .prepare('SELECT e.item_id, e.pet_id, p.name AS pet_name FROM equipment e JOIN pets p ON p.id = e.pet_id WHERE p.user_id = ?')
      .all(userId) as { item_id: string; pet_id: string; pet_name: string }[];
    const equippedMap = new Map<string, { petId: string; petName: string }[]>();
    for (const e of equippedRows) {
      const arr = equippedMap.get(e.item_id) || [];
      arr.push({ petId: e.pet_id, petName: e.pet_name });
      equippedMap.set(e.item_id, arr);
    }
    const foods = rows
      .filter((x) => x.kind === 'food')
      .map((x) => ({ ...localizeFood(FOOD_MAP[x.item_id], locale), quantity: x.quantity }))
      .filter((x) => x.id);
    const items = rows
      .filter((x) => x.kind === 'item')
      .map((x) => ({ ...localizeItemData(ITEM_MAP[x.item_id], locale), quantity: x.quantity, equippedBy: equippedMap.get(x.item_id) || [] }))
      .filter((x) => x.id);
    const transactions = db
      .prepare('SELECT id, kind, currency, amount, meta_json, created_at FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 60')
      .all(userId) as { id: number; kind: string; currency: string; amount: number; meta_json: string; created_at: number }[];
    const purchases = db
      .prepare("SELECT id, currency, amount, meta_json, created_at FROM transactions WHERE user_id = ? AND kind = 'shop_purchase' ORDER BY created_at DESC LIMIT 60")
      .all(userId) as { id: number; currency: string; amount: number; meta_json: string; created_at: number }[];
    res.json({
      wallet: getWallet(db, userId),
      foods,
      items,
      transactions: transactions.map((t) => ({ id: t.id, kind: t.kind, currency: t.currency, amount: t.amount, meta: JSON.parse(t.meta_json || '{}'), createdAt: t.created_at })),
      purchases: purchases.map((t) => ({ id: t.id, currency: t.currency, amount: -t.amount, meta: JSON.parse(t.meta_json || '{}'), createdAt: t.created_at })),
    });
  }));

  // ── Quests & achievements ──────────────────────────────────────────
  r.get('/quests', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = (req.locale as Locale) || 'en';
    const ctx = contextFor(db, userId, env);
    const events = getActiveEvents(ctx.dateKey).map((e) => localizeEventData(e, locale));
    const claimedDates = db
      .prepare('SELECT DISTINCT quest_date FROM quest_progress WHERE user_id = ? AND claimed_at IS NOT NULL ORDER BY quest_date DESC LIMIT 60')
      .all(userId) as { quest_date: string }[];
    res.json({
      dateKey: ctx.dateKey,
      quests: questsFor(db, userId, ctx.dateKey, locale),
      claimedDays: claimedDates.map((d) => d.quest_date),
      definitions: DAILY_QUESTS.map((q) => ({ id: q.id, target: q.target })),
      eventQuests: events.map((e) => ({ eventId: e.id, eventName: e.name, ...e.quest, accent: e.accent, accent2: e.accent2 })),
    });
  }));

  r.post('/quests/:id/claim', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const locale = (req.locale as Locale) || 'en';
    const questId = parseParam(req.params.id, 'quest id');
    const def = DAILY_QUESTS.find((q) => q.id === questId);
    if (!def) throw new HttpError(404, 'Unknown quest.', 'not_found');
    const ctx = contextFor(db, userId, env);
    const result = tx(db, () => {
      const row = db.prepare('SELECT progress, claimed_at FROM quest_progress WHERE user_id = ? AND quest_date = ? AND quest_id = ?').get(userId, ctx.dateKey, questId) as
        | { progress: number; claimed_at: number | null }
        | undefined;
      if (!row) throw new HttpError(400, 'This quest has not been completed yet.', 'not_complete');
      if (row.claimed_at) throw new HttpError(409, 'This quest reward was already claimed.', 'already_claimed');
      if (row.progress < def.target) throw new HttpError(400, 'This quest is not complete yet.', 'not_complete');
      db.prepare('UPDATE quest_progress SET claimed_at = ? WHERE user_id = ? AND quest_date = ? AND quest_id = ?').run(ctx.now, userId, ctx.dateKey, questId);
      const wallet = addCurrency(db, userId, 'coins', def.coins, 'quest_reward', { questId, dateKey: ctx.dateKey });
      let pet = null;
      const petRow = firstPetRow(db, userId);
      if (petRow) {
        const p = simulate(rowToPet(petRow), ctx);
        p.experience += def.xp;
        p.level = levelFromXp(p.experience);
        savePet(db, p, userId);
        pet = { id: p.id, level: p.level, experience: p.experience };
        evaluateAchievements(db, userId, p, ctx, locale);
        savePet(db, p, userId);
      }
      trackAnalytics(db, userId, 'quest_claimed', { questId });
      return { ok: true, wallet, quests: questsFor(db, userId, ctx.dateKey, locale), pet, claimed: { id: def.id, name: localizeQuest(def, locale).name, coins: def.coins, xp: def.xp } };
    });
    res.json(result);
  }));

  r.get('/achievements', requireAuth, ah((req, res) => {
    const userId = req.userId!;
    const achievements = achievementsFor(db, userId, (req.locale as Locale) || 'en');
    res.json({
      achievements,
      unlocked: achievements.filter((a) => a.unlockedAt !== null).length,
      total: achievements.length,
    });
  }));

  // ── Membership & billing ───────────────────────────────────────────
  r.get('/billing', requireAuth, ah((req, res) => {
    const locale = ((req as unknown as { locale?: Locale }).locale) || 'en';
    const bt = (key: string) => notifText(locale, key);
    const userId = req.userId!;
    const sub = db.prepare('SELECT tier, status, provider, provider_customer_id, current_period_end, updated_at FROM subscriptions WHERE user_id = ?').get(userId) as Record<string, unknown> | undefined;
    res.json({
      tier: tierFor(db, userId),
      entitlements: entitlementsFor(db, userId),
      subscription: sub
        ? { tier: sub.tier, status: sub.status, provider: sub.provider, currentPeriodEnd: sub.current_period_end, updatedAt: sub.updated_at }
        : null,
      stripeConfigured: !!(env.stripeSecretKey && env.stripePriceId),
      // The billing portal needs the Stripe API key and a saved Stripe customer id.
      portalAvailable: !!(env.stripeSecretKey && sub?.provider_customer_id),
      devBilling: env.devBilling,
      plans: {
        free: { name: bt('bill.free.name'), price: '0', features: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7'].map((k) => bt(`bill.free.${k}`)) },
        premium: { name: bt('bill.premium.name'), price: bt('bill.premium.price'), billingNote: bt('bill.premium.note'), features: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'].map((k) => bt(`bill.premium.${k}`)) },
      },
    });
  }));

  r.post('/billing/checkout', requireAuth, ah(async (req, res) => {
    const userId = req.userId!;
    if (!env.stripeSecretKey || !env.stripePriceId) {
      throw new HttpError(503, 'Payments are not configured on this server. Add STRIPE_SECRET_KEY and STRIPE_PRICE_ID to enable Premium checkout.', 'stripe_not_configured');
    }
    const sub = db.prepare('SELECT provider_customer_id FROM subscriptions WHERE user_id = ?').get(userId) as { provider_customer_id: string | null } | undefined;
    const params = new URLSearchParams();
    params.set('mode', 'subscription');
    params.set('line_items[0][price]', env.stripePriceId);
    params.set('line_items[0][quantity]', '1');
    params.set('success_url', `${env.appUrl}/membership?checkout=success`);
    params.set('cancel_url', `${env.appUrl}/membership?checkout=cancelled`);
    params.set('client_reference_id', userId);
    if (sub?.provider_customer_id) params.set('customer', sub.provider_customer_id);
    else params.set('customer_email', publicUserEmail(db, userId));
    const session = await stripeRequest(env.stripeSecretKey, 'checkout/sessions', params);
    res.json({ url: session.url });
  }));

  r.post('/billing/portal', requireAuth, ah(async (req, res) => {
    const userId = req.userId!;
    if (!env.stripeSecretKey) throw new HttpError(503, 'Payments are not configured on this server.', 'stripe_not_configured');
    const sub = db.prepare('SELECT provider_customer_id FROM subscriptions WHERE user_id = ?').get(userId) as { provider_customer_id: string | null } | undefined;
    if (!sub?.provider_customer_id) throw new HttpError(400, 'No billing profile found yet. Subscribe first.', 'no_customer');
    const params = new URLSearchParams();
    params.set('customer', sub.provider_customer_id);
    params.set('return_url', `${env.appUrl}/membership`);
    const session = await stripeRequest(env.stripeSecretKey, 'billing_portal/sessions', params);
    res.json({ url: session.url });
  }));

  /** Stripe webhook. Body must be the raw JSON string for signature verification. */
  r.post('/billing/webhook', ah(async (req, res) => {
    const secret = env.stripeWebhookSecret;
    if (!secret) throw new HttpError(503, 'Stripe webhook secret is not configured.', 'stripe_not_configured');
    const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;
    if (!rawBody) throw new HttpError(400, 'Missing raw request body.', 'validation');
    const header = String(req.headers['stripe-signature'] || '');
    const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
    const timestamp = Number(parts.t);
    if (!parts.t || !parts.v1 || !Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) {
      throw new HttpError(400, 'Invalid webhook signature timestamp.', 'invalid_signature');
    }
    const expected = createHmac('sha256', secret).update(`${parts.t}.${rawBody.toString('utf8')}`).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(parts.v1, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(400, 'Invalid webhook signature.', 'invalid_signature');

    let event: { id?: string; type?: string; data?: { object?: Record<string, unknown> } };
    try {
      event = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new HttpError(400, 'Invalid JSON.', 'validation');
    }
    const now = Date.now();
    const eventId = typeof event.id === 'string' ? event.id.trim().slice(0, 200) : '';
    if (eventId) {
      const seen = db.prepare('INSERT OR IGNORE INTO webhook_events (provider, event_id, created_at) VALUES (?, ?, ?)').run('stripe', eventId, now);
      if (Number(seen.changes) === 0) {
        // Replayed or duplicate delivery: acknowledge without applying side effects again.
        res.json({ received: true, duplicate: true });
        return;
      }
    }
    const obj = event.data?.object || {};
    db.prepare('INSERT INTO subscription_events (user_id, type, payload_json, created_at) VALUES (?, ?, ?, ?)').run(null, String(event.type || 'unknown'), JSON.stringify(obj).slice(0, 4000), now);

    const setSub = (userId: string, fields: { tier: string; status: string; provider: string; customerId?: string | null; subscriptionId?: string | null; periodEnd?: number | null }) => {
      db.prepare(
        `INSERT INTO subscriptions (user_id, tier, status, provider, provider_customer_id, provider_subscription_id, current_period_end, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET tier = excluded.tier, status = excluded.status, provider = excluded.provider,
           provider_customer_id = COALESCE(excluded.provider_customer_id, subscriptions.provider_customer_id),
           provider_subscription_id = COALESCE(excluded.provider_subscription_id, subscriptions.provider_subscription_id),
           current_period_end = excluded.current_period_end, updated_at = excluded.updated_at`,
      ).run(userId, fields.tier, fields.status, fields.provider, fields.customerId ?? null, fields.subscriptionId ?? null, fields.periodEnd ?? null, now);
    };

    const type = String(event.type || '');
    if (type === 'checkout.session.completed') {
      const userId = String(obj.client_reference_id || '');
      if (userId && db.prepare('SELECT 1 AS x FROM users WHERE id = ?').get(userId)) {
        const periodEnd = typeof obj.current_period_end === 'number' ? (obj.current_period_end as number) * 1000 : now + 31 * 86_400_000;
        setSub(userId, { tier: 'premium', status: 'active', provider: 'stripe', customerId: String(obj.customer || '') || null, subscriptionId: String(obj.subscription || '') || null, periodEnd });
        notify(db, userId, 'system', 'Welcome to PAWBIT Premium!', 'Your membership is active. Enjoy more pets, deeper memory and exclusive items.', {}, { key: 'premiumWelcome.title', bodyKey: 'premiumWelcome.body' });
      }
    } else if (type === 'customer.subscription.updated' || type === 'customer.subscription.deleted') {
      const customerId = String(obj.customer || '');
      const subId = String(obj.id || '');
      const row = db.prepare('SELECT user_id FROM subscriptions WHERE provider_subscription_id = ? OR provider_customer_id = ?').get(subId, customerId) as { user_id: string } | undefined;
      if (row) {
        const stripeStatus = type === 'customer.subscription.deleted' ? 'canceled' : String(obj.status || 'inactive');
        const active = ['active', 'trialing'].includes(stripeStatus);
        const periodEndSec = obj.current_period_end;
        setSub(row.user_id, {
          tier: active ? 'premium' : 'free',
          status: stripeStatus,
          provider: 'stripe',
          customerId: customerId || null,
          subscriptionId: subId || null,
          periodEnd: typeof periodEndSec === 'number' ? periodEndSec * 1000 : null,
        });
        if (!active) notify(db, row.user_id, 'system', 'Your Premium membership ended', 'Your account is back on the Free plan. Core pet care always stays available.', {}, { key: 'premiumEnded.title', bodyKey: 'premiumEnded.body' });
      }
    } else if (type === 'invoice.payment_failed') {
      const customerId = String(obj.customer || '');
      const row = db.prepare('SELECT user_id FROM subscriptions WHERE provider_customer_id = ?').get(customerId) as { user_id: string } | undefined;
      if (row) {
        notify(db, row.user_id, 'system', 'Payment issue', 'We could not process your last payment. Please update your payment method. Your pet care is not affected.', {}, { key: 'paymentIssue.title', bodyKey: 'paymentIssue.body' });
      }
    }
    res.json({ received: true });
  }));

  /** Dev-only membership switch for local testing. Disabled in production unless explicitly enabled. */
  r.post('/billing/dev-set-tier', requireAuth, ah((req, res) => {
    if (!env.devBilling) throw new HttpError(403, 'Developer billing switch is disabled.', 'forbidden');
    const userId = req.userId!;
    const body = parseBody(z.object({ tier: z.enum(['free', 'premium']) }), req.body);
    const now = Date.now();
    db.prepare(
      `INSERT INTO subscriptions (user_id, tier, status, provider, current_period_end, updated_at) VALUES (?, ?, ?, 'dev', ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET tier = excluded.tier, status = excluded.status, provider = 'dev', current_period_end = excluded.current_period_end, updated_at = excluded.updated_at`,
    ).run(userId, body.tier, body.tier === 'premium' ? 'active' : 'inactive', body.tier === 'premium' ? now + 30 * 86_400_000 : null, now);
    db.prepare('INSERT INTO subscription_events (user_id, type, payload_json, created_at) VALUES (?, ?, ?, ?)').run(userId, 'dev_tier_change', JSON.stringify({ tier: body.tier }), now);
    res.json({ ok: true, tier: tierFor(db, userId), entitlements: entitlementsFor(db, userId) });
  }));

  void userTimezone;
  void getActiveEventIds;
  void isEventActive;
  void getCharacter;
  void cleanText;
  void getSettings;
  void getPetRow;
  return r;
}
