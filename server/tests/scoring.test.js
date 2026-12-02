const test = require('node:test');
const assert = require('node:assert/strict');
const {
  TIMER_GRACE_SECONDS,
  computeAttemptTimer,
  calculateCodingMarks,
  isPassingScore,
  evaluateQuestionAnswer,
  evaluateSubmission
} = require('../src/utils/scoring');

test('calculateCodingMarks: awards full, partial, and zero marks accurately', () => {
  assert.equal(calculateCodingMarks(4, 4, 10), 10);
  assert.equal(calculateCodingMarks(2, 4, 10), 5);
  assert.equal(calculateCodingMarks(1, 3, 10), 3.33);
  assert.equal(calculateCodingMarks(0, 4, 10), 0);
  assert.equal(calculateCodingMarks(2, 0, 10), 0);
  // Clamps over-reported passed counts to totalCount
  assert.equal(calculateCodingMarks(8, 4, 10), 10);
});

test('evaluateQuestionAnswer: evaluates MCQ, multiple_answers, numerical, coding, and SQL', () => {
  const mcq = { type: 'multiple_choice', correctAnswer: 2, marks: 5 };
  assert.deepEqual(evaluateQuestionAnswer(mcq, { selectedOption: 2 }), {
    isCorrect: true,
    isAnswered: true,
    marksAwarded: 5
  });
  assert.deepEqual(evaluateQuestionAnswer(mcq, { selectedOption: 1 }), {
    isCorrect: false,
    isAnswered: true,
    marksAwarded: 0
  });

  const multi = { type: 'multiple_answers', correctAnswers: [0, 2], marks: 4 };
  assert.equal(evaluateQuestionAnswer(multi, { selectedOptions: [2, 0] }).isCorrect, true);
  assert.equal(evaluateQuestionAnswer(multi, { selectedOptions: [0] }).isCorrect, false);

  const num = { type: 'numerical', correctNumber: 3.14, tolerance: 0.02, marks: 3 };
  assert.equal(evaluateQuestionAnswer(num, { submittedAnswer: '3.15' }).isCorrect, true);
  assert.equal(evaluateQuestionAnswer(num, { submittedAnswer: '3.20' }).isCorrect, false);

  const coding = { type: 'coding', marks: 10 };
  assert.deepEqual(
    evaluateQuestionAnswer(coding, {
      submittedCode: JSON.stringify({ passedCount: 3, totalCount: 4 })
    }),
    {
      isCorrect: false,
      isAnswered: true,
      marksAwarded: 7.5
    }
  );

  const sql = { type: 'sql', expectedQuery: 'SELECT * FROM users;', marks: 5 };
  assert.equal(
    evaluateQuestionAnswer(sql, { submittedQuery: '  select   *  from  users; ' }).isCorrect,
    true
  );
});

test('evaluateSubmission: applies negative marking without dropping below zero and checks pass/fail threshold', () => {
  const questions = [
    { type: 'multiple_choice', correctAnswer: 1, marks: 5 },
    { type: 'multiple_choice', correctAnswer: 0, marks: 5 },
    { type: 'coding', marks: 10 }
  ];

  const answers = [
    { questionIndex: 0, selectedOption: 1 }, // +5
    { questionIndex: 1, selectedOption: 2 }, // -1 (negative marking)
    { questionIndex: 2, submittedCode: JSON.stringify({ passedCount: 1, totalCount: 2 }) } // +5
  ];

  const passOutcome = evaluateSubmission({
    questions,
    answers,
    meta: { negativeMarking: true, negativeMarkValue: 1 },
    passMarks: 9
  });
  assert.equal(passOutcome.finalScore, 9);
  assert.equal(passOutcome.passed, true);

  const failOutcome = evaluateSubmission({
    questions,
    answers,
    meta: { negativeMarking: true, negativeMarkValue: 1 },
    passMarks: 10
  });
  assert.equal(failOutcome.finalScore, 9);
  assert.equal(failOutcome.passed, false);

  // Score floor at 0 when penalties exceed earned marks
  const zeroFloor = evaluateSubmission({
    questions: [{ type: 'multiple_choice', correctAnswer: 0, marks: 2 }],
    answers: [{ questionIndex: 0, selectedOption: 1 }],
    meta: { negativeMarking: true, negativeMarkValue: 5 },
    passMarks: 1
  });
  assert.equal(zeroFloor.finalScore, 0);
  assert.equal(zeroFloor.passed, false);
});

test('isPassingScore: handles boundary and zero thresholds', () => {
  assert.equal(isPassingScore(40, 40), true);
  assert.equal(isPassingScore(41, 40), true);
  assert.equal(isPassingScore(39.99, 40), false);
  assert.equal(isPassingScore(0, 0), true);
});

test('computeAttemptTimer: tracks remaining seconds, grace period, and expiration', () => {
  const startedAtMs = Date.UTC(2026, 11, 1, 10, 0, 0);
  const attempt = { started_at: new Date(startedAtMs).toISOString() };
  const durationMinutes = 30;
  const durationMs = durationMinutes * 60 * 1000;

  // 10 minutes elapsed -> 20 minutes (1200s) remaining, not expired
  const mid = computeAttemptTimer(attempt, durationMinutes, startedAtMs + 10 * 60 * 1000);
  assert.equal(mid.elapsedSeconds, 600);
  assert.equal(mid.remainingSeconds, 1200);
  assert.equal(mid.isExpired, false);

  // Exactly at expiry + 10s (within 15s grace period) -> remainingSeconds 0, not expired
  const withinGrace = computeAttemptTimer(attempt, durationMinutes, startedAtMs + durationMs + 10 * 1000);
  assert.equal(withinGrace.remainingSeconds, 0);
  assert.equal(withinGrace.isExpired, false);

  // Past expiry + grace period -> expired
  const pastGrace = computeAttemptTimer(
    attempt,
    durationMinutes,
    startedAtMs + durationMs + (TIMER_GRACE_SECONDS + 1) * 1000
  );
  assert.equal(pastGrace.remainingSeconds, 0);
  assert.equal(pastGrace.isExpired, true);
});
