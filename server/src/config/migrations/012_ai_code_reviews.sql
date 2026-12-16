-- Cache one post-exam AI review per result and assessment question.
CREATE TABLE IF NOT EXISTS ai_code_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  result_id UUID NOT NULL REFERENCES results(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  review_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_ai_code_reviews_result_question UNIQUE (result_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_ai_code_reviews_user_id ON ai_code_reviews(user_id);

ALTER TABLE ai_code_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_code_reviews FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ai_code_reviews_student_select ON ai_code_reviews;
CREATE POLICY ai_code_reviews_student_select ON ai_code_reviews
  FOR SELECT USING (
    current_setting('app.user_role', true) = 'student'
    AND user_id::text = current_setting('app.user_id', true)
  );

-- The backend inserts and reads reviews through the Supabase service-role client.
