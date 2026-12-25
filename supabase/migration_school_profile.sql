-- Add city, province to schools and school_id to participant_accounts
-- Safe to run on an active database: does not modify or delete existing rows.

ALTER TABLE schools
  ADD COLUMN IF NOT EXISTS npsn VARCHAR(50),
  ADD COLUMN IF NOT EXISTS website TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS city VARCHAR(120),
  ADD COLUMN IF NOT EXISTS province VARCHAR(120);

ALTER TABLE participant_accounts
  ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES schools(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_participant_accounts_school_id
  ON participant_accounts(school_id);
