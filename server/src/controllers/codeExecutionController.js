const supabase = require('../config/supabaseClient');
const judge0Service = require('../services/judge0Service');

const logCodeActivity = async ({ userId, action, entityType, entityId, metadata }) => {
  try {
    await supabase.from('activity_logs').insert({
      user_id: userId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      metadata: metadata || {}
    });
  } catch {
    // Non-blocking audit log
  }
};

const TIMER_GRACE_MS = 15 * 1000;
const activeCodeSubmissions = new Set();

const verifyStudentSubmitAccess = async (studentId, testId, durationMinutes) => {
  const { data: assignment } = await supabase
    .from('assignments')
    .select('id')
    .eq('test_id', testId)
    .eq('student_id', studentId)
    .maybeSingle();

  if (!assignment) {
    const { count: anyAssignCount } = await supabase
      .from('assignments')
      .select('id', { count: 'exact', head: true })
      .eq('test_id', testId);

    if ((anyAssignCount || 0) > 0) {
      return { allowed: false, status: 403, message: 'You are not assigned to this assessment.' };
    }
  }

  // Enforce server-side exam timer if an active attempt exists
  const { data: attempt } = await supabase
    .from('attempts')
    .select('id, started_at, status')
    .eq('test_id', testId)
    .eq('student_id', studentId)
    .eq('status', 'in_progress')
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (attempt && attempt.started_at) {
    const expiresAtMs = new Date(attempt.started_at).getTime() + (Number(durationMinutes) || 30) * 60 * 1000;
    if (Date.now() > expiresAtMs + TIMER_GRACE_MS) {
      return { allowed: false, status: 403, message: 'Server-side exam timer has expired.' };
    }
  } else if (!attempt) {
    const { data: closedAttempt } = await supabase
      .from('attempts')
      .select('id, status')
      .eq('test_id', testId)
      .eq('student_id', studentId)
      .in('status', ['timed_out', 'submitted'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (closedAttempt) {
      return {
        allowed: false,
        status: 403,
        message: closedAttempt.status === 'timed_out'
          ? 'Exam attempt has expired.'
          : 'This exam attempt has already been submitted.'
      };
    }
  }

  return { allowed: true, attempt };
};

/**
 * 1. RUN CODE WITH CUSTOM INPUT
 * POST /api/code/run
 */
const runCode = async (req, res, next) => {
  try {
    const { sourceCode, language, stdin } = req.body;

    if (!sourceCode || typeof sourceCode !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Source code is required.'
      });
    }

    const output = await judge0Service.executeCode({
      sourceCode,
      language: language || 'javascript',
      stdin: stdin || ''
    });

    return res.status(200).json({
      success: true,
      output: {
        stdout: output.stdout,
        stderr: output.stderr,
        compile_output: output.compile_output,
        time: output.time,
        memory: output.memory,
        status: output.status
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * 2. RUN CODE AGAINST SAMPLE TEST CASES ONLY (no score saved)
 * POST /api/code/run-samples
 */
const runSamples = async (req, res, next) => {
  try {
    const { testId, questionIndex, sourceCode, language } = req.body;

    if (!testId || questionIndex === undefined || !sourceCode) {
      return res.status(400).json({
        success: false,
        message: 'testId, questionIndex, and sourceCode are required.'
      });
    }

    const { data: test, error: testErr } = await supabase
      .from('tests')
      .select('id, questions')
      .eq('id', testId)
      .single();

    if (testErr || !test) {
      return res.status(404).json({ success: false, message: 'Assessment not found.' });
    }

    const questions = Array.isArray(test.questions) ? test.questions : [];
    const qIndex = parseInt(questionIndex, 10);
    const question = questions[qIndex];

    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found.' });
    }

    // Only sample (non-hidden) test cases for Run Code
    const allTestCases = Array.isArray(question.testCases) ? question.testCases : [];
    const sampleTestCases = Array.isArray(question.sampleTestCases)
      ? question.sampleTestCases.map((tc) => ({ ...tc, isHidden: false }))
      : allTestCases.filter((tc) => !tc.isHidden);

    if (sampleTestCases.length === 0) {
      return res.status(200).json({
        success: true,
        result: {
          passed: false,
          passedCount: 0,
          totalCount: 0,
          executionTime: '0.000',
          memoryUsed: 0,
          status: 'No sample test cases',
          testResults: []
        }
      });
    }

    const evalResult = await judge0Service.runAgainstTestCases({
      sourceCode,
      language: language || question.language || 'javascript',
      testCases: sampleTestCases
    });

    return res.status(200).json({
      success: true,
      result: {
        passed: evalResult.passed,
        passedCount: evalResult.passedCount,
        totalCount: evalResult.totalCount,
        executionTime: evalResult.executionTime,
        memoryUsed: evalResult.memoryUsed,
        status: evalResult.status,
        testResults: evalResult.results
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Helper: Load and merge valid test cases from Supabase `test_cases` table
 * and `tests.questions` JSONB (sampleTestCases + testCases), filtering out
 * empty placeholder rows and deduplicating by (input, expectedOutput).
 */
const loadQuestionTestCases = async (testId, qIndex, question) => {
  const collected = [];

  // 1. Check normalized `questions` + `test_cases` tables in Supabase
  try {
    let dbQuestionId = question.id || null;
    if (!dbQuestionId) {
      const { data: qRow } = await supabase
        .from('questions')
        .select('id')
        .eq('test_id', testId)
        .eq('order_index', qIndex)
        .maybeSingle();
      if (qRow?.id) dbQuestionId = qRow.id;
    }

    if (dbQuestionId) {
      const { data: dbCases, error: tcErr } = await supabase
        .from('test_cases')
        .select('id, input, expected_output, is_hidden, marks')
        .eq('question_id', dbQuestionId)
        .order('created_at', { ascending: true });

      if (!tcErr && Array.isArray(dbCases) && dbCases.length > 0) {
        dbCases.forEach((tc) => {
          collected.push({
            input: tc.input ?? '',
            expectedOutput: tc.expected_output ?? '',
            isHidden: Boolean(tc.is_hidden),
            marks: tc.marks
          });
        });
      }
    }
  } catch (err) {
    console.warn('[submitCode] test_cases table lookup warning:', err.message);
  }

  // 2. Include sampleTestCases and testCases from tests.questions JSONB
  if (Array.isArray(question.sampleTestCases)) {
    question.sampleTestCases.forEach((tc) => {
      collected.push({
        input: tc.input ?? '',
        expectedOutput: tc.expectedOutput ?? tc.expected_output ?? '',
        isHidden: false,
        marks: tc.marks
      });
    });
  }

  if (Array.isArray(question.testCases)) {
    question.testCases.forEach((tc) => {
      collected.push({
        input: tc.input ?? '',
        expectedOutput: tc.expectedOutput ?? tc.expected_output ?? '',
        isHidden: Boolean(tc.isHidden ?? tc.is_hidden),
        marks: tc.marks
      });
    });
  }

  // 3. Filter out blank placeholder rows (both input & expectedOutput empty) and deduplicate
  const seen = new Set();
  const valid = [];
  for (const tc of collected) {
    const normIn = String(tc.input ?? '').replace(/\r\n/g, '\n').trim();
    const normOut = String(tc.expectedOutput ?? '').replace(/\r\n/g, '\n').trim();
    if (!normIn && !normOut) continue;

    const key = `${normIn}:::${normOut}`;
    if (seen.has(key)) continue;
    seen.add(key);

    valid.push({
      input: String(tc.input ?? ''),
      expectedOutput: String(tc.expectedOutput ?? ''),
      isHidden: Boolean(tc.isHidden),
      marks: tc.marks
    });
  }

  return valid;
};

/**
 * 3. SUBMIT CODE AGAINST PUBLIC & HIDDEN TEST CASES
 * POST /api/code/submit
 */
const submitCode = async (req, res, next) => {
  let submissionLockKey = null;
  try {
    const studentId = req.user.id;
    const { testId, questionIndex, sourceCode, language } = req.body;

    if (!testId || questionIndex === undefined || typeof sourceCode !== 'string' || !sourceCode.trim()) {
      return res.status(400).json({
        success: false,
        message: 'testId, questionIndex, and non-empty sourceCode are required.'
      });
    }

    const qIndex = parseInt(questionIndex, 10);
    if (Number.isNaN(qIndex) || qIndex < 0) {
      return res.status(400).json({ success: false, message: 'Invalid questionIndex.' });
    }

    submissionLockKey = `${studentId}:${testId}:${qIndex}`;
    if (activeCodeSubmissions.has(submissionLockKey)) {
      return res.status(429).json({
        success: false,
        message: 'A submission for this question is already being evaluated. Please wait.'
      });
    }
    activeCodeSubmissions.add(submissionLockKey);

    // 1. Fetch assessment from Supabase
    const { data: test, error: testErr } = await supabase
      .from('tests')
      .select('id, questions, total_marks, duration_minutes, is_active')
      .eq('id', testId)
      .single();

    if (testErr || !test) {
      return res.status(404).json({ success: false, message: 'Assessment not found.' });
    }

    if (!test.is_active) {
      return res.status(403).json({ success: false, message: 'This assessment is not active.' });
    }

    const access = await verifyStudentSubmitAccess(studentId, testId, test.duration_minutes);
    if (!access.allowed) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    // 2. Locate question by index
    const questions = Array.isArray(test.questions) ? test.questions : [];
    const question = questions[qIndex];

    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found in assessment.' });
    }

    const effectiveLanguage = language || question.language || 'python';
    const attemptId = access.attempt?.id || null;

    // Prevent duplicate identical submission within 5 seconds
    const existingQuery = attemptId
      ? supabase.from('submissions').select('*').eq('attempt_id', attemptId).eq('question_index', qIndex)
      : supabase.from('submissions').select('*').eq('test_id', testId).eq('student_id', studentId).eq('question_index', qIndex);
    const { data: existingSub } = await existingQuery.maybeSingle();

    if (existingSub && existingSub.submitted_code && existingSub.created_at) {
      const ageMs = Date.now() - new Date(existingSub.created_at).getTime();
      if (ageMs < 5000) {
        try {
          const prevPayload = JSON.parse(existingSub.submitted_code);
          if (
            prevPayload.sourceCode === sourceCode &&
            prevPayload.language === effectiveLanguage &&
            prevPayload.totalCount !== undefined
          ) {
            return res.status(200).json({
              success: true,
              submissionId: existingSub.id,
              duplicate: true,
              result: {
                passed: existingSub.is_correct,
                passedCount: prevPayload.passedCount,
                totalCount: prevPayload.totalCount,
                score: prevPayload.score,
                maxScore: prevPayload.maxScore,
                executionTime: prevPayload.executionTime,
                memoryUsed: prevPayload.memoryUsed,
                status: prevPayload.status,
                errorMessage: prevPayload.errorMessage || null,
                testResults: prevPayload.testResults || []
              }
            });
          }
        } catch {}
      }
    }

    // 3. Load all valid sample + hidden test cases (from `test_cases` table and `tests.questions`)
    const testCases = await loadQuestionTestCases(testId, qIndex, question);
    if (testCases.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid test cases are configured for this question.'
      });
    }

    const questionMarks = Number(question.marks) || 1;

    // 4. Execute code against all test cases sequentially via Judge0
    const evalResult = await judge0Service.runAgainstTestCases({
      sourceCode,
      language: effectiveLanguage,
      testCases
    });

    // 5. Calculate marks based on passed test cases
    const passedCount = evalResult.passedCount;
    const totalCount = evalResult.totalCount;
    const earnedMarks = totalCount > 0 ? Math.round((passedCount / totalCount) * questionMarks * 100) / 100 : 0;
    const isCorrect = evalResult.passed;

    // Structured metadata to persist in submitted_code column
    const submissionPayload = JSON.stringify({
      sourceCode,
      language: effectiveLanguage,
      passedCount,
      totalCount,
      score: earnedMarks,
      maxScore: questionMarks,
      executionTime: evalResult.executionTime,
      memoryUsed: evalResult.memoryUsed,
      status: evalResult.status,
      errorMessage: evalResult.errorMessage || null,
      testResults: evalResult.results
    });

    // 6. Save/update submission in Supabase `submissions` table
    let savedSubmission = null;
    if (existingSub?.id) {
      const { data: updatedSub, error: updateErr } = await supabase
        .from('submissions')
        .update({
          selected_option: null,
          submitted_code: submissionPayload,
          is_correct: isCorrect,
          marks_awarded: Math.round(earnedMarks),
          created_at: new Date().toISOString()
        })
        .eq('id', existingSub.id)
        .select()
        .single();

      if (updateErr) {
        console.warn('[submitCode] Submissions table update warning:', updateErr.message);
      }
      savedSubmission = updatedSub;
    } else {
      const { data: insertedSub, error: insertErr } = await supabase
        .from('submissions')
        .insert({
          attempt_id: attemptId,
          test_id: testId,
          student_id: studentId,
          question_index: qIndex,
          selected_option: null,
          submitted_code: submissionPayload,
          is_correct: isCorrect,
          marks_awarded: Math.round(earnedMarks)
        })
        .select()
        .single();

      if (insertErr) {
        console.warn('[submitCode] Submissions table insert warning:', insertErr.message);
      }
      savedSubmission = insertedSub;
    }

    await logCodeActivity({
      userId: studentId,
      action: 'code_submit',
      entityType: 'test',
      entityId: testId,
      metadata: {
        questionIndex: qIndex,
        language: effectiveLanguage,
        passedCount,
        totalCount,
        earnedMarks,
        status: evalResult.status
      }
    });

    // 7. Return response to student (hidden test inputs & expected outputs already masked)
    return res.status(200).json({
      success: true,
      submissionId: savedSubmission?.id || null,
      result: {
        passed: isCorrect,
        passedCount,
        totalCount,
        score: earnedMarks,
        maxScore: questionMarks,
        executionTime: evalResult.executionTime,
        memoryUsed: evalResult.memoryUsed,
        status: evalResult.status,
        errorMessage: evalResult.errorMessage || null,
        testResults: evalResult.results
      }
    });
  } catch (err) {
    next(err);
  } finally {
    if (submissionLockKey) {
      activeCodeSubmissions.delete(submissionLockKey);
    }
  }
};

/**
 * 3. GET SUBMISSION STATUS & EXECUTION DETAILS
 * GET /api/code/status/:submissionId
 */
const getSubmissionStatus = async (req, res, next) => {
  try {
    const { submissionId } = req.params;

    const { data: submission, error } = await supabase
      .from('submissions')
      .select('*')
      .eq('id', submissionId)
      .single();

    if (error || !submission) {
      return res.status(404).json({ success: false, message: 'Submission record not found.' });
    }

    let parsed = null;
    try {
      parsed = JSON.parse(submission.submitted_code);
    } catch {
      parsed = { code: submission.submitted_code };
    }

    return res.status(200).json({
      success: true,
      submission: {
        id: submission.id,
        testId: submission.test_id,
        questionIndex: submission.question_index,
        isCorrect: submission.is_correct,
        marksAwarded: submission.marks_awarded,
        createdAt: submission.created_at,
        details: parsed
      }
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  runCode,
  runSamples,
  submitCode,
  getSubmissionStatus
};
