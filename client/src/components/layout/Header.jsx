import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import Badge from '../common/Badge';
import {
  Menu,
  Sun,
  Moon,
  Bell,
  Search,
  Sparkles,
  ShieldCheck,
  UserCheck
} from 'lucide-react';

const Header = ({ onOpenSidebar, onMenuClick, title, subtitle, searchVal, setSearchVal }) => {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const handleMenu = onOpenSidebar || onMenuClick;

  return (
    <header className="sticky top-0 z-30 h-16 bg-white dark:bg-navy-900 border-b border-[#E2E8F0] dark:border-navy-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between transition-colors">
      {/* Left: Mobile Toggle & Page Title */}
      <div className="flex items-center space-x-3 sm:space-x-4">
        <button
          onClick={handleMenu}
          className="lg:hidden p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-navy-800"
          title="Open Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div>
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#0F172A] dark:text-white leading-tight">
            {title || 'Dashboard'}
          </h1>
          {subtitle && (
            <p className="hidden sm:block text-xs text-[#64748B] dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Right: Search, Theme, Notifications & User */}
      <div className="flex items-center space-x-2 sm:space-x-3">
        {setSearchVal !== undefined && (
          <div className="relative hidden md:block w-48 lg:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search assessments..."
              value={searchVal || ''}
              onChange={(e) => setSearchVal(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-navy-850 border border-[#E2E8F0] dark:border-navy-750 rounded-lg text-[#0F172A] dark:text-slate-200 placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>
        )}

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-navy-800 transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-[#D97706]" />
          ) : (
            <Moon className="w-4 h-4 text-[#14213D]" />
          )}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            title="Notifications"
            className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-navy-800 transition-colors"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#0EA5E9]" />
          </button>
        </div>

        {/* User Pill */}
        <div className="flex items-center space-x-2 pl-2 border-l border-[#E2E8F0] dark:border-navy-800">
          <div className="w-8 h-8 rounded-full bg-[#14213D] dark:bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center">
            {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-semibold text-[#0F172A] dark:text-white leading-tight">
              {user?.name}
            </span>
            <span className="text-[10px] text-[#64748B] font-medium uppercase">
              {user?.role}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
