import { loadEnv } from './env';
import { openDb } from './db';
import { createApp } from './app';
import { runRetention } from './retention';
import { smtpConfigured } from './email';

const env = loadEnv();
const db = openDb(env.dbPath);
const app = createApp(env, db);

const retentionOpts = {
  analyticsDays: env.retentionAnalyticsDays,
  notificationsDays: env.retentionNotificationsDays,
  auditDays: env.retentionAuditDays,
};
function applyRetention(): void {
  try {
    const r = runRetention(db, retentionOpts);
    // eslint-disable-next-line no-console
    console.log(`Retention: sessions=${r.sessions} tokens=${r.emailTokens} gameSessions=${r.gameSessions} analytics=${r.analytics} notifications=${r.notifications} audit=${r.audit} webhookEvents=${r.webhookEvents}`);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[retention] failed:', err);
  }
}
applyRetention();
setInterval(applyRetention, 6 * 3_600_000).unref();

const server = app.listen(env.port, env.host, () => {
  // eslint-disable-next-line no-console
  console.log(`PAWBIT API listening on http://${env.host}:${env.port}`);
  // eslint-disable-next-line no-console
  console.log(
    `Features: AI=${env.aiApiKey ? 'configured' : 'local-persona only'} · Stripe=${env.stripeSecretKey && env.stripePriceId ? 'configured' : 'not configured'} · Email=${env.emailMode === 'smtp' ? (smtpConfigured(env) ? 'smtp' : 'smtp (not configured)') : 'console'} · GrowthSpeed=${env.growthSpeed} · Contact=${env.contactEmail}`,
  );
  if (env.nodeEnv === 'production' && env.emailMode === 'console') {
    // eslint-disable-next-line no-console
    console.warn('[warn] EMAIL_MODE=console in production: no e-mail is delivered. Reset and verification links are never logged (redacted). Configure SMTP.');
  }
});

function shutdown(): void {
  server.close(() => {
    try {
      db.close();
    } catch {
      /* ignore */
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
