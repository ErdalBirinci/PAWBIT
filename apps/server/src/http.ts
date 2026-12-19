import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DB } from './db';

/** Error with an HTTP status. Thrown inside handlers and converted by the error middleware. */
export class HttpError extends Error {
  status: number;
  code: string;
  extra?: Record<string, unknown>;
  constructor(status: number, message: string, code = 'error', extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  try {
    const expected = Buffer.from(parts[2], 'hex');
    const actual = scryptSync(password, parts[1], expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/**
 * Fixed-window rate limiter stored in SQLite, keyed by route bucket + identifier.
 * Counters survive restarts and are shared by every process using the same database file.
 */
export class RateLimiter {
  private checks = 0;
  constructor(private db: DB, private bucket: string, private limit: number, private windowMs: number) {}

  check(key: string): { ok: boolean; retryAfterSec: number } {
    const now = Date.now();
    let result: { ok: boolean; retryAfterSec: number };
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const row = this.db
        .prepare('SELECT window_start, count FROM rate_limits WHERE bucket = ? AND key = ?')
        .get(this.bucket, key) as { window_start: number; count: number } | undefined;
      if (!row || now - row.window_start >= this.windowMs) {
        this.db
          .prepare(
            'INSERT INTO rate_limits (bucket, key, window_start, count) VALUES (?, ?, ?, 1) ON CONFLICT(bucket, key) DO UPDATE SET window_start = excluded.window_start, count = 1',
          )
          .run(this.bucket, key, now);
        result = { ok: true, retryAfterSec: 0 };
      } else if (row.count >= this.limit) {
        result = { ok: false, retryAfterSec: Math.max(1, Math.ceil((row.window_start + this.windowMs - now) / 1000)) };
      } else {
        this.db.prepare('UPDATE rate_limits SET count = count + 1 WHERE bucket = ? AND key = ?').run(this.bucket, key);
        result = { ok: true, retryAfterSec: 0 };
      }
      this.db.exec('COMMIT');
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        /* transaction may already be closed */
      }
      throw err;
    }
    this.checks++;
    if (this.checks % 500 === 0) {
      // Opportunistic cleanup of expired windows so the table stays small.
      try {
        this.db.prepare('DELETE FROM rate_limits WHERE window_start < ?').run(now - Math.max(this.windowMs * 2, 3_600_000));
      } catch {
        /* cleanup is best-effort */
      }
    }
    return result;
  }
}

declare global {
  namespace Express {
    interface Request {
      locale?: string;
    }
  }
}

export interface AuthedRequest extends Request {
  locale?: string;
  userId?: string;
  sessionId?: string;
  userRole?: string;
  authMethod?: 'cookie' | 'bearer';
  emailVerified?: boolean;
}

export function clientIp(req: Request): string {
  // Express computes req.ip from X-Forwarded-For only when TRUST_PROXY is configured (app.set('trust proxy')).
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/** Parse a Cookie header into a record. */
export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

export const SESSION_COOKIE = 'pawbit_session';

export interface SessionUser {
  id: string;
  email: string;
  display_name: string;
  role: string;
  email_verified: number;
  disabled: number;
}

/** Attach req.userId when a valid bearer token or cookie session exists. Never throws. */
export function attachSession(db: DB, allowedOrigins: string[] = []): (req: AuthedRequest, _res: Response, next: NextFunction) => void {
  return (req, _res, next) => {
    try {
      const auth = req.headers.authorization || '';
      const origin = String(req.headers.origin || '');
      // Extensions are bearer-token clients. Chrome can attach the website cookie from the normal
      // profile to extension fetches; ignore it unless this exact extension origin is trusted, so an
      // unpacked extension login is not rejected as a cookie CSRF request.
      const untrustedExtensionOrigin = origin.startsWith('chrome-extension://') && !allowedOrigins.includes(origin);
      let token: string | null = null;
      if (auth.startsWith('Bearer ')) {
        token = auth.slice(7).trim();
        req.authMethod = 'bearer';
      } else if (!untrustedExtensionOrigin) {
        const cookies = parseCookies(req.headers.cookie);
        if (cookies[SESSION_COOKIE]) {
          token = cookies[SESSION_COOKIE];
          req.authMethod = 'cookie';
        }
      }
      if (token) {
        const row = db
          .prepare(
            `SELECT s.id AS session_id, s.expires_at, s.revoked_at, u.id, u.email, u.display_name, u.role, u.email_verified, u.disabled
             FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
          )
          .get(sha256(token)) as
          | (SessionUser & { session_id: string; expires_at: number; revoked_at: number | null })
          | undefined;
        if (row && !row.revoked_at && row.expires_at > Date.now() && !row.disabled) {
          req.userId = row.id;
          req.sessionId = row.session_id;
          req.userRole = row.role;
          req.emailVerified = !!row.email_verified;
          // Touch last_used_at at most once per 5 minutes to keep writes cheap.
          if (Math.random() < 0.02) {
            db.prepare('UPDATE sessions SET last_used_at = ? WHERE id = ?').run(Date.now(), row.session_id);
          }
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  if (!req.userId) {
    next(new HttpError(401, 'Please sign in to continue.', 'unauthenticated'));
    return;
  }
  next();
}

export function requireAdmin(req: AuthedRequest, _res: Response, next: NextFunction): void {
  if (!req.userId) return next(new HttpError(401, 'Please sign in to continue.', 'unauthenticated'));
  if (req.userRole !== 'admin' || !req.emailVerified) return next(new HttpError(403, 'Administrator access is required.', 'forbidden'));
  next();
}

/** CSRF guard for cookie-authenticated state-changing requests. Bearer requests are not cookie-based. */
export function csrfGuard(allowedOrigins: string[]) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    const method = req.method.toUpperCase();
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return next();
    if (req.authMethod !== 'cookie') return next();
    const origin = req.headers.origin;
    if (!origin) {
      // Same-origin form posts without Origin are unusual for this API; require it for cookie writes.
      const referer = req.headers.referer;
      if (!referer) return next(new HttpError(403, 'Missing request origin.', 'csrf'));
      try {
        const refOrigin = new URL(referer).origin;
        if (isAllowedOrigin(refOrigin, allowedOrigins)) return next();
      } catch {
        /* fallthrough */
      }
      return next(new HttpError(403, 'Request origin is not allowed.', 'csrf'));
    }
    if (isAllowedOrigin(origin, allowedOrigins)) return next();
    return next(new HttpError(403, 'Request origin is not allowed.', 'csrf'));
  };
}

export function isAllowedOrigin(origin: string, allowed: string[]): boolean {
  // Extension origins must be listed explicitly in EXTENSION_ORIGINS; there is no wildcard trust.
  return allowed.includes(origin);
}

/** Wrap an async express handler so errors reach the error middleware. */
export function ah(fn: (req: AuthedRequest, res: Response, next: NextFunction) => unknown | Promise<unknown>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
