import React, { useState, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { useTheme } from '../../context/ThemeContext';
import testService from '../../services/testService';
import {
  Clock,
  Play,
  Send,
  RotateCcw,
  Maximize2,
  Minimize2,
  Bookmark,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronUp,
  ChevronDown,
  Columns,
  Home,
  List,
  Settings,
  HelpCircle,
  Sun,
  Moon,
  Info,
  Bug,
  Sparkles,
  ArrowRight
} from 'lucide-react';

const LANGUAGE_CONFIGS = [
  { id: 'cpp', label: 'C++23', monaco: 'cpp', starter: '// C++ Solution\n#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // Write your code here\n    return 0;\n}' },
  { id: 'c', label: 'C (GCC)', monaco: 'c', starter: '// C Solution\n#include <stdio.h>\n\nint main() {\n    // Write your code here\n    return 0;\n}' },
  { id: 'java', label: 'Java 17', monaco: 'java', starter: '// Java Solution\nimport java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        // Write your code here\n    }\n}' },
  { id: 'python', label: 'Python 3', monaco: 'python', starter: '# Python 3 Solution\nimport sys\n\ndef main():\n    # Write your code here\n    pass\n\nif __name__ == "__main__":\n    main()' },
  { id: 'javascript', label: 'JavaScript (Node.js)', monaco: 'javascript', starter: '// JavaScript Solution\nfunction solution() {\n    // Write your code here\n}\n\nsolution();' }
];

export const CodingArenaView = ({
  test,
  currentQIndex,
  setCurrentQIndex,
  codeAnswers,
  setCodeAnswers,
  selectedLanguages,
  setSelectedLanguages,
  codeExecutionResults,
  setCodeExecutionResults,
  markedForReview,
  toggleMarkForReview,
  timeLeft,
  formatTime,
  onSaveAndProceed,
  onSubmitExam,
  onNavigateHome,
  autoSaveStatus,
  triggerAutoSave
}) => {
  const { theme, toggleTheme } = useTheme();

  // Current question data
  const currentQ = test?.questions?.[currentQIndex] || {};
  const totalQuestions = test?.questions?.length || 1;
  const isMarked = markedForReview.has(currentQIndex);

  // Layout & View State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState('testcases'); // 'testcases' | 'custom' | 'results'
  const [customInput, setCustomInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  // Execution State
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmittingCode, setIsSubmittingCode] = useState(false);
  const [customRunOutput, setCustomRunOutput] = useState(null);
  const [runError, setRunError] = useState('');

  // Editor Cursor State
  const [editorCursor, setEditorCursor] = useState({ line: 1, col: 1 });
  const editorRef = useRef(null);

  // Active language for this question
  const currentLangId = selectedLanguages[currentQIndex] || currentQ.language || 'cpp';
  const currentLangConfig = LANGUAGE_CONFIGS.find((l) => l.id === currentLangId) || LANGUAGE_CONFIGS[0];

  // Per-language starter code: check if starterCode is an object (per-language) or a string
  const getStarterForLang = (langId) => {
    if (currentQ.starterCode && typeof currentQ.starterCode === 'object') {
      return currentQ.starterCode[langId] || currentQ.starterCode[Object.keys(currentQ.starterCode)[0]] || '';
    }
    if (currentQ.type === 'debugging') return currentQ.buggyCode || '';
    return currentQ.starterCode || LANGUAGE_CONFIGS.find((l) => l.id === langId)?.starter || '';
  };

  // Current code
  const currentCode = codeAnswers[currentQIndex] !== undefined
    ? codeAnswers[currentQIndex]
    : getStarterForLang(currentLangId);

  // Active execution result for this question
  const activeResult = codeExecutionResults[currentQIndex];

  // Sample test cases (for display in problem panel and Run Code)
  // sampleTestCases = explicitly marked sample cases; fall back to non-hidden testCases
  const sampleTestCases = Array.isArray(currentQ.sampleTestCases) && currentQ.sampleTestCases.length > 0
    ? currentQ.sampleTestCases
    : (Array.isArray(currentQ.testCases)
        ? currentQ.testCases.filter((tc) => !tc.isHidden)
        : []);

  // Keep publicTestCases as alias for backward compat
  const publicTestCases = sampleTestCases;

  // Allowed languages for this question
  const allowedLangIds = Array.isArray(currentQ.allowedLanguages) && currentQ.allowedLanguages.length > 0
    ? currentQ.allowedLanguages
    : LANGUAGE_CONFIGS.map((l) => l.id);
  const visibleLanguages = LANGUAGE_CONFIGS.filter((l) => allowedLangIds.includes(l.id));

  const handleLanguageChange = (newLangId) => {
    setSelectedLanguages((prev) => ({ ...prev, [currentQIndex]: newLangId }));
    const newConfig = LANGUAGE_CONFIGS.find((l) => l.id === newLangId);
    // Only replace code if student hasn't edited from the starter
    const currentStarter = getStarterForLang(currentLangId);
    if (newConfig && (!currentCode || currentCode === currentStarter || currentCode === currentLangConfig.starter)) {
      setCodeAnswers((prev) => ({ ...prev, [currentQIndex]: getStarterForLang(newLangId) }));
    }
  };

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;
    editor.onDidChangeCursorPosition((e) => {
      setEditorCursor({ line: e.position.lineNumber, col: e.position.column });
    });

    // Define sleek dark theme matching navy-950, and use clean 'vs' light theme for dashboard light mode
    monaco.editor.defineTheme('arenaDark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
        { token: 'keyword', foreground: '60a5fa' },
        { token: 'string', foreground: '93c5fd' },
        { token: 'number', foreground: '38bdf8' },
        { token: 'type', foreground: 'fbbf24' }
      ],
      colors: {
        'editor.background': '#0f172a',
        'editor.foreground': '#e2e8f0',
        'editor.lineHighlightBackground': '#1e293b',
        'editorLineNumber.foreground': '#475569',
        'editorLineNumber.activeForeground': '#e2e8f0',
        'editorGutter.background': '#0f172a',
        'editorCursor.foreground': '#2563eb'
      }
    });
    monaco.editor.setTheme(theme === 'dark' ? 'arenaDark' : 'vs');
  };

  const handleResetCode = () => {
    const starter = getStarterForLang(currentLangId);
    setCodeAnswers((prev) => ({ ...prev, [currentQIndex]: starter }));
    triggerAutoSave({
      questionIndex: currentQIndex,
      selectedOption: null,
      submittedCode: starter
    });
    setResetConfirmOpen(false);
  };

  // Run Code against sample test cases or custom stdin
  const handleRunCode = async () => {
    if (!currentCode || !currentCode.trim()) {
      setRunError('Please enter code before running.');
      return;
    }

    try {
      setIsRunning(true);
      setRunError('');
      setIsDrawerOpen(true);

      if (drawerTab === 'custom') {
        // Custom input mode — raw execution, no test cases, no score
        const res = await testService.runCode({
          sourceCode: currentCode,
          language: currentLangId,
          stdin: customInput
        });
        if (res.success && res.output) {
          setCustomRunOutput(res.output);
        } else {
          setRunError(res.message || 'Execution failed.');
        }
      } else {
        // Test cases tab — run against sample test cases only (no score impact)
        setDrawerTab('testcases');
        const res = await testService.runSamples({
          testId: test.id || test._id,
          questionIndex: currentQIndex,
          sourceCode: currentCode,
          language: currentLangId
        });

        if (res.success && res.result) {
          setCodeExecutionResults((prev) => ({ ...prev, [currentQIndex]: res.result }));
        } else {
          setRunError(res.message || 'Execution failed. Check your code syntax.');
        }
      }
    } catch (err) {
      setRunError(err.message || 'Execution failed. Please check your syntax.');
    } finally {
      setIsRunning(false);
    }
  };

  // Submit Code against public & hidden test cases
  const handleSubmitCode = async () => {
    if (!currentCode || !currentCode.trim()) {
      setRunError('Please write code before submitting.');
      return;
    }

    try {
      setIsSubmittingCode(true);
      setRunError('');
      setIsDrawerOpen(true);

      const res = await testService.submitCode({
        testId: test.id || test._id,
        questionIndex: currentQIndex,
        sourceCode: currentCode,
        language: currentLangId
      });

      if (res.success && res.result) {
        setCodeExecutionResults((prev) => ({ ...prev, [currentQIndex]: res.result }));
        setDrawerTab('results');
      } else {
        setRunError(res.message || 'Evaluation submission failed.');
      }
    } catch (err) {
      setRunError(err?.response?.data?.message || err.message || 'Evaluation submission failed.');
    } finally {
      setIsSubmittingCode(false);
    }
  };

  const isLastQuestion = currentQIndex === totalQuestions - 1;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F8FAFC] dark:bg-navy-950 text-[#0F172A] dark:text-slate-100 font-sans select-none transition-colors">
      {/* ─── 1. TOP NAVBAR (Dashboard Light/Navy Theme) ─────────────── */}
      <header className="h-14 bg-white dark:bg-navy-900 border-b border-[#E2E8F0] dark:border-navy-800 px-4 sm:px-6 flex items-center justify-between flex-shrink-0 z-30">
        <div className="flex items-center space-x-4">
          {/* Brand Icon */}
          <div className="w-7 h-7 rounded-lg bg-[#2563EB] text-white flex items-center justify-center font-bold text-sm shadow-xs">
            C
          </div>

          {/* Countdown Timer Pill */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-xs font-semibold border border-[#2563EB]/30 bg-[#EFF6FF] dark:bg-electric-950/60 text-[#2563EB] dark:text-electric-400">
            <Clock className="w-3.5 h-3.5 text-[#2563EB] dark:text-electric-400" />
            <span>{formatTime(timeLeft)}</span>
          </div>

          {autoSaveStatus === 'saving' && (
            <span className="text-[11px] text-[#2563EB] dark:text-electric-400 font-mono animate-pulse">
              Saving...
            </span>
          )}
        </div>

        {/* Right Nav Action Controls */}
        <div className="flex items-center space-x-3 flex-shrink-0">
          {/* Layout Toggle */}
          <button
            type="button"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-[#E2E8F0] dark:border-navy-700 hover:bg-slate-50 dark:hover:bg-navy-800 rounded-lg bg-white dark:bg-navy-900 transition-colors"
            title="Toggle Problem Sidebar Layout"
          >
            <span>Layout</span>
            <Columns className="w-3.5 h-3.5" />
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Help Instructions */}
          <button
            type="button"
            onClick={() => setIsHelpOpen(!isHelpOpen)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
            title="Shortcuts and guidelines"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {/* Save & Proceed / Review & Submit Button */}
          <button
            type="button"
            onClick={onSaveAndProceed}
            className="bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white font-semibold px-4 py-1.5 rounded-lg text-xs shadow-xs transition-colors flex items-center gap-1"
          >
            <span>{isLastQuestion ? 'Review & Submit' : 'Save & Proceed'}</span>
          </button>
        </div>
      </header>

      {/* ─── 2. MAIN SPLIT ARENA BODY ─────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden">
        {/* 2A. LEFT NAVIGATION RAIL (Mini Icon Strip) */}
        <div className="w-14 bg-white dark:bg-navy-900 border-r border-[#E2E8F0] dark:border-navy-800 flex flex-col items-center justify-between py-3 flex-shrink-0 z-20">
          <div className="flex flex-col items-center gap-4 w-full">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
              title="Toggle question roster"
            >
              <Columns className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onNavigateHome}
              className="flex flex-col items-center gap-0.5 px-1.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-navy-700 text-slate-600 dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-white hover:border-[#2563EB]/40 text-[10px] font-sans transition-colors"
              title="Return to Student Portal"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
              title="Question list"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col items-center gap-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer">
            <Settings className="w-4 h-4" />
          </div>
        </div>

        {/* 2B. QUESTION ROSTER SIDEBAR (Collapsible) */}
        {isSidebarOpen && (
          <aside className="w-64 bg-white dark:bg-navy-900 border-r border-[#E2E8F0] dark:border-navy-800 flex flex-col flex-shrink-0 select-none">
            <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-navy-800">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide uppercase">
                Programming
              </span>
            </div>

            <div className="flex-1 overflow-y-auto py-2">
              {test?.questions?.map((q, idx) => {
                const isActive = currentQIndex === idx;
                const cleanTitle = q.questionText ? q.questionText.split('\n')[0].replace(/^#+\s*/, '') : `Problem ${idx + 1}`;

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentQIndex(idx)}
                    className={`w-full text-left px-4 py-2.5 text-xs transition-colors flex items-center gap-3 ${
                      isActive
                        ? 'bg-[#EFF6FF] dark:bg-electric-950/50 text-[#2563EB] dark:text-electric-400 font-semibold border-l-2 border-[#2563EB]'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-navy-850 border-l-2 border-transparent'
                    }`}
                  >
                    <span className={`font-mono text-xs ${isActive ? 'text-[#2563EB] dark:text-electric-400 font-bold' : 'text-slate-400'}`}>
                      {idx + 1}
                    </span>
                    <span className="truncate flex-1">
                      {cleanTitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* 2C. CENTER-LEFT: PROBLEM STATEMENT DESCRIPTION PANEL */}
        <section className="w-1/2 flex-1 border-r border-[#E2E8F0] dark:border-navy-800 bg-white dark:bg-navy-900 overflow-y-auto flex flex-col">
          {/* Problem Header Bar */}
          <div className="p-5 border-b border-[#E2E8F0] dark:border-navy-800 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleMarkForReview}
                className={`p-1.5 rounded-lg transition-colors ${
                  isMarked
                    ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-navy-800'
                }`}
                title={isMarked ? 'Unmark question' : 'Bookmark / Mark for review'}
              >
                <Bookmark className={`w-4 h-4 ${isMarked ? 'fill-amber-400' : ''}`} />
              </button>

              <div className="flex-1 min-w-0">
                <h1 className="text-lg font-bold text-[#0F172A] dark:text-white tracking-tight truncate">
                  {currentQ.title || (currentQ.questionText ? currentQ.questionText.split('\n')[0].replace(/^#+\s*/, '') : `Problem ${currentQIndex + 1}`)}
                </h1>
              </div>

              {/* Difficulty Badge */}
              {currentQ.difficulty && (
                <span className={`flex-shrink-0 text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wide ${
                  currentQ.difficulty === 'Easy' ? 'text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950 dark:border-emerald-800' :
                  currentQ.difficulty === 'Medium' ? 'text-amber-700 bg-amber-50 border border-amber-200 dark:text-amber-400 dark:bg-amber-950 dark:border-amber-800' :
                  'text-rose-700 bg-rose-50 border border-rose-200 dark:text-rose-400 dark:bg-rose-950 dark:border-rose-800'
                }`}>
                  {currentQ.difficulty}
                </span>
              )}
            </div>

            {currentQ.type === 'debugging' && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/80 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
                <Bug className="w-4 h-4 text-rose-500 flex-shrink-0" />
                <span>Debugging Challenge: Inspect the defective code in the editor, locate the logic bugs, and correct them.</span>
              </div>
            )}
          </div>

          {/* Problem Statement Body */}
          <div className="p-6 space-y-6 text-slate-700 dark:text-slate-300 text-xs leading-relaxed overflow-y-auto flex-1 font-sans">
            {/* Main Prompt / Description */}
            <div className="whitespace-pre-wrap space-y-2 text-[#0F172A] dark:text-slate-200">
              {currentQ.description || currentQ.questionText || 'Implement the algorithm according to specifications.'}
            </div>

            {/* Reference Defective Code for Debugging Arena */}
            {currentQ.type === 'debugging' && currentQ.buggyCode && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 font-mono">
                  Defective Implementation Reference:
                </div>
                <pre className="p-3 rounded-lg bg-rose-50/60 dark:bg-navy-850 border border-rose-200 dark:border-rose-900/60 font-mono text-xs text-rose-800 dark:text-rose-300 overflow-x-auto">
                  {currentQ.buggyCode}
                </pre>
              </div>
            )}

            {/* Input Format */}
            {currentQ.inputFormat && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#0F172A] dark:text-white">Input Format</div>
                <pre className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-navy-850 border border-[#E2E8F0] dark:border-navy-750 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap overflow-x-auto">
                  {currentQ.inputFormat}
                </pre>
              </div>
            )}

            {/* Output Format */}
            {currentQ.outputFormat && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#0F172A] dark:text-white">Output Format</div>
                <pre className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-navy-850 border border-[#E2E8F0] dark:border-navy-750 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap overflow-x-auto">
                  {currentQ.outputFormat}
                </pre>
              </div>
            )}

            {/* Sample Examples Section */}
            {publicTestCases.length > 0 && (
              <div className="space-y-4 pt-2">
                {publicTestCases.map((tc, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="text-xs font-bold text-[#0F172A] dark:text-white">
                      Example {idx + 1}
                    </div>
                    <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-navy-850 border border-[#E2E8F0] dark:border-navy-750 space-y-2 font-mono text-xs text-slate-700 dark:text-slate-300">
                      <div>
                        <div className="text-[10px] text-slate-500 uppercase font-semibold mb-0.5">Input:</div>
                        <pre className="text-[#0F172A] dark:text-white whitespace-pre-wrap">{tc.input || '(empty)'}</pre>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 uppercase font-semibold mb-0.5">Output:</div>
                        <pre className="text-emerald-600 dark:text-emerald-400 font-semibold whitespace-pre-wrap">{tc.expectedOutput}</pre>
                      </div>
                      {tc.explanation && (
                        <div className="pt-1 border-t border-[#E2E8F0] dark:border-navy-750">
                          <div className="text-[10px] text-slate-500 uppercase font-semibold mb-0.5">Explanation:</div>
                          <div className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{tc.explanation}</div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Constraints Section */}
            <div className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-navy-800">
              <div className="text-xs font-bold text-[#0F172A] dark:text-white">
                Constraints
              </div>
              {currentQ.constraints ? (
                <pre className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-navy-850 border border-[#E2E8F0] dark:border-navy-750 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap overflow-x-auto">
                  {currentQ.constraints}
                </pre>
              ) : (
                <ul className="list-disc list-inside space-y-1 text-xs text-slate-600 dark:text-slate-400 font-mono">
                  <li>Time Limit: {currentQ.timeLimit || 5} seconds per test case</li>
                  <li>Memory Limit: {currentQ.memoryLimit || 256} MB</li>
                  {currentQ.explanation && <li>Note: {currentQ.explanation}</li>}
                </ul>
              )}
            </div>

            {/* Tags */}
            {Array.isArray(currentQ.tags) && currentQ.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {currentQ.tags.map((tag, i) => (
                  <span key={i} className="px-2.5 py-0.5 rounded-full text-[10px] bg-[#F8FAFC] dark:bg-navy-850 text-slate-600 dark:text-slate-400 border border-[#E2E8F0] dark:border-navy-750">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 2D. RIGHT PANEL: MONACO CODE EDITOR & DRAWER */}
        <section className="w-1/2 flex-1 bg-white dark:bg-navy-900 flex flex-col overflow-hidden relative">
          {/* Editor Header Toolbar */}
          <div className="h-10 bg-[#F8FAFC] dark:bg-navy-900 border-b border-[#E2E8F0] dark:border-navy-800 px-4 flex items-center justify-between text-xs flex-shrink-0">
            {/* Language Selector */}
            <div className="flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400 text-xs font-medium">Language</span>
              <select
                value={currentLangId}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="py-1 px-2.5 rounded-lg bg-white dark:bg-navy-850 border border-[#E2E8F0] dark:border-navy-700 text-[#0F172A] dark:text-white font-mono text-xs focus:outline-none focus:border-[#2563EB] cursor-pointer"
              >
                {visibleLanguages.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.label}
                  </option>
                ))}
              </select>
              <Info className="w-3.5 h-3.5 text-slate-400 cursor-pointer hover:text-slate-600 dark:hover:text-slate-300" title="Compiler info & standards" />
            </div>

            {/* Editor Action Icons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(true)}
                className="p-1 rounded-lg border border-[#E2E8F0] dark:border-navy-700 bg-white dark:bg-navy-850 text-slate-600 dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-white hover:border-[#2563EB]/40 transition-colors"
                title="Reset code to problem template"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="p-1 rounded-lg border border-[#E2E8F0] dark:border-navy-700 bg-white dark:bg-navy-850 text-slate-600 dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-white hover:border-[#2563EB]/40 transition-colors"
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen editor'}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Monaco Editor Canvas */}
          <div className="flex-1 w-full overflow-hidden relative bg-white dark:bg-navy-950">
            <Editor
              height="100%"
              language={currentLangConfig.monaco}
              value={currentCode}
              theme={theme === 'dark' ? 'arenaDark' : 'vs'}
              onChange={(newVal) => {
                const codeStr = newVal || '';
                setCodeAnswers((prev) => ({ ...prev, [currentQIndex]: codeStr }));
                triggerAutoSave({
                  questionIndex: currentQIndex,
                  selectedOption: null,
                  submittedCode: codeStr
                });
              }}
              onMount={handleEditorMount}
              options={{
                fontSize: 13,
                fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
                minimap: { enabled: false },
                automaticLayout: true,
                scrollBeyondLastLine: false,
                tabSize: 4,
                wordWrap: 'on',
                lineNumbers: 'on',
                roundedSelection: true,
                cursorBlinking: 'smooth',
                formatOnPaste: true,
                renderWhitespace: 'none',
                lineDecorationsWidth: 8,
                lineNumbersMinChars: 3
              }}
              loading={
                <div className="h-full flex items-center justify-center p-8 bg-[#F8FAFC] dark:bg-navy-950 text-slate-500 dark:text-slate-400 font-mono text-xs">
                  Loading Code Editor...
                </div>
              }
            />
          </div>

          {/* Editor Status Bar Footer */}
          <div className="h-6 bg-[#F8FAFC] dark:bg-navy-900 border-t border-[#E2E8F0] dark:border-navy-800 px-4 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono flex-shrink-0">
            <div className="flex items-center gap-4">
              <span>Ln {editorCursor.line}, Col {editorCursor.col}</span>
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] inline-block" /> Autocomplete
              </span>
              <span>Spaces: 4</span>
              <span>Mode: Normal</span>
            </div>
            <div>
              <span className="uppercase text-slate-500 font-semibold">
                {currentLangConfig.label}
              </span>
            </div>
          </div>

          {/* ─── 2E. BOTTOM DRAWER: TEST RESULTS & RUN CODE ───────────── */}
          <div
            className={`bg-white dark:bg-navy-900 border-t border-[#E2E8F0] dark:border-navy-800 transition-all duration-200 flex flex-col flex-shrink-0 z-20 ${
              isDrawerOpen ? 'h-64' : 'h-12'
            }`}
          >
            {/* Drawer Control Header Bar */}
            <div className="h-12 px-4 flex items-center justify-between border-b border-[#E2E8F0] dark:border-navy-800 bg-[#F8FAFC] dark:bg-navy-900 flex-shrink-0">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(!isDrawerOpen)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white transition-colors"
                >
                  {isDrawerOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                  <span>Test Results</span>
                </button>

                {/* Score summary badge if evaluated */}
                {activeResult && (
                  <span className={`text-[11px] px-2 py-0.5 rounded font-mono font-medium ${
                    activeResult.passed
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950 dark:text-emerald-400 dark:border-emerald-800'
                      : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950 dark:text-rose-400 dark:border-rose-800'
                  }`}>
                    {activeResult.passedCount} / {activeResult.totalCount} Passed
                  </span>
                )}
              </div>

              {/* Action Buttons: Run Code & Submit Code */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleRunCode}
                  disabled={isRunning}
                  className="border border-[#2563EB] text-[#2563EB] dark:text-electric-400 dark:border-electric-500 hover:bg-[#EFF6FF] dark:hover:bg-electric-950/50 rounded-lg px-4 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isRunning ? 'Running...' : 'Run Code'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSubmitCode}
                  disabled={isSubmittingCode}
                  className="bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white rounded-lg px-4 py-1.5 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmittingCode ? 'Evaluating...' : 'Submit Code'}</span>
                </button>
              </div>
            </div>

            {/* Drawer Body (Visible when expanded) */}
            {isDrawerOpen && (
              <div className="flex-1 flex flex-col overflow-hidden p-3 space-y-2 bg-white dark:bg-navy-900">
                {/* Tabs */}
                <div className="flex items-center gap-2 text-xs border-b border-[#E2E8F0] dark:border-navy-800 pb-1.5">
                  <button
                    type="button"
                    onClick={() => setDrawerTab('testcases')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      drawerTab === 'testcases'
                        ? 'bg-[#EFF6FF] dark:bg-electric-950/60 text-[#2563EB] dark:text-electric-400 border border-[#2563EB]/30'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Test Cases
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('custom')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      drawerTab === 'custom'
                        ? 'bg-[#EFF6FF] dark:bg-electric-950/60 text-[#2563EB] dark:text-electric-400 border border-[#2563EB]/30'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Custom Input
                  </button>
                  {activeResult && (
                    <button
                      type="button"
                      onClick={() => setDrawerTab('results')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        drawerTab === 'results'
                          ? 'bg-[#EFF6FF] dark:bg-electric-950/60 text-[#2563EB] dark:text-electric-400 border border-[#2563EB]/30'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Evaluation Breakdown
                    </button>
                  )}
                </div>

                {/* Error Banner */}
                {runError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{runError}</span>
                  </div>
                )}

                {/* Tab 1: Test Cases Tab */}
                {drawerTab === 'testcases' && (
                  <div className="flex-1 overflow-y-auto space-y-2">
                    {activeResult?.testResults && activeResult.testResults.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {activeResult.testResults.map((tr, idx) => (
                          <div
                            key={idx}
                            className={`p-2.5 rounded-lg border text-xs font-mono space-y-1 ${
                              tr.passed
                                ? 'bg-[#F8FAFC] dark:bg-navy-850 border-emerald-200 dark:border-emerald-800/60 text-slate-800 dark:text-slate-200'
                                : 'bg-rose-50/40 dark:bg-navy-850 border-rose-200 dark:border-rose-900/60 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold flex items-center gap-1.5">
                                {tr.passed ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <XCircle className="w-3.5 h-3.5 text-rose-500" />
                                )}
                                <span>Case {idx + 1} {tr.isHidden ? '(Hidden)' : ''}</span>
                              </span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                                tr.passed
                                  ? 'text-emerald-700 bg-emerald-100 dark:text-emerald-400 dark:bg-emerald-950'
                                  : 'text-rose-700 bg-rose-100 dark:text-rose-400 dark:bg-rose-950'
                              }`}>
                                {tr.passed ? 'Passed' : tr.status || 'Failed'}
                              </span>
                            </div>
                            {!tr.isHidden ? (
                              <div className="text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">
                                <div><span className="text-slate-400">Output:</span> {tr.actualOutput || '(none)'}</div>
                                <div><span className="text-slate-400">Expected:</span> {tr.expectedOutput}</div>
                                {tr.compileOutput && (
                                  <pre className="mt-1 p-1.5 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 whitespace-pre-wrap break-words">{tr.compileOutput}</pre>
                                )}
                                {tr.stderr && (
                                  <pre className="mt-1 p-1.5 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 whitespace-pre-wrap break-words">{tr.stderr}</pre>
                                )}
                              </div>
                            ) : (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                                Hidden verification test case
                                {!tr.passed && (tr.errorMessage || tr.stderr || tr.compileOutput) && (
                                  <pre className="mt-1 not-italic p-1.5 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 whitespace-pre-wrap break-words">
                                    {tr.compileOutput || tr.stderr || tr.errorMessage}
                                  </pre>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 text-center text-slate-500 dark:text-slate-400 font-mono text-xs">
                        Click <strong>Run Code</strong> to test your solution against standard sample test cases.
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 2: Custom Input Tab */}
                {drawerTab === 'custom' && (
                  <div className="flex-1 overflow-y-auto space-y-2 font-mono text-xs">
                    <textarea
                      rows={2}
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      placeholder="Enter standard input (stdin)..."
                      className="w-full p-2.5 rounded-lg bg-[#F8FAFC] dark:bg-navy-850 border border-[#E2E8F0] dark:border-navy-700 text-[#0F172A] dark:text-slate-200 text-xs focus:outline-none focus:border-[#2563EB] font-mono"
                    />

                    {customRunOutput && (
                      <div className="p-2.5 rounded-lg bg-[#F8FAFC] dark:bg-navy-850 border border-[#E2E8F0] dark:border-navy-700 text-slate-800 dark:text-slate-100 space-y-1">
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase flex justify-between">
                          <span>Output ({customRunOutput.time}s, {customRunOutput.memory}KB)</span>
                          <span className="text-emerald-600 dark:text-emerald-400">{customRunOutput.status?.description}</span>
                        </div>
                        {customRunOutput.stdout && <pre className="text-emerald-700 dark:text-emerald-400 text-xs">{customRunOutput.stdout}</pre>}
                        {customRunOutput.stderr && <pre className="text-rose-600 dark:text-rose-400 text-xs">{customRunOutput.stderr}</pre>}
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 3: Detailed Breakdown */}
                {drawerTab === 'results' && activeResult && (
                  <div className="flex-1 overflow-y-auto space-y-2 font-mono text-xs">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-[#F8FAFC] dark:bg-navy-850 border border-[#E2E8F0] dark:border-navy-750">
                      <div>
                        <div className={`font-bold text-sm ${activeResult.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {activeResult.status}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Test Cases: {activeResult.passedCount} / {activeResult.totalCount} Passed • Marks Awarded: {activeResult.score ?? 0} / {activeResult.maxScore ?? currentQ.marks ?? 1}
                        </div>
                      </div>
                      <div className="text-right text-[11px] text-slate-500 dark:text-slate-400">
                        <div>Peak Time: {activeResult.executionTime}s</div>
                        <div>Peak Memory: {activeResult.memoryUsed} KB</div>
                      </div>
                    </div>

                    {!activeResult.passed && activeResult.errorMessage && (
                      <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-200 space-y-1">
                        <div className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400">Execution Error Details</div>
                        <pre className="text-[11px] whitespace-pre-wrap break-words">{activeResult.errorMessage}</pre>
                      </div>
                    )}

                    {Array.isArray(activeResult.testResults) && activeResult.testResults.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {activeResult.testResults.map((tr, idx) => (
                          <div
                            key={idx}
                            className={`p-2 rounded-lg border text-[11px] space-y-1 ${
                              tr.passed
                                ? 'bg-[#F8FAFC] dark:bg-navy-850 border-emerald-200 dark:border-emerald-800/60 text-slate-800 dark:text-slate-200'
                                : 'bg-rose-50/40 dark:bg-navy-850 border-rose-200 dark:border-rose-900/60 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold">
                                Case {tr.testCaseIndex || idx + 1} {tr.isHidden ? '(Hidden)' : '(Sample)'}
                              </span>
                              <span className={tr.passed ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-600 dark:text-rose-400 font-bold'}>
                                {tr.status}
                              </span>
                            </div>
                            {!tr.passed && (tr.compileOutput || tr.stderr) && (
                              <pre className="p-1.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 whitespace-pre-wrap break-words text-[10px]">
                                {tr.compileOutput || tr.stderr}
                              </pre>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ─── 3. RESET CONFIRMATION MODAL ────────────────────────── */}
      {resetConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-white dark:bg-navy-900 border border-[#E2E8F0] dark:border-navy-750 rounded-xl p-5 space-y-4 text-xs font-sans shadow-xl">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-[#2563EB]" />
              Reset Code Template
            </h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to revert your code to the original problem starter template? Any unsaved edits will be permanently lost.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-[#E2E8F0] dark:border-navy-700 hover:bg-slate-50 dark:hover:bg-navy-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetCode}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold transition-colors"
              >
                Reset Code
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── 4. HELP GUIDELINES MODAL ────────────────────────── */}
      {isHelpOpen && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-navy-900 border border-[#E2E8F0] dark:border-navy-750 rounded-xl p-6 space-y-4 text-xs font-sans shadow-xl">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#2563EB]" />
              Coding Arena Guidelines
            </h3>
            <ul className="space-y-2 text-slate-600 dark:text-slate-300 leading-relaxed">
              <li>• <strong>Run Code</strong>: Compiles and tests your solution against standard sample test cases without official score impact.</li>
              <li>• <strong>Submit Code</strong>: Evaluates your code against all public and hidden test cases, records marks, and saves to Supabase.</li>
              <li>• <strong>Save & Proceed</strong>: Saves your progress and moves to the next question.</li>
              <li>• <strong>Reset Code</strong>: Restores the code editor to the initial question template or flawed reference code.</li>
              <li>• <strong>Languages Supported</strong>: C, C++, Java 17, Python 3, and JavaScript (Node.js).</li>
            </ul>
            <button
              type="button"
              className="w-full py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold rounded-lg transition-colors"
              onClick={() => setIsHelpOpen(false)}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CodingArenaView;
