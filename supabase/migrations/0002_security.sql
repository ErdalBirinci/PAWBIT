-- Security hardening (PostgreSQL / Supabase parity): webhook idempotency ledger.
CREATE TABLE IF NOT EXISTS webhook_events (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (provider, event_id)
);
CREATE INDEX IF NOT EXISTS idx_webhook_events_created ON webhook_events(created_at);

-- Server-only table (written by the Stripe webhook handler): enable RLS with no client policies.
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;
