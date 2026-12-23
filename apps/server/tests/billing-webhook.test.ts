import { afterEach, describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { loadEnv } from '../src/env';
import { openDb, type DB } from '../src/db';
import { createApp } from '../src/app';

const WEBHOOK_SECRET = 'whsec_local_test_billing_webhook';
const BASE_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  APP_URL: 'http://127.0.0.1:5173',
  EMAIL_MODE: 'console',
  STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
};
const consent = { acceptTerms: true, acceptPrivacy: true, ageBand: 'adult' };

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  while (closers.length) await closers.pop()!();
});

async function startApp(overrides: Record<string, string> = {}) {
  const tmp = mkdtempSync(join(tmpdir(), 'pawbit-wh-'));
  const env = loadEnv({ ...BASE_ENV, DB_PATH: join(tmp, 'wh.db'), ...overrides });
  const db = openDb(env.dbPath);
  const app = createApp(env, db);
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('no address');
  const base = `http://127.0.0.1:${addr.port}`;
  closers.push(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    try {
      db.close();
    } catch {
      /* ignore */
    }
    rmSync(tmp, { recursive: true, force: true });
  });
  return { base, db };
}

interface Res {
  status: number;
  data: any;
  headers: Headers;
}

async function call(base: string, method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Res> {
  const raw = typeof body === 'string' ? body : body !== undefined ? JSON.stringify(body) : undefined;
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(raw !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: raw,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data, headers: res.headers };
}

async function register(base: string, email: string) {
  const r = await call(base, 'POST', '/api/auth/register', {
    email,
    password: 'correct-horse-battery',
    displayName: 'Billing Tester',
    deviceKind: 'extension',
    ...consent,
  });
  if (r.status !== 201) throw new Error(`register failed: ${r.status} ${JSON.stringify(r.data)}`);
  return { token: r.data.token as string, userId: r.data.user.id as string };
}

function signPayload(payload: string, opts: { timestamp?: number; secret?: string; tamper?: boolean } = {}) {
  const t = opts.timestamp ?? Math.floor(Date.now() / 1000);
  const secret = opts.secret ?? WEBHOOK_SECRET;
  let v1 = createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex');
  if (opts.tamper) v1 = v1.replace(/^./, (c) => (c === '0' ? '1' : '0'));
  return `t=${t},v1=${v1}`;
}

function stripeEvent(id: string, type: string, object: Record<string, unknown>) {
  return JSON.stringify({ id, type, data: { object } });
}

async function getBilling(base: string, token: string) {
  const r = await call(base, 'GET', '/api/billing', undefined, { Authorization: `Bearer ${token}` });
  if (r.status !== 200) throw new Error(`billing failed: ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}

describe('Stripe webhook: Premium upgrade, signature rejection and cancellation', () => {
  it('upgrades the account to Premium after a signed checkout.session.completed event', async () => {
    const { base, db } = await startApp();
    const { token, userId } = await register(base, 'checkout@example.com');

    const before = await getBilling(base, token);
    expect(before.tier).toBe('free');
    expect(before.entitlements.petSlots).toBe(2);
    expect(before.entitlements.voice).toBe(false);
    expect(before.subscription).toMatchObject({ tier: 'free', status: 'inactive', provider: 'none' });

    const periodEndSec = Math.floor(Date.now() / 1000) + 30 * 86_400;
    const payload = stripeEvent('evt_local_checkout_1', 'checkout.session.completed', {
      client_reference_id: userId,
      customer: 'cus_local_test',
      subscription: 'sub_local_test',
      current_period_end: periodEndSec,
    });
    const res = await call(base, 'POST', '/api/billing/webhook', payload, {
      'stripe-signature': signPayload(payload),
    });
    expect(res.status, JSON.stringify(res.data)).toBe(200);
    expect(res.data).toEqual({ received: true });

    const after = await getBilling(base, token);
    expect(after.tier).toBe('premium');
    expect(after.entitlements.petSlots).toBe(6);
    expect(after.entitlements.voice).toBe(true);
    expect(after.subscription).toMatchObject({
      tier: 'premium',
      status: 'active',
      provider: 'stripe',
      currentPeriodEnd: periodEndSec * 1000,
    });

    // A replayed delivery is acknowledged without a second side effect.
    const dup = await call(base, 'POST', '/api/billing/webhook', payload, {
      'stripe-signature': signPayload(payload),
    });
    expect(dup.status).toBe(200);
    expect(dup.data.duplicate).toBe(true);
    const events = db
      .prepare("SELECT COUNT(*) AS c FROM subscription_events WHERE type = 'checkout.session.completed'")
      .get() as { c: number };
    expect(events.c).toBe(1);
  });

  it('rejects unsigned, tampered, wrongly signed and stale webhooks and keeps the account Free', async () => {
    const { base, db } = await startApp();
    const { token, userId } = await register(base, 'reject@example.com');

    const payload = stripeEvent('evt_local_forged_1', 'checkout.session.completed', {
      client_reference_id: userId,
      customer: 'cus_forged',
      subscription: 'sub_forged',
    });

    const unsigned = await call(base, 'POST', '/api/billing/webhook', payload);
    expect(unsigned.status).toBe(400);
    expect(unsigned.data.code).toBe('invalid_signature');

    const tampered = await call(base, 'POST', '/api/billing/webhook', payload, {
      'stripe-signature': signPayload(payload, { tamper: true }),
    });
    expect(tampered.status).toBe(400);
    expect(tampered.data.code).toBe('invalid_signature');

    const wrongSecret = await call(base, 'POST', '/api/billing/webhook', payload, {
      'stripe-signature': signPayload(payload, { secret: 'whsec_wrong_secret' }),
    });
    expect(wrongSecret.status).toBe(400);
    expect(wrongSecret.data.code).toBe('invalid_signature');

    const stale = await call(base, 'POST', '/api/billing/webhook', payload, {
      'stripe-signature': signPayload(payload, { timestamp: Math.floor(Date.now() / 1000) - 600 }),
    });
    expect(stale.status).toBe(400);
    expect(stale.data.code).toBe('invalid_signature');

    // A body changed after signing must fail verification too.
    const bodyChanged = await call(base, 'POST', '/api/billing/webhook', payload.replace(userId, '00000000-0000-0000-0000-000000000000'), {
      'stripe-signature': signPayload(payload),
    });
    expect(bodyChanged.status).toBe(400);
    expect(bodyChanged.data.code).toBe('invalid_signature');

    const after = await getBilling(base, token);
    expect(after.tier).toBe('free');
    expect(after.subscription).toMatchObject({ tier: 'free', status: 'inactive', provider: 'none' });
    const sub = db
      .prepare('SELECT tier, status, provider, provider_customer_id, provider_subscription_id FROM subscriptions WHERE user_id = ?')
      .get(userId) as { tier: string; status: string; provider: string; provider_customer_id: string | null; provider_subscription_id: string | null };
    expect(sub).toMatchObject({ tier: 'free', status: 'inactive', provider: 'none', provider_customer_id: null, provider_subscription_id: null });
    const processed = db.prepare("SELECT COUNT(*) AS c FROM webhook_events WHERE event_id = 'evt_local_forged_1'").get() as { c: number };
    expect(processed.c).toBe(0);
  });

  it('returns the account to Free when a signed customer.subscription.deleted event arrives', async () => {
    const { base, db } = await startApp();
    const { token, userId } = await register(base, 'cancel@example.com');

    const checkout = stripeEvent('evt_local_checkout_2', 'checkout.session.completed', {
      client_reference_id: userId,
      customer: 'cus_local_cancel',
      subscription: 'sub_local_cancel',
    });
    const up = await call(base, 'POST', '/api/billing/webhook', checkout, {
      'stripe-signature': signPayload(checkout),
    });
    expect(up.status).toBe(200);
    expect((await getBilling(base, token)).tier).toBe('premium');

    const canceled = stripeEvent('evt_local_cancel_1', 'customer.subscription.deleted', {
      id: 'sub_local_cancel',
      customer: 'cus_local_cancel',
      status: 'canceled',
    });
    const down = await call(base, 'POST', '/api/billing/webhook', canceled, {
      'stripe-signature': signPayload(canceled),
    });
    expect(down.status, JSON.stringify(down.data)).toBe(200);
    expect(down.data).toEqual({ received: true });

    const after = await getBilling(base, token);
    expect(after.tier).toBe('free');
    expect(after.entitlements.petSlots).toBe(2);
    expect(after.entitlements.voice).toBe(false);
    expect(after.subscription).toMatchObject({ tier: 'free', status: 'canceled', provider: 'stripe' });

    const rows = db
      .prepare("SELECT COUNT(*) AS c FROM subscription_events WHERE type = 'customer.subscription.deleted'")
      .get() as { c: number };
    expect(rows.c).toBe(1);
    const notifications = db
      .prepare("SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND kind = 'system'")
      .get(userId) as { c: number };
    expect(notifications.c).toBeGreaterThanOrEqual(1);
  });
});
