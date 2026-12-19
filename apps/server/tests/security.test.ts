import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { createHmac } from 'node:crypto';
import { loadEnv } from '../src/env';
import { openDb, type DB } from '../src/db';
import { createApp } from '../src/app';
import { deliverEmail } from '../src/routes/auth';
import { RateLimiter } from '../src/http';

const BASE_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  APP_URL: 'http://127.0.0.1:5173',
  EMAIL_MODE: 'console',
};

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  while (closers.length) await closers.pop()!();
});

async function startApp(overrides: Record<string, string> = {}) {
  const tmp = mkdtempSync(join(tmpdir(), 'pawbit-sec-'));
  const env = loadEnv({ ...BASE_ENV, DB_PATH: join(tmp, 'sec.db'), ...overrides });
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
  return { base, db, env };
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

const consent = { acceptTerms: true, acceptPrivacy: true, ageBand: 'adult' };
const OWN_EXT = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';
const OTHER_EXT = 'chrome-extension://bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

describe('secure environment defaults', () => {
  it('disables developer switches unless explicitly opted in and blocks them in production', () => {
    const bare = loadEnv({ APP_URL: 'https://app.example' });
    expect(bare.devBilling).toBe(false);
    expect(bare.devLinks).toBe(false);

    const dev = loadEnv({ NODE_ENV: 'development', APP_URL: 'http://127.0.0.1:5173' });
    expect(dev.devBilling).toBe(false);
    expect(dev.devLinks).toBe(false);

    const prodForced = loadEnv({
      NODE_ENV: 'production',
      APP_URL: 'https://app.example',
      PAWBIT_DEV_BILLING: '1',
      PAWBIT_DEV_LINKS: '1',
    });
    expect(prodForced.devBilling).toBe(false);
    expect(prodForced.devLinks).toBe(false);
  });

  it('does not trust dev localhost origins in production and only accepts explicit extension origins', () => {
    const prod = loadEnv({ NODE_ENV: 'production', APP_URL: 'https://app.example' });
    expect(prod.allowedOrigins).toEqual(['https://app.example']);

    const withExt = loadEnv({
      NODE_ENV: 'production',
      APP_URL: 'https://app.example',
      EXTENSION_ORIGINS: `${OWN_EXT},chrome-extension://*,http://evil.example`,
    });
    expect(withExt.allowedOrigins).toContain(OWN_EXT);
    expect(withExt.allowedOrigins).not.toContain('chrome-extension://*');
    expect(withExt.allowedOrigins).not.toContain('http://evil.example');
    expect(withExt.allowedOrigins).not.toContain('http://localhost:5173');
  });
});

describe('extension origin trust (CORS and CSRF)', () => {
  it('only trusts the configured extension origin and keeps web tokens out of the response body', async () => {
    const { base } = await startApp({ EXTENSION_ORIGINS: OWN_EXT, PAWBIT_DEV_LINKS: '1' });

    // Web registration: cookie only, no bearer token in the body.
    const webReg = await call(base, 'POST', '/api/auth/register', { email: 'web@example.com', password: 'correct-horse-battery', ...consent });
    expect(webReg.status).toBe(201);
    expect(webReg.data.token).toBeUndefined();
    expect(webReg.headers.get('set-cookie')).toContain('pawbit_session=');
    expect(webReg.headers.get('set-cookie')).toContain('HttpOnly');

    // Extension registration/login: explicit deviceKind receives the bearer token.
    const extReg = await call(base, 'POST', '/api/auth/register', { email: 'ext@example.com', password: 'correct-horse-battery', deviceKind: 'extension', ...consent });
    expect(extReg.status).toBe(201);
    expect(extReg.data.token).toBeTruthy();

    const webLogin = await call(base, 'POST', '/api/auth/login', { email: 'web@example.com', password: 'correct-horse-battery' });
    expect(webLogin.status).toBe(200);
    expect(webLogin.data.token).toBeUndefined();
    const cookie = (webLogin.headers.get('set-cookie') || '').split(';')[0];
    expect(cookie).toContain('pawbit_session=');
    expect(webLogin.headers.get('set-cookie')).toContain('HttpOnly');
    expect(webLogin.headers.get('set-cookie')).toContain('SameSite=Lax');

    const extLogin = await call(base, 'POST', '/api/auth/login', { email: 'web@example.com', password: 'correct-horse-battery', deviceKind: 'extension' });
    expect(extLogin.status).toBe(200);
    expect(extLogin.data.token).toBeTruthy();

    // CORS: an arbitrary extension origin is not reflected; the configured one is.
    const otherCors = await call(base, 'GET', '/api/health', undefined, { Origin: OTHER_EXT });
    expect(otherCors.headers.get('access-control-allow-origin')).toBeNull();
    const ownCors = await call(base, 'GET', '/api/health', undefined, { Origin: OWN_EXT });
    expect(ownCors.headers.get('access-control-allow-origin')).toBe(OWN_EXT);
    expect(ownCors.headers.get('access-control-allow-credentials')).toBe('true');
    const evilCors = await call(base, 'GET', '/api/health', undefined, { Origin: 'https://evil.example' });
    expect(evilCors.headers.get('access-control-allow-origin')).toBeNull();

    // CSRF: cookie writes from an arbitrary extension origin or web origin are rejected.
    const otherCsrf = await call(base, 'PATCH', '/api/auth/account/profile', { bio: 'x' }, { Cookie: cookie, Origin: OTHER_EXT });
    expect(otherCsrf.status).toBe(401);
    const evilCsrf = await call(base, 'PATCH', '/api/auth/account/profile', { bio: 'x' }, { Cookie: cookie, Origin: 'https://evil.example' });
    expect(evilCsrf.status).toBe(403);
    const ownCsrf = await call(base, 'PATCH', '/api/auth/account/profile', { bio: 'own extension' }, { Cookie: cookie, Origin: OWN_EXT });
    expect(ownCsrf.status).toBe(200);
    expect(ownCsrf.data.profile.bio).toBe('own extension');
  });

  it('accepts no extension origin at all when EXTENSION_ORIGINS is not configured', async () => {
    const { base } = await startApp();
    const cors = await call(base, 'GET', '/api/health', undefined, { Origin: OWN_EXT });
    expect(cors.headers.get('access-control-allow-origin')).toBeNull();
    const reg = await call(base, 'POST', '/api/auth/register', { email: 'u@example.com', password: 'correct-horse-battery', ...consent });
    expect(reg.status).toBe(201);
    const login = await call(base, 'POST', '/api/auth/login', { email: 'u@example.com', password: 'correct-horse-battery' });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    // An untrusted extension origin gets no cookie auth at all, so the write is unauthenticated.
    const csrf = await call(base, 'PATCH', '/api/auth/account/profile', { bio: 'x' }, { Cookie: cookie, Origin: OWN_EXT });
    expect(csrf.status).toBe(401);

    // A browser-attached website cookie must not block extension bearer login from an unpacked extension.
    const extLogin = await call(
      base,
      'POST',
      '/api/auth/login',
      { email: 'u@example.com', password: 'correct-horse-battery', deviceKind: 'extension' },
      { Cookie: cookie, Origin: OTHER_EXT },
    );
    expect(extLogin.status).toBe(200);
    expect(extLogin.data.token).toBeTruthy();
  });
});

describe('ADMIN_EMAIL bootstrap', () => {
  it('promotes the configured email only after the address is verified', async () => {
    const { base, db } = await startApp({ ADMIN_EMAIL: 'Boss@Example.com', PAWBIT_DEV_LINKS: '1' });

    const boss = await call(base, 'POST', '/api/auth/register', { email: 'boss@example.com', password: 'correct-horse-battery', deviceKind: 'extension', ...consent });
    expect(boss.status).toBe(201);
    expect(boss.data.user.role).toBe('user');
    expect(boss.data.user.emailVerified).toBe(false);
    const token = boss.data.token;
    expect((await call(base, 'GET', '/api/admin/overview', undefined, { Authorization: `Bearer ${token}` })).status).toBe(403);

    // Even a manually assigned admin role is rejected until the email is verified.
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(boss.data.user.id);
    expect((await call(base, 'GET', '/api/admin/overview', undefined, { Authorization: `Bearer ${token}` })).status).toBe(403);
    db.prepare("UPDATE users SET role = 'user' WHERE id = ?").run(boss.data.user.id);

    const verifyUrl = boss.data.emailVerification.devVerificationUrl as string;
    const verifyToken = new URL(verifyUrl).searchParams.get('token')!;
    expect((await call(base, 'POST', '/api/auth/verify-email', { token: verifyToken })).status).toBe(200);

    const me = await call(base, 'GET', '/api/auth/me', undefined, { Authorization: `Bearer ${token}` });
    expect(me.data.user.role).toBe('admin');
    expect((await call(base, 'GET', '/api/admin/overview', undefined, { Authorization: `Bearer ${token}` })).status).toBe(200);

    // A different verified account stays a normal user.
    const other = await call(base, 'POST', '/api/auth/register', { email: 'other@example.com', password: 'correct-horse-battery', deviceKind: 'extension', ...consent });
    const otherToken = other.data.token;
    const otherVerify = new URL(other.data.emailVerification.devVerificationUrl as string).searchParams.get('token')!;
    await call(base, 'POST', '/api/auth/verify-email', { token: otherVerify });
    expect((await call(base, 'GET', '/api/auth/me', undefined, { Authorization: `Bearer ${otherToken}` })).data.user.role).toBe('user');
    expect((await call(base, 'GET', '/api/admin/overview', undefined, { Authorization: `Bearer ${otherToken}` })).status).toBe(403);
  });
});

describe('token log redaction and dev links', () => {
  it('never writes e-mail bodies or one-time links to the server log', async () => {
    const env = loadEnv({ ...BASE_ENV, APP_URL: 'http://127.0.0.1:5173' });
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      deliverEmail(env, 'to@example.com', 'Reset', 'Open http://app/reset-password?token=SUPER_SECRET_TOKEN');
      const logged = spy.mock.calls.map((c) => c.join(' ')).join('\n');
      expect(logged).not.toContain('SUPER_SECRET_TOKEN');
      expect(logged).toContain('[redacted]');
    } finally {
      spy.mockRestore();
    }
  });

  it('omits dev links unless PAWBIT_DEV_LINKS=1 and logs no tokens during auth flows', async () => {
    const { base } = await startApp();
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const reg = await call(base, 'POST', '/api/auth/register', { email: 'log@example.com', password: 'correct-horse-battery', ...consent });
      expect(reg.status).toBe(201);
      expect(reg.data.emailVerification.devVerificationUrl).toBeUndefined();
      const forgot = await call(base, 'POST', '/api/auth/forgot-password', { email: 'log@example.com' });
      expect(forgot.status).toBe(200);
      expect(forgot.data.devResetUrl).toBeUndefined();
      const logged = spy.mock.calls.map((c) => c.join(' ')).join('\n');
      expect(logged).not.toMatch(/verify-email\?token=|reset-password\?token=/);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('authentication and request hardening', () => {
  it('rejects weak passwords, malformed JSON, oversized bodies and strips health details', async () => {
    const { base } = await startApp();

    const eightDigits = await call(base, 'POST', '/api/auth/register', { email: 'weak1@example.com', password: '12345678', ...consent });
    expect(eightDigits.status).toBe(400);
    const sequential = await call(base, 'POST', '/api/auth/register', { email: 'weak2@example.com', password: '1234567890', ...consent });
    expect(sequential.status).toBe(400);
    const sameChar = await call(base, 'POST', '/api/auth/register', { email: 'weak3@example.com', password: 'aaaaaaaaaaaa', ...consent });
    expect(sameChar.status).toBe(400);
    const strong = await call(base, 'POST', '/api/auth/register', { email: 'strong@example.com', password: 'correct-horse-battery', ...consent });
    expect(strong.status).toBe(201);

    const malformed = await call(base, 'POST', '/api/auth/login', '{"email":');
    expect(malformed.status).toBe(400);
    expect(malformed.data.code).toBe('validation');

    const oversized = await call(base, 'POST', '/api/auth/login', JSON.stringify({ email: 'a@b.co', password: 'x'.repeat(300_000) }));
    expect(oversized.status).toBe(413);
    expect(oversized.data.code).toBe('payload_too_large');

    const health = await call(base, 'GET', '/api/health');
    expect(health.status).toBe(200);
    expect(health.data.ok).toBe(true);
    expect(health.data.features).toBeUndefined();
    expect(health.data.devBilling).toBeUndefined();
  });

  it('adds Secure cookies and HSTS when APP_URL is HTTPS', async () => {
    const { base } = await startApp({ APP_URL: 'https://app.example' });
    const reg = await call(base, 'POST', '/api/auth/register', { email: 'https@example.com', password: 'correct-horse-battery', ...consent }, { Origin: 'https://app.example' });
    expect(reg.status).toBe(201);
    expect(reg.headers.get('set-cookie')).toContain('Secure');
    expect(reg.headers.get('strict-transport-security')).toContain('max-age=');
  });

  it('throttles verification resends and per-IP login spraying', async () => {
    const { base } = await startApp();
    const reg = await call(base, 'POST', '/api/auth/register', { email: 'spam@example.com', password: 'correct-horse-battery', deviceKind: 'extension', ...consent });
    const token = reg.data.token;
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      const r = await call(base, 'POST', '/api/auth/resend-verification', {}, { Authorization: `Bearer ${token}` });
      statuses.push(r.status);
    }
    expect(statuses).toContain(429);

    const spray: number[] = [];
    for (let i = 0; i < 45; i++) {
      const r = await call(base, 'POST', '/api/auth/login', { email: `spray-${i}@example.com`, password: 'wrong-password-123' });
      spray.push(r.status);
      if (r.status === 429) break;
    }
    expect(spray).toContain(429);
  }, 30_000);

  it('stores rate-limit counters in the database so separate instances and restarts share them', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'pawbit-rl-'));
    const path = join(tmp, 'shared.db');
    const db1 = openDb(path);
    const db2 = openDb(path);
    try {
      const first = new RateLimiter(db1, 'test:shared', 2, 60_000);
      expect(first.check('key').ok).toBe(true);
      expect(first.check('key').ok).toBe(true);
      const blocked = first.check('key');
      expect(blocked.ok).toBe(false);
      expect(blocked.retryAfterSec).toBeGreaterThan(0);
      // A second process/connection sees the same counter.
      const second = new RateLimiter(db2, 'test:shared', 2, 60_000);
      expect(second.check('key').ok).toBe(false);
      expect(second.check('other-key').ok).toBe(true);
      // Buckets are isolated.
      const otherBucket = new RateLimiter(db2, 'test:other', 2, 60_000);
      expect(otherBucket.check('key').ok).toBe(true);
    } finally {
      try { db1.close(); } catch { /* ignore */ }
      try { db2.close(); } catch { /* ignore */ }
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('uses X-Forwarded-For only for the configured TRUST_PROXY hop count', async () => {
    expect(loadEnv({ ...BASE_ENV }).trustProxy).toBe(0);
    expect(loadEnv({ ...BASE_ENV, TRUST_PROXY: '1' }).trustProxy).toBe(1);
    expect(loadEnv({ ...BASE_ENV, TRUST_PROXY: '0' }).trustProxy).toBe(0);
    expect(loadEnv({ ...BASE_ENV, TRUST_PROXY: 'true' }).trustProxy).toBe(0);
    expect(loadEnv({ ...BASE_ENV, TRUST_PROXY: '99' }).trustProxy).toBe(0);

    // With one trusted proxy, the forwarded client IP gets its own forgot-password bucket.
    const proxied = await startApp({ TRUST_PROXY: '1' });
    const firstIp = '203.0.113.10';
    for (let i = 0; i < 6; i++) {
      const r = await call(proxied.base, 'POST', '/api/auth/forgot-password', { email: `fp-${i}@example.com` }, { 'X-Forwarded-For': firstIp });
      expect(r.status).toBe(200);
    }
    const blocked = await call(proxied.base, 'POST', '/api/auth/forgot-password', { email: 'fp-blocked@example.com' }, { 'X-Forwarded-For': firstIp });
    expect(blocked.status).toBe(429);
    const otherIp = await call(proxied.base, 'POST', '/api/auth/forgot-password', { email: 'fp-other@example.com' }, { 'X-Forwarded-For': '203.0.113.11' });
    expect(otherIp.status).toBe(200);

    // Without TRUST_PROXY, a client-supplied X-Forwarded-For header is ignored.
    const direct = await startApp();
    for (let i = 0; i < 6; i++) {
      const r = await call(direct.base, 'POST', '/api/auth/forgot-password', { email: `fd-${i}@example.com` }, { 'X-Forwarded-For': `198.51.100.${i + 1}` });
      expect(r.status).toBe(200);
    }
    const directBlocked = await call(direct.base, 'POST', '/api/auth/forgot-password', { email: 'fd-blocked@example.com' }, { 'X-Forwarded-For': '198.51.100.99' });
    expect(directBlocked.status).toBe(429);
  });

  it('revokes the bearer session on logout (extension flow)', async () => {
    const { base } = await startApp();
    const reg = await call(base, 'POST', '/api/auth/register', { email: 'logout@example.com', password: 'correct-horse-battery', deviceKind: 'extension', ...consent });
    const token = reg.data.token;
    expect(token).toBeTruthy();
    expect((await call(base, 'GET', '/api/auth/me', undefined, { Authorization: `Bearer ${token}` })).status).toBe(200);
    const out = await call(base, 'POST', '/api/auth/logout', {}, { Authorization: `Bearer ${token}` });
    expect(out.status).toBe(200);
    expect((await call(base, 'GET', '/api/auth/me', undefined, { Authorization: `Bearer ${token}` })).status).toBe(401);
  });
});

describe('webhook idempotency and deletion scrub', () => {
  it('processes a signed Stripe event once and scrubs billing leftovers on account deletion', async () => {
    const { base, db } = await startApp({ STRIPE_WEBHOOK_SECRET: 'whsec_sec_test', PAWBIT_DEV_LINKS: '1' });
    const user = await call(base, 'POST', '/api/auth/register', { email: 'billing@example.com', password: 'correct-horse-battery', deviceKind: 'extension', ...consent });
    expect(user.status).toBe(201);
    const token = user.data.token;
    const userId = user.data.user.id;

    const payload = JSON.stringify({
      id: 'evt_sec_1',
      type: 'checkout.session.completed',
      data: { object: { client_reference_id: userId, customer: 'cus_sec', subscription: 'sub_sec' } },
    });
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac('sha256', 'whsec_sec_test').update(`${t}.${payload}`).digest('hex');
    const headers = (b: string) => ({
      'stripe-signature': `t=${t},v1=${createHmac('sha256', 'whsec_sec_test').update(`${t}.${b}`).digest('hex')}`,
    });
    const first = await call(base, 'POST', '/api/billing/webhook', payload, headers(payload));
    expect(first.status).toBe(200);
    expect(first.data.duplicate).toBeUndefined();
    const second = await call(base, 'POST', '/api/billing/webhook', payload, headers(payload));
    expect(second.status).toBe(200);
    expect(second.data.duplicate).toBe(true);
    expect((db.prepare("SELECT COUNT(*) AS c FROM subscription_events WHERE type = 'checkout.session.completed'").get() as { c: number }).c).toBe(1);
    const billing = await call(base, 'GET', '/api/billing', undefined, { Authorization: `Bearer ${token}` });
    expect(billing.data.tier).toBe('premium');

    // A NULL-owner webhook event and audit row that mention the user must not survive deletion.
    db.prepare('INSERT INTO subscription_events (user_id, type, payload_json, created_at) VALUES (?, ?, ?, ?)').run(
      null,
      'checkout.session.completed',
      JSON.stringify({ client_reference_id: userId, customer: 'cus_other' }),
      Date.now(),
    );
    db.prepare("INSERT INTO admin_audit_log (admin_user_id, action, target, meta_json, created_at) VALUES ('someone', 'test', ?, '{}', ?)").run(userId, Date.now());
    const del = await call(base, 'DELETE', '/api/auth/account', { password: 'correct-horse-battery' }, { Authorization: `Bearer ${token}` });
    expect(del.status).toBe(200);
    const leftovers = db.prepare('SELECT COUNT(*) AS c FROM subscription_events WHERE payload_json LIKE ?').get(`%${userId}%`) as { c: number };
    expect(leftovers.c).toBe(0);
    const audits = db.prepare('SELECT COUNT(*) AS c FROM admin_audit_log WHERE target = ?').get(userId) as { c: number };
    expect(audits.c).toBe(0);
    // The idempotency ledger itself stores no user data and keeps the event id.
    expect((db.prepare("SELECT COUNT(*) AS c FROM webhook_events WHERE event_id = 'evt_sec_1'").get() as { c: number }).c).toBe(1);
    void sig;
  });
});
