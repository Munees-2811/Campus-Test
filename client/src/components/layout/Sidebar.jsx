import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import ChangePasswordModal from '../common/ChangePasswordModal';
import sidebarExamBg from '../../assets/sidebar-exam-bg.jpg';
import {
  GraduationCap,
  LayoutDashboard,
  Radio,
  BarChart3,
  FileText,
  BookOpen,
  Send,
  Calendar,
  Users,
  FileSpreadsheet,
  CheckSquare,
  Trophy,
  Bell,
  Settings,
  Award,
  LogOut,
  Sun,
  Moon,
  X,
  KeyRound,
  ShieldCheck,
  Code2,
  Bug,
  Cpu,
  Brain,
  Database,
  User,
  Clock
} from 'lucide-react';

const Sidebar = ({ isOpen, onClose, activeTab, setActiveTab }) => {
  const { user, logout, isAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // 13 Complete Sections for Admin Portal
  const adminSections = [
    {
      group: 'Overview & Intel',
      items: [
        { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'monitoring', label: 'Live Monitoring', icon: Radio, badge: 'Live' },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 }
      ]
    },
    {
      group: 'Academic Operations',
      items: [
        { id: 'tests', label: 'Test Management', icon: FileText },
        { id: 'questions', label: 'Question Bank', icon: BookOpen },
        { id: 'assignments', label: 'Test Assignment', icon: Send },
        { id: 'schedules', label: 'Schedule Management', icon: Calendar }
      ]
    },
    {
      group: 'Student Directory',
      items: [
        { id: 'students', label: 'Student Management', icon: Users },
        { id: 'bulk-import', label: 'Bulk Student Import', icon: FileSpreadsheet },
        { id: 'results', label: 'Results', icon: CheckSquare },
        { id: 'leaderboard', label: 'Leaderboard', icon: Trophy }
      ]
    },
    {
      group: 'Administration',
      items: [
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'settings', label: 'Settings', icon: Settings }
      ]
    }
  ];

  // 13 Complete Sections for Student Portal
  const studentSections = [
    {
      group: 'Core Portal',
      items: [
        { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'tests', label: 'Available Tests', icon: FileText },
        { id: 'upcoming', label: 'Upcoming Tests', icon: Calendar }
      ]
    },
    {
      group: 'Evaluation Arenas',
      items: [
        { id: 'coding', label: 'Coding Arena', icon: Code2, badge: 'Code' },
        { id: 'debugging', label: 'Debugging Arena', icon: Bug, badge: 'Debug' },
        { id: 'technical', label: 'Technical Quiz', icon: Cpu }
      ]
    },
    {
      group: 'Performance & Standings',
      items: [
        { id: 'results', label: 'My Results', icon: CheckSquare },
        { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
        { id: 'analytics', label: 'Score Analytics', icon: BarChart3 }
      ]
    },
    {
      group: 'Account & Alerts',
      items: [
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'profile', label: 'My Profile', icon: User }
      ]
    }
  ];

  const sections = isAdmin ? adminSections : studentSections;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-950/60 backdrop-blur-xs lg:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        style={{
          backgroundImage: `url(${sidebarExamBg})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }}
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-[#14213D] text-white border-r border-[#1E3054] flex flex-col justify-between overflow-hidden transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Balanced Dark Navy Overlay for crisp text readability while keeping exam photo clearly visible */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#14213D]/75 via-[#14213D]/55 to-[#14213D]/80 pointer-events-none"
        />

        {/* Brand & Top Bar */}
        <div className="relative z-10 flex-1 flex flex-col min-h-0">
          <div className="h-16 flex items-center justify-between px-5 border-b border-white/15 bg-[#14213D]/40 flex-shrink-0">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-[#2563EB] flex items-center justify-center text-white shadow-sm">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-base font-bold tracking-tight text-white leading-none drop-shadow-xs">
                  Campus<span className="text-[#0EA5E9]">Test</span>
                </span>
                <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-200 mt-1">
                  {isAdmin ? 'Admin Console' : 'Student Portal'}
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-[#14213D]/70"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links (Scrollable) */}
          <nav className="p-3 space-y-4 overflow-y-auto flex-1 custom-scrollbar">
            {sections.map((sec, sIdx) => (
              <div key={sIdx} className="space-y-1">
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-200/90 drop-shadow-xs">
                  {sec.group}
                </div>
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    activeTab === item.id ||
                    (item.id === 'overview' && activeTab === 'dashboard') ||
                    (item.id === 'results' && activeTab === 'history');

                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (setActiveTab) setActiveTab(item.id);
                        if (onClose) onClose();
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors group ${
                        isActive
                          ? 'bg-[#2563EB]/95 text-white font-semibold shadow-sm'
                          : 'text-white/95 hover:bg-[#14213D]/75 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`w-4 h-4 flex-shrink-0 transition-colors ${
                            isActive
                              ? 'text-white'
                              : 'text-slate-100 group-hover:text-white'
                          }`}
                        />
                        <span className="truncate drop-shadow-xs">{item.label}</span>
                      </div>
                      {item.badge ? (
                        <span className={`px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#0EA5E9]/25 text-[#38BDF8]'
                        }`}>
                          {item.badge}
                        </span>
                      ) : isActive ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0EA5E9]" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Section */}
        <div className="relative z-10 p-3 space-y-2 border-t border-white/15 bg-[#14213D]/55 flex-shrink-0">
          {/* Security: Change Password Trigger */}
          <button
            onClick={() => setIsChangePasswordOpen(true)}
            className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-white/95 hover:bg-[#14213D]/75 hover:text-white rounded-lg transition-colors font-medium"
          >
            <span className="flex items-center gap-2">
              <KeyRound className="w-3.5 h-3.5 text-slate-200" />
              <span>Change Password</span>
            </span>
            <span className="text-[10px] text-[#38BDF8] uppercase font-semibold">Security</span>
          </button>

          {/* Theme switch & status */}
          <div className="flex items-center justify-between px-3 py-1">
            <span className="text-xs font-medium text-slate-200">Theme</span>
            <button
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              className="p-1.5 rounded-lg border border-white/20 text-white hover:bg-[#14213D]/80 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-white" />
              )}
            </button>
          </div>

          {/* User profile capsule */}
          <div className="p-2 rounded-xl bg-[#14213D]/80 border border-white/15 flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user?.name || 'Student'}
                  className="w-8 h-8 rounded-lg object-cover border border-white/20 flex-shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'S'}
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-white truncate">
                  {user?.name || 'Student'}
                </span>
                <span className="text-[10px] text-slate-300 truncate">
                  {user?.email || 'student@campus.edu'}
                </span>
              </div>
            </div>

            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#DC2626] transition-colors flex-shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </>
  );
};

export default Sidebar;
