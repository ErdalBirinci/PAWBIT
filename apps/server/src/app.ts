import express, { type NextFunction, type Response } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DB } from './db';
import type { Env } from './env';
import { REPO_ROOT } from './env';
import {
  HttpError,
  RateLimiter,
  attachSession,
  clientIp,
  csrfGuard,
  type AuthedRequest,
} from './http';
import {
  cleanText,
} from './validate';
import {
  getSettings,
  publicUser,
  trackAnalytics,
} from './domain';
import { authRouter } from './routes/auth';
import { localizeStoredI18n, requestLocale, tMessage, type Locale } from './i18n';
import { petsRouter } from './routes/pets';
import { aiRouter } from './routes/ai';
import { gamesRouter } from './routes/games';
import { commerceRouter } from './routes/commerce';
import { socialRouter } from './routes/social';
import { adminRouter } from './routes/admin';

const ALLOWED_ANALYTICS = new Set([
  'page_view',
  'landing_cta_click',
  'character_preview',
  'adoption_started',
  'onboarding_step',
  'game_started',
  'game_abandoned',
  'mini_game_ui_open',
  'voice_used',
  'extension_open',
  'help_opened',
]);

export function createApp(env: Env, db: DB): express.Express {
  const app = express();
  app.disable('x-powered-by');
  // Trust X-Forwarded-For only for the configured number of proxy hops (default 0).
  app.set('trust proxy', env.trustProxy || false);

  // Security headers for an API + SPA host.
  // Fonts, scripts and styles are all served from this origin; Stripe redirects are top-level navigations.
  const connectOrigins = ['\'self\'', ...env.allowedOrigins.filter((o) => /^https?:\/\//.test(o)).map((o) => new URL(o).origin)].filter((v, i, a) => a.indexOf(v) === i).join(' ');
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' blob:",
    `connect-src ${connectOrigins}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ');
  app.use((_req, res, next) => {
    res.setHeader('Content-Security-Policy', csp);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'microphone=(self), camera=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    if (env.nodeEnv === 'production' || env.appUrl.startsWith('https://')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // API responses carry personal data: never let browsers or shared caches store them.
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // CORS for the web origin and Chrome extension pages.
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && env.allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Pawbit-Locale, Accept-Language');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(
    express.json({
      limit: '256kb',
      verify: (req, _res, buf) => {
        (req as unknown as { rawBody?: Buffer }).rawBody = Buffer.from(buf);
      },
    }),
  );

  app.use(attachSession(db, env.allowedOrigins));
  // Resolve request language and localize top-level API messages (errors, success messages, validation notes).
  app.use((req, res, next) => {
    const locale: Locale = requestLocale(req, db);
    (req as AuthedRequest).locale = locale;
    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (body && typeof body === 'object' && !Array.isArray(body)) {
        const source = body as Record<string, unknown>;
        const out: Record<string, unknown> = { ...source };
        if (typeof out.error === 'string') out.error = tMessage(locale, out.error);
        if (typeof out.message === 'string') out.message = tMessage(locale, out.message);
        if (typeof out.note === 'string') out.note = tMessage(locale, out.note);
        if (Array.isArray(out.issues)) {
          out.issues = out.issues.map((item) => {
            if (item && typeof item === 'object' && typeof (item as { message?: unknown }).message === 'string') {
              return { ...(item as Record<string, unknown>), message: tMessage(locale, (item as { message: string }).message) };
            }
            return item;
          });
        }
        originalJson(out);
        return;
      }
      originalJson(body);
    }) as typeof res.json;
    next();
  });
  app.use(csrfGuard(env.allowedOrigins));

  // General API rate limit.
  const generalLimit = new RateLimiter(db, 'general', 900, 60_000);
  app.use('/api', (req, res, next) => {
    const lim = generalLimit.check(clientIp(req));
    if (!lim.ok) {
      res.setHeader('Retry-After', String(lim.retryAfterSec));
      res.status(429).json({ error: 'Too many requests. Please slow down a little.', code: 'rate_limited' });
      return;
    }
    next();
  });

  const ctx = { db, env };

  app.get('/api/health', (_req, res) => {
    // Public health check: no configuration or feature details.
    res.json({ ok: true, name: 'pawbit-api', version: '1.0.0', time: Date.now() });
  });

  app.use('/api/auth', authRouter(ctx));

  // Notifications
  app.get('/api/notifications', requireAuthLocal, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT id, kind, title, body, data_json, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60')
      .all(req.userId!) as Record<string, unknown>[];
    const locale = (req.locale as Locale | undefined) || requestLocale(req, db);
    res.json({
      notifications: rows.map((n) => {
        const rawData = JSON.parse(String(n.data_json || '{}')) as Record<string, unknown>;
        const loc = localizeStoredI18n(locale, rawData);
        return {
          id: n.id,
          kind: n.kind,
          title: locale !== 'en' && loc.title ? loc.title : n.title,
          body: locale !== 'en' && loc.body ? loc.body : n.body,
          data: loc.cleanData,
          readAt: n.read_at,
          createdAt: n.created_at,
        };
      }),
    });
  });
  app.post('/api/notifications/read-all', requireAuthLocal, (req: AuthedRequest, res) => {
    db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(Date.now(), req.userId!);
    res.json({ ok: true });
  });
  app.post('/api/notifications/:id/read', requireAuthLocal, (req: AuthedRequest, res) => {
    db.prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?').run(Date.now(), Number(req.params.id), req.userId!);
    res.json({ ok: true });
  });

  // Privacy-conscious product analytics: allow-listed event names, no page content, opt-out respected.
  app.post('/api/analytics/events', (req: AuthedRequest, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const name = String(body.name || '');
    if (!ALLOWED_ANALYTICS.has(name)) {
      res.status(400).json({ error: 'Unknown analytics event.', code: 'validation' });
      return;
    }
    const rawProps = body.props && typeof body.props === 'object' ? (body.props as Record<string, unknown>) : {};
    const props: Record<string, string | number | boolean> = {};
    let count = 0;
    for (const [k, v] of Object.entries(rawProps)) {
      if (count >= 12) break;
      if (typeof k !== 'string' || k.length > 40) continue;
      if (typeof v === 'number' || typeof v === 'boolean') props[k] = v;
      else if (typeof v === 'string') props[k] = cleanText(v, 80);
      else continue;
      count++;
    }
    trackAnalytics(db, req.userId || null, name, props);
    res.status(202).json({ ok: true });
  });

  app.use('/api', petsRouter(ctx));
  app.use('/api', aiRouter(ctx));
  app.use('/api', gamesRouter(ctx));
  app.use('/api', commerceRouter(ctx));
  app.use('/api', socialRouter(ctx));
  app.use('/api/admin', adminRouter(ctx));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.', code: 'not_found' });
  });

  // Optional: serve the built web app from the same server (single-origin production deploy).
  const webDist = join(REPO_ROOT, 'apps/web/dist');
  if (existsSync(join(webDist, 'index.html'))) {
    app.use('/.well-known', express.static(join(webDist, '.well-known'), { dotfiles: 'allow', maxAge: '1h' }));
    app.use(express.static(webDist, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.sendFile(join(webDist, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({ name: 'PAWBIT API', message: 'The PAWBIT API is running. Start the web app with "npm run dev" or build it with "npm run build:web".' });
    });
  }

  // Error handler.
  app.use((err: unknown, req: express.Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message, code: err.code, ...(err.extra || {}) });
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    if (/UNIQUE constraint failed/i.test(message)) {
      res.status(409).json({ error: 'That already exists.', code: 'conflict' });
      return;
    }
    const bodyErr = err as { type?: string; status?: number; statusCode?: number } | null;
    if (bodyErr && (bodyErr.type === 'entity.too.large' || bodyErr.status === 413 || bodyErr.statusCode === 413)) {
      res.status(413).json({ error: 'Request body is too large.', code: 'payload_too_large' });
      return;
    }
    if (/Invalid JSON|Unexpected token|Unexpected end of JSON|entity\.parse\.failed/i.test(message) || (bodyErr && bodyErr.type === 'entity.parse.failed')) {
      res.status(400).json({ error: 'Invalid JSON body.', code: 'validation' });
      return;
    }
    if (bodyErr && (bodyErr.type === 'charset.unsupported' || bodyErr.type === 'encoding.unsupported')) {
      res.status(415).json({ error: 'Unsupported request encoding.', code: 'validation' });
      return;
    }
    // eslint-disable-next-line no-console
    console.error(`[error] ${req.method} ${req.path}:`, err);
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.', code: 'server_error' });
  });

  return app;
}

function requireAuthLocal(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.userId) {
    res.status(401).json({ error: 'Please sign in to continue.', code: 'unauthenticated' });
    return;
  }
  next();
}

void publicUser;
void getSettings;
