-- 009_add_tab_switches.sql
-- Store tab-switch warning count on final student test results

ALTER TABLE results
  ADD COLUMN IF NOT EXISTS tab_switches INTEGER NOT NULL DEFAULT 0;
