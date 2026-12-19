import { Router, type Response } from 'express';
import { z } from 'zod';
import { getEntitlements } from '@pawbit/engine';
import type { DB } from '../db';
import type { Env } from '../env';
import {
  HttpError,
  SESSION_COOKIE,
  type AuthedRequest,
  ah,
  clientIp,
  hashPassword,
  randomToken,
  RateLimiter,
  requireAuth,
  sha256,
  verifyPassword,
} from '../http';
import {
  addItem,
  contextFor,
  entitlementsFor,
  getProfile,
  getSettings,
  getUnreadNotifications,
  getWallet,
  notify,
  publicUser,
  tierFor,
  trackAnalytics,
  userTimezone,
  type UserRow,
} from '../domain';
import { cleanText, parseBody } from '../validate';
import { getCharacter, LEGAL } from '@pawbit/engine';
import { sendSmtpMail, smtpConfigured } from '../email';
import { emailText, normalizeLocale, requestLocale, type Locale } from '../i18n';

export interface RouteCtx {
  db: DB;
  env: Env;
}

const STARTER_FOODS: [string, number][] = [
  ['apple', 3],
  ['carrot', 2],
  ['berries', 2],
  ['fish-plate', 1],
  ['berry-cake', 1],
];

export function createSession(db: DB, env: Env, userId: string, req: AuthedRequest, deviceName: string, deviceKind: string): { token: string; sessionId: string; expiresAt: number } {
  const token = randomToken(32);
  const sessionId = crypto.randomUUID();
  const now = Date.now();
  const expiresAt = now + env.sessionDays * 86_400_000;
  db.prepare(
    'INSERT INTO sessions (id, user_id, token_hash, device_name, device_kind, user_agent, created_at, last_used_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(sessionId, userId, sha256(token), cleanText(deviceName, 60) || 'Browser', cleanText(deviceKind, 20) || 'web', String(req.headers['user-agent'] || '').slice(0, 300), now, now, expiresAt);
  return { token, sessionId, expiresAt };
}

export function setSessionCookie(res: Response, env: Env, token: string): void {
  const parts = [`${SESSION_COOKIE}=${token}`, 'HttpOnly', 'Path=/', `SameSite=${env.cookieSameSite}`, `Max-Age=${env.sessionDays * 86400}`];
  if (env.cookieSameSite === 'None' || env.nodeEnv === 'production' || env.appUrl.startsWith('https://')) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response, env?: Pick<Env, 'cookieSameSite'>): void {
  const sameSite = env?.cookieSameSite ?? 'Lax';
  const parts = [`${SESSION_COOKIE}=`, 'HttpOnly', 'Path=/', `SameSite=${sameSite}`, 'Max-Age=0'];
  if (sameSite === 'None') parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function createEmailToken(db: DB, userId: string, kind: 'verify' | 'reset', ttlMs: number): string {
  const token = randomToken(24);
  db.prepare('UPDATE email_tokens SET used_at = ? WHERE user_id = ? AND kind = ? AND used_at IS NULL').run(Date.now(), userId, kind);
  db.prepare('INSERT INTO email_tokens (id, user_id, kind, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    userId,
    kind,
    sha256(token),
    Date.now() + ttlMs,
    Date.now(),
  );
  return token;
}

/** Add operator identity and legal links to every transactional e-mail. */
function emailFooter(env: Env, locale: Locale = 'en'): string {
  return emailText(locale, 'footer', {
    product: LEGAL.productName,
    operator: LEGAL.operatorName,
    appUrl: env.appUrl,
    contact: env.contactEmail,
  });
}

/**
 * Deliver a transactional e-mail. Console mode logs the message (development).
 * SMTP mode sends it through the configured provider; if SMTP is not configured the message is
 * logged as unavailable instead of being silently dropped.
 */
export function deliverEmail(env: Env, to: string, subject: string, text: string, locale: Locale = 'en'): 'console' | 'smtp' | 'smtp_unavailable' {
  const body = text + emailFooter(env, locale);
  if (env.emailMode === 'smtp' && smtpConfigured(env)) {
    void sendSmtpMail(env, to, subject, body).catch((err) => {
      // eslint-disable-next-line no-console
      console.error(`[email:smtp_error] to=${to} subject="${subject}":`, err instanceof Error ? err.message : err);
    });
    return 'smtp';
  }
  const mode = env.emailMode === 'smtp' ? 'smtp_unavailable' : 'console';
  // Never write the body to logs: it can contain one-time verification or reset tokens.
  // eslint-disable-next-line no-console
  console.log(`[email:${mode}] to=${to} subject="${subject}" body="[redacted]"`);
  return mode;
}

const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254);
const passwordSchema = z
  .string()
  .min(10, 'Password must have at least 10 characters.')
  .max(128, 'Password is too long.')
  .refine((v) => new Set(v).size >= 3 && !/^(?:password|qwerty|letmein|iloveyou|123456)/i.test(v), 'Choose a stronger password.');
// A real scrypt hash used when an email is unknown, so login timing does not reveal account existence.
const DUMMY_PASSWORD_HASH = hashPassword(randomToken(18));

export function authRouter({ db, env }: RouteCtx): Router {
  const r = Router();
  const registerLimit = new RateLimiter(db, 'auth:register', 30, 10 * 60_000);
  const loginLimit = new RateLimiter(db, 'auth:login', 20, 10 * 60_000);
  const loginIpLimit = new RateLimiter(db, 'auth:login-ip', 40, 10 * 60_000);
  const forgotLimit = new RateLimiter(db, 'auth:forgot', 6, 10 * 60_000);
  const resendLimit = new RateLimiter(db, 'auth:resend', 5, 10 * 60_000);

  // Dev links are an explicit opt-in (PAWBIT_DEV_LINKS=1) and are disabled in production.
  const isDevLink = env.devLinks && env.emailMode === 'console';

  function authPayload(userId: string, req: AuthedRequest) {
    const user = publicUser(db, userId);
    const profile = getProfile(db, userId);
    const tier = tierFor(db, userId);
    const ent = entitlementsFor(db, userId);
    return {
      user,
      profile,
      settings: getSettings(db, userId),
      wallet: getWallet(db, userId),
      tier,
      entitlements: ent,
      unreadNotifications: getUnreadNotifications(db, userId),
    };
  }

  r.post(
    '/register',
    ah((req, res) => {
      const locale = requestLocale(req);
      const ip = clientIp(req);
      const lim = registerLimit.check(ip);
      if (!lim.ok) throw new HttpError(429, 'Too many sign-up attempts. Please wait a little.', 'rate_limited', { retryAfterSec: lim.retryAfterSec });
      const body = parseBody(
        z.object({
          email: emailSchema,
          password: passwordSchema,
          displayName: z.string().trim().min(1).max(30).optional(),
          timezone: z.string().max(64).optional(),
          deviceName: z.string().max(60).optional(),
          acceptTerms: z.boolean().optional(),
          acceptPrivacy: z.boolean().optional(),
          ageBand: z.enum(['adult', 'minor16', 'minor13', 'underage']).optional(),
          parentalConsent: z.boolean().optional(),
          deviceKind: z.enum(['web', 'extension']).optional(),
          // Cross-site web builds (for example GitHub Pages) ask for a bearer token as a fallback when third-party cookies are blocked.
          sessionTransport: z.enum(['cookie', 'bearer']).optional(),
        }),
        req.body,
      );
      // Demonstrable consent (GDPR Art. 7) and age rules (GDPR Art. 8, COPPA, US state child-safety laws).
      if (!body.acceptTerms) throw new HttpError(400, 'You must accept the Terms of Service.', 'terms_required');
      if (!body.acceptPrivacy) throw new HttpError(400, 'You must accept the Privacy Policy.', 'privacy_required');
      if (!body.ageBand) throw new HttpError(400, 'Confirm your age group to create an account.', 'age_confirmation_required');
      if (body.ageBand === 'underage') throw new HttpError(403, `You must be at least ${LEGAL.minimumAge} years old to create an account.`, 'under_minimum_age');
      if (body.ageBand === 'minor13' && !body.parentalConsent) {
        throw new HttpError(400, 'A parent or guardian must agree to the Terms and Privacy Policy for users aged 13 to 15.', 'parental_consent_required');
      }
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(body.email) as { id: string } | undefined;
      if (existing) throw new HttpError(409, 'An account with this email already exists.', 'email_taken');

      const now = Date.now();
      const userId = crypto.randomUUID();
      const displayName = cleanText(body.displayName || body.email.split('@')[0] || 'Friend', 30) || 'Friend';
      // Admin access is never granted at sign-up. ADMIN_EMAIL is promoted only after the address is verified.
      const role = 'user';
      const isMinor = body.ageBand !== 'adult';
      const parentalConsentAt = body.ageBand === 'minor13' ? now : null;
      const tz = (body.timezone || 'UTC').slice(0, 64);
      let tzSafe = 'UTC';
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
        tzSafe = tz;
      } catch {
        /* keep UTC */
      }

      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(
          'INSERT INTO users (id, email, password_hash, display_name, role, email_verified, terms_version, terms_accepted_at, privacy_version, privacy_accepted_at, age_band, age_confirmed_at, parental_consent_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ).run(
          userId,
          body.email,
          hashPassword(body.password),
          displayName,
          role,
          LEGAL.termsVersion,
          now,
          LEGAL.privacyVersion,
          now,
          body.ageBand,
          now,
          parentalConsentAt,
          now,
          now,
        );
        // Minors are private by default (no search listing, no optional analytics or AI chat until they opt in).
        db.prepare('INSERT INTO user_profiles (user_id, bio, timezone, locale, theme, discoverable) VALUES (?, ?, ?, ?, ?, ?)').run(userId, '', tzSafe, locale, 'dark', isMinor ? 0 : 1);
        db.prepare(
          'INSERT INTO user_settings (user_id, ai_enabled, analytics_opt_in, email_opt_in, updated_at) VALUES (?, ?, 0, 0, ?)',
        ).run(userId, isMinor ? 0 : 1, now);
        db.prepare('INSERT INTO wallets (user_id, coins, gems) VALUES (?, 150, 5)').run(userId);
        db.prepare('INSERT INTO subscriptions (user_id, tier, status, provider, updated_at) VALUES (?, ?, ?, ?, ?)').run(userId, 'free', 'inactive', 'none', now);
        for (const [foodId, qty] of STARTER_FOODS) addItem(db, userId, 'food', foodId, qty);
        addItem(db, userId, 'item', 'medicine', 2);
        addItem(db, userId, 'item', 'vitamins', 1);
        for (const itemId of ['cozy-mat', 'leafy-plant', 'wall-starlight', 'floor-wood']) addItem(db, userId, 'item', itemId, 1);
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      const verifyToken = createEmailToken(db, userId, 'verify', 24 * 3_600_000);
      const verifyUrl = `${env.appUrl}/verify-email?token=${verifyToken}`;
      const emailMode = deliverEmail(env, body.email, emailText(locale, 'welcomeSubject'), emailText(locale, 'welcomeBody', { url: verifyUrl }), locale);
      notify(db, userId, 'system', 'Welcome to PAWBIT!', 'Adopt your first companion and start your adventure together.', {}, { key: 'welcome.title', bodyKey: 'welcome.body' });
      trackAnalytics(db, userId, 'register', {});
      const deviceKind = body.deviceKind || 'web';
      const session = createSession(db, env, userId, req, body.deviceName || (deviceKind === 'extension' ? 'Chrome Extension' : 'Web browser'), deviceKind);
      setSessionCookie(res, env, session.token);
      res.status(201).json({
        ...authPayload(userId, req),
        // The browser extension and cross-site web builds need a bearer token; same-origin web relies on the HttpOnly cookie.
        ...(deviceKind === 'extension' || body.sessionTransport === 'bearer' ? { token: session.token } : {}),
        emailVerification: {
          required: true,
          mode: emailMode,
          devVerificationUrl: isDevLink ? verifyUrl : undefined,
        },
      });
    }),
  );

  r.post(
    '/login',
    ah((req, res) => {
      const ipLim = loginIpLimit.check(clientIp(req));
      if (!ipLim.ok) throw new HttpError(429, 'Too many sign-in attempts. Please wait a little.', 'rate_limited', { retryAfterSec: ipLim.retryAfterSec });
      const lim = loginLimit.check(`${clientIp(req)}:${String(req.body?.email || '').toLowerCase()}`);
      if (!lim.ok) throw new HttpError(429, 'Too many sign-in attempts. Please wait a little.', 'rate_limited', { retryAfterSec: lim.retryAfterSec });
      const body = parseBody(
        z.object({
          email: emailSchema,
          password: z.string().min(1).max(200),
          deviceName: z.string().max(60).optional(),
          deviceKind: z.enum(['web', 'extension']).optional(),
          sessionTransport: z.enum(['cookie', 'bearer']).optional(),
        }),
        req.body,
      );
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(body.email) as UserRow | undefined;
      // Always run scrypt (with a dummy hash for unknown emails) so response time does not reveal accounts.
      const passwordOk = verifyPassword(body.password, user?.password_hash || DUMMY_PASSWORD_HASH);
      if (!user || !passwordOk) {
        throw new HttpError(401, 'Email or password is not correct.', 'invalid_credentials');
      }
      if (user.disabled) throw new HttpError(403, 'This account has been disabled.', 'account_disabled');
      const deviceKind = body.deviceKind || 'web';
      const session = createSession(db, env, user.id, req, body.deviceName || (deviceKind === 'extension' ? 'Chrome Extension' : 'Web browser'), deviceKind);
      setSessionCookie(res, env, session.token);
      trackAnalytics(db, user.id, 'login', { kind: deviceKind });
      res.json({ ...authPayload(user.id, req), ...(deviceKind === 'extension' || body.sessionTransport === 'bearer' ? { token: session.token } : {}) });
    }),
  );

  r.post(
    '/logout',
    ah((req, res) => {
      if (req.sessionId) db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(Date.now(), req.sessionId);
      clearSessionCookie(res, env);
      res.json({ ok: true });
    }),
  );

  r.get(
    '/me',
    requireAuth,
    ah((req, res) => {
      res.json({
        ...authPayload(req.userId!, req),
        features: {
          aiConfigured: !!env.aiApiKey,
          aiEnabled: getSettings(db, req.userId!).ai_enabled !== 0,
          stripeConfigured: !!(env.stripeSecretKey && env.stripePriceId),
          devBilling: env.devBilling,
          emailMode: env.emailMode,
        },
      });
    }),
  );

  r.post(
    '/verify-email',
    ah((req, res) => {
      const body = parseBody(z.object({ token: z.string().min(10).max(200) }), req.body);
      const row = db
        .prepare('SELECT id, user_id, expires_at, used_at FROM email_tokens WHERE token_hash = ? AND kind = ?')
        .get(sha256(body.token), 'verify') as { id: string; user_id: string; expires_at: number; used_at: number | null } | undefined;
      if (!row || row.used_at || row.expires_at < Date.now()) throw new HttpError(400, 'This verification link is invalid or has expired.', 'invalid_token');
      const now = Date.now();
      const target = db.prepare('SELECT email, disabled FROM users WHERE id = ?').get(row.user_id) as { email: string; disabled: number } | undefined;
      db.prepare('UPDATE email_tokens SET used_at = ? WHERE id = ?').run(now, row.id);
      db.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').run(now, row.user_id);
      // Bootstrap admin only after the address is verified (proves mailbox control).
      if (target && !target.disabled && env.adminEmail && target.email.toLowerCase() === env.adminEmail) {
        db.prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE id = ? AND role = 'user'").run(now, row.user_id);
      }
      res.json({ ok: true, message: 'Email verified. Thank you!' });
    }),
  );

  r.post(
    '/resend-verification',
    requireAuth,
    ah((req, res) => {
      const user = db.prepare('SELECT id, email, email_verified FROM users WHERE id = ?').get(req.userId!) as { id: string; email: string; email_verified: number };
      if (user.email_verified) return res.json({ ok: true, alreadyVerified: true });
      const rlim = resendLimit.check(req.userId!);
      if (!rlim.ok) throw new HttpError(429, 'Please wait a little before requesting another email.', 'rate_limited', { retryAfterSec: rlim.retryAfterSec });
      const token = createEmailToken(db, user.id, 'verify', 24 * 3_600_000);
      const url = `${env.appUrl}/verify-email?token=${token}`;
      const locale = normalizeLocale(getProfile(db, user.id).locale);
      const mode = deliverEmail(env, user.email, emailText(locale, 'verifySubject'), emailText(locale, 'verifyBody', { url }), locale);
      res.json({ ok: true, mode, devVerificationUrl: isDevLink ? url : undefined });
    }),
  );

  r.post(
    '/forgot-password',
    ah((req, res) => {
      const lim = forgotLimit.check(clientIp(req));
      if (!lim.ok) throw new HttpError(429, 'Please wait a little before trying again.', 'rate_limited');
      const body = parseBody(z.object({ email: emailSchema }), req.body);
      const user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(body.email) as { id: string; email: string } | undefined;
      let devResetUrl: string | undefined;
      if (user) {
        const token = createEmailToken(db, user.id, 'reset', 3_600_000);
        const url = `${env.appUrl}/reset-password?token=${token}`;
        const locale = user ? normalizeLocale(getProfile(db, user.id).locale) : requestLocale(req);
        deliverEmail(env, user.email, emailText(locale, 'resetSubject'), emailText(locale, 'resetBody', { url }), locale);
        if (isDevLink) devResetUrl = url;
      }
      // Always the same response so account existence is not revealed in production.
      res.json({ ok: true, message: 'If that email has an account, a reset link has been sent.', devResetUrl });
    }),
  );

  r.post(
    '/reset-password',
    ah((req, res) => {
      const body = parseBody(z.object({ token: z.string().min(10).max(200), password: passwordSchema }), req.body);
      const row = db
        .prepare('SELECT id, user_id, expires_at, used_at FROM email_tokens WHERE token_hash = ? AND kind = ?')
        .get(sha256(body.token), 'reset') as { id: string; user_id: string; expires_at: number; used_at: number | null } | undefined;
      if (!row || row.used_at || row.expires_at < Date.now()) throw new HttpError(400, 'This reset link is invalid or has expired.', 'invalid_token');
      const now = Date.now();
      db.prepare('UPDATE email_tokens SET used_at = ? WHERE id = ?').run(now, row.id);
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hashPassword(body.password), now, row.user_id);
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, row.user_id);
      clearSessionCookie(res, env);
      res.json({ ok: true, message: 'Your password has been updated. Please sign in.' });
    }),
  );

  // ── Account management ──────────────────────────────────────────────
  r.patch(
    '/account/profile',
    requireAuth,
    ah((req, res) => {
      const body = parseBody(
        z.object({
          displayName: z.string().trim().min(1).max(30).optional(),
          bio: z.string().max(280).optional(),
          timezone: z.string().max(64).optional(),
          locale: z.enum(['en', 'fi', 'tr', 'de', 'fr', 'es']).optional(),
          theme: z.enum(['dark', 'light']).optional(),
          discoverable: z.boolean().optional(),
        }),
        req.body,
      );
      const userId = req.userId!;
      const now = Date.now();
      if (body.displayName !== undefined) {
        db.prepare('UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?').run(cleanText(body.displayName, 30), now, userId);
      }
      if (body.timezone !== undefined) {
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: body.timezone }).format(new Date());
        } catch {
          throw new HttpError(400, 'Unknown time zone.', 'validation');
        }
      }
      const fields: Record<string, string | number> = {};
      if (body.bio !== undefined) fields.bio = cleanText(body.bio, 280);
      if (body.timezone !== undefined) fields.timezone = body.timezone;
      if (body.locale !== undefined) fields.locale = body.locale;
      if (body.theme !== undefined) fields.theme = body.theme;
      if (body.discoverable !== undefined) fields.discoverable = body.discoverable ? 1 : 0;
      const keys = Object.keys(fields);
      if (keys.length > 0) {
        db.prepare(`UPDATE user_profiles SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE user_id = ?`).run(...keys.map((k) => fields[k]), userId);
      }
      res.json({ ok: true, user: publicUser(db, userId), profile: getProfile(db, userId) });
    }),
  );

  const settingKeys = {
    ai_enabled: 'bool',
    voice_enabled: 'bool',
    voice_style: 'enum',
    voice_rate: 'num',
    voice_volume: 'num',
    notif_reminders: 'bool',
    notif_achievements: 'bool',
    notif_events: 'bool',
    notif_social: 'bool',
    notif_browser_greeting: 'bool',
    extension_overlay_enabled: 'bool',
    extension_excluded_sites: 'text',
    extension_size: 'enum2',
    extension_opacity: 'num',
    extension_anim_rate: 'enum3',
    analytics_opt_in: 'bool',
    email_opt_in: 'bool',
  } as const;

  r.patch(
    '/account/settings',
    requireAuth,
    ah((req, res) => {
      const raw = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const updates: [string, number | string][] = [];
      for (const [key, kind] of Object.entries(settingKeys)) {
        if (!(key in raw)) continue;
        const v = raw[key];
        if (kind === 'bool') updates.push([key, v ? 1 : 0]);
        else if (kind === 'num') updates.push([key, Math.max(0, Math.min(key === 'voice_volume' ? 1 : key === 'voice_rate' ? 2 : 1, Number(v) || 0))]);
        else if (kind === 'enum') updates.push([key, ['playful', 'calm', 'bright', 'deep'].includes(String(v)) ? String(v) : 'playful']);
        else if (kind === 'enum2') updates.push([key, ['small', 'medium', 'large'].includes(String(v)) ? String(v) : 'medium']);
        else if (kind === 'enum3') updates.push([key, ['calm', 'normal', 'lively'].includes(String(v)) ? String(v) : 'normal']);
        else {
          const text = String(v ?? '').slice(0, 2000);
          updates.push([key, text]);
        }
      }
      if (updates.length > 0) {
        db.prepare(`UPDATE user_settings SET ${updates.map(([k]) => `${k} = ?`).join(', ')}, updated_at = ? WHERE user_id = ?`).run(
          ...updates.map(([, v]) => v),
          Date.now(),
          req.userId!,
        );
      }
      res.json({ ok: true, settings: getSettings(db, req.userId!) });
    }),
  );

  r.post(
    '/account/password',
    requireAuth,
    ah((req, res) => {
      const body = parseBody(z.object({ currentPassword: z.string().min(1).max(200), newPassword: passwordSchema }), req.body);
      const userId = req.userId!;
      const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as { password_hash: string };
      if (!verifyPassword(body.currentPassword, user.password_hash)) throw new HttpError(400, 'Current password is not correct.', 'invalid_password');
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hashPassword(body.newPassword), Date.now(), userId);
      // Revoke every other session; keep the current one signed in.
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL').run(Date.now(), userId, req.sessionId || '');
      res.json({ ok: true });
    }),
  );

  r.get(
    '/account/devices',
    requireAuth,
    ah((req, res) => {
      const rows = db
        .prepare(
          'SELECT id, device_name, device_kind, created_at, last_used_at, expires_at, revoked_at FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY last_used_at DESC',
        )
        .all(req.userId!, Date.now()) as Record<string, unknown>[];
      res.json({
        devices: rows.map((d) => ({
          id: d.id,
          name: d.device_name,
          kind: d.device_kind,
          createdAt: d.created_at,
          lastUsedAt: d.last_used_at,
          expiresAt: d.expires_at,
          current: d.id === req.sessionId,
        })),
      });
    }),
  );

  r.delete(
    '/account/devices/:id',
    requireAuth,
    ah((req, res) => {
      const id = String(req.params.id);
      if (id === req.sessionId) throw new HttpError(400, 'Use sign out to end the current session.', 'current_device');
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ?').run(Date.now(), id, req.userId!);
      res.json({ ok: true });
    }),
  );

  r.get(
    '/account/export',
    requireAuth,
    ah((req, res) => {
      const userId = req.userId!;
      const data = {
        exportedAt: new Date().toISOString(),
        account: publicUser(db, userId),
        profile: getProfile(db, userId),
        settings: getSettings(db, userId),
        wallet: getWallet(db, userId),
        pets: db.prepare('SELECT * FROM pets WHERE user_id = ?').all(userId),
        evolutionHistory: db.prepare('SELECT e.* FROM pet_evolution_history e JOIN pets p ON p.id = e.pet_id WHERE p.user_id = ?').all(userId),
        memories: db.prepare('SELECT * FROM pet_memories WHERE user_id = ?').all(userId),
        conversations: db.prepare('SELECT * FROM pet_conversations WHERE user_id = ?').all(userId),
        diary: db.prepare('SELECT * FROM pet_diary_entries WHERE user_id = ?').all(userId),
        inventory: db.prepare('SELECT * FROM inventory WHERE user_id = ?').all(userId),
        transactions: db.prepare('SELECT * FROM transactions WHERE user_id = ?').all(userId),
        achievements: db.prepare('SELECT * FROM user_achievements WHERE user_id = ?').all(userId),
        quests: db.prepare('SELECT * FROM quest_progress WHERE user_id = ?').all(userId),
        gameScores: db.prepare('SELECT * FROM game_scores WHERE user_id = ?').all(userId),
        friends: db.prepare('SELECT friend_id, created_at FROM friendships WHERE user_id = ?').all(userId),
        notifications: db.prepare('SELECT * FROM notifications WHERE user_id = ?').all(userId),
        subscription: db.prepare('SELECT * FROM subscriptions WHERE user_id = ?').get(userId),
        consent: db
          .prepare('SELECT terms_version, terms_accepted_at, privacy_version, privacy_accepted_at, age_band, age_confirmed_at, parental_consent_at FROM users WHERE id = ?')
          .get(userId),
        habitats: db.prepare('SELECT h.* FROM habitats h JOIN pets p ON p.id = h.pet_id WHERE p.user_id = ?').all(userId),
        equipment: db.prepare('SELECT e.* FROM equipment e JOIN pets p ON p.id = e.pet_id WHERE p.user_id = ?').all(userId),
        gameSessions: db.prepare('SELECT * FROM game_sessions WHERE user_id = ?').all(userId),
        postcards: db.prepare('SELECT * FROM feed_posts WHERE user_id = ?').all(userId),
        visits: db.prepare('SELECT * FROM pet_visits WHERE visitor_user_id = ? OR host_user_id = ?').all(userId, userId),
        gifts: db.prepare('SELECT * FROM gifts WHERE from_user_id = ? OR to_user_id = ?').all(userId, userId),
        friendRequests: db.prepare('SELECT * FROM friend_requests WHERE from_user_id = ? OR to_user_id = ?').all(userId, userId),
        legalVersions: { terms: LEGAL.termsVersion, privacy: LEGAL.privacyVersion, cookies: LEGAL.cookiesVersion, updatedAt: LEGAL.updatedAt },
      };
      trackAnalytics(db, userId, 'data_export', {});
      res.setHeader('Content-Disposition', 'attachment; filename="pawbit-data-export.json"');
      res.json(data);
    }),
  );

  r.delete(
    '/account',
    requireAuth,
    ah((req, res) => {
      const body = parseBody(z.object({ password: z.string().min(1).max(200) }), req.body);
      const userId = req.userId!;
      const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as { password_hash: string };
      if (!verifyPassword(body.password, user.password_hash)) throw new HttpError(400, 'Password is not correct.', 'invalid_password');
      // Hard delete inside one transaction. Tables without an ON DELETE CASCADE foreign key are cleaned up explicitly.
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM analytics_events WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM subscription_events WHERE user_id = ? OR payload_json LIKE ?').run(userId, `%${userId}%`);
        db.prepare('UPDATE reports SET target_user_id = NULL WHERE target_user_id = ?').run(userId);
        db.prepare("UPDATE admin_audit_log SET admin_user_id = 'deleted-user', target = 'deleted-user' WHERE admin_user_id = ? OR target = ?").run(userId, userId);
        db.prepare('DELETE FROM users WHERE id = ?').run(userId);
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
      clearSessionCookie(res, env);
      res.json({ ok: true, deleted: true });
    }),
  );

  return r;
}
