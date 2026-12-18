import type { DB } from './db';

export interface RetentionOptions {
  /** Delete analytics events older than this many days (default 180). */
  analyticsDays: number;
  /** Delete read notifications older than this many days (default 365). */
  notificationsDays: number;
  /** Delete admin audit rows older than this many days (default 730). */
  auditDays: number;
}

export interface RetentionResult {
  sessions: number;
  emailTokens: number;
  gameSessions: number;
  analytics: number;
  notifications: number;
  audit: number;
  webhookEvents: number;
}

/**
 * Apply the data-retention schedule documented in the Privacy Policy. Runs at startup and every
 * few hours; safe to call repeatedly. Account data itself is kept until the user deletes the account.
 */
export function runRetention(db: DB, opts: RetentionOptions, now = Date.now()): RetentionResult {
  const day = 86_400_000;
  const count = (sql: string, ...params: (string | number)[]): number => {
    const info = db.prepare(sql).run(...params);
    return Number(info.changes || 0);
  };
  return {
    sessions: count('DELETE FROM sessions WHERE expires_at < ? OR (revoked_at IS NOT NULL AND revoked_at < ?)', now, now - 30 * day),
    emailTokens: count('DELETE FROM email_tokens WHERE expires_at < ? OR (used_at IS NOT NULL AND used_at < ?)', now, now - 7 * day),
    gameSessions: count('DELETE FROM game_sessions WHERE expires_at < ?', now - day),
    analytics: count('DELETE FROM analytics_events WHERE created_at < ?', now - opts.analyticsDays * day),
    notifications: count('DELETE FROM notifications WHERE read_at IS NOT NULL AND created_at < ?', now - opts.notificationsDays * day),
    audit: count('DELETE FROM admin_audit_log WHERE created_at < ?', now - opts.auditDays * day),
    webhookEvents: count('DELETE FROM webhook_events WHERE created_at < ?', now - 90 * day),
  };
}
