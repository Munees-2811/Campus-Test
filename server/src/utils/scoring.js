const TIMER_GRACE_SECONDS = 15;

/**
 * Compute server-side attempt timer status and remaining seconds.
 */
const computeAttemptTimer = (attempt, durationMinutes = 30, nowMs = Date.now()) => {
  const durationSec = (Number(durationMinutes) || 30) * 60;
  const startedAtMs = attempt?.started_at ? new Date(attempt.started_at).getTime() : nowMs;
  const expiresAtMs = startedAtMs + durationSec * 1000;
  const elapsedSeconds = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  const remainingSeconds = Math.max(0, Math.floor((expiresAtMs - nowMs) / 1000));
  const isExpired = nowMs > expiresAtMs + TIMER_GRACE_SECONDS * 1000;

  return {
    startedAt: new Date(startedAtMs).toISOString(),
    expiresAt: new Date(expiresAtMs).toISOString(),
    serverTime: new Date(nowMs).toISOString(),
    elapsedSeconds,
    remainingSeconds,
    isExpired
  };
};

/**
 * Calculate proportional marks for coding/debugging questions based on passed test cases.
 */
const calculateCodingMarks = (passedCount, totalCount, questionMarks = 1) => {
  const total = Number(totalCount) || 0;
  const passed = Math.max(0, Math.min(total, Number(passedCount) || 0));
  const qMarks = Math.max(0, Number(questionMarks) || 0);

  if (total <= 0 || passed <= 0 || qMarks <= 0) {
    return 0;
  }

  return Math.round((passed / total) * qMarks * 100) / 100;
};

/**
 * Evaluate whether a final score meets or exceeds the pass threshold.
 */
const isPassingScore = (score, passMarks) => {
  const numericScore = Math.max(0, Number(score) || 0);
  const numericPass = Math.max(0, Number(passMarks) || 0);
  return numericScore >= numericPass;
};

/**
 * Evaluate a single student answer against its question definition.
 */
const evaluateQuestionAnswer = (question, answer = {}, meta = {}) => {
  if (!question) {
    return {
      isCorrect: false,
      isAnswered: false,
      marksAwarded: 0
    };
  }

  const type = question.type || 'multiple_choice';
  const qMarks = Number(question.marks) || 1;
  let isCorrect = false;
  let isAnswered = false;

  if (
    [
      'multiple_choice',
      'logical_reasoning',
      'quantitative_aptitude',
      'verbal_ability',
      'aptitude',
      'output_prediction',
      'technical'
    ].includes(type)
  ) {
    if (answer.selectedOption !== undefined && answer.selectedOption !== null && answer.selectedOption !== '') {
      isAnswered = true;
      isCorrect = Number(question.correctAnswer) === Number(answer.selectedOption);
    }
  } else if (type === 'multiple_answers') {
    const correctSet = new Set((question.correctAnswers || [question.correctAnswer || 0]).map(Number));
    const selectedArr = Array.isArray(answer.selectedOptions)
      ? answer.selectedOptions.map(Number)
      : Array.isArray(answer.selectedOption)
      ? answer.selectedOption.map(Number)
      : [];

    if (selectedArr.length > 0) {
      isAnswered = true;
      const selectedSet = new Set(selectedArr);
      isCorrect = correctSet.size === selectedSet.size && [...correctSet].every((val) => selectedSet.has(val));
    }
  } else if (type === 'numerical') {
    const rawNum = answer.submittedAnswer !== undefined ? answer.submittedAnswer : answer.submittedCode;
    if (rawNum !== undefined && rawNum !== null && rawNum !== '') {
      isAnswered = true;
      const candidateVal = parseFloat(rawNum);
      const targetVal = Number(question.correctNumber);
      const tol = Number(question.tolerance) || 0;
      isCorrect = !Number.isNaN(candidateVal) && Math.abs(candidateVal - targetVal) <= tol;
    }
  } else if (type === 'coding' || type === 'debugging') {
    const raw = answer.submittedCode || answer.submittedAnswer || '';
    if (raw && String(raw).trim()) {
      isAnswered = true;
      let parsed = null;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = null;
      }

      if (parsed && parsed.totalCount !== undefined) {
        const passedCount = Number(parsed.passedCount) || 0;
        const totalCount = Number(parsed.totalCount) || 0;
        const earned = calculateCodingMarks(passedCount, totalCount, qMarks);
        return {
          isCorrect: totalCount > 0 && passedCount === totalCount,
          isAnswered: true,
          marksAwarded: earned
        };
      }

      if (question.correctSolution && question.correctSolution.trim()) {
        isCorrect = String(raw).trim() === question.correctSolution.trim();
      } else if (answer.selectedOption !== undefined && answer.selectedOption !== null) {
        isCorrect = Number(question.correctAnswer) === Number(answer.selectedOption);
      }
    }
  } else if (type === 'sql') {
    const sql = answer.submittedQuery || answer.submittedCode || answer.submittedAnswer || '';
    if (sql && String(sql).trim()) {
      isAnswered = true;
      if (question.expectedQuery) {
        isCorrect =
          String(sql).toLowerCase().replace(/\s+/g, ' ').trim() ===
          String(question.expectedQuery).toLowerCase().replace(/\s+/g, ' ').trim();
      } else if (answer.selectedOption !== undefined && answer.selectedOption !== null) {
        isCorrect = Number(question.correctAnswer) === Number(answer.selectedOption);
      }
    }
  }

  let marksAwarded = 0;
  if (isCorrect) {
    marksAwarded = qMarks;
  } else if (meta.negativeMarking && isAnswered) {
    marksAwarded = -(Number(meta.negativeMarkValue) || 0.25);
  }

  return {
    isCorrect,
    isAnswered,
    marksAwarded
  };
};

/**
 * Evaluate a complete test submission and determine pass/fail outcome.
 */
const evaluateSubmission = ({ questions = [], answers = [], meta = {}, passMarks = 0 }) => {
  let totalScore = 0;

  const evaluatedAnswers = answers.map((a) => {
    const qIdx = a.originalIndex !== undefined ? a.originalIndex : a.questionIndex;
    const question = questions[qIdx];
    const outcome = evaluateQuestionAnswer(question, a, meta);
    totalScore = Math.max(0, totalScore + outcome.marksAwarded);

    return {
      questionIndex: a.questionIndex,
      originalIndex: qIdx,
      ...outcome
    };
  });

  const finalScore = Math.max(0, Math.round(totalScore * 100) / 100);
  const passed = isPassingScore(finalScore, passMarks);

  return {
    finalScore,
    passed,
    evaluatedAnswers
  };
};

module.exports = {
  TIMER_GRACE_SECONDS,
  computeAttemptTimer,
  calculateCodingMarks,
  isPassingScore,
  evaluateQuestionAnswer,
  evaluateSubmission
};
