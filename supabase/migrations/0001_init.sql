-- ============================================================================
-- PAWBIT – PostgreSQL / Supabase schema (managed deployment target)
-- ============================================================================
-- IMPORTANT
--   The running Node server (apps/server) uses Node's built-in SQLite driver
--   (node:sqlite, DatabaseSync) with the schema in apps/server/migrations/0001_init.sql.
--   This file translates that schema to PostgreSQL and adds Row Level Security
--   policies for managed hosting (Supabase or any Postgres with RLS).
--   It is NOT executed by the server at runtime. Using it requires a data-access
--   adapter (or pg driver layer) in apps/server that speaks PostgreSQL, which is
--   not included in this release. See docs/DEPLOYMENT.md.
--
--   Compatibility choices made to match server code:
--   • ids are TEXT (the server generates UUID strings / random ids in JS)
--   • timestamps are BIGINT epoch milliseconds (Date.now()), not timestamptz
--   • 0/1 integer flags become BOOLEAN
--   • JSON text columns become JSONB
--   • AUTOINCREMENT becomes GENERATED ALWAYS AS IDENTITY
--
--   RLS identity assumption:
--   • Policies use auth.uid()::text as the current user id. In Supabase,
--     auth.uid() is a UUID from auth.users. To use these policies directly,
--     the application `users.id` must equal the Supabase auth user id (text form
--     of the same UUID). If you keep PAWBIT's own credential table, either
--     (a) use the service_role / direct Postgres connection from the trusted
--     Node server and treat RLS as defense-in-depth for client access, or
--     (b) map users.id to auth.users.id in your auth adapter.
--   • Tables are owned by `postgres`; service_role and the table owner bypass RLS.
--     Never expose a service_role key to the browser or the Chrome extension.
-- ============================================================================

-- ── Users & profiles ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  disabled BOOLEAN NOT NULL DEFAULT FALSE,
  extra_pet_slots INTEGER NOT NULL DEFAULT 0 CHECK (extra_pet_slots >= 0),
  terms_version TEXT NOT NULL DEFAULT '',
  terms_accepted_at BIGINT,
  privacy_version TEXT NOT NULL DEFAULT '',
  privacy_accepted_at BIGINT,
  age_band TEXT NOT NULL DEFAULT 'unknown' CHECK (age_band IN ('unknown', 'adult', 'minor16', 'minor13')),
  age_confirmed_at BIGINT,
  parental_consent_at BIGINT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  bio TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  locale TEXT NOT NULL DEFAULT 'en',
  theme TEXT NOT NULL DEFAULT 'dark',
  discoverable BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  ai_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  voice_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  voice_style TEXT NOT NULL DEFAULT 'playful',
  voice_rate DOUBLE PRECISION NOT NULL DEFAULT 1,
  voice_volume DOUBLE PRECISION NOT NULL DEFAULT 1,
  notif_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  notif_achievements BOOLEAN NOT NULL DEFAULT TRUE,
  notif_events BOOLEAN NOT NULL DEFAULT TRUE,
  notif_social BOOLEAN NOT NULL DEFAULT TRUE,
  notif_browser_greeting BOOLEAN NOT NULL DEFAULT TRUE,
  extension_overlay_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  extension_excluded_sites TEXT NOT NULL DEFAULT '',
  extension_size TEXT NOT NULL DEFAULT 'medium',
  extension_opacity DOUBLE PRECISION NOT NULL DEFAULT 1,
  extension_anim_rate TEXT NOT NULL DEFAULT 'normal',
  analytics_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  email_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at BIGINT NOT NULL
);

-- ── Sessions & e-mail tokens ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  device_name TEXT NOT NULL DEFAULT 'Browser',
  device_kind TEXT NOT NULL DEFAULT 'web',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  last_used_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  revoked_at BIGINT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS email_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  used_at BIGINT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_tokens_user ON email_tokens(user_id, kind);

-- ── Economy ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS wallets (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  coins INTEGER NOT NULL DEFAULT 150 CHECK (coins >= 0),
  gems INTEGER NOT NULL DEFAULT 5 CHECK (gems >= 0)
);

CREATE TABLE IF NOT EXISTS transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (currency IN ('coins', 'gems')),
  amount INTEGER NOT NULL,
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_transactions_user ON transactions(user_id, created_at DESC);

-- ── Pets ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  character_id TEXT NOT NULL,
  name TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'egg',
  branch TEXT,
  stats_json JSONB NOT NULL,
  experience INTEGER NOT NULL DEFAULT 0 CHECK (experience >= 0),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  born_at BIGINT NOT NULL,
  adopted_at BIGINT NOT NULL,
  last_tick_at BIGINT NOT NULL,
  hatch_at BIGINT,
  sleeping BOOLEAN NOT NULL DEFAULT FALSE,
  sick BOOLEAN NOT NULL DEFAULT FALSE,
  sick_since BIGINT,
  care_score DOUBLE PRECISION NOT NULL DEFAULT 60,
  care_counts_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  affinity_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  today_key TEXT NOT NULL DEFAULT '',
  today_good DOUBLE PRECISION NOT NULL DEFAULT 0,
  today_bad DOUBLE PRECISION NOT NULL DEFAULT 0,
  wake_until BIGINT NOT NULL DEFAULT 0,
  perfect_days INTEGER NOT NULL DEFAULT 0,
  last_perfect_day_key TEXT,
  last_evolution_at BIGINT,
  game_plays INTEGER NOT NULL DEFAULT 0,
  game_counts_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_care_actions INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pets_user ON pets(user_id);

CREATE TABLE IF NOT EXISTS pet_evolution_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pet_id TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  from_stage TEXT NOT NULL,
  to_stage TEXT NOT NULL,
  branch TEXT,
  at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_evo_pet ON pet_evolution_history(pet_id);

CREATE TABLE IF NOT EXISTS pet_memories (
  id TEXT PRIMARY KEY,
  pet_id TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  content TEXT NOT NULL,
  importance INTEGER NOT NULL DEFAULT 2,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memories_pet ON pet_memories(pet_id, created_at DESC);

CREATE TABLE IF NOT EXISTS pet_conversations (
  id TEXT PRIMARY KEY,
  pet_id TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  provider TEXT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_conv_pet ON pet_conversations(pet_id, created_at);

CREATE TABLE IF NOT EXISTS pet_diary_entries (
  id TEXT PRIMARY KEY,
  pet_id TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date_key TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  highlights_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  mood TEXT NOT NULL DEFAULT 'content',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  UNIQUE (pet_id, date_key)
);

CREATE TABLE IF NOT EXISTS habitats (
  pet_id TEXT PRIMARY KEY REFERENCES pets(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wallpaper TEXT NOT NULL DEFAULT 'wall-starlight',
  flooring TEXT NOT NULL DEFAULT 'floor-wood',
  placed_json JSONB NOT NULL DEFAULT '["cozy-mat","leafy-plant"]'::jsonb,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  item_id TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  PRIMARY KEY (user_id, kind, item_id)
);

CREATE TABLE IF NOT EXISTS equipment (
  pet_id TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  layer TEXT NOT NULL,
  PRIMARY KEY (pet_id, item_id)
);

-- ── Progression ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_achievements (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pet_id TEXT,
  achievement_id TEXT NOT NULL,
  unlocked_at BIGINT NOT NULL,
  UNIQUE (user_id, achievement_id)
);
CREATE INDEX IF NOT EXISTS idx_user_achievements_user ON user_achievements(user_id);

CREATE TABLE IF NOT EXISTS quest_progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quest_date TEXT NOT NULL,
  quest_id TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0),
  claimed_at BIGINT,
  PRIMARY KEY (user_id, quest_date, quest_id)
);

CREATE TABLE IF NOT EXISTS game_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pet_id TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  consumed_at BIGINT,
  score INTEGER,
  status TEXT NOT NULL DEFAULT 'open'
);
CREATE INDEX IF NOT EXISTS idx_game_sessions_user ON game_sessions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS game_scores (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pet_id TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 0),
  coins INTEGER NOT NULL DEFAULT 0,
  xp INTEGER NOT NULL DEFAULT 0,
  played_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_scores_pet ON game_scores(pet_id, game_id, score DESC);
CREATE INDEX IF NOT EXISTS idx_scores_user ON game_scores(user_id, played_at DESC);

-- ── Social ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS friendships (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  friend_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, friend_id),
  CHECK (user_id <> friend_id)
);

CREATE TABLE IF NOT EXISTS friend_requests (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at BIGINT NOT NULL,
  responded_at BIGINT
);
CREATE INDEX IF NOT EXISTS idx_friend_requests_to ON friend_requests(to_user_id, status);

CREATE TABLE IF NOT EXISTS pet_visits (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  visitor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  host_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  host_pet_id TEXT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_visits_pair ON pet_visits(visitor_user_id, host_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS gifts (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  item_id TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'claimed')),
  created_at BIGINT NOT NULL,
  claimed_at BIGINT
);
CREATE INDEX IF NOT EXISTS idx_gifts_to ON gifts(to_user_id, status);

CREATE TABLE IF NOT EXISTS feed_posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pet_id TEXT,
  kind TEXT NOT NULL DEFAULT 'postcard',
  text TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feed_posts_user ON feed_posts(user_id, created_at DESC);

-- ── Notifications ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at BIGINT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);

-- ── Subscriptions ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS subscriptions (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  tier TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'premium')),
  status TEXT NOT NULL DEFAULT 'inactive',
  provider TEXT NOT NULL DEFAULT 'none',
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  current_period_end BIGINT,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS subscription_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT,
  type TEXT NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL
);

-- ── Moderation, admin, analytics ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_id TEXT,
  target_type TEXT NOT NULL,
  target_id TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_settings (
  key TEXT PRIMARY KEY,
  value_json JSONB NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id TEXT,
  name TEXT NOT NULL,
  props_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_analytics_name ON analytics_events(name, created_at);

CREATE TABLE IF NOT EXISTS chat_usage (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_key TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (user_id, day_key)
);

-- ============================================================================
-- ROW LEVEL SECURITY
-- The trusted Node server connects with service_role / table owner and bypasses
-- RLS. These policies protect direct client access through the Supabase anon or
-- authenticated roles only. auth.uid()::text is compared with the TEXT user ids.
-- Writes that must only happen server-side (wallets, inventory, transactions,
-- game_scores, admin tables, analytics) deliberately have NO client write policy.
-- ============================================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE pets ENABLE ROW LEVEL SECURITY;
ALTER TABLE pet_evolution_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE pet_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE pet_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE pet_diary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE habitats ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE quest_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE pet_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE feed_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_usage ENABLE ROW LEVEL SECURITY;

-- users: a user can read their own row. No client updates of role/email_verified.
CREATE POLICY users_select_own ON users FOR SELECT USING (id = auth.uid()::text);

-- user_profiles / user_settings: read and update own row.
CREATE POLICY profiles_select_own ON user_profiles FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY profiles_update_own ON user_profiles FOR UPDATE USING (user_id = auth.uid()::text) WITH CHECK (user_id = auth.uid()::text);
CREATE POLICY settings_select_own ON user_settings FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY settings_update_own ON user_settings FOR UPDATE USING (user_id = auth.uid()::text) WITH CHECK (user_id = auth.uid()::text);

-- sessions / email_tokens: server-only (no client policies). Owner may list own devices via server API.
-- wallets / transactions: read-only for the owner; all mutations go through the server.
CREATE POLICY wallets_select_own ON wallets FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY transactions_select_own ON transactions FOR SELECT USING (user_id = auth.uid()::text);

-- pets: owner read only. Care actions and simulation run on the server.
CREATE POLICY pets_select_own ON pets FOR SELECT USING (user_id = auth.uid()::text);

-- Evolution history and equipment are owned through their pet.
CREATE POLICY evo_select_own ON pet_evolution_history FOR SELECT USING (
  EXISTS (SELECT 1 FROM pets p WHERE p.id = pet_evolution_history.pet_id AND p.user_id = auth.uid()::text)
);
CREATE POLICY equipment_select_own ON equipment FOR SELECT USING (
  EXISTS (SELECT 1 FROM pets p WHERE p.id = equipment.pet_id AND p.user_id = auth.uid()::text)
);

-- Memories / conversations / diary / habitats: owner read, owner delete (memory review + delete right).
CREATE POLICY memories_select_own ON pet_memories FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY memories_delete_own ON pet_memories FOR DELETE USING (user_id = auth.uid()::text);
CREATE POLICY conversations_select_own ON pet_conversations FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY conversations_delete_own ON pet_conversations FOR DELETE USING (user_id = auth.uid()::text);
CREATE POLICY diary_select_own ON pet_diary_entries FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY habitats_select_own ON habitats FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY inventory_select_own ON inventory FOR SELECT USING (user_id = auth.uid()::text);

-- Progression read-only for the owner.
CREATE POLICY achievements_select_own ON user_achievements FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY quests_select_own ON quest_progress FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY game_sessions_select_own ON game_sessions FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY game_scores_select_own ON game_scores FOR SELECT USING (user_id = auth.uid()::text);

-- Social: a user sees rows where they are either side. Writes are server-only
-- (friend acceptance, visits, gifts, reactions are transactional API calls).
CREATE POLICY friendships_select_own ON friendships FOR SELECT USING (user_id = auth.uid()::text OR friend_id = auth.uid()::text);
CREATE POLICY friend_requests_select_involved ON friend_requests FOR SELECT USING (from_user_id = auth.uid()::text OR to_user_id = auth.uid()::text);
CREATE POLICY visits_select_involved ON pet_visits FOR SELECT USING (visitor_user_id = auth.uid()::text OR host_user_id = auth.uid()::text);
CREATE POLICY gifts_select_involved ON gifts FOR SELECT USING (from_user_id = auth.uid()::text OR to_user_id = auth.uid()::text);
CREATE POLICY feed_posts_select_own ON feed_posts FOR SELECT USING (user_id = auth.uid()::text);

-- Notifications / billing: owner read only.
CREATE POLICY notifications_select_own ON notifications FOR SELECT USING (user_id = auth.uid()::text);
CREATE POLICY subscriptions_select_own ON subscriptions FOR SELECT USING (user_id = auth.uid()::text);

-- Reports: a user may file a report as themselves and read their own reports.
CREATE POLICY reports_insert_own ON reports FOR INSERT WITH CHECK (reporter_user_id = auth.uid()::text);
CREATE POLICY reports_select_own ON reports FOR SELECT USING (reporter_user_id = auth.uid()::text);

-- No client policies (deny all by default, server/service_role only):
--   email_tokens, sessions, subscription_events, admin_audit_log,
--   admin_settings, analytics_events, chat_usage, pet_visits (writes),
--   gifts (writes), friendships (writes), feed_posts (writes).
-- Subscription events are written by the Stripe webhook handler only.
-- Admin features are gated by the server's requireAdmin middleware (role = 'admin').

-- ============================================================================
-- Optional: keep updated_at in sync when rows are updated directly in SQL.
-- The Node server sets updated_at explicitly, so these triggers are optional.
-- ============================================================================
CREATE OR REPLACE FUNCTION pawbit_touch_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_touch ON users;
CREATE TRIGGER trg_users_touch BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION pawbit_touch_updated_at();
DROP TRIGGER IF EXISTS trg_pets_touch ON pets;
CREATE TRIGGER trg_pets_touch BEFORE UPDATE ON pets FOR EACH ROW EXECUTE FUNCTION pawbit_touch_updated_at();
DROP TRIGGER IF EXISTS trg_settings_touch ON user_settings;
CREATE TRIGGER trg_settings_touch BEFORE UPDATE ON user_settings FOR EACH ROW EXECUTE FUNCTION pawbit_touch_updated_at();
DROP TRIGGER IF EXISTS trg_habitats_touch ON habitats;
CREATE TRIGGER trg_habitats_touch BEFORE UPDATE ON habitats FOR EACH ROW EXECUTE FUNCTION pawbit_touch_updated_at();
DROP TRIGGER IF EXISTS trg_diary_touch ON pet_diary_entries;
CREATE TRIGGER trg_diary_touch BEFORE UPDATE ON pet_diary_entries FOR EACH ROW EXECUTE FUNCTION pawbit_touch_updated_at();
DROP TRIGGER IF EXISTS trg_subscriptions_touch ON subscriptions;
CREATE TRIGGER trg_subscriptions_touch BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION pawbit_touch_updated_at();

-- ============================================================================
-- NOTE: This migration was written by careful review of the SQLite schema and
-- has NOT been executed against a live PostgreSQL instance in this build.
-- Validate with `supabase db reset` or `psql -f` before production use.
-- ============================================================================
