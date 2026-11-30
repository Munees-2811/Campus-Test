import React from 'react';
import { Loader2 } from 'lucide-react';

const Button = ({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  className = '',
  onClick,
  icon: Icon,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-lg transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.99]';

  const variants = {
    primary: 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-sm hover:shadow transition-all focus:ring-[#2563EB] dark:focus:ring-offset-navy-950',
    navy: 'bg-[#14213D] hover:bg-[#19294B] text-white border border-[#1E3054] focus:ring-[#14213D] shadow-sm',
    secondary: 'bg-[#F8FAFC] hover:bg-[#E2E8F0]/70 text-[#0F172A] border border-[#E2E8F0] dark:bg-navy-850 dark:hover:bg-navy-800 dark:text-slate-200 dark:border-navy-750 focus:ring-slate-400',
    outline: 'border border-[#E2E8F0] bg-white dark:bg-transparent dark:border-navy-700 text-[#0F172A] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-navy-850 focus:ring-[#2563EB]',
    danger: 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-sm focus:ring-[#DC2626]',
    ghost: 'text-[#64748B] dark:text-slate-400 hover:bg-[#F8FAFC] dark:hover:bg-navy-850 hover:text-[#0F172A] dark:hover:text-slate-100 focus:ring-slate-400',
    success: 'bg-[#16A34A] hover:bg-[#15803D] text-white shadow-sm focus:ring-[#16A34A]'
  };

  const sizes = {
    xs: 'text-xs px-2.5 py-1 gap-1',
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2 gap-2',
    lg: 'text-base px-5 py-2.5 gap-2.5',
  };

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      onClick={onClick}
      className={`${baseStyles} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current" />
      ) : Icon ? (
        <Icon className="w-4 h-4 flex-shrink-0" />
      ) : null}
      {children}
    </button>
  );
};

export default Button;
