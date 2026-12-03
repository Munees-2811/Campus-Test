-- 010_live_monitoring.sql
-- Minimal schema & RLS additions for real-time exam heartbeat & live monitoring

ALTER TABLE attempts
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS answered_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_questions INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS time_left INTEGER,
  ADD COLUMN IF NOT EXISTS violation_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS live_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_attempts_test_last_seen
  ON attempts(test_id, last_seen_at DESC);

-- Ensure RLS allows students to update their own attempts and admins to view all attempts
ALTER TABLE attempts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'attempts' AND policyname = 'Students can update own attempts'
  ) THEN
    CREATE POLICY "Students can update own attempts"
      ON attempts FOR UPDATE
      USING (auth.uid() = student_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'attempts' AND policyname = 'Admins can view all attempts'
  ) THEN
    CREATE POLICY "Admins can view all attempts"
      ON attempts FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
        )
      );
  END IF;
END $$;
