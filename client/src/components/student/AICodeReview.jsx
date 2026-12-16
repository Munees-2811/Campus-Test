import React, { useState } from 'react';
import Editor from '@monaco-editor/react';
import { AlertCircle, ChevronDown, ChevronUp, LoaderCircle, Sparkles } from 'lucide-react';
import Button from '../common/Button';
import studentService from '../../services/studentService';

const editorLanguage = (language) => {
  const map = { py: 'python', python3: 'python', js: 'javascript', 'c++': 'cpp' };
  const normalized = String(language || 'javascript').toLowerCase();
  return map[normalized] || normalized;
};

const ComplexityBadge = ({ label, value }) => (
  <div className="rounded-lg border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 p-3">
    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
    <div className="mt-2 flex flex-wrap gap-2">
      <span className="rounded-md bg-blue-50 dark:bg-blue-950/40 px-2 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-300">Your code · {value.student}</span>
      <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Optimal · {value.optimal}</span>
    </div>
  </div>
);

const AICodeReview = ({ resultId, questionId, language }) => {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');

  const handleClick = async () => {
    if (review) {
      setExpanded((current) => !current);
      return;
    }
    setExpanded(true);
    setLoading(true);
    setError('');
    try {
      const response = await studentService.getAiCodeReview(resultId, questionId);
      setReview(response.review);
    } catch (requestError) {
      setError(requestError.message || 'Could not analyze this submission.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button variant="outline" size="xs" onClick={handleClick} disabled={loading} className="text-xs">
        {loading ? <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5 text-violet-500" />}
        {review ? (expanded ? 'Hide AI Review' : 'Show AI Review') : 'Analyze My Submission'}
        {review && (expanded ? <ChevronUp className="ml-1 h-3.5 w-3.5" /> : <ChevronDown className="ml-1 h-3.5 w-3.5" />)}
      </Button>

      {expanded && loading && (
        <div className="animate-pulse space-y-3 rounded-xl border border-slate-200 dark:border-navy-750 p-4">
          <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-navy-700" />
          <div className="h-3 w-full rounded bg-slate-100 dark:bg-navy-800" />
          <div className="h-3 w-5/6 rounded bg-slate-100 dark:bg-navy-800" />
          <div className="grid gap-3 sm:grid-cols-2"><div className="h-16 rounded bg-slate-100 dark:bg-navy-800" /><div className="h-16 rounded bg-slate-100 dark:bg-navy-800" /></div>
          <div className="h-32 rounded bg-slate-100 dark:bg-navy-800" />
        </div>
      )}

      {expanded && error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
        </div>
      )}

      {expanded && review && (
        <div className="space-y-4 rounded-xl border border-violet-200 dark:border-violet-900/70 bg-violet-50/40 dark:bg-violet-950/15 p-4">
          <div>
            <h5 className="text-xs font-bold uppercase tracking-wide text-violet-800 dark:text-violet-300">AI Solution Walkthrough</h5>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{review.summary}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <ComplexityBadge label="Time complexity" value={review.timeComplexity} />
            <ComplexityBadge label="Space complexity" value={review.spaceComplexity} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <section>
              <h6 className="text-[11px] font-bold text-slate-800 dark:text-slate-200">Missed edge cases</h6>
              {review.missedEdgeCases.length ? <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">{review.missedEdgeCases.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="mt-1.5 text-[11px] text-emerald-700 dark:text-emerald-300">No missed edge cases identified.</p>}
            </section>
            <section>
              <h6 className="text-[11px] font-bold text-slate-800 dark:text-slate-200">Improvement tips</h6>
              {review.improvements.length ? <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">{review.improvements.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="mt-1.5 text-[11px] text-slate-500">No additional tips.</p>}
            </section>
          </div>

          <section>
            <h6 className="mb-2 text-[11px] font-bold text-slate-800 dark:text-slate-200">Optimal solution · {language}</h6>
            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-navy-700">
              <Editor
                height="240px"
                language={editorLanguage(language)}
                value={review.optimalSolution}
                theme="vs-dark"
                options={{ readOnly: true, minimap: { enabled: false }, lineNumbers: 'on', scrollBeyondLastLine: false, wordWrap: 'on', fontSize: 12, padding: { top: 12, bottom: 12 } }}
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default AICodeReview;
