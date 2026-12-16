import React from 'react';

const CampusTestLogo = ({ className = '', inverse = false, tagline = false, compact = false, iconOnly = false }) => {
  const campusColor = inverse ? 'text-white' : 'text-[#243F8F]';
  const testColor = inverse ? 'text-sky-300' : 'text-[#2874DF]';
  const iconSize = compact ? 'w-9 h-9' : 'w-11 h-11';
  const wordSize = compact ? 'text-lg' : 'text-xl';

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 48 52" aria-hidden="true" className={`${iconSize} shrink-0`} fill="none">
        <path d="M2 15 23 4l22 12-22 12L2 15Z" fill="#243F8F" />
        <path d="m10 22 13 8 13-8v7L23 38l-13-9v-7Z" fill="#2874DF" />
        <path d="M8 31v11l15 7 15-7V30" stroke="#243F8F" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M23 37v11" stroke="#2874DF" strokeWidth="2.5" />
        <path d="m17 17 5 5 11-12" stroke="white" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m44 17 2 22m-2-22 3 1m-3 21-2 3h5l-3-3Z" stroke="#2874DF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!iconOnly && (
        <span className="flex min-w-0 flex-col leading-none">
          <span className={`${wordSize} font-bold tracking-tight ${campusColor}`}>
            Campus<span className={testColor}>Test</span>
          </span>
          {tagline && (
            <span className={`mt-1.5 text-[8px] font-medium tracking-[0.12em] whitespace-nowrap ${inverse ? 'text-slate-200' : 'text-slate-500'}`}>
              CAMPUS ASSESSMENT &amp; CODING PLATFORM
            </span>
          )}
        </span>
      )}
    </span>
  );
};

export default CampusTestLogo;
