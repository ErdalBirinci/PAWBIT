import { afterEach, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const SUPABASE_MIGRATIONS = resolve(__dirname, '../../../supabase/migrations');

const clients: PGlite[] = [];
afterEach(async () => {
  while (clients.length) {
    const db = clients.pop()!;
    await db.close();
  }
});

async function applySupabaseSchema(): Promise<PGlite> {
  const db = new PGlite();
  clients.push(db);
  // Supabase provides the auth schema and auth.uid(). The stub reads the user id
  // from the same transaction-local setting a Postgres/Supabase test or adapter can set.
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS text
    LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')
    $$;
  `);
  for (const file of readdirSync(SUPABASE_MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(SUPABASE_MIGRATIONS, file), 'utf8'));
  }
  return db;
}

describe('Supabase / PostgreSQL schema and RLS', () => {
  it('applies every Supabase migration and enables RLS on every application table', async () => {
    const db = await applySupabaseSchema();
    const tables = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `SELECT c.relname, c.relrowsecurity
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind = 'r'
       ORDER BY c.relname`,
    );
    const names = tables.rows.map((r) => r.relname);
    for (const expected of [
      'users', 'user_profiles', 'user_settings', 'sessions', 'email_tokens', 'wallets',
      'transactions', 'pets', 'pet_memories', 'pet_conversations', 'pet_diary_entries',
      'habitats', 'inventory', 'equipment', 'user_achievements', 'quest_progress',
      'game_sessions', 'game_scores', 'friendships', 'friend_requests', 'pet_visits',
      'gifts', 'feed_posts', 'notifications', 'subscriptions', 'subscription_events',
      'reports', 'admin_audit_log', 'admin_settings', 'analytics_events', 'chat_usage',
      'webhook_events', 'rate_limits',
    ]) {
      expect(names, `missing table ${expected}`).toContain(expected);
    }
    for (const row of tables.rows) {
      expect(row.relrowsecurity, `RLS is not enabled on ${row.relname}`).toBe(true);
    }
  });

  it('enforces owner-only row access and denies writes by default through RLS', async () => {
    const db = await applySupabaseSchema();
    await db.exec(`
      INSERT INTO users (id, email, password_hash, display_name, created_at, updated_at)
      VALUES ('user-a', 'a@example.com', 'scrypt$x$y', 'Alice', 1, 1),
             ('user-b', 'b@example.com', 'scrypt$x$y', 'Bob', 1, 1);
      INSERT INTO user_profiles (user_id, bio) VALUES ('user-a', 'bio-a'), ('user-b', 'bio-b');
      INSERT INTO user_settings (user_id, updated_at) VALUES ('user-a', 1), ('user-b', 1);
      INSERT INTO wallets (user_id, coins, gems) VALUES ('user-a', 150, 5), ('user-b', 150, 5);
      INSERT INTO pets (id, user_id, character_id, name, stats_json, born_at, adopted_at, last_tick_at, created_at, updated_at)
      VALUES ('pet-a', 'user-a', 'fixo', 'Foxy', '{}', 1, 1, 1, 1, 1),
             ('pet-b', 'user-b', 'mochi', 'Mochi', '{}', 1, 1, 1, 1, 1);
      INSERT INTO inventory (user_id, kind, item_id, quantity) VALUES ('user-a', 'food', 'apple', 3), ('user-b', 'food', 'apple', 5);
      INSERT INTO analytics_events (user_id, name, created_at) VALUES ('user-a', 'register', 1);

      CREATE ROLE app_user NOSUPERUSER NOBYPASSRLS;
      CREATE ROLE app_anon NOSUPERUSER NOBYPASSRLS;
      GRANT USAGE ON SCHEMA public TO app_user, app_anon;
      GRANT SELECT, UPDATE ON user_profiles, user_settings TO app_user;
      GRANT SELECT ON users, wallets, pets, inventory, transactions, pet_memories, notifications, subscriptions TO app_user;
      GRANT DELETE ON pet_memories TO app_user;
      GRANT INSERT ON user_profiles, reports TO app_user;
      GRANT SELECT ON user_profiles, users, wallets, pets TO app_anon;
    `);

    // Unauthenticated role sees no personal rows through the owner-only policies.
    await db.exec("SET ROLE app_anon; SELECT set_config('request.jwt.claim.sub', '', false);");
    expect((await db.query('SELECT user_id FROM user_profiles')).rows).toHaveLength(0);
    expect((await db.query('SELECT id FROM users')).rows).toHaveLength(0);
    expect((await db.query('SELECT user_id FROM wallets')).rows).toHaveLength(0);

    // User A sees only own rows and cannot update User B's profile.
    await db.exec("RESET ROLE; SET ROLE app_user; SELECT set_config('request.jwt.claim.sub', 'user-a', false);");
    const profiles = await db.query<{ user_id: string }>('SELECT user_id FROM user_profiles');
    expect(profiles.rows.map((r) => r.user_id)).toEqual(['user-a']);
    expect((await db.query('SELECT user_id FROM wallets')).rows.map((r) => (r as { user_id: string }).user_id)).toEqual(['user-a']);
    expect((await db.query('SELECT id FROM pets')).rows.map((r) => (r as { id: string }).id)).toEqual(['pet-a']);
    expect((await db.query('SELECT user_id FROM inventory')).rows.map((r) => (r as { user_id: string }).user_id)).toEqual(['user-a']);

    const updateOther = await db.query("UPDATE user_profiles SET bio = 'changed-by-a' WHERE user_id = 'user-b'");
    expect(updateOther.affectedRows).toBe(0);
    const updateOwn = await db.query<{ bio: string }>("UPDATE user_profiles SET bio = 'new-bio-a' WHERE user_id = 'user-a' RETURNING bio");
    expect(updateOwn.rows[0]?.bio).toBe('new-bio-a');
    const updateSettings = await db.query("UPDATE user_settings SET ai_enabled = FALSE WHERE user_id = 'user-b'");
    expect(updateSettings.affectedRows).toBe(0);

    // Sensitive server-only tables have no client write policy: delete is filtered, insert is denied.
    const deleteMemories = await db.query("DELETE FROM pet_memories WHERE user_id = 'user-b'");
    expect(deleteMemories.affectedRows).toBe(0);
    await expect(
      db.query("UPDATE wallets SET coins = 99999 WHERE user_id = 'user-a'"),
    ).rejects.toThrow(/permission denied/i);
    await expect(
      db.query("INSERT INTO reports (id, reporter_user_id, target_type, reason, created_at) VALUES ('r1', 'user-a', 'user', 'spam', 1)"),
    ).resolves.toBeDefined();
    await expect(
      db.query("INSERT INTO reports (id, reporter_user_id, target_type, reason, created_at) VALUES ('r2', 'user-b', 'user', 'spoof', 1)"),
    ).rejects.toThrow(/row-level security/i);
  });
});
