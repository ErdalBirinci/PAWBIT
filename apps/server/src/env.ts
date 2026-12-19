import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGAL } from '@pawbit/engine';

const here = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(here, '../../..');

export interface Env {
  nodeEnv: string;
  port: number;
  host: string;
  dbPath: string;
  trustProxy: number;
  appUrl: string;
  allowedOrigins: string[];
  cookieSameSite: 'Lax' | 'None';
  sessionDays: number;
  emailMode: 'console' | 'smtp';
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  emailFrom: string;
  contactEmail: string;
  aiApiKey: string;
  aiBaseUrl: string;
  aiModel: string;
  aiTimeoutMs: number;
  stripeSecretKey: string;
  stripePriceId: string;
  stripeWebhookSecret: string;
  devBilling: boolean;
  devLinks: boolean;
  extensionOrigins: string[];
  growthSpeed: number;
  adminEmail: string;
  retentionAnalyticsDays: number;
  retentionNotificationsDays: number;
  retentionAuditDays: number;
}

function positiveInt(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

/** Convert an http(s) URL, including one with a path such as a GitHub Pages base, to its origin. */
function httpOrigin(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.origin;
  } catch {
    /* keep the raw value so invalid input cannot accidentally widen trust */
  }
  return value;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const nodeEnv = source.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const appUrl = source.APP_URL || 'http://127.0.0.1:5173';
  // Only explicitly configured extension IDs are trusted. A wildcard extension origin is never allowed.
  const extensionOrigins = (source.EXTENSION_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^chrome-extension:\/\/[a-p]{32}$/.test(s));
  // Local Vite origins are a development convenience only; production trusts APP_URL, WEB_ORIGIN and EXTENSION_ORIGINS.
  const devOrigins = isProduction ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'];
  // Origin headers never contain a path, so APP_URL may include one (for example /PAWBIT on GitHub Pages).
  const allowed = [
    ...new Set(
      [httpOrigin(appUrl), httpOrigin(source.WEB_ORIGIN), ...devOrigins, ...extensionOrigins].filter(Boolean).map((s) => String(s)),
    ),
  ];
  // Cross-site API + web deployments (GitHub Pages calling a separate API host) need SameSite=None; Secure.
  const cookieSameSite = (source.COOKIE_SAMESITE || '').trim().toLowerCase() === 'none' ? 'None' : 'Lax';
  const contactEmail = (source.CONTACT_EMAIL || LEGAL.contactEmail).trim();
  // Number of trusted reverse-proxy hops (0 = ignore X-Forwarded-For). Only 1..10 is accepted.
  const trustProxyRaw = Number(source.TRUST_PROXY || 0);
  const trustProxy = Number.isInteger(trustProxyRaw) && trustProxyRaw > 0 && trustProxyRaw <= 10 ? trustProxyRaw : 0;
  return {
    nodeEnv,
    port: Number(source.PORT || 8787),
    host: source.HOST || '127.0.0.1',
    dbPath: source.DB_PATH || resolve(REPO_ROOT, 'data/pawbit.db'),
    trustProxy,
    appUrl,
    allowedOrigins: allowed,
    cookieSameSite,
    sessionDays: Number(source.SESSION_DAYS || 30),
    emailMode: source.EMAIL_MODE === 'smtp' ? 'smtp' : 'console',
    smtpHost: (source.SMTP_HOST || '').trim(),
    smtpPort: positiveInt(source.SMTP_PORT, 587),
    smtpSecure: source.SMTP_SECURE === '1' || source.SMTP_SECURE === 'true' || Number(source.SMTP_PORT) === 465,
    smtpUser: source.SMTP_USER || '',
    smtpPass: source.SMTP_PASS || '',
    emailFrom: (source.EMAIL_FROM || `PAWBIT <${contactEmail}>`).trim(),
    contactEmail,
    aiApiKey: source.AI_API_KEY || '',
    aiBaseUrl: source.AI_BASE_URL || 'https://api.openai.com/v1',
    aiModel: source.AI_MODEL || 'gpt-4o-mini',
    aiTimeoutMs: Number(source.AI_TIMEOUT_MS || 12000),
    stripeSecretKey: source.STRIPE_SECRET_KEY || '',
    stripePriceId: source.STRIPE_PRICE_ID || '',
    stripeWebhookSecret: source.STRIPE_WEBHOOK_SECRET || '',
    // Developer switches are opt-in only and can never turn on in production.
    devBilling: source.PAWBIT_DEV_BILLING === '1' && !isProduction,
    devLinks: source.PAWBIT_DEV_LINKS === '1' && !isProduction,
    extensionOrigins,
    growthSpeed: Number(source.PAWBIT_GROWTH_SPEED || 1) > 0 ? Number(source.PAWBIT_GROWTH_SPEED || 1) : 1,
    adminEmail: (source.ADMIN_EMAIL || '').trim().toLowerCase(),
    retentionAnalyticsDays: positiveInt(source.RETENTION_ANALYTICS_DAYS, 180),
    retentionNotificationsDays: positiveInt(source.RETENTION_NOTIFICATIONS_DAYS, 365),
    retentionAuditDays: positiveInt(source.RETENTION_AUDIT_DAYS, 730),
  };
}
