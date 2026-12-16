import React from 'react';
import CampusTestLogo from './CampusTestLogo';

const Loader = ({ message = 'Loading...', fullScreen = false }) => {
  const content = (
    <div className="flex flex-col items-center justify-center gap-4">
      {/* Spinner ring */}
      <div className="relative w-10 h-10">
        <div className="absolute inset-0 rounded-full border-4 border-slate-200 dark:border-navy-700" />
        <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-blue-600 dark:border-t-blue-400 animate-spin" />
      </div>
      {message && (
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400 tracking-wide">
          {message}
        </p>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-50 dark:bg-[#0b1120]">
        {/* Logo */}
        <div className="mb-10"><CampusTestLogo /></div>
        {content}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center p-10">
      {content}
    </div>
  );
};

export default Loader;
