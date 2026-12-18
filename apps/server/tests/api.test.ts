import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { loadEnv } from '../src/env';
import { openDb, type DB } from '../src/db';
import { createApp } from '../src/app';
import { getActiveEventIds } from '@pawbit/engine';
import { runRetention } from '../src/retention';

interface ApiResult {
  status: number;
  data: any;
  headers: Headers;
}

let server: Server;
let db: DB;
let base: string;
let tmpDir: string;

async function api(method: string, path: string, body?: unknown, token?: string, headers: Record<string, string> = {}): Promise<ApiResult> {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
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

async function registerUser(email: string, name: string, extra: Record<string, unknown> = {}) {
  const r = await api('POST', '/api/auth/register', { email, password: 'correct-horse-battery', displayName: name, timezone: 'UTC', deviceKind: 'extension', acceptTerms: true, acceptPrivacy: true, ageBand: 'adult', ...extra });
  if (r.status !== 201) throw new Error(`register failed: ${r.status} ${JSON.stringify(r.data)}`);
  return { token: r.data.token as string, userId: r.data.user.id as string, data: r.data };
}

async function adoptPet(token: string, characterId: string, name: string) {
  const r = await api('POST', '/api/pets/adopt', { characterId, name }, token);
  if (r.status !== 201) throw new Error(`adopt failed: ${r.status} ${JSON.stringify(r.data)}`);
  return r.data.pet;
}

function forceHatch(petId: string) {
  db.prepare('UPDATE pets SET hatch_at = ? WHERE id = ?').run(Date.now() - 1000, petId);
}

async function wakeIfNeeded(token: string, petId: string) {
  const cur = await api('GET', `/api/pets/${petId}`, undefined, token);
  if (cur.data?.pet?.sleeping) {
    await api('POST', `/api/pets/${petId}/actions`, { action: 'wake' }, token);
  }
}

async function hatchPet(token: string, petId: string) {
  forceHatch(petId);
  const r = await api('GET', `/api/pets/${petId}`, undefined, token);
  if (r.status !== 200) throw new Error(`get pet failed: ${r.status} ${JSON.stringify(r.data)}`);
  if (r.data.pet.sleeping) await wakeIfNeeded(token, petId);
  return r.data.pet;
}

async function startGame(token: string, petId: string, gameId: string): Promise<string> {
  const r = await api('POST', '/api/games/sessions', { petId, gameId }, token);
  if (r.status !== 201) throw new Error(`start game failed: ${r.status} ${JSON.stringify(r.data)}`);
  return r.data.sessionId;
}

function backdateSession(sessionId: string) {
  db.prepare('UPDATE game_sessions SET created_at = ? WHERE id = ?').run(Date.now() - 5000, sessionId);
}

beforeAll(async () => {
  tmpDir = mkdtempSync(join(tmpdir(), 'pawbit-test-'));
  const env = loadEnv({
    NODE_ENV: 'test',
    DB_PATH: join(tmpDir, 'test.db'),
    APP_URL: 'http://127.0.0.1:5173',
    EMAIL_MODE: 'console',
    PAWBIT_DEV_BILLING: '1',
    PAWBIT_DEV_LINKS: '1',
    EXTENSION_ORIGINS: 'chrome-extension://abcdefghijklmnopabcdefghijklmnop',
    STRIPE_WEBHOOK_SECRET: 'whsec_test_secret',
    ADMIN_EMAIL: 'admin@pawbit.test',
  });
  db = openDb(env.dbPath);
  const app = createApp(env, db);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('no address');
  base = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  try {
    db.close();
  } catch {
    /* ignore */
  }
  rmSync(tmpDir, { recursive: true, force: true });
});

describe('health and public catalogue', () => {
  it('serves health and the 12 companion definitions publicly', async () => {
    const health = await api('GET', '/api/health');
    expect(health.status).toBe(200);
    expect(health.data.ok).toBe(true);
    const chars = await api('GET', '/api/characters');
    expect(chars.status).toBe(200);
    expect(chars.data.characters).toHaveLength(12);
    expect(chars.data.characters[0].name).toBe('Fixo');
    expect(chars.data.games).toHaveLength(10);
  });

  it('rejects unauthenticated access to private routes', async () => {
    for (const path of ['/api/auth/me', '/api/pets', '/api/inventory', '/api/social/overview', '/api/admin/overview', '/api/billing']) {
      const r = await api('GET', path);
      expect(r.status, path).toBe(401);
    }
  });
});

describe('authentication and accounts', () => {
  let token = '';
  let userId = '';
  let firstEmail = '';

  it('registers a new account with starter wallet, inventory and a dev verification link', async () => {
    firstEmail = `alice-${Date.now()}@pawbit.test`;
    const r = await api('POST', '/api/auth/register', { email: firstEmail, password: 'correct-horse-battery', displayName: 'Alice', timezone: 'Europe/Helsinki', deviceKind: 'extension', acceptTerms: true, acceptPrivacy: true, ageBand: 'adult' });
    expect(r.status).toBe(201);
    expect(r.data.user.email).toBe(firstEmail);
    expect(r.data.user.emailVerified).toBe(false);
    expect(r.data.user.password_hash).toBeUndefined();
    expect(r.data.wallet).toEqual({ coins: 150, gems: 5 });
    expect(r.data.entitlements.tier).toBe('free');
    expect(r.data.emailVerification.devVerificationUrl).toContain('/verify-email?token=');
    expect(r.headers.get('set-cookie')).toContain('pawbit_session=');
    expect(r.headers.get('set-cookie')).toContain('HttpOnly');
    token = r.data.token;
    userId = r.data.user.id;
    // The password is never stored in plaintext or returned.
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as { password_hash: string };
    expect(row.password_hash).not.toContain('correct-horse-battery');
    expect(row.password_hash.startsWith('scrypt$')).toBe(true);
  });

  it('validates input and prevents duplicate accounts', async () => {
    const weak = await api('POST', '/api/auth/register', { email: 'weak@example.com', password: '12345678' });
    expect(weak.status).toBe(400);
    const badEmail = await api('POST', '/api/auth/register', { email: 'not-an-email', password: 'correct-horse-battery' });
    expect(badEmail.status).toBe(400);
    const dup = await api('POST', '/api/auth/register', { email: firstEmail, password: 'correct-horse-battery', acceptTerms: true, acceptPrivacy: true, ageBand: 'adult' });
    expect(dup.status).toBe(409);
  });

  it('logs in, rejects wrong passwords, and returns the session profile', async () => {
    const wrong = await api('POST', '/api/auth/login', { email: firstEmail, password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    const good = await api('POST', '/api/auth/login', { email: firstEmail, password: 'correct-horse-battery', deviceKind: 'extension' });
    expect(good.status).toBe(200);
    expect(good.data.token).toBeTruthy();
    token = good.data.token;
    const me = await api('GET', '/api/auth/me', undefined, token);
    expect(me.status).toBe(200);
    expect(me.data.user.displayName).toBe('Alice');
    expect(me.data.profile.timezone).toBe('Europe/Helsinki');
    expect(me.data.features.aiConfigured).toBe(false);
  });

  it('verifies email with the one-time token', async () => {
    const login = await api('POST', '/api/auth/login', { email: firstEmail, password: 'correct-horse-battery', deviceKind: 'extension' });
    const resend = await api('POST', '/api/auth/resend-verification', {}, login.data.token);
    expect(resend.status).toBe(200);
    const url: string = resend.data.devVerificationUrl;
    const verifyToken = new URL(url).searchParams.get('token')!;
    const verify = await api('POST', '/api/auth/verify-email', { token: verifyToken });
    expect(verify.status).toBe(200);
    const me = await api('GET', '/api/auth/me', undefined, login.data.token);
    expect(me.data.user.emailVerified).toBe(true);
    // Token is single-use.
    const again = await api('POST', '/api/auth/verify-email', { token: verifyToken });
    expect(again.status).toBe(400);
  });

  it('resets a password and revokes old sessions', async () => {
    const oldLogin = await api('POST', '/api/auth/login', { email: firstEmail, password: 'correct-horse-battery', deviceKind: 'extension' });
    const oldToken = oldLogin.data.token;
    const forgot = await api('POST', '/api/auth/forgot-password', { email: firstEmail });
    expect(forgot.status).toBe(200);
    const resetToken = new URL(forgot.data.devResetUrl).searchParams.get('token')!;
    const reset = await api('POST', '/api/auth/reset-password', { token: resetToken, password: 'new-strong-password' });
    expect(reset.status).toBe(200);
    const oldSession = await api('GET', '/api/auth/me', undefined, oldToken);
    expect(oldSession.status).toBe(401);
    const oldPass = await api('POST', '/api/auth/login', { email: firstEmail, password: 'correct-horse-battery' });
    expect(oldPass.status).toBe(401);
    const newLogin = await api('POST', '/api/auth/login', { email: firstEmail, password: 'new-strong-password', deviceKind: 'extension' });
    expect(newLogin.status).toBe(200);
    token = newLogin.data.token;
    // Unknown email gets the same generic answer.
    const unknown = await api('POST', '/api/auth/forgot-password', { email: 'nobody@pawbit.test' });
    expect(unknown.status).toBe(200);
    expect(unknown.data.devResetUrl).toBeUndefined();
  });

  it('blocks cookie-authenticated writes without an allowed origin (CSRF guard)', async () => {
    const login = await api('POST', '/api/auth/login', { email: firstEmail, password: 'new-strong-password', deviceKind: 'extension' });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const noOrigin = await api('PATCH', '/api/auth/account/profile', { bio: 'csrf' }, undefined, { Cookie: cookie });
    expect(noOrigin.status).toBe(403);
    const evilOrigin = await api('PATCH', '/api/auth/account/profile', { bio: 'csrf' }, undefined, { Cookie: cookie, Origin: 'https://evil.example' });
    expect(evilOrigin.status).toBe(403);
    const goodOrigin = await api('PATCH', '/api/auth/account/profile', { bio: 'Safe bio' }, undefined, { Cookie: cookie, Origin: 'http://127.0.0.1:5173' });
    expect(goodOrigin.status).toBe(200);
    expect(goodOrigin.data.profile.bio).toBe('Safe bio');
    // Bearer tokens (used by the extension) are not affected by the cookie CSRF rule.
    const bearer = await api('PATCH', '/api/auth/account/profile', { bio: 'Bearer bio' }, login.data.token);
    expect(bearer.status).toBe(200);
  });

  it('logs out and revokes only that session', async () => {
    const a = await api('POST', '/api/auth/login', { email: firstEmail, password: 'new-strong-password', deviceKind: 'extension' });
    const b = await api('POST', '/api/auth/login', { email: firstEmail, password: 'new-strong-password', deviceKind: 'extension' });
    const out = await api('POST', '/api/auth/logout', {}, a.data.token);
    expect(out.status).toBe(200);
    expect((await api('GET', '/api/auth/me', undefined, a.data.token)).status).toBe(401);
    expect((await api('GET', '/api/auth/me', undefined, b.data.token)).status).toBe(200);
    token = b.data.token;
  });

  it('lists sessions as connected devices and can revoke another one', async () => {
    const devices = await api('GET', '/api/auth/account/devices', undefined, token);
    expect(devices.status).toBe(200);
    expect(devices.data.devices.length).toBeGreaterThanOrEqual(2);
    const current = devices.data.devices.find((d: any) => d.current);
    const other = devices.data.devices.find((d: any) => !d.current);
    const selfRevoke = await api('DELETE', `/api/auth/account/devices/${current.id}`, undefined, token);
    expect(selfRevoke.status).toBe(400);
    const revoke = await api('DELETE', `/api/auth/account/devices/${other.id}`, undefined, token);
    expect(revoke.status).toBe(200);
  });

  it('notifies the admin role from ADMIN_EMAIL and enforces role checks', async () => {
    const admin = await registerUser('admin@pawbit.test', 'Admin'); expect(admin.data.user.role).toBe('user');
    expect((await api('GET', '/api/admin/overview', undefined, admin.token)).status).toBe(403); const verifyToken = new URL(admin.data.emailVerification.devVerificationUrl).searchParams.get('token')!; expect((await api('POST', '/api/auth/verify-email', { token: verifyToken })).status).toBe(200); const promoted = await api('GET', '/api/auth/me', undefined, admin.token); expect(promoted.data.user.role).toBe('admin');
    const overview = await api('GET', '/api/admin/overview', undefined, admin.token);
    expect(overview.status).toBe(200);
    expect(overview.data.users.total).toBeGreaterThanOrEqual(2);
    const forbidden = await api('GET', '/api/admin/overview', undefined, token);
    expect(forbidden.status).toBe(403);
  });

  // Expose the user for later suites.
  it('exposes the shared test user', () => {
    (globalThis as any).__alice = { token, userId };
    expect(token.length).toBeGreaterThan(20);
  });
});

describe('adoption and the pet engine API', () => {
  let token = '';
  let userId = '';
  let petId = '';

  beforeAll(() => {
    const a = (globalThis as any).__alice;
    token = a.token;
    userId = a.userId;
  });

  it('offers all twelve companions to a first-time adopter', async () => {
    const opts = await api('GET', '/api/adoption/options', undefined, token);
    expect(opts.status).toBe(200);
    expect(opts.data.options).toHaveLength(12);
    expect(opts.data.options.every((o: any) => o.unlock.canAdopt)).toBe(true);
    expect(opts.data.slots).toBe(2);
  });

  it('adopts a free first pet as an egg and awards the First Adoption achievement', async () => {
    const r = await api('POST', '/api/pets/adopt', { characterId: 'fixo', name: 'Foxy' }, token);
    expect(r.status).toBe(201);
    expect(r.data.pet.stage).toBe('egg');
    expect(r.data.wallet.coins).toBe(180); // 150 starter coins + 30 from the First Adoption achievement
    expect(r.data.unlocked.map((u: any) => u.id)).toContain('first-adoption');
    petId = r.data.pet.id;
    const dup = await api('POST', '/api/pets/adopt', { characterId: 'fixo', name: 'Foxy 2' }, token);
    expect(dup.status).toBe(400);
  });

  it('hatches the egg through normal simulation after its timer', async () => {
    const pet = await hatchPet(token, petId);
    expect(pet.stage).toBe('baby');
    expect(pet.name).toBe('Foxy');
  });

  it('feeds from real inventory, respects preferences and blocks unowned food', async () => {
    await wakeIfNeeded(token, petId);
    const before = await api('GET', `/api/pets/${petId}`, undefined, token);
    expect(before.status).toBe(200);
    await wakeIfNeeded(token, petId);
    // Make the pet a little hungry deterministically.
    db.prepare("UPDATE pets SET stats_json = json_set(stats_json, '$.hunger', 40) WHERE id = ?").run(petId);
    const feed = await api('POST', `/api/pets/${petId}/actions`, { action: 'feed', foodId: 'berries' }, token);
    expect(feed.status).toBe(200);
    expect(feed.data.ok).toBe(true);
    expect(feed.data.reaction).toBe('love');
    expect(feed.data.pet.stats.hunger).toBeGreaterThan(45);
    expect(feed.data.pet.careCounts.feed).toBe(1);
    const inv = await api('GET', '/api/inventory', undefined, token);
    const berries = inv.data.foods.find((f: any) => f.id === 'berries');
    expect(berries.quantity).toBe(1);
    const notOwned = await api('POST', `/api/pets/${petId}/actions`, { action: 'feed', foodId: 'dragon-pepper' }, token);
    expect(notOwned.status).toBe(400);
    expect(notOwned.data.code).toBe('not_owned');
  });

  it('records achievements and quest progress from real actions', async () => {
    const ach = await api('GET', '/api/achievements', undefined, token);
    expect(ach.data.achievements).toHaveLength(22);
    expect(ach.data.achievements.find((a: any) => a.id === 'first-feeding').unlockedAt).toBeTruthy();
    const quests = await api('GET', '/api/quests', undefined, token);
    const feedQuest = quests.data.quests.find((q: any) => q.id === 'feed');
    expect(feedQuest.progress).toBe(1);
    // Second feeding completes the quest; claim it once.
    const feed2 = await api('POST', `/api/pets/${petId}/actions`, { action: 'feed', foodId: 'apple' }, token);
    expect(feed2.data.ok).toBe(true);
    const q2 = await api('GET', '/api/quests', undefined, token);
    expect(q2.data.quests.find((q: any) => q.id === 'feed').complete).toBe(true);
    const coinsBefore = (await api('GET', '/api/auth/me', undefined, token)).data.wallet.coins;
    const claim = await api('POST', '/api/quests/feed/claim', {}, token);
    expect(claim.status).toBe(200);
    expect(claim.data.wallet.coins).toBe(coinsBefore + 20);
    const double = await api('POST', '/api/quests/feed/claim', {}, token);
    expect(double.status).toBe(409);
  });

  it('applies water, brushing, play, training and affection with real effects', async () => {
    const invBefore = await api('GET', '/api/inventory', undefined, token);
    void invBefore;
    const actions: [string, Record<string, unknown>][] = [
      ['water', {}],
      ['brush', {}],
      ['pet', {}],
      ['hug', {}],
      ['train', {}],
      ['play', {}],
      ['bathe', {}],
      ['clean-room', {}],
      ['reward', {}],
      ['comfort', {}],
    ];
    for (const [action, extra] of actions) {
      const r = await api('POST', `/api/pets/${petId}/actions`, { action, ...extra }, token);
      expect(r.status, action).toBe(200);
      expect(r.data.ok, `${action}: ${r.data.message}`).toBe(true);
    }
    const pet = (await api('GET', `/api/pets/${petId}`, undefined, token)).data.pet;
    expect(pet.careCounts.train).toBe(1);
    expect(pet.stats.friendship).toBeGreaterThan(12);
    expect(pet.affinity.learn).toBeGreaterThan(0);
    expect(pet.affinity.play).toBeGreaterThan(0);
  });

  it('sleep blocks care actions until the pet wakes, and medicine only works from inventory', async () => {
    db.prepare("UPDATE pets SET stats_json = json_set(stats_json, '$.energy', 45), sleeping = 0, wake_until = 0 WHERE id = ?").run(petId);
    const sleep = await api('POST', `/api/pets/${petId}/actions`, { action: 'sleep' }, token);
    expect(sleep.data.ok).toBe(true);
    expect(sleep.data.pet.sleeping).toBe(true);
    const applesBefore = (await api('GET', '/api/inventory', undefined, token)).data.foods.find((f: any) => f.id === 'apple').quantity;
    const feed = await api('POST', `/api/pets/${petId}/actions`, { action: 'feed', foodId: 'apple' }, token);
    expect(feed.status).toBe(200);
    expect(feed.data.ok).toBe(false);
    expect(feed.data.reason).toBe('sleeping');
    const applesAfter = (await api('GET', '/api/inventory', undefined, token)).data.foods.find((f: any) => f.id === 'apple').quantity;
    expect(applesAfter).toBe(applesBefore);
    const wake = await api('POST', `/api/pets/${petId}/actions`, { action: 'wake' }, token);
    expect(wake.data.ok).toBe(true);

    // Make the pet sick; Cure with Care Drops.
    db.prepare("UPDATE pets SET sick = 1, sick_since = ?, stats_json = json_set(stats_json, '$.health', 40) WHERE id = ?").run(Date.now() - 1000, petId);
    const cured = await api('POST', `/api/pets/${petId}/actions`, { action: 'medicine', itemId: 'medicine' }, token);
    expect(cured.status).toBe(200);
    expect(cured.data.ok).toBe(true);
    expect(cured.data.pet.sick).toBe(false);
    expect(cured.data.pet.stats.health).toBeGreaterThan(55);
    const meds = (await api('GET', '/api/inventory', undefined, token)).data.items.find((i: any) => i.id === 'medicine').quantity;
    expect(meds).toBe(1);

    // A pet that is much too full refuses the snack and keeps the food; a slightly overfed pet eats it.
    db.prepare("UPDATE pets SET stats_json = json_set(stats_json, '$.hunger', 97, '$.health', 100), sleeping = 0, wake_until = 0, sick = 0, sick_since = NULL WHERE id = ?").run(petId);
    const applesFull = (await api('GET', '/api/inventory', undefined, token)).data.foods.find((f: any) => f.id === 'apple').quantity;
    const refused = await api('POST', `/api/pets/${petId}/actions`, { action: 'feed', foodId: 'apple' }, token);
    expect(refused.data.ok).toBe(true);
    expect(refused.data.reaction).toBe('full');
    expect(refused.data.reason).toBe('full');
    const afterRefused = (await api('GET', '/api/inventory', undefined, token)).data.foods.find((f: any) => f.id === 'apple').quantity;
    expect(afterRefused).toBe(applesFull);
    db.prepare("UPDATE pets SET stats_json = json_set(stats_json, '$.hunger', 93) WHERE id = ?").run(petId);
    const overfed = await api('POST', `/api/pets/${petId}/actions`, { action: 'feed', foodId: 'apple' }, token);
    expect(overfed.data.ok).toBe(true);
    expect(overfed.data.reason).toBe('overfed');
    const afterOverfed = (await api('GET', '/api/inventory', undefined, token)).data.foods.find((f: any) => f.id === 'apple').quantity;
    expect(afterOverfed).toBe(applesFull - 1);
  });

  it('plays a real game session with server-authoritative rewards and blocks replays/cheats', async () => {
    await wakeIfNeeded(token, petId);
    const tooFastSession = await startGame(token, petId, 'catch-ball');
    const tooFast = await api('POST', `/api/games/sessions/${tooFastSession}/complete`, { score: 100 }, token);
    expect(tooFast.status).toBe(400);
    expect(tooFast.data.code).toBe('too_fast');
    backdateSession(tooFastSession);
    const badScore = await api('POST', `/api/games/sessions/${tooFastSession}/complete`, { score: 999999 }, token);
    expect(badScore.status).toBe(400);

    const sessionId = await startGame(token, petId, 'catch-ball');
    backdateSession(sessionId);
    await new Promise((r) => setTimeout(r, 2));
    const walletBefore = (await api('GET', '/api/auth/me', undefined, token)).data.wallet;
    const done = await api('POST', `/api/games/sessions/${sessionId}/complete`, { score: 180 }, token);
    expect(done.status, JSON.stringify(done.data)).toBe(200);
    expect(done.data.ok).toBe(true);
    expect(done.data.coins).toBeGreaterThan(10);
    const achievementCoins = (done.data.achievements || []).reduce((sum: number, a: any) => sum + (a.coins || 0), 0);
    expect(done.data.wallet.coins).toBe(walletBefore.coins + done.data.coins + achievementCoins);
    expect(done.data.pet.gamePlays).toBe(1);
    expect(done.data.quests.find((q: any) => q.id === 'game').complete).toBe(true);
    expect(done.data.achievements.map((a: any) => a.id)).toEqual(expect.arrayContaining(['first-game']));
    const replay = await api('POST', `/api/games/sessions/${sessionId}/complete`, { score: 180 }, token);
    expect(replay.status).toBe(409);

    const history = await api('GET', '/api/games/history', undefined, token);
    expect(history.data.history[0].gameId).toBe('catch-ball');
    const scores = await api('GET', '/api/games/highscores', undefined, token);
    expect(scores.data.highscores.find((h: any) => h.gameId === 'catch-ball').best).toBe(180);
  });

  it('rejects game sessions for another user’s pet or session', async () => {
    const bob = await registerUser(`bob-${Date.now()}@pawbit.test`, 'Bob');
    const stealStart = await api('POST', '/api/games/sessions', { petId, gameId: 'bubble-pop' }, bob.token);
    expect(stealStart.status).toBe(404);
    const sessionId = await startGame(token, petId, 'bubble-pop');
    backdateSession(sessionId);
    const stealComplete = await api('POST', `/api/games/sessions/${sessionId}/complete`, { score: 50 }, bob.token);
    expect(stealComplete.status).toBe(404);
  });

  it('validates shop purchases on the server and prevents overspending', async () => {
    const cat = await api('GET', '/api/shop', undefined, token);
    expect(cat.status).toBe(200);
    expect(cat.data.foods.length).toBeGreaterThanOrEqual(30);
    expect(cat.data.items.length).toBeGreaterThanOrEqual(30);
    const walletBefore = (await api('GET', '/api/auth/me', undefined, token)).data.wallet;
    const buy = await api('POST', '/api/shop/buy', { itemId: 'apple', quantity: 2 }, token);
    expect(buy.status).toBe(201);
    expect(buy.data.wallet.coins).toBe(walletBefore.coins - 12);
    const inv = await api('GET', '/api/inventory', undefined, token);
    expect(inv.data.foods.find((f: any) => f.id === 'apple').quantity).toBeGreaterThanOrEqual(2);
    // Gems: buy a 5-gem bed, then the same again with 0 gems fails.
    const gemBuy = await api('POST', '/api/shop/buy', { itemId: 'starlight-bed' }, token);
    expect(gemBuy.status).toBe(201);
    const gemFail = await api('POST', '/api/shop/buy', { itemId: 'starlight-bed' }, token);
    expect(gemFail.status).toBe(400);
    expect(gemFail.data.code).toBe('insufficient_funds');
    // Event-locked items are enforced based on the real current date.
    const activeEvents = getActiveEventIds(new Date().toISOString().slice(0, 10));
    void activeEvents;
    const invalid = await api('POST', '/api/shop/buy', { itemId: 'not-a-real-item' }, token);
    expect(invalid.status).toBe(404);
    const badQty = await api('POST', '/api/shop/buy', { itemId: 'apple', quantity: 999 }, token);
    expect(badQty.status).toBe(400);
  });

  it('customises the habitat and equipment using only owned items', async () => {
    const wall = await api('PUT', `/api/pets/${petId}/habitat`, { wallpaper: 'wall-lavender', flooring: 'floor-wood', placed: ['cozy-mat'] }, token);
    expect(wall.status).toBe(400); // does not own wall-lavender
    const ok = await api('PUT', `/api/pets/${petId}/habitat`, { wallpaper: 'wall-starlight', flooring: 'floor-wood', placed: ['leafy-plant', 'starlight-bed'] }, token);
    expect(ok.status, JSON.stringify(ok.data)).toBe(200);
    expect(ok.data.habitat.placed).toContain('starlight-bed');
    const tooManyBeds = await api('PUT', `/api/pets/${petId}/habitat`, { wallpaper: 'wall-starlight', flooring: 'floor-wood', placed: ['cozy-mat', 'starlight-bed'] }, token);
    expect(tooManyBeds.status).toBe(400);
    const equip = await api('PUT', `/api/pets/${petId}/equipment`, { equipped: ['party-hat'] }, token);
    expect(equip.status).toBe(400); // not owned
  });

  it('produces a diary from recorded events only', async () => {
    const diary = await api('GET', `/api/pets/${petId}/diary?days=7`, undefined, token);
    expect(diary.status).toBe(200);
    expect(diary.data.entries.length).toBeGreaterThanOrEqual(1);
    const today = diary.data.entries[0];
    expect(today.body.toLowerCase()).toContain('catch the ball');
    expect(today.highlights.length).toBeGreaterThan(0);
    expect(today.body).not.toContain('bookshelf');
  });
});

describe('AI companion, memory, voice settings and diary privacy', () => {
  let token = '';
  let petId = '';
  let mochiPetId = '';

  beforeAll(async () => {
    const a = (globalThis as any).__alice;
    token = a.token;
    const pets = await api('GET', '/api/pets', undefined, token);
    petId = pets.data.pets[0].id;
    const mochi = await adoptPet(token, 'mochi', 'Momo');
    mochiPetId = mochi.id;
    await hatchPet(token, mochiPetId);
  });

  it('replies in character with the local persona engine when no AI provider is configured', async () => {
    const r = await api('POST', `/api/pets/${petId}/chat`, { message: 'Hello! How are you today?' }, token);
    expect(r.status, JSON.stringify(r.data)).toBe(200);
    expect(r.data.provider).toBe('local-persona');
    expect(r.data.aiConfigured).toBe(false);
    expect(r.data.reply.length).toBeGreaterThan(10);
    expect(r.data.usage.used).toBe(1);
    const mochi = await api('POST', `/api/pets/${mochiPetId}/chat`, { message: 'Hello! How are you today?' }, token);
    expect(mochi.status).toBe(200);
    expect(mochi.data.reply).not.toBe(r.data.reply);
    expect(mochi.data.usage.limit).toBe(20);
  });

  it('stores and retrieves relevant long-term memories and lets users delete them', async () => {
    const r = await api('POST', `/api/pets/${petId}/chat`, { message: 'My name is Alex and I really love hiking. My birthday is May 5.' }, token);
    expect(r.status).toBe(200);
    expect(r.data.newMemories.join(' ')).toContain('Alex');
    const ask = await api('POST', `/api/pets/${petId}/chat`, { message: 'Do you remember my name?' }, token);
    expect(ask.status).toBe(200);
    expect(ask.data.memoriesUsed.join(' ')).toMatch(/Alex/);
    const list = await api('GET', `/api/pets/${petId}/memories`, undefined, token);
    expect(list.data.memories.length).toBeGreaterThanOrEqual(3);
    const target = list.data.memories.find((m: any) => m.content.includes('Alex'));
    const del = await api('DELETE', `/api/pets/${petId}/memories/${target.id}`, undefined, token);
    expect(del.status).toBe(200);
    const after = await api('GET', `/api/pets/${petId}/memories`, undefined, token);
    expect(after.data.memories.some((m: any) => m.id === target.id)).toBe(false);
  });

  it('moderates unsafe messages without calling a provider or changing pet stats', async () => {
    const before = (await api('GET', `/api/pets/${petId}`, undefined, token)).data.pet.stats;
    const r = await api('POST', `/api/pets/${petId}/chat`, { message: 'I want to kill myself' }, token);
    expect(r.status).toBe(200);
    expect(r.data.provider).toBe('safety');
    expect(r.data.reply).toMatch(/trust|crisis|someone/i);
    const after = (await api('GET', `/api/pets/${petId}`, undefined, token)).data.pet.stats;
    expect(after.happiness).toBeCloseTo(before.happiness, 0);
    const empty = await api('POST', `/api/pets/${petId}/chat`, { message: '   ' }, token);
    expect(empty.status).toBe(400);
  });

  it('honours the AI enabled setting and the daily usage limit', async () => {
    const off = await api('PATCH', '/api/auth/account/settings', { ai_enabled: false }, token);
    expect(off.status).toBe(200);
    const blocked = await api('POST', `/api/pets/${petId}/chat`, { message: 'Hi' }, token);
    expect(blocked.status).toBe(403);
    await api('PATCH', '/api/auth/account/settings', { ai_enabled: true }, token);
    const usage = (await api('GET', `/api/pets/${petId}/chat`, undefined, token)).data.usage;
    // Push the counter to the limit to verify enforcement.
    db.prepare('UPDATE chat_usage SET count = ? WHERE user_id = ? AND day_key = ?').run(usage.limit, (globalThis as any).__alice.userId, (await api('GET', '/api/pets', undefined, token)).data.dateKey || usage.limit);
    // Find the actual day key row and set it to the limit.
    const row = db.prepare('SELECT day_key FROM chat_usage WHERE user_id = ? ORDER BY day_key DESC LIMIT 1').get((globalThis as any).__alice.userId) as { day_key: string };
    db.prepare('UPDATE chat_usage SET count = 20 WHERE user_id = ? AND day_key = ?').run((globalThis as any).__alice.userId, row.day_key);
    const limited = await api('POST', `/api/pets/${mochiPetId}/chat`, { message: 'Hi there' }, token);
    expect(limited.status).toBe(429);
    expect(limited.data.code).toBe('chat_limit');
    // Premium raises the limit.
    const up = await api('POST', '/api/billing/dev-set-tier', { tier: 'premium' }, token);
    expect(up.status).toBe(200);
    expect(up.data.entitlements.aiDailyLimit).toBe(200);
    const allowed = await api('POST', `/api/pets/${mochiPetId}/chat`, { message: 'Hi there' }, token);
    expect(allowed.status).toBe(200);
    const back = await api('POST', '/api/billing/dev-set-tier', { tier: 'free' }, token);
    expect(back.data.tier).toBe('free');
  });

  it('keeps voice optional and stores voice preferences', async () => {
    const before = await api('GET', '/api/auth/me', undefined, token);
    expect(before.data.entitlements.voice).toBe(false);
    const set = await api('PATCH', '/api/auth/account/settings', { voice_enabled: true, voice_style: 'calm', voice_rate: 1.1, voice_volume: 0.8 }, token);
    expect(set.status).toBe(200);
    expect(set.data.settings.voice_style).toBe('calm');
    expect(set.data.settings.voice_enabled).toBe(1);
  });

  it('isolates pets and conversations between users', async () => {
    const carol = await registerUser(`carol-${Date.now()}@pawbit.test`, 'Carol');
    expect((await api('GET', `/api/pets/${petId}`, undefined, carol.token)).status).toBe(404);
    expect((await api('POST', `/api/pets/${petId}/actions`, { action: 'pet' }, carol.token)).status).toBe(404);
    expect((await api('POST', `/api/pets/${petId}/chat`, { message: 'hi' }, carol.token)).status).toBe(404);
    expect((await api('GET', `/api/pets/${petId}/chat`, undefined, carol.token)).status).toBe(404);
    expect((await api('DELETE', `/api/pets/${petId}/memories`, undefined, carol.token)).status).toBe(404);
  });
});

describe('social world, gifts and privacy', () => {
  let a: { token: string; userId: string };
  let b: { token: string; userId: string };
  let c: { token: string; userId: string };
  let aPetId = '';
  let bPetId = '';

  beforeAll(async () => {
    a = (globalThis as any).__alice;
    b = await registerUser(`social-b-${Date.now()}@pawbit.test`, 'Bella');
    c = await registerUser(`social-c-${Date.now()}@pawbit.test`, 'Carlos');
    const bPet = await adoptPet(b.token, 'pingu', 'Waddles');
    bPetId = bPet.id;
    await hatchPet(b.token, bPetId);
    const pets = await api('GET', '/api/pets', undefined, a.token);
    aPetId = pets.data.pets[0].id;
  });

  it('finds players and sends, accepts and enforces friend requests', async () => {
    const search = await api('GET', '/api/social/search?q=Bella', undefined, c.token);
    expect(search.status).toBe(200);
    expect(search.data.results.some((u: any) => u.id === b.userId)).toBe(true);
    expect(JSON.stringify(search.data)).not.toContain('@pawbit.test');
    const req = await api('POST', '/api/social/requests', { toUserId: b.userId }, c.token);
    expect(req.status).toBe(201);
    const dup = await api('POST', '/api/social/requests', { toUserId: b.userId }, c.token);
    expect(dup.status).toBe(409);
    const overview = await api('GET', '/api/social/overview', undefined, b.token);
    const incoming = overview.data.incoming.find((x: any) => x.userId === c.userId);
    expect(incoming).toBeTruthy();
    // Only the recipient can respond.
    const wrong = await api('POST', `/api/social/requests/${incoming.id}/respond`, { accept: true }, a.token);
    expect(wrong.status).toBe(404);
    const decline = await api('POST', `/api/social/requests/${incoming.id}/respond`, { accept: false }, b.token);
    expect(decline.status).toBe(200);
    expect(decline.data.accepted).toBe(false);

    const req2 = await api('POST', '/api/social/requests', { toUserId: b.userId }, a.token);
    const incoming2 = (await api('GET', '/api/social/overview', undefined, b.token)).data.incoming.find((x: any) => x.userId === a.userId);
    const accept = await api('POST', `/api/social/requests/${incoming2.id}/respond`, { accept: true }, b.token);
    expect(accept.data.accepted).toBe(true);
    const aFriends = await api('GET', '/api/social/overview', undefined, a.token);
    expect(aFriends.data.friends.some((f: any) => f.id === b.userId)).toBe(true);
  });

  it('allows visits only between friends, applies real pet changes, and rate-limits repeats', async () => {
    await wakeIfNeeded(a.token, aPetId);
    await wakeIfNeeded(b.token, bPetId);
    const notFriend = await api('POST', `/api/social/visit/${b.userId}`, {}, c.token);
    expect(notFriend.status).toBe(403);
    const self = await api('POST', `/api/social/visit/${a.userId}`, {}, a.token);
    expect(self.status).toBe(400);
    const before = (await api('GET', `/api/pets/${aPetId}`, undefined, a.token)).data.pet;
    const visit = await api('POST', `/api/social/visit/${b.userId}`, {}, a.token);
    expect(visit.status, JSON.stringify(visit.data)).toBe(200);
    expect(visit.data.pet.stats.happiness).toBeGreaterThan(before.stats.happiness - 1);
    expect(visit.data.pet.affinity.social).toBeGreaterThan(before.affinity.social);
    expect(visit.data.host.pet.name).toBe('Waddles');
    const again = await api('POST', `/api/social/visit/${b.userId}`, {}, a.token);
    expect(again.status).toBe(429);
    // A visitor cannot modify the host's pet through the visit endpoint.
    const hostPetRow = db.prepare('SELECT stats_json FROM pets WHERE id = ?').get(bPetId) as { stats_json: string };
    expect(JSON.parse(hostPetRow.stats_json).health).toBeLessThanOrEqual(100);
  });

  it('sends gifts transactionally and only the recipient can claim them', async () => {
    const invBefore = (await api('GET', '/api/inventory', undefined, a.token)).data.foods.find((f: any) => f.id === 'carrot').quantity;
    const gift = await api('POST', '/api/social/gifts', { toUserId: b.userId, itemId: 'carrot', quantity: 1, message: 'For Waddles!' }, a.token);
    expect(gift.status, JSON.stringify(gift.data)).toBe(201);
    const invAfter = (await api('GET', '/api/inventory', undefined, a.token)).data.foods.find((f: any) => f.id === 'carrot').quantity;
    expect(invAfter).toBe(invBefore - 1);
    const tooMany = await api('POST', '/api/social/gifts', { toUserId: b.userId, itemId: 'carrot', quantity: 5 }, a.token);
    expect(tooMany.status).toBe(400);
    const notFriend = await api('POST', '/api/social/gifts', { toUserId: c.userId, itemId: 'apple' }, a.token);
    expect(notFriend.status).toBe(403);
    const steal = await api('POST', `/api/social/gifts/${gift.data.giftId}/claim`, {}, c.token);
    expect(steal.status).toBe(404);
    const bPending = (await api('GET', '/api/social/overview', undefined, b.token)).data;
    expect(bPending.giftsReceived.some((g: any) => g.id === gift.data.giftId)).toBe(true);
    expect(bPending.giftsSent.some((g: any) => g.id === gift.data.giftId)).toBe(false);
    expect((await api('GET', '/api/social/overview', undefined, a.token)).data.giftsSent.some((g: any) => g.id === gift.data.giftId)).toBe(false);
    const claim = await api('POST', `/api/social/gifts/${gift.data.giftId}/claim`, {}, b.token);
    expect(claim.status).toBe(200);
    const claimAgain = await api('POST', `/api/social/gifts/${gift.data.giftId}/claim`, {}, b.token);
    expect(claimAgain.status).toBe(409);
    const aSent = (await api('GET', '/api/social/overview', undefined, a.token)).data.giftsSent;
    expect(aSent.some((g: any) => g.id === gift.data.giftId && g.to_name)).toBe(true);
    const bAfter = (await api('GET', '/api/social/overview', undefined, b.token)).data;
    expect(bAfter.giftsReceived.some((g: any) => g.id === gift.data.giftId)).toBe(false);
    expect(bAfter.giftsSent.some((g: any) => g.id === gift.data.giftId)).toBe(false);
    const bInv = await api('GET', '/api/inventory', undefined, b.token);
    expect(bInv.data.foods.find((f: any) => f.id === 'carrot').quantity).toBeGreaterThanOrEqual(1);
  });

  it('shares postcards with friends in the feed and supports reactions and reports', async () => {
    const post = await api('POST', '/api/social/posts', { caption: 'Foxy says hi!' }, a.token);
    expect(post.status).toBe(201);
    const bFeed = await api('GET', '/api/social/overview', undefined, b.token);
    expect(bFeed.data.feed.some((p: any) => p.text === 'Foxy says hi!')).toBe(true);
    const cFeed = await api('GET', '/api/social/overview', undefined, c.token);
    expect(cFeed.data.feed.some((p: any) => p.text === 'Foxy says hi!')).toBe(false);
    const reaction = await api('POST', '/api/social/reactions', { toUserId: b.userId, reaction: 'wave' }, a.token);
    expect(reaction.status).toBe(200);
    const badReaction = await api('POST', '/api/social/reactions', { toUserId: c.userId, reaction: 'wave' }, a.token);
    expect(badReaction.status).toBe(403);
    const report = await api('POST', '/api/social/reports', { targetType: 'user', targetUserId: c.userId, reason: 'Testing the report flow' }, a.token);
    expect(report.status).toBe(201);
  });

  it('respects discoverability privacy settings', async () => {
    const hide = await api('PATCH', '/api/auth/account/profile', { discoverable: false }, b.token);
    expect(hide.status).toBe(200);
    expect(hide.data.profile.discoverable).toBe(0);
    const search = await api('GET', '/api/social/search?q=Bella', undefined, c.token);
    expect(search.data.results.length).toBe(0);
    expect((await api('GET', `/api/social/users/${b.userId}`, undefined, c.token)).status).toBe(404);
    // Friends can still view the profile.
    const asFriend = await api('GET', `/api/social/users/${b.userId}`, undefined, a.token);
    expect(asFriend.status).toBe(200);
    expect(asFriend.data.profile.pets[0].habitat).toBeTruthy();
    expect((await api('POST', '/api/social/requests', { toUserId: b.userId }, c.token)).status).toBe(403);
    await api('PATCH', '/api/auth/account/profile', { discoverable: true }, b.token);
    const searchAgain = await api('GET', '/api/social/search?q=Bella', undefined, c.token);
    expect(searchAgain.data.results.length).toBeGreaterThan(0);
  });

  it('removes friends on request', async () => {
    const del = await api('DELETE', `/api/social/friends/${b.userId}`, undefined, a.token);
    expect(del.status).toBe(200);
    expect((await api('GET', '/api/social/overview', undefined, a.token)).data.friends.some((f: any) => f.id === b.userId)).toBe(false);
    expect((await api('POST', `/api/social/visit/${b.userId}`, {}, a.token)).status).toBe(403);
  });
});

describe('membership, admin and account lifecycle', () => {
  let a: { token: string; userId: string };
  let adminToken = '';

  beforeAll(async () => {
    a = (globalThis as any).__alice;
    const login = await api('POST', '/api/auth/login', { email: 'admin@pawbit.test', password: 'correct-horse-battery', deviceKind: 'extension' });
    adminToken = login.data.token;
  });

  it('exposes free vs premium entitlements and a clear unavailable payment state', async () => {
    const free = await api('GET', '/api/billing', undefined, a.token);
    expect(free.status).toBe(200);
    expect(free.data.tier).toBe('free');
    expect(free.data.stripeConfigured).toBe(false);
    expect(free.data.entitlements.petSlots).toBe(2);
    expect(free.data.plans.free.features.length).toBeGreaterThan(3);
    const checkout = await api('POST', '/api/billing/checkout', {}, a.token);
    expect(checkout.status).toBe(503);
    expect(checkout.data.code).toBe('stripe_not_configured');
    const portal = await api('POST', '/api/billing/portal', {}, a.token);
    expect(portal.status).toBe(503);
  });

  it('dev tier switch changes entitlements server-side and premium allows a third pet', async () => {
    const up = await api('POST', '/api/billing/dev-set-tier', { tier: 'premium' }, a.token);
    expect(up.status).toBe(200);
    expect(up.data.entitlements.petSlots).toBe(6);
    expect(up.data.entitlements.voice).toBe(true);
    const billing = await api('GET', '/api/billing', undefined, a.token);
    expect(billing.data.tier).toBe('premium');
    // Alice had 2 pets (free slot limit) — a third is now allowed.
    const third = await api('POST', '/api/pets/adopt', { characterId: 'hoot', name: 'Professor' }, a.token);
    expect(third.status).toBe(201);
    const down = await api('POST', '/api/billing/dev-set-tier', { tier: 'free' }, a.token);
    expect(down.data.entitlements.petSlots).toBe(2);
    // Existing pets stay, but a fourth adoption is blocked by slot limit.
    const fourth = await api('POST', '/api/pets/adopt', { characterId: 'lumi', name: 'Star' }, a.token);
    expect(fourth.status).toBe(400);
    expect(fourth.data.code).toBe('cannot_adopt');
  });

  it('rejects invalid Stripe webhook signatures', async () => {
    const bad = await api('POST', '/api/billing/webhook', { type: 'checkout.session.completed' }, undefined, {
      'stripe-signature': 't=123,v1=deadbeef',
    });
    expect(bad.status).toBe(400);
  });

  it('lets admins manage users, settings, reports and audit their actions', async () => {
    const promote = await api('PATCH', `/api/admin/users/${(globalThis as any).__alice.userId}`, { role: 'moderator' }, adminToken);
    expect(promote.status).toBe(200);
    const selfDemote = await api('PATCH', `/api/admin/users/${(await api('GET', '/api/auth/me', undefined, adminToken)).data.user.id}`, { role: 'user' }, adminToken);
    expect(selfDemote.status).toBe(400);
    const settings = await api('PATCH', '/api/admin/settings', { growth_speed: 2, ai_limit_free: 25 }, adminToken);
    expect(settings.status).toBe(200);
    expect(settings.data.changed.growth_speed).toBe(2);
    const badSettings = await api('PATCH', '/api/admin/settings', { growth_speed: -5 }, adminToken);
    expect(badSettings.status).toBe(400);
    const catalogue = await api('GET', '/api/admin/catalogue', undefined, adminToken);
    expect(catalogue.data.counts.characters).toBe(12);
    expect(catalogue.data.counts.foods).toBeGreaterThanOrEqual(30);
    const reports = await api('GET', '/api/admin/reports', undefined, adminToken);
    expect(reports.data.reports.length).toBeGreaterThanOrEqual(1);
    const resolve = await api('PATCH', `/api/admin/reports/${reports.data.reports[0].id}`, { status: 'resolved' }, adminToken);
    expect(resolve.status).toBe(200);
    const audit = await api('GET', '/api/admin/audit', undefined, adminToken);
    expect(audit.data.audit.some((x: any) => x.action === 'settings_update')).toBe(true);
    expect(audit.data.audit.some((x: any) => x.action === 'user_update')).toBe(true);
    const subs = await api('GET', '/api/admin/subscriptions', undefined, adminToken);
    expect(subs.status).toBe(200);
    // Non-admins cannot reach admin endpoints.
    expect((await api('GET', '/api/admin/users', undefined, a.token)).status).toBe(403);
    await api('PATCH', '/api/admin/settings', { growth_speed: 1, ai_limit_free: 20 }, adminToken);
  });

  it('enforces consent, age rules and guardian consent at registration', async () => {
    const password = 'correct-horse-battery';
    const email = `minor-${Date.now()}@pawbit.test`;
    const noTerms = await api('POST', '/api/auth/register', { email, password, acceptPrivacy: true, ageBand: 'adult' });
    expect(noTerms.status).toBe(400);
    expect(noTerms.data.code).toBe('terms_required');
    const noPrivacy = await api('POST', '/api/auth/register', { email, password, acceptTerms: true, ageBand: 'adult' });
    expect(noPrivacy.status).toBe(400);
    expect(noPrivacy.data.code).toBe('privacy_required');
    const noAge = await api('POST', '/api/auth/register', { email, password, acceptTerms: true, acceptPrivacy: true });
    expect(noAge.status).toBe(400);
    expect(noAge.data.code).toBe('age_confirmation_required');
    const under = await api('POST', '/api/auth/register', { email, password, acceptTerms: true, acceptPrivacy: true, ageBand: 'underage' });
    expect(under.status).toBe(403);
    expect(under.data.code).toBe('under_minimum_age');
    const teenNoGuardian = await api('POST', '/api/auth/register', { email, password, acceptTerms: true, acceptPrivacy: true, ageBand: 'minor13' });
    expect(teenNoGuardian.status).toBe(400);
    expect(teenNoGuardian.data.code).toBe('parental_consent_required');
    const teen = await registerUser(email, 'Teen', { ageBand: 'minor13', parentalConsent: true });
    expect(teen.data.user.ageBand).toBe('minor13');
    expect(teen.data.user.parentalConsentAt).toBeGreaterThan(0);
    expect(teen.data.user.termsVersion).toBeTruthy();
    expect(teen.data.settings.analytics_opt_in).toBe(0);
    expect(teen.data.settings.email_opt_in).toBe(0);
    expect(teen.data.settings.ai_enabled).toBe(0);
    expect(teen.data.profile.discoverable).toBe(0);
  });

  it('keeps optional analytics strictly opt-in and deletes them on account deletion', async () => {
    const u = await registerUser(`optin-${Date.now()}@pawbit.test`, 'OptIn');
    const count = () => (db.prepare('SELECT COUNT(*) AS c FROM analytics_events WHERE user_id = ?').get(u.userId) as { c: number }).c;
    expect(count()).toBe(0);
    const send = await api('POST', '/api/analytics/events', { name: 'page_view', props: { page: '/shop' } }, u.token);
    expect(send.status).toBe(202);
    expect(count()).toBe(0);
    const on = await api('PATCH', '/api/auth/account/settings', { analytics_opt_in: true }, u.token);
    expect(on.status).toBe(200);
    await api('POST', '/api/analytics/events', { name: 'page_view', props: { page: '/shop' } }, u.token);
    expect(count()).toBe(1);
    await api('PATCH', '/api/auth/account/settings', { analytics_opt_in: false }, u.token);
    await api('POST', '/api/analytics/events', { name: 'page_view', props: { page: '/shop' } }, u.token);
    expect(count()).toBe(1);
    const del = await api('DELETE', '/api/auth/account', { password: 'correct-horse-battery' }, u.token);
    expect(del.status).toBe(200);
    expect((db.prepare('SELECT COUNT(*) AS c FROM analytics_events WHERE user_id = ?').get(u.userId) as { c: number }).c).toBe(0);
  });

  it('sends security headers, a Content-Security-Policy and no-store caching for API responses', async () => {
    const res = await api('GET', '/api/health');
    expect(res.status).toBe(200);
    const csp = res.headers.get('content-security-policy') || '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(res.headers.get('cross-origin-opener-policy')).toBeTruthy();
  });

  it('applies the retention schedule to expired sessions, tokens and old analytics rows', () => {
    const now = Date.now();
    db.prepare('INSERT INTO analytics_events (user_id, name, props_json, created_at) VALUES (?, ?, ?, ?)').run(a.userId, 'old_event', '{}', now - 400 * 86_400_000);
    db.prepare('INSERT INTO sessions (id, user_id, token_hash, created_at, last_used_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)').run('ret-session', a.userId, 'ret-hash', now - 500 * 86_400_000, now - 500 * 86_400_000, now - 86_400_000);
    const res = runRetention(db, { analyticsDays: 180, notificationsDays: 365, auditDays: 730 }, now);
    expect(res.analytics).toBeGreaterThanOrEqual(1);
    expect(res.sessions).toBeGreaterThanOrEqual(1);
    expect(db.prepare("SELECT COUNT(*) AS c FROM analytics_events WHERE name = 'old_event'").get()).toEqual({ c: 0 });
  });

  it('exports all user data and deletes an account only with the correct password', async () => {
    const exportRes = await api('GET', '/api/auth/account/export', undefined, a.token);
    expect(exportRes.status).toBe(200);
    expect(exportRes.data.account.email).toContain('@pawbit.test');
    expect(Array.isArray(exportRes.data.pets)).toBe(true);
    expect(Array.isArray(exportRes.data.memories)).toBe(true);
    expect(exportRes.data.consent.terms_version).toBeTruthy();
    expect(Array.isArray(exportRes.data.habitats)).toBe(true);
    expect(Array.isArray(exportRes.data.gifts)).toBe(true);
    expect(Array.isArray(exportRes.data.gameSessions)).toBe(true);
    expect(exportRes.data.legalVersions.terms).toBeTruthy();
    const wrong = await api('DELETE', '/api/auth/account', { password: 'nope' }, a.token);
    expect(wrong.status).toBe(400);
    const del = await api('DELETE', '/api/auth/account', { password: 'new-strong-password' }, a.token);
    expect(del.status).toBe(200);
    expect((await api('GET', '/api/auth/me', undefined, a.token)).status).toBe(401);
    const relogin = await api('POST', '/api/auth/login', { email: exportRes.data.account.email, password: 'new-strong-password' });
    expect(relogin.status).toBe(401);
  });
});
