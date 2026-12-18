-- PAWBIT compliance migration: consent records, age band, guardian consent and opt-in defaults.
-- Consent records support GDPR Art. 7 (demonstrable consent), Art. 8 / COPPA (age), and US state privacy laws.
ALTER TABLE users ADD COLUMN terms_version TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN terms_accepted_at INTEGER;
ALTER TABLE users ADD COLUMN privacy_version TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN privacy_accepted_at INTEGER;
ALTER TABLE users ADD COLUMN age_band TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE users ADD COLUMN age_confirmed_at INTEGER;
ALTER TABLE users ADD COLUMN parental_consent_at INTEGER;

-- Non-essential analytics and product e-mail are opt-in only. Existing rows were created when the
-- default was opt-out, so they are reset to "not consented" and users can opt in again in Settings.
UPDATE user_settings SET analytics_opt_in = 0;
UPDATE user_settings SET email_opt_in = 0;
