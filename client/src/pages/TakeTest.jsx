import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Card, { CardBody, CardFooter, CardHeader } from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Loader from '../components/common/Loader';
import Modal from '../components/common/Modal';
import { useTheme } from '../context/ThemeContext';
import testService from '../services/testService';
import CodeEditor from '../components/student/CodeEditor';
import CodeExecutionPanel from '../components/student/CodeExecutionPanel';
import CodingArenaView from '../components/student/CodingArenaView';
import {
  Clock,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  ArrowRight,
  ArrowLeft,
  Award,
  GraduationCap,
  Sun,
  Moon,
  ChevronRight,
  Check,
  Code2,
  Bug,
  Cpu,
  Brain,
  Database,
  Terminal,
  Calculator,
  Hash,
  BookOpen,
  Bookmark,
  RotateCcw,
  Sparkles,
  CheckSquare,
  ShieldAlert,
  Maximize
} from 'lucide-react';

const MAX_FULLSCREEN_EXITS = 3;

const getFullscreenElement = () =>
  document.fullscreenElement ||
  document.webkitFullscreenElement ||
  document.mozFullScreenElement ||
  document.msFullscreenElement ||
  null;

const requestAppFullscreen = async () => {
  const el = document.documentElement;
  if (el.requestFullscreen) return el.requestFullscreen();
  if (el.webkitRequestFullscreen) return el.webkitRequestFullscreen();
  if (el.mozRequestFullScreen) return el.mozRequestFullScreen();
  if (el.msRequestFullscreen) return el.msRequestFullscreen();
};

const exitAppFullscreen = async () => {
  if (!getFullscreenElement()) return;
  try {
    if (document.exitFullscreen) await document.exitFullscreen();
    else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
    else if (document.mozCancelFullScreen) await document.mozCancelFullScreen();
    else if (document.msExitFullscreen) await document.msExitFullscreen();
  } catch {
    // Ignore browser fullscreen exit errors
  }
};

const TakeTest = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const [test, setTest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Assessment Navigation & Interactive State
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({}); // { [qIdx]: singleOptionIdx }
  const [multiAnswers, setMultiAnswers] = useState({}); // { [qIdx]: [optIdx1, optIdx2] }
  const [numericalAnswers, setNumericalAnswers] = useState({}); // { [qIdx]: numberString }
  const [codeAnswers, setCodeAnswers] = useState({}); // { [qIdx]: codeString }
  const [codeExecutionResults, setCodeExecutionResults] = useState({}); // { [qIdx]: judge0ResultObj }
  const [selectedLanguages, setSelectedLanguages] = useState({}); // { [qIdx]: 'javascript'|'python'|... }
  const [sqlAnswers, setSqlAnswers] = useState({}); // { [qIdx]: sqlQueryString }
  const [markedForReview, setMarkedForReview] = useState(new Set()); // Set of qIdx
  const [timeLeft, setTimeLeft] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState('saved'); // 'saving' | 'saved' | 'idle'

  // Result state after submission
  const [submissionResult, setSubmissionResult] = useState(null);

  // Track attempt id & exam monitoring state
  const attemptIdRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const handleSubmitTestRef = useRef(null);
  const latestHeartbeatStateRef = useRef({
    timeLeft: 0,
    answeredCount: 0,
    totalQuestions: 0,
    violationCount: 0
  });
  const [hasEnteredExam, setHasEnteredExam] = useState(false);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [fullscreenExitCount, setFullscreenExitCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFullscreenWarningOpen, setIsFullscreenWarningOpen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState('');
  const [monitoringAlert, setMonitoringAlert] = useState('');
  const maxTabSwitches = Math.min(20, Math.max(1, Number(test?.settings?.maxTabSwitches) || 3));

  useEffect(() => {
    const fetchTest = async () => {
      try {
        setLoading(true);
        const data = await testService.getTestById(id);

        if (data.previousResult) {
          setSubmissionResult(data.previousResult);
        } else {
          // Randomize question order per student session while preserving each question's real id & originalIndex
          const rawQuestions = (data.test.questions || []).map((q, idx) => ({
            ...q,
            id: q.id ?? q._id ?? idx,
            originalIndex: q.originalIndex !== undefined ? q.originalIndex : idx
          }));
          for (let i = rawQuestions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [rawQuestions[i], rawQuestions[j]] = [rawQuestions[j], rawQuestions[i]];
          }
          const randomizedTest = { ...data.test, questions: rawQuestions };
          setTest(randomizedTest);
          let serverRemaining = data.attempt?.remainingSeconds;

          // Start or resume attempt in Supabase
          try {
            const attemptRes = await testService.startAttempt(id);
            if (attemptRes.attempt) {
              attemptIdRef.current = attemptRes.attempt.id;
              if (typeof attemptRes.attempt.remainingSeconds === 'number') {
                serverRemaining = attemptRes.attempt.remainingSeconds;
              }
            }
          } catch (attErr) {
            console.warn('[TakeTest] Attempt initialize notice:', attErr.message);
          }

          setTimeLeft(
            typeof serverRemaining === 'number'
              ? serverRemaining
              : (data.test.durationMinutes || 30) * 60
          );

          // Prepopulate starter code or restored answers if attempt was resumed
          const initialCode = {};
          const initialSql = {};
          const initialSingle = {};
          const initialMulti = {};
          const initialNum = {};

          if (data.attempt?.savedAnswers) {
            data.attempt.savedAnswers.forEach((sa) => {
              const matchedIdx = rawQuestions.findIndex(
                (q) => q.originalIndex === sa.question_index || q.id === sa.question_index
              );
              const qIdx = matchedIdx !== -1 ? matchedIdx : sa.question_index;
              const qObj = rawQuestions[qIdx];
              if (!qObj) return;
              const qType = qObj.type || 'multiple_choice';

              if (qType === 'multiple_answers' && sa.submitted_code) {
                try {
                  initialMulti[qIdx] = JSON.parse(sa.submitted_code);
                } catch {
                  initialMulti[qIdx] = [];
                }
              } else if (qType === 'numerical' && sa.submitted_code) {
                initialNum[qIdx] = sa.submitted_code;
              } else if (qType === 'sql' && sa.submitted_code) {
                initialSql[qIdx] = sa.submitted_code;
              } else if (['coding', 'debugging'].includes(qType) && sa.submitted_code) {
                try {
                  const parsed = JSON.parse(sa.submitted_code);
                  if (parsed && (parsed.sourceCode || parsed.code)) {
                    initialCode[qIdx] = parsed.sourceCode || parsed.code;
                    setCodeExecutionResults((prev) => ({ ...prev, [qIdx]: parsed }));
                    if (parsed.language) {
                      setSelectedLanguages((prev) => ({ ...prev, [qIdx]: parsed.language }));
                    }
                  } else {
                    initialCode[qIdx] = sa.submitted_code;
                  }
                } catch {
                  initialCode[qIdx] = sa.submitted_code;
                }
              } else if (sa.selected_option !== null && sa.selected_option !== undefined) {
                initialSingle[qIdx] = sa.selected_option;
              }
            });
          }

          // Set default templates for unfilled items
          rawQuestions.forEach((q, idx) => {
            if (q.type === 'coding' && q.starterCode && !initialCode[idx]) {
              if (typeof q.starterCode === 'object') {
                const lang = selectedLanguages[idx] || q.language || 'javascript';
                initialCode[idx] = q.starterCode[lang] || Object.values(q.starterCode)[0] || '';
              } else {
                initialCode[idx] = q.starterCode;
              }
            } else if (q.type === 'debugging' && q.buggyCode && !initialCode[idx]) {
              initialCode[idx] = q.buggyCode;
            } else if (q.type === 'sql' && !initialSql[idx]) {
              initialSql[idx] = '-- Write your SQL query below:\n';
            }
          });

          setSelectedAnswers(initialSingle);
          setMultiAnswers(initialMulti);
          setNumericalAnswers(initialNum);
          setCodeAnswers(initialCode);
          setSqlAnswers(initialSql);
        }
      } catch (err) {
        setError(err.message || 'Failed to load assessment');
      } finally {
        setLoading(false);
      }
    };

    fetchTest();
  }, [id]);

  // Countdown timer with auto-submit (starts only after student enters Full-Screen Mode)
  useEffect(() => {
    if (!test || !hasEnteredExam || isFullscreenWarningOpen || submissionResult || timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (handleSubmitTestRef.current) {
            handleSubmitTestRef.current();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [test, hasEnteredExam, isFullscreenWarningOpen, submissionResult, timeLeft]);

  // Exam monitoring: track tab switches & strict fullscreen exits (with vendor prefixes)
  useEffect(() => {
    if (!test || !hasEnteredExam || submissionResult) return;

    let wasFullscreen = !!getFullscreenElement();
    setIsFullscreen(wasFullscreen);

    const handleVisibilityChange = () => {
      if (document.hidden && !isSubmittingRef.current) {
        setTabSwitchCount((c) => {
          const next = c + 1;
          tabSwitchCountRef.current = next;

          const snap = latestHeartbeatStateRef.current;
          testService
            .sendHeartbeat(id, {
              progress: { answeredCount: snap.answeredCount, totalQuestions: snap.totalQuestions },
              timeLeft: snap.timeLeft,
              violationCount: next + fullscreenExitCountRef.current,
              status: next >= maxTabSwitches ? 'SUBMITTED' : 'ACTIVE'
            })
            .catch(() => { });

          if (next >= maxTabSwitches) {
            setMonitoringAlert(
              `Maximum tab switches (${maxTabSwitches}) reached. Submitting your exam automatically.`
            );
            if (handleSubmitTestRef.current && !isSubmittingRef.current) {
              handleSubmitTestRef.current(next);
            }
          } else {
            setMonitoringAlert(
              `Warning: Tab switch or window minimize detected (${next}/${maxTabSwitches}). Reaching ${maxTabSwitches} will auto-submit your exam.`
            );
          }

          return next;
        });
      }
    };

    const handleFullscreenChange = () => {
      const nowFs = !!getFullscreenElement();
      setIsFullscreen(nowFs);

      if (wasFullscreen && !nowFs && !isSubmittingRef.current) {
        setFullscreenExitCount((prev) => {
          const next = prev + 1;
          const snap = latestHeartbeatStateRef.current;
          testService
            .sendHeartbeat(id, {
              progress: { answeredCount: snap.answeredCount, totalQuestions: snap.totalQuestions },
              timeLeft: snap.timeLeft,
              violationCount: tabSwitchCountRef.current + next,
              status: 'ACTIVE'
            })
            .catch(() => { });

          if (next > MAX_FULLSCREEN_EXITS) {
            setIsFullscreenWarningOpen(false);
            setMonitoringAlert(
              `Maximum full-screen exits (${MAX_FULLSCREEN_EXITS}) exceeded. Submitting your exam automatically.`
            );
            if (handleSubmitTestRef.current && !isSubmittingRef.current) {
              handleSubmitTestRef.current();
            }
          } else {
            setIsFullscreenWarningOpen(true);
            setMonitoringAlert(
              `Fullscreen exit detected (${next}/${MAX_FULLSCREEN_EXITS}). Re-enter fullscreen to continue.`
            );
          }
          return next;
        });
      } else if (!wasFullscreen && nowFs) {
        setIsFullscreenWarningOpen(false);
        setFullscreenError('');
      }

      wasFullscreen = nowFs;
    };

    const fsEvents = [
      'fullscreenchange',
      'webkitfullscreenchange',
      'mozfullscreenchange',
      'MSFullscreenChange'
    ];

    document.addEventListener('visibilitychange', handleVisibilityChange);
    fsEvents.forEach((evt) => document.addEventListener(evt, handleFullscreenChange));

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      fsEvents.forEach((evt) => document.removeEventListener(evt, handleFullscreenChange));
    };
  }, [id, test, maxTabSwitches, hasEnteredExam, submissionResult]);

  // Keep refs synced for 10s heartbeat & immediate violation updates without restarting intervals
  const tabSwitchCountRef = useRef(0);
  const fullscreenExitCountRef = useRef(0);
  tabSwitchCountRef.current = tabSwitchCount;
  fullscreenExitCountRef.current = fullscreenExitCount;

  useEffect(() => {
    const questions = test?.questions || [];
    const answered = questions.reduce((count, _, idx) => {
      const q = questions[idx];
      const t = q?.type || 'multiple_choice';
      let isAns = false;
      if (t === 'multiple_answers') isAns = Array.isArray(multiAnswers[idx]) && multiAnswers[idx].length > 0;
      else if (t === 'numerical') isAns = numericalAnswers[idx] !== undefined && numericalAnswers[idx] !== '';
      else if (t === 'sql') isAns = Boolean(sqlAnswers[idx] && sqlAnswers[idx].trim() && sqlAnswers[idx].trim() !== '-- Write your SQL query below:');
      else if (['coding', 'debugging'].includes(t)) isAns = Boolean((codeAnswers[idx] && codeAnswers[idx].trim().length > 10) || codeExecutionResults[idx]);
      else isAns = selectedAnswers[idx] !== undefined && selectedAnswers[idx] !== null;
      return isAns ? count + 1 : count;
    }, 0);

    latestHeartbeatStateRef.current = {
      timeLeft,
      answeredCount: answered,
      totalQuestions: questions.length,
      violationCount: tabSwitchCount + fullscreenExitCount
    };
  }, [test, timeLeft, selectedAnswers, multiAnswers, numericalAnswers, codeAnswers, codeExecutionResults, sqlAnswers, tabSwitchCount, fullscreenExitCount]);

  // Send live heartbeat every 10s while exam is active
  useEffect(() => {
    if (!test || !hasEnteredExam || submissionResult) return;

    const sendPulse = () => {
      if (isSubmittingRef.current) return;
      const snap = latestHeartbeatStateRef.current;
      testService
        .sendHeartbeat(id, {
          progress: { answeredCount: snap.answeredCount, totalQuestions: snap.totalQuestions },
          timeLeft: snap.timeLeft,
          violationCount: snap.violationCount,
          status: 'ACTIVE'
        })
        .catch(() => { });
    };

    sendPulse();
    const hbInterval = setInterval(sendPulse, 10000);
    return () => clearInterval(hbInterval);
  }, [id, test, hasEnteredExam, submissionResult]);

  // Cleanly exit fullscreen if component unmounts while still in fullscreen
  useEffect(() => {
    return () => {
      exitAppFullscreen();
    };
  }, []);

  const handleStartExamFullscreen = async () => {
    setFullscreenError('');
    try {
      await requestAppFullscreen();
      setIsFullscreen(true);
      setIsFullscreenWarningOpen(false);
      setHasEnteredExam(true);
    } catch {
      setFullscreenError(
        'Full-screen mode was blocked by your browser. Please allow full-screen access and click "Start Test in Full Screen" again.'
      );
    }
  };

  const handleEnterFullscreen = async () => {
    setFullscreenError('');
    try {
      await requestAppFullscreen();
      setIsFullscreen(true);
      setIsFullscreenWarningOpen(false);
    } catch {
      setFullscreenError('Unable to enter full-screen mode. Please click the button again.');
    }
  };

  // Auto-save helper to synchronize answer with Supabase
  const triggerAutoSave = async (payload) => {
    setAutoSaveStatus('saving');
    try {
      await testService.saveAnswer(id, {
        ...payload,
        timeSpent: test ? (test.durationMinutes * 60) - timeLeft : 0
      });
      setAutoSaveStatus('saved');
    } catch (saveErr) {
      console.warn('[TakeTest] Auto-save background notice:', saveErr.message);
      setAutoSaveStatus('idle');
    }
  };

  // 1. Single Choice Selection (MCQ, Logic, Quant, Verbal, Output Prediction)
  const handleSelectOption = (optIndex) => {
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentQIndex]: optIndex
    }));

    triggerAutoSave({
      questionIndex: currentQIndex,
      selectedOption: optIndex,
      submittedCode: null
    });
  };

  // 2. Multiple Answers Selection (Checkboxes)
  const handleToggleMultiOption = (optIndex) => {
    setMultiAnswers((prev) => {
      const current = prev[currentQIndex] || [];
      let updated;
      if (current.includes(optIndex)) {
        updated = current.filter((i) => i !== optIndex);
      } else {
        updated = [...current, optIndex].sort((a, b) => a - b);
      }

      triggerAutoSave({
        questionIndex: currentQIndex,
        selectedOption: null,
        submittedCode: JSON.stringify(updated)
      });

      return { ...prev, [currentQIndex]: updated };
    });
  };

  // 3. Numerical Answer Input
  const handleNumericalChange = (val) => {
    setNumericalAnswers((prev) => ({
      ...prev,
      [currentQIndex]: val
    }));

    triggerAutoSave({
      questionIndex: currentQIndex,
      selectedOption: null,
      submittedCode: val
    });
  };

  // 4. Code Change (Coding & Debugging)
  const handleCodeChange = (code) => {
    setCodeAnswers((prev) => ({
      ...prev,
      [currentQIndex]: code
    }));

    triggerAutoSave({
      questionIndex: currentQIndex,
      selectedOption: null,
      submittedCode: code
    });
  };

  // 5. SQL Query Change
  const handleSqlChange = (query) => {
    setSqlAnswers((prev) => ({
      ...prev,
      [currentQIndex]: query
    }));

    triggerAutoSave({
      questionIndex: currentQIndex,
      selectedOption: null,
      submittedCode: query
    });
  };

  // 6. Clear Answer Option
  const handleClearAnswer = () => {
    const q = test.questions[currentQIndex];
    const type = q?.type || 'multiple_choice';

    if (type === 'multiple_answers') {
      setMultiAnswers((prev) => {
        const copy = { ...prev };
        delete copy[currentQIndex];
        return copy;
      });
    } else if (type === 'numerical') {
      setNumericalAnswers((prev) => {
        const copy = { ...prev };
        delete copy[currentQIndex];
        return copy;
      });
    } else if (type === 'sql') {
      setSqlAnswers((prev) => ({ ...prev, [currentQIndex]: '-- Write your SQL query below:\n' }));
    } else if (['coding', 'debugging'].includes(type)) {
      setCodeAnswers((prev) => ({ ...prev, [currentQIndex]: q.starterCode || q.buggyCode || '' }));
    } else {
      setSelectedAnswers((prev) => {
        const copy = { ...prev };
        delete copy[currentQIndex];
        return copy;
      });
    }

    triggerAutoSave({
      questionIndex: currentQIndex,
      selectedOption: null,
      submittedCode: null
    });
  };

  // 7. Mark for Review Toggle
  const handleToggleMarkForReview = () => {
    setMarkedForReview((prev) => {
      const next = new Set(prev);
      if (next.has(currentQIndex)) {
        next.delete(currentQIndex);
      } else {
        next.add(currentQIndex);
      }
      return next;
    });
  };

  // Submit and Evaluated Test in Supabase
  const handleSubmitTest = async (overrideTabSwitchCount) => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    const finalTabSwitchCount =
      typeof overrideTabSwitchCount === 'number'
        ? overrideTabSwitchCount
        : tabSwitchCountRef.current;
    try {
      setIsSubmitting(true);
      setIsConfirmModalOpen(false);
      setIsFullscreenWarningOpen(false);

      const questions = test.questions || [];
      const formattedAnswers = questions.map((q, idx) => {
        const type = q.type || 'multiple_choice';
        let selOption = null;
        let selOptions = null;
        let subAnswer = null;

        if (type === 'multiple_answers') {
          selOptions = multiAnswers[idx] || [];
        } else if (type === 'numerical') {
          subAnswer = numericalAnswers[idx] || null;
        } else if (type === 'sql') {
          subAnswer = sqlAnswers[idx] || null;
          selOption = selectedAnswers[idx] !== undefined ? selectedAnswers[idx] : null;
        } else if (['coding', 'debugging'].includes(type)) {
          const rawCode = codeAnswers[idx] || '';
          const execRes = codeExecutionResults[idx];
          if (execRes) {
            subAnswer = JSON.stringify({
              sourceCode: rawCode,
              language: selectedLanguages[idx] || q.language || 'cpp',
              passedCount: execRes.passedCount,
              totalCount: execRes.totalCount,
              score: execRes.score,
              maxScore: execRes.maxScore,
              executionTime: execRes.executionTime,
              memoryUsed: execRes.memoryUsed,
              status: execRes.status,
              testResults: execRes.testResults
            });
          } else {
            subAnswer = rawCode;
          }
          selOption = selectedAnswers[idx] !== undefined ? selectedAnswers[idx] : null;
        } else {
          selOption = selectedAnswers[idx] !== undefined ? selectedAnswers[idx] : null;
        }

        return {
          questionIndex: idx,
          questionId: q.id ?? q._id ?? null,
          originalIndex: q.originalIndex !== undefined ? q.originalIndex : idx,
          selectedOption: selOption,
          selectedOptions: selOptions,
          submittedAnswer: subAnswer
        };
      });

      const totalTimeSpent = (test.durationMinutes * 60) - timeLeft;

      const res = await testService.submitTest(id, {
        answers: formattedAnswers,
        timeTakenSeconds: Math.max(0, totalTimeSpent),
        tabSwitchCount: finalTabSwitchCount
      });

      const snap = latestHeartbeatStateRef.current;
      testService
        .sendHeartbeat(id, {
          progress: { answeredCount: snap.answeredCount, totalQuestions: snap.totalQuestions },
          timeLeft: 0,
          violationCount: finalTabSwitchCount + fullscreenExitCountRef.current,
          status: 'SUBMITTED'
        })
        .catch(() => { });

      await exitAppFullscreen();
      setSubmissionResult(res.result);
    } catch (err) {
      isSubmittingRef.current = false;
      alert(err.message || 'Submission failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  handleSubmitTestRef.current = handleSubmitTest;

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'multiple_answers': return <CheckSquare className="w-3.5 h-3.5 text-indigo-500" />;
      case 'numerical': return <Calculator className="w-3.5 h-3.5 text-amber-500" />;
      case 'logical_reasoning': return <Brain className="w-3.5 h-3.5 text-purple-500" />;
      case 'quantitative_aptitude': return <Hash className="w-3.5 h-3.5 text-emerald-500" />;
      case 'verbal_ability': return <BookOpen className="w-3.5 h-3.5 text-sky-500" />;
      case 'coding': return <Code2 className="w-3.5 h-3.5 text-blue-500" />;
      case 'debugging': return <Bug className="w-3.5 h-3.5 text-rose-500" />;
      case 'sql': return <Database className="w-3.5 h-3.5 text-teal-500" />;
      case 'output_prediction': return <Terminal className="w-3.5 h-3.5 text-violet-500" />;
      default: return <Cpu className="w-3.5 h-3.5 text-electric-500" />;
    }
  };

  const isQuestionAnswered = (idx) => {
    if (!test || !test.questions[idx]) return false;
    const q = test.questions[idx];
    const type = q.type || 'multiple_choice';

    if (type === 'multiple_answers') {
      return Array.isArray(multiAnswers[idx]) && multiAnswers[idx].length > 0;
    }
    if (type === 'numerical') {
      return numericalAnswers[idx] !== undefined && numericalAnswers[idx] !== '' && numericalAnswers[idx] !== null;
    }
    if (type === 'sql') {
      return !!sqlAnswers[idx] && sqlAnswers[idx].trim().length > 10;
    }
    if (['coding', 'debugging'].includes(type)) {
      return (!!codeAnswers[idx] && codeAnswers[idx].trim().length > 10) || !!codeExecutionResults[idx];
    }
    return selectedAnswers[idx] !== undefined && selectedAnswers[idx] !== null;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-navy-950 flex items-center justify-center">
        <Loader fullScreen message="Setting up secure examination room..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-navy-950 flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center p-8 space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Unable to Start Assessment</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
          <Button variant="primary" onClick={() => navigate('/student/dashboard')} className="w-full">
            Return to Portal
          </Button>
        </Card>
      </div>
    );
  }

  // Result Scorecard Screen
  if (submissionResult) {
    const resultsReleased = submissionResult.resultsReleased !== false;

    return (
      <div className="min-h-screen bg-slate-50 dark:bg-navy-950 flex flex-col justify-between transition-colors">
        <header className="h-16 bg-white dark:bg-navy-900 border-b border-slate-200 dark:border-navy-800 px-6 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-navy-900 dark:bg-electric-600 flex items-center justify-center text-white">
              <GraduationCap className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold text-slate-900 dark:text-white">CampusTest</span>
          </div>

          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-navy-800" />}
          </button>
        </header>

        <main className="max-w-md mx-auto w-full px-4 py-12">
          <Card className="text-center shadow-lg border-slate-200 dark:border-navy-800">
            <CardBody className="p-8 space-y-6">
              <div
                className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center border shadow-xs ${resultsReleased
                  ? submissionResult.passed
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                  }`}
              >
                <Award className="w-7 h-7" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Assessment Completed
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {resultsReleased
                    ? 'Your evaluation has been automatically graded and recorded in Supabase.'
                    : 'Your answers have been securely recorded. Scores and answers will be released on the scheduled announcement date.'}
                </p>
              </div>

              {resultsReleased ? (
                <div className="p-4 bg-slate-50 dark:bg-navy-850/80 rounded-xl space-y-3 border border-slate-100 dark:border-navy-800 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Evaluation Status</span>
                    <Badge variant={submissionResult.passed ? 'success' : 'danger'} size="sm" dot>
                      {submissionResult.passed ? 'PASSED' : 'FAILED'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Total Score</span>
                    <span className="font-bold text-slate-900 dark:text-white text-sm">
                      {submissionResult.score} / {submissionResult.totalMarks}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Percentage</span>
                    <span className="font-semibold text-electric-600 dark:text-electric-400 text-sm">
                      {Math.round((submissionResult.score / (submissionResult.totalMarks || 1)) * 100)}%
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
                  <Clock className="w-4 h-4 mb-1 inline mr-1" />
                  Official results will be announced: <strong>{submissionResult.releaseDate ? new Date(submissionResult.releaseDate).toLocaleString() : 'After evaluation window'}</strong>
                </div>
              )}

              <Button
                variant="primary"
                className="w-full"
                onClick={() => navigate('/student/dashboard')}
              >
                Return to Student Portal
              </Button>
            </CardBody>
          </Card>
        </main>

        <footer className="py-4 text-center text-[11px] text-slate-400">
          CampusTest Examination Platform
        </footer>
      </div>
    );
  }

  // Pre-Test Full-Screen Mode Gate (questions and timer remain paused until activated)
  if (!hasEnteredExam) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-navy-950 flex items-center justify-center p-4 transition-colors">
        <Card className="max-w-lg w-full border-slate-200 dark:border-navy-800 shadow-xl">
          <CardHeader className="p-6 border-b border-slate-100 dark:border-navy-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-electric-600/10 text-electric-600 dark:text-electric-400 flex items-center justify-center flex-shrink-0">
              <Maximize className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                {test.title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Strict Full-Screen Proctored Examination
              </p>
            </div>
          </CardHeader>
          <CardBody className="p-6 space-y-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-navy-900 border border-slate-100 dark:border-navy-800">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Duration</div>
                <div className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                  {test.durationMinutes || 30} Minutes
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Questions</div>
                <div className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                  {test.questions?.length || 0} Items
                </div>
              </div>
            </div>

            <div className="space-y-2 leading-relaxed">
              <p className="font-semibold text-slate-900 dark:text-white">
                Before you begin, please review the exam rules:
              </p>
              <ul className="space-y-1.5 list-disc pl-4">
                <li>Full-screen mode is <strong>mandatory</strong> for the entire duration of the exam.</li>
                <li>Exiting full-screen mode pauses the exam and logs a violation warning.</li>
                <li>Exceeding <strong>{MAX_FULLSCREEN_EXITS} full-screen exits</strong> will automatically submit your test.</li>
                <li>Switching browser tabs or minimizing the window is tracked and reported.</li>
              </ul>
            </div>

            {fullscreenError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{fullscreenError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                variant="outline"
                className="sm:w-1/3"
                onClick={() => navigate('/student/dashboard')}
              >
                Back to Dashboard
              </Button>
              <Button
                variant="primary"
                className="sm:w-2/3 flex items-center justify-center gap-2"
                onClick={handleStartExamFullscreen}
              >
                <Maximize className="w-4 h-4" />
                <span>Start Test in Full Screen</span>
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    );
  }

  const remainingWarnings = Math.max(0, MAX_FULLSCREEN_EXITS - fullscreenExitCount);

  const fullscreenWarningModal = (
    <Modal
      isOpen={isFullscreenWarningOpen}
      onClose={() => {}}
      title="Full-Screen Mode Required"
      maxWidth="max-w-md"
    >
      <div className="space-y-4 text-xs">
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 flex-shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              You exited full-screen mode. Full-screen mode is mandatory during this exam.
            </p>
            <p>
              The test interface and timer are paused until you return to full-screen mode.
            </p>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-850 border border-slate-200 dark:border-navy-800 flex items-center justify-between font-mono">
          <span className="text-slate-600 dark:text-slate-300">
            Exits Recorded: <strong>{fullscreenExitCount} / {MAX_FULLSCREEN_EXITS}</strong>
          </span>
          <Badge variant={remainingWarnings === 0 ? 'danger' : 'warning'}>
            {remainingWarnings} {remainingWarnings === 1 ? 'warning' : 'warnings'} remaining
          </Badge>
        </div>

        {remainingWarnings === 0 && (
          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
            Final warning: exiting full-screen mode one more time will automatically submit your test.
          </p>
        )}

        {fullscreenError && (
          <p className="text-[11px] text-rose-600 dark:text-rose-400">{fullscreenError}</p>
        )}

        <Button
          variant="primary"
          className="w-full flex items-center justify-center gap-2"
          onClick={handleEnterFullscreen}
        >
          <Maximize className="w-4 h-4" />
          <span>Re-enter Full Screen</span>
        </Button>
      </div>
    </Modal>
  );

  const currentQ = test.questions[currentQIndex];
  const totalQ = test.questions.length;
  const qType = currentQ?.type || 'multiple_choice';

  const totalAnsweredCount = test.questions.reduce((count, _, idx) => {
    return isQuestionAnswered(idx) ? count + 1 : count;
  }, 0);

  const progressPercent = Math.round(((currentQIndex + 1) / totalQ) * 100);
  const isCurrentMarked = markedForReview.has(currentQIndex);

  // If question is a coding or debugging arena problem, render the dedicated Split Coding Arena interface
  const isCodingProblem = ['coding', 'debugging'].includes(qType) || ['coding', 'debugging'].includes(test?.category?.toLowerCase());

  if (isCodingProblem) {
    return (
      <>
        {monitoringAlert && (
          <div className="fixed top-16 right-4 z-50 max-w-md bg-amber-950/95 border border-amber-600 text-amber-200 px-4 py-2.5 rounded-lg shadow-lg text-xs flex items-center gap-3">
            <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span className="font-medium">{monitoringAlert}</span>
            <button
              type="button"
              onClick={() => setMonitoringAlert('')}
              className="text-amber-300 hover:text-white font-bold ml-1"
            >
              ×
            </button>
          </div>
        )}
        <div className={isFullscreenWarningOpen ? 'pointer-events-none blur-sm select-none' : ''}>
          <CodingArenaView
          test={test}
          currentQIndex={currentQIndex}
          setCurrentQIndex={setCurrentQIndex}
          codeAnswers={codeAnswers}
          setCodeAnswers={setCodeAnswers}
          selectedLanguages={selectedLanguages}
          setSelectedLanguages={setSelectedLanguages}
          codeExecutionResults={codeExecutionResults}
          setCodeExecutionResults={setCodeExecutionResults}
          markedForReview={markedForReview}
          toggleMarkForReview={handleToggleMarkForReview}
          timeLeft={timeLeft}
          formatTime={formatTime}
          autoSaveStatus={autoSaveStatus}
          triggerAutoSave={triggerAutoSave}
          onSaveAndProceed={() => {
            if (currentQIndex < totalQ - 1) {
              setCurrentQIndex((prev) => prev + 1);
            } else {
              setIsConfirmModalOpen(true);
            }
          }}
          onSubmitExam={() => setIsConfirmModalOpen(true)}
          onNavigateHome={() => {
            if (window.confirm('Return to student dashboard? Your current code and answers are automatically saved.')) {
              exitAppFullscreen();
              navigate('/student/dashboard');
            }
          }}
        />
        </div>

        {fullscreenWarningModal}

        {/* Confirmation Modal */}
        <Modal
          isOpen={isConfirmModalOpen}
          onClose={() => setIsConfirmModalOpen(false)}
          title="Submit Examination"
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Are you sure you want to finish and submit your coding assessment?
            </p>
            <div className="p-3 bg-slate-50 dark:bg-navy-900 rounded-lg space-y-1.5 text-xs font-mono">
              <div className="flex justify-between">
                <span>Total Questions:</span>
                <span className="font-bold">{totalQ}</span>
              </div>
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Answered:</span>
                <span className="font-bold">{totalAnsweredCount}</span>
              </div>
              <div className="flex justify-between text-amber-600 dark:text-amber-400">
                <span>Marked for Review:</span>
                <span className="font-bold">{markedForReview.size}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Unanswered:</span>
                <span className="font-bold">{totalQ - totalAnsweredCount}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsConfirmModalOpen(false)}
              >
                Continue Test
              </Button>
              <Button
                variant="success"
                size="sm"
                isLoading={isSubmitting}
                onClick={handleSubmitTest}
              >
                Confirm & Submit
              </Button>
            </div>
          </div>
        </Modal>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0F7FF] dark:bg-navy-950 flex flex-col justify-between transition-colors">
      <div className={isFullscreenWarningOpen ? 'pointer-events-none blur-sm select-none' : ''}>
        {/* Exam Navigation Bar with subtle examination illustration in header only */}
        <header className="sticky top-0 z-40 relative overflow-hidden bg-white/95 dark:bg-navy-900/95 backdrop-blur-sm border-b border-[#BFDBFE] dark:border-navy-800 shadow-xs">
          {/* Subtle examination-related header illustration (top header only) */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-45 dark:opacity-15"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern id="examHeaderMotif" width="180" height="64" patternUnits="userSpaceOnUse">
                <rect x="18" y="14" width="22" height="28" rx="3" fill="none" stroke="#93C5FD" strokeWidth="1.2" />
                <line x1="23" y1="22" x2="35" y2="22" stroke="#93C5FD" strokeWidth="1.2" />
                <line x1="23" y1="28" x2="33" y2="28" stroke="#93C5FD" strokeWidth="1.2" />
                <circle cx="96" cy="30" r="11" fill="none" stroke="#BFDBFE" strokeWidth="1.2" />
                <path d="M91 30 l3.5 3.5 l6.5 -7" fill="none" stroke="#93C5FD" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M145 20 l12 6 l-12 6 l-12 -6 z" fill="none" stroke="#BFDBFE" strokeWidth="1.2" />
                <path d="M138 30 v8 c0 2.5 14 2.5 14 0 v-8" fill="none" stroke="#BFDBFE" strokeWidth="1.1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#examHeaderMotif)" />
          </svg>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center space-x-3 truncate mr-2">
              <div className="w-9 h-9 rounded-xl bg-[#2563EB] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="truncate">
                <h2 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white truncate">
                  {test.title}
                </h2>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Question {currentQIndex + 1} of {totalQ}</span>
                  <span>•</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    {totalAnsweredCount} Answered
                  </span>
                  {markedForReview.size > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">
                        {markedForReview.size} Marked
                      </span>
                    </>
                  )}
                  {autoSaveStatus === 'saving' && (
                    <span className="text-[10px] text-[#2563EB] font-semibold animate-pulse">
                      (Saving...)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2.5 sm:space-x-3 flex-shrink-0">
              {!isFullscreen && (
                <button
                  type="button"
                  onClick={handleEnterFullscreen}
                  title="Enter Fullscreen Exam Mode"
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#BFDBFE] dark:border-navy-700 text-[#1E3A8A] dark:text-slate-200 hover:bg-[#EFF6FF] dark:hover:bg-navy-800 transition-colors"
                >
                  <Maximize className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>Fullscreen</span>
                </button>
              )}

              {(tabSwitchCount > 0 || fullscreenExitCount > 0) && (
                <div
                  title={`Tab Switches: ${tabSwitchCount} | Fullscreen Exits: ${fullscreenExitCount}`}
                  className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-[#D97706] border border-amber-200 dark:bg-amber-950/40 dark:border-amber-800"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{tabSwitchCount + fullscreenExitCount} Alerts</span>
                </div>
              )}

              {/* Clear Countdown Timer */}
              <div
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-mono text-xs sm:text-sm font-bold border shadow-2xs ${timeLeft <= 300
                  ? 'bg-rose-50 text-rose-600 border-rose-300 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-800 animate-pulse'
                  : 'bg-[#EFF6FF] text-[#1D4ED8] border-[#93C5FD] dark:bg-navy-800 dark:text-electric-300 dark:border-navy-700'
                  }`}
              >
                <Clock className="w-4 h-4" />
                <span>{formatTime(timeLeft)}</span>
              </div>

              {/* Theme toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-[#EFF6FF] dark:hover:bg-navy-800 transition-colors"
                title="Toggle theme"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-navy-800" />}
              </button>

              <Button
                variant="success"
                size="sm"
                onClick={() => setIsConfirmModalOpen(true)}
                className="font-bold shadow-xs"
              >
                Submit Test
              </Button>
            </div>
          </div>

          {/* Micro Progress Line */}
          <div className="relative w-full bg-[#DBEAFE] dark:bg-navy-800 h-1">
            <div
              className="bg-[#2563EB] dark:bg-electric-500 h-1 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </header>

        {monitoringAlert && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 px-4 py-2 text-xs text-[#D97706] dark:text-amber-300 flex items-center justify-between max-w-full">
            <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-medium">
                <ShieldAlert className="w-4 h-4 flex-shrink-0" />
                <span>{monitoringAlert}</span>
              </div>
              <button
                type="button"
                onClick={() => setMonitoringAlert('')}
                className="text-[11px] font-semibold underline hover:no-underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Distraction-Free Examination Workspace with Right-Side Navigation Panel */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left/Main Column: White Question Card */}
            <div className="lg:col-span-8">
              <Card className="bg-white dark:bg-navy-900 border border-[#BFDBFE] dark:border-navy-800 shadow-md rounded-2xl overflow-hidden">
                <CardHeader className="bg-[#F8FBFF] dark:bg-navy-900 border-b border-[#E2E8F0] dark:border-navy-800 flex flex-wrap items-center justify-between gap-2 px-6 py-4">
                  <div className="flex items-center gap-2.5">
                    <span className="p-1.5 rounded-lg bg-[#EFF6FF] dark:bg-navy-800 border border-[#BFDBFE] dark:border-navy-700">
                      {getTypeIcon(qType)}
                    </span>
                    <span className="text-xs font-bold text-[#2563EB] dark:text-electric-400 uppercase tracking-wider">
                      Question {currentQIndex + 1} of {totalQ}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300 uppercase">
                      {qType.replace(/_/g, ' ')}
                    </span>
                    {isCurrentMarked && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 flex items-center gap-1">
                        <Bookmark className="w-3 h-3" /> Marked
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                      {currentQ?.marks || 1} mark(s)
                    </span>
                    <button
                      type="button"
                      onClick={handleClearAnswer}
                      className="text-xs font-semibold text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 px-2.5 py-1 rounded-lg hover:bg-rose-50 dark:hover:bg-navy-800 transition-colors"
                    >
                      Clear Answer
                    </button>
                  </div>
                </CardHeader>

                <CardBody className="space-y-6 px-6 py-6">
                  <p className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-white leading-relaxed">
                    {currentQ?.questionText}
                  </p>

                  {/* 1. CODE SNIPPET for Output Prediction */}
                  {qType === 'output_prediction' && currentQ?.codeSnippet && (
                    <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 font-mono text-xs text-emerald-400 overflow-x-auto">
                      <pre>{currentQ.codeSnippet}</pre>
                    </div>
                  )}

                  {/* 2. DDL SCHEMA for SQL Challenge */}
                  {qType === 'sql' && currentQ?.schemaSql && (
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Database Schema DDL:
                      </span>
                      <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 font-mono text-xs text-sky-300 overflow-x-auto">
                        <pre>{currentQ.schemaSql}</pre>
                      </div>
                    </div>
                  )}

                  {/* 3. CODE EDITOR for Coding & Debugging Arenas */}
                  {['coding', 'debugging'].includes(qType) && (
                    <div className="space-y-4">
                      {qType === 'debugging' && currentQ?.buggyCode && (
                        <div className="space-y-1.5 p-3.5 bg-rose-50/70 dark:bg-rose-950/30 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs">
                          <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-bold uppercase tracking-wider text-[11px]">
                            <Bug className="w-3.5 h-3.5" /> Reference Flawed Code (Inspect the defect below):
                          </div>
                          <pre className="p-2.5 bg-slate-950 rounded-lg text-rose-300 font-mono text-[11px] overflow-x-auto border border-rose-900/40">
                            {currentQ.buggyCode}
                          </pre>
                        </div>
                      )}

                      <div className="space-y-2">
                        <CodeEditor
                          language={selectedLanguages[currentQIndex] || currentQ?.language || 'javascript'}
                          value={codeAnswers[currentQIndex] || ''}
                          onChange={handleCodeChange}
                          onLanguageChange={(newLang) => {
                            setSelectedLanguages((prev) => ({ ...prev, [currentQIndex]: newLang }));
                          }}
                          starterCode={currentQ?.starterCode || currentQ?.buggyCode || ''}
                          height="380px"
                        />
                      </div>

                      <CodeExecutionPanel
                        testId={id}
                        questionIndex={currentQIndex}
                        sourceCode={codeAnswers[currentQIndex] || ''}
                        language={selectedLanguages[currentQIndex] || currentQ?.language || 'javascript'}
                        testCases={currentQ?.testCases || []}
                        onSubmissionResult={(execRes) => {
                          setCodeExecutionResults((prev) => ({
                            ...prev,
                            [currentQIndex]: execRes
                          }));
                          const serializedCode = JSON.stringify({
                            sourceCode: codeAnswers[currentQIndex] || '',
                            language: selectedLanguages[currentQIndex] || currentQ?.language || 'javascript',
                            passedCount: execRes.passedCount,
                            totalCount: execRes.totalCount,
                            score: execRes.score,
                            maxScore: execRes.maxScore,
                            executionTime: execRes.executionTime,
                            memoryUsed: execRes.memoryUsed,
                            status: execRes.status,
                            testResults: execRes.testResults
                          });
                          triggerAutoSave({
                            questionIndex: currentQIndex,
                            selectedOption: null,
                            submittedCode: serializedCode
                          });
                        }}
                      />
                    </div>
                  )}

                  {/* 4. SQL QUERY EDITOR for SQL Arena */}
                  {qType === 'sql' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          SQL Query Editor:
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          PostgreSQL syntax
                        </span>
                      </div>
                      <CodeEditor
                        language="sql"
                        value={sqlAnswers[currentQIndex] || '-- Write your SQL query below:\n'}
                        onChange={handleSqlChange}
                        starterCode="-- Write your SQL query below:\n"
                        height="240px"
                      />
                    </div>
                  )}

                  {/* 5. NUMERICAL ANSWER INPUT */}
                  {qType === 'numerical' && (
                    <div className="space-y-3 p-4 bg-[#F0F7FF] dark:bg-navy-950 rounded-xl border border-[#BFDBFE] dark:border-navy-800">
                      <label className="block text-xs font-semibold text-[#1E3A8A] dark:text-slate-300">
                        Enter Your Numerical Value / Integer:
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={numericalAnswers[currentQIndex] !== undefined ? numericalAnswers[currentQIndex] : ''}
                        onChange={(e) => handleNumericalChange(e.target.value)}
                        placeholder="Type number (e.g. 42 or 68.57)..."
                        className="w-full sm:w-80 py-2.5 px-3.5 text-sm font-mono font-bold rounded-lg border border-[#93C5FD] dark:border-navy-700 bg-white dark:bg-navy-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                      <p className="text-[11px] text-slate-500">Use decimal numbers or integers. Round to 2 decimals if required.</p>
                    </div>
                  )}

                  {/* 6. MULTIPLE CORRECT ANSWERS (Checkboxes - Light Blue highlight when selected) */}
                  {qType === 'multiple_answers' && Array.isArray(currentQ?.options) && (
                    <div className="space-y-2.5 pt-2">
                      <p className="text-xs font-semibold text-[#2563EB] dark:text-electric-400">
                        Select all correct statements (Multiple answers may apply):
                      </p>
                      {currentQ.options.map((opt, optIndex) => {
                        const selectedList = multiAnswers[currentQIndex] || [];
                        const isSelected = selectedList.includes(optIndex);

                        return (
                          <label
                            key={optIndex}
                            onClick={() => handleToggleMultiOption(optIndex)}
                            className={`flex items-center gap-3.5 p-4 rounded-xl border text-sm font-medium cursor-pointer transition-all ${isSelected
                              ? 'bg-[#DBEAFE] border-[#2563EB] text-[#1E3A8A] dark:bg-electric-950/60 dark:border-electric-500 dark:text-electric-100 ring-2 ring-[#2563EB]/20 shadow-xs'
                              : 'bg-white dark:bg-navy-850 border-slate-200 dark:border-navy-750 text-slate-700 dark:text-slate-300 hover:bg-[#F8FBFF] hover:border-[#93C5FD] dark:hover:bg-navy-800'
                              }`}
                          >
                            <input
                              type="checkbox"
                              name={`multi-q-${currentQIndex}-${optIndex}`}
                              checked={isSelected}
                              onChange={() => handleToggleMultiOption(optIndex)}
                              className="w-4 h-4 text-[#2563EB] rounded focus:ring-[#2563EB] cursor-pointer"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* 7. SINGLE CHOICE RADIO (Light Blue highlight when selected) */}
                  {['multiple_choice', 'logical_reasoning', 'quantitative_aptitude', 'verbal_ability', 'aptitude', 'output_prediction', 'technical'].includes(qType) &&
                    Array.isArray(currentQ?.options) && currentQ.options.length > 0 && (
                      <div className="space-y-3 pt-1">
                        {currentQ.options.map((opt, optIndex) => {
                          const isSelected = selectedAnswers[currentQIndex] === optIndex;
                          return (
                            <label
                              key={optIndex}
                              onClick={() => handleSelectOption(optIndex)}
                              className={`flex items-center gap-3.5 p-4 rounded-xl border text-sm font-medium cursor-pointer transition-all ${isSelected
                                ? 'bg-[#DBEAFE] border-[#2563EB] text-[#1E3A8A] dark:bg-electric-950/60 dark:border-electric-500 dark:text-electric-100 ring-2 ring-[#2563EB]/20 shadow-xs'
                                : 'bg-white dark:bg-navy-850 border-slate-200 dark:border-navy-750 text-slate-700 dark:text-slate-300 hover:bg-[#F8FBFF] hover:border-[#93C5FD] dark:hover:bg-navy-800'
                                }`}
                            >
                              <input
                                type="radio"
                                name={`q-${currentQIndex}`}
                                checked={isSelected}
                                onChange={() => handleSelectOption(optIndex)}
                                className="w-4 h-4 text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                </CardBody>

                <CardFooter className="bg-[#F8FBFF] dark:bg-navy-900 border-t border-[#E2E8F0] dark:border-navy-800 flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={currentQIndex === 0}
                      onClick={() => setCurrentQIndex((prev) => Math.max(0, prev - 1))}
                      icon={ArrowLeft}
                    >
                      Previous
                    </Button>

                    <Button
                      variant={isCurrentMarked ? 'warning' : 'outline'}
                      size="sm"
                      onClick={handleToggleMarkForReview}
                      className="text-xs flex items-center gap-1.5"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{isCurrentMarked ? 'Marked for Review' : 'Mark for Review'}</span>
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    {currentQIndex === totalQ - 1 ? (
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => setIsConfirmModalOpen(true)}
                        className="font-bold"
                      >
                        Submit Test
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setCurrentQIndex((prev) => Math.min(totalQ - 1, prev + 1))}
                      >
                        <span>Next Question</span>
                        <ArrowRight className="w-3.5 h-3.5 ml-1" />
                      </Button>
                    )}
                  </div>
                </CardFooter>
              </Card>
            </div>

            {/* Right Column: Question Navigation Panel */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              <Card className="bg-white dark:bg-navy-900 border border-[#BFDBFE] dark:border-navy-800 shadow-md rounded-2xl overflow-hidden">
                <CardHeader className="bg-[#EFF6FF] dark:bg-navy-850 border-b border-[#BFDBFE] dark:border-navy-800 px-5 py-3.5 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#1E3A8A] dark:text-white">
                      Question Navigation
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Jump to any question directly
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-white dark:bg-navy-900 text-[#2563EB] border border-[#BFDBFE] dark:border-navy-700">
                    {totalAnsweredCount}/{totalQ}
                  </span>
                </CardHeader>

                <CardBody className="p-5 space-y-5">
                  {/* Status Legend */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-emerald-500 inline-block flex-shrink-0" />
                      <span>Answered ({totalAnsweredCount})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-slate-200 dark:bg-navy-700 inline-block flex-shrink-0" />
                      <span>Unanswered ({totalQ - totalAnsweredCount})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-[#2563EB] ring-2 ring-[#93C5FD] inline-block flex-shrink-0" />
                      <span>Current</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-amber-400 inline-block flex-shrink-0" />
                      <span>Marked ({markedForReview.size})</span>
                    </div>
                  </div>

                  {/* Question Grid */}
                  <div className="grid grid-cols-5 gap-2">
                    {test.questions.map((_, idx) => {
                      const isAnswered = isQuestionAnswered(idx);
                      const isMarked = markedForReview.has(idx);
                      const isCurrent = currentQIndex === idx;

                      let btnClass =
                        'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-navy-800 dark:text-slate-300 dark:hover:bg-navy-700';

                      if (isCurrent) {
                        btnClass =
                          'bg-[#2563EB] text-white ring-2 ring-[#93C5FD] shadow-xs';
                      } else if (isMarked && !isAnswered) {
                        btnClass =
                          'bg-amber-100 text-amber-900 border border-amber-400 hover:bg-amber-200 dark:bg-amber-950/70 dark:text-amber-300';
                      } else if (isAnswered) {
                        btnClass =
                          'bg-emerald-500 text-white hover:bg-emerald-600 shadow-2xs';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setCurrentQIndex(idx)}
                          title={`Question ${idx + 1}${isAnswered ? ' (Answered)' : ' (Unanswered)'}${isMarked ? ' • Marked' : ''}`}
                          className={`relative h-9 rounded-lg text-xs font-mono font-bold flex items-center justify-center transition-all ${btnClass}`}
                        >
                          {idx + 1}
                          {isMarked && !isCurrent && (
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border border-white dark:border-navy-900" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Prominent Submit Test CTA */}
                  <div className="pt-3 border-t border-[#E2E8F0] dark:border-navy-800 space-y-2">
                    <Button
                      variant="success"
                      className="w-full py-2.5 font-bold shadow-sm"
                      onClick={() => setIsConfirmModalOpen(true)}
                    >
                      Submit Test
                    </Button>
                    <p className="text-[11px] text-center text-slate-400">
                      Answers are auto-saved as you progress.
                    </p>
                  </div>
                </CardBody>
              </Card>
            </aside>
          </div>
        </main>
      </div>

      {fullscreenWarningModal}

      {/* Confirmation Modal */}
      <Modal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        title="Submit Examination"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Are you sure you want to finish and submit your assessment?
          </p>
          <div className="p-3 bg-slate-50 dark:bg-navy-900 rounded-lg space-y-1.5 text-xs font-mono">
            <div className="flex justify-between">
              <span>Total Questions:</span>
              <span className="font-bold">{totalQ}</span>
            </div>
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>Answered:</span>
              <span className="font-bold">{totalAnsweredCount}</span>
            </div>
            <div className="flex justify-between text-amber-600 dark:text-amber-400">
              <span>Marked for Review:</span>
              <span className="font-bold">{markedForReview.size}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Unanswered:</span>
              <span className="font-bold">{totalQ - totalAnsweredCount}</span>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsConfirmModalOpen(false)}
            >
              Continue Test
            </Button>
            <Button
              variant="success"
              size="sm"
              isLoading={isSubmitting}
              onClick={handleSubmitTest}
            >
              Confirm & Submit
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default TakeTest;
