import React from 'react';

const Badge = ({ children, variant = 'default', size = 'sm', dot = false, className = '' }) => {
  const variants = {
    // Core
    default:   'bg-slate-100 text-slate-700 border-slate-200 dark:bg-navy-800 dark:text-slate-300 dark:border-navy-700',
    outline:   'bg-transparent text-slate-600 border-slate-300 dark:text-slate-400 dark:border-navy-700',
    secondary: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-navy-800 dark:text-slate-400 dark:border-navy-700',

    // Role
    admin:     'bg-navy-100 text-navy-900 border-navy-200 dark:bg-navy-800 dark:text-electric-300 dark:border-navy-700 font-semibold',
    student:   'bg-electric-50 text-electric-800 border-electric-200 dark:bg-electric-950/70 dark:text-electric-300 dark:border-electric-800 font-semibold',

    // Status
    primary:   'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE] dark:bg-electric-950/60 dark:text-electric-300 dark:border-electric-800/80',
    success:   'bg-[#DCFCE7] text-[#16A34A] border-[#BBF7D0] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/80',
    danger:    'bg-[#FEE2E2] text-[#DC2626] border-[#FECACA] dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/80',
    warning:   'bg-[#FEF3C7] text-[#D97706] border-[#FDE68A] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/80',

    // Arena / category colours
    indigo:    'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/80',
    amber:     'bg-[#FEF3C7] text-[#D97706] border-[#FDE68A] dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/80',
    emerald:   'bg-[#DCFCE7] text-[#16A34A] border-[#BBF7D0] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/80',
    rose:      'bg-[#FEE2E2] text-[#DC2626] border-[#FECACA] dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/80',
    violet:    'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/80',
    cyan:      'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/80',
    sky:       'bg-[#E0F2FE] text-[#0EA5E9] border-[#BAE6FD] dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/80',
  };

  const dots = {
    default:   'bg-[#64748B]',
    outline:   'bg-[#64748B]',
    secondary: 'bg-[#64748B]',
    admin:     'bg-[#14213D] dark:bg-electric-400',
    student:   'bg-[#2563EB] dark:bg-electric-400',
    primary:   'bg-[#2563EB]',
    success:   'bg-[#16A34A]',
    danger:    'bg-[#DC2626]',
    warning:   'bg-[#D97706]',
    indigo:    'bg-indigo-500',
    amber:     'bg-[#D97706]',
    emerald:   'bg-[#16A34A]',
    rose:      'bg-[#DC2626]',
    violet:    'bg-violet-500',
    cyan:      'bg-cyan-500',
    sky:       'bg-[#0EA5E9]',
  };

  const sizes = {
    sm: 'text-xs px-2.5 py-0.5',
    md: 'text-xs px-3 py-1 font-medium',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-md border ${variants[variant] ?? variants.default} ${sizes[size] ?? sizes.sm} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dots[variant] ?? dots.default}`} />}
      {children}
    </span>
  );
};

export default Badge;
