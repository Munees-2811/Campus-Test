const supabase = require('../config/supabaseClient');
const { generateCodeReview } = require('../services/aiCodeReviewService');

const inFlightReviews = new Map();

const parseTestMetadata = (description) => {
  if (typeof description !== 'string') return {};
  const marker = '<!--CAMPUSTEST_META:';
  const markerIndex = description.indexOf(marker);
  if (markerIndex < 0) return {};
  try {
    const json = description.slice(markerIndex + marker.length).replace('-->', '').trim();
    return JSON.parse(json);
  } catch {
    return {};
  }
};

const getQuestionIndex = (questions, questionId) => {
  const numericIndex = /^\d+$/.test(questionId) ? Number(questionId) : -1;
  if (numericIndex >= 0 && numericIndex < questions.length) return numericIndex;
  return questions.findIndex((question) => String(question.id || question._id || '') === questionId);
};

const findAnswer = (answers, questionIndex) => (answers || []).find((answer) =>
  Number(answer.originalIndex ?? answer.questionIndex) === questionIndex
);

const decodeSubmission = (answer) => {
  const submission = answer?.submittedAnswer ?? answer?.submittedCode ?? '';
  if (typeof submission !== 'string') return { sourceCode: '', metadata: {} };
  try {
    const parsed = JSON.parse(submission);
    if (parsed && typeof parsed === 'object') {
      return {
        sourceCode: String(parsed.sourceCode || parsed.code || ''),
        metadata: parsed
      };
    }
  } catch {
    // The completed result commonly stores source code directly as a string.
  }
  return { sourceCode: submission, metadata: {} };
};

const reviewQuestion = async (req, res) => {
  try {
    const { resultId, questionId } = req.params;
    const { data: result, error: resultError } = await supabase.from('results')
      .select('id, test_id, student_id, answers, created_at, tests!test_id(id, title, description, questions)')
      .eq('id', resultId).maybeSingle();

    if (resultError) throw new Error(resultError.message);
    if (!result || result.student_id !== req.user.id) {
      return res.status(404).json({ success: false, message: 'Completed result not found.' });
    }

    const { data: activeAttempt, error: attemptError } = await supabase.from('attempts')
      .select('id').eq('test_id', result.test_id).eq('student_id', req.user.id)
      .eq('status', 'in_progress').limit(1).maybeSingle();
    if (attemptError) throw new Error(attemptError.message);
    if (activeAttempt) {
      return res.status(403).json({ success: false, message: 'AI review is available after your active assessment attempt is completed.' });
    }

    const metadata = parseTestMetadata(result.tests?.description);
    const resultsReleased = metadata.releaseResultsImmediately !== false ||
      (metadata.releaseDate && new Date() >= new Date(metadata.releaseDate));
    if (!resultsReleased || metadata.status === 'draft') {
      return res.status(403).json({ success: false, message: 'AI review is available after assessment results are released.' });
    }

    const questions = Array.isArray(result.tests?.questions) ? result.tests.questions : [];
    const questionIndex = getQuestionIndex(questions, questionId);
    if (questionIndex < 0) return res.status(404).json({ success: false, message: 'Question not found.' });
    const question = questions[questionIndex];
    const type = String(question.type || '').toLowerCase();
    if (!['coding', 'debugging'].includes(type)) {
      return res.status(400).json({ success: false, message: 'AI code review is only available for coding and debugging questions.' });
    }

    const canonicalQuestionId = String(question.id || question._id || questionIndex);
    const { data: cachedReview, error: cacheError } = await supabase.from('ai_code_reviews')
      .select('review_data, created_at').eq('result_id', result.id)
      .eq('question_id', canonicalQuestionId).eq('user_id', req.user.id).maybeSingle();
    if (cacheError) throw new Error(cacheError.message);
    if (cachedReview) {
      return res.json({ success: true, cached: true, review: cachedReview.review_data });
    }

    const lockKey = `${result.id}:${canonicalQuestionId}`;
    if (inFlightReviews.has(lockKey)) {
      const review = await inFlightReviews.get(lockKey);
      return res.json({ success: true, cached: true, review });
    }

    const answer = findAnswer(result.answers, questionIndex);
    const { sourceCode, metadata: submissionMetadata } = decodeSubmission(answer);
    if (!sourceCode.trim()) {
      return res.status(400).json({ success: false, message: 'No submitted code was recorded for this question.' });
    }

    const execution = {
      status: answer.status || submissionMetadata.status || (answer.isCorrect ? 'Accepted' : 'Not fully accepted'),
      passedTestCases: answer.passedTestCases ?? submissionMetadata.passedCount ?? null,
      totalTestCases: answer.totalTestCases ?? submissionMetadata.totalCount ?? null,
      executionTime: answer.executionTime ?? submissionMetadata.executionTime ?? null,
      isCorrect: Boolean(answer.isCorrect)
    };
    const language = answer.language || submissionMetadata.language || question.language || 'javascript';
    const promise = (async () => {
      const review = await generateCodeReview({ userId: req.user.id, question, sourceCode, language, execution });
      const { data, error } = await supabase.from('ai_code_reviews').insert({
        result_id: result.id,
        question_id: canonicalQuestionId,
        user_id: req.user.id,
        review_data: review
      }).select('review_data').single();
      if (error) {
        if (error.code === '23505') {
          const { data: existing, error: existingError } = await supabase.from('ai_code_reviews')
            .select('review_data').eq('result_id', result.id)
            .eq('question_id', canonicalQuestionId).eq('user_id', req.user.id).single();
          if (!existingError) return existing.review_data;
        }
        throw new Error(error.message);
      }
      return data.review_data;
    })();

    inFlightReviews.set(lockKey, promise);
    try {
      const review = await promise;
      return res.json({ success: true, cached: false, review });
    } finally {
      if (inFlightReviews.get(lockKey) === promise) inFlightReviews.delete(lockKey);
    }
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : 'Unable to create the AI code review.'
    });
  }
};

module.exports = { reviewQuestion };
