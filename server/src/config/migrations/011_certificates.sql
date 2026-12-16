-- Issued scorecards and merit certificates with public verification codes.
CREATE TABLE IF NOT EXISTS certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_code VARCHAR(20) NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  test_id UUID NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  result_id UUID NOT NULL REFERENCES results(id) ON DELETE CASCADE,
  certificate_type VARCHAR(12) NOT NULL CHECK (certificate_type IN ('scorecard', 'merit')),
  rank INTEGER CHECK (rank IS NULL OR rank > 0),
  score_percentage NUMERIC(5,2) NOT NULL CHECK (score_percentage BETWEEN 0 AND 100),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_certificates_result_type UNIQUE (result_id, certificate_type)
);

CREATE INDEX IF NOT EXISTS idx_certificates_user_id ON certificates(user_id);
CREATE INDEX IF NOT EXISTS idx_certificates_test_id ON certificates(test_id);

ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificates FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS certificates_student_select ON certificates;
CREATE POLICY certificates_student_select ON certificates
  FOR SELECT USING (
    current_setting('app.user_role', true) = 'student'
    AND user_id::text = current_setting('app.user_id', true)
  );

-- Public verification is served through the API using the service-role client.
-- Keeping direct table access private prevents exposing user and result identifiers.
