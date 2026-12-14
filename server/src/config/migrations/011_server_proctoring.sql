-- Server-enforced timing and session drift tracking for test attempts.

ALTER TABLE attempts
  ADD COLUMN IF NOT EXISTS initial_ip TEXT,
  ADD COLUMN IF NOT EXISTS initial_user_agent TEXT,
  ADD COLUMN IF NOT EXISTS session_anomalies INTEGER NOT NULL DEFAULT 0;

ALTER TABLE results
  ADD COLUMN IF NOT EXISTS is_late_submission BOOLEAN NOT NULL DEFAULT FALSE;
