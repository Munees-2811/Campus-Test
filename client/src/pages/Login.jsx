import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Button from '../components/common/Button';
import CampusTestLogo from '../components/common/CampusTestLogo';
import loginHeroImage from '../assets/login-hero.svg';
import {
  AlertCircle,
  Sun,
  Moon,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Zap,
  BarChart3
} from 'lucide-react';

const Login = () => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [portal, setPortal] = useState('student');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);

  const { login, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const isSessionExpired = new URLSearchParams(location.search).get('expired');

  const handleChange = (event) => {
    setFormData((current) => ({ ...current, [event.target.name]: event.target.value }));
    if (error) setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!formData.email || !formData.password) {
      setError('Enter your campus email and password to continue.');
      return;
    }

    try {
      setIsLoading(true);
      setError('');
      const data = await login({ ...formData, rememberMe });
      if (data.user.role !== portal) {
        await logout();
        setError(`This account belongs to the ${data.user.role === 'admin' ? 'Admin Console' : 'Student Portal'}. Choose that portal and sign in again.`);
        setIsLoading(false);
        return;
      }

      setLoginSuccess(true);
      window.setTimeout(() => {
        navigate(portal === 'admin' ? '/admin/dashboard' : '/student/dashboard', { replace: true });
      }, 450);
    } catch (requestError) {
      setError(requestError.message || 'Sign-in failed. Check your credentials and try again.');
      setIsLoading(false);
    }
  };

  const featurePills = [
    { icon: Zap, label: 'Multi-Language Sandbox', color: 'text-amber-500' },
    { icon: ShieldCheck, label: 'Strict Full-Screen Proctoring', color: 'text-blue-600' },
    { icon: BarChart3, label: 'Instant Scorecards', color: 'text-violet-600' }
  ];

  return (
    <main className="min-h-screen bg-white dark:bg-navy-950 lg:grid lg:grid-cols-2">
      <section className="relative flex min-h-[390px] flex-col overflow-hidden bg-gradient-to-br from-[#eaf5ff] via-[#e2f0ff] to-[#d8ebff] px-6 py-6 sm:px-10 lg:min-h-screen lg:px-12 lg:py-9">
        <div aria-hidden="true" className="absolute -left-24 top-40 h-72 w-72 rounded-full bg-white/50 blur-3xl" />
        <div aria-hidden="true" className="absolute -right-16 bottom-4 h-80 w-80 rounded-full bg-blue-300/20 blur-3xl" />

        <div className="relative z-10">
          <CampusTestLogo compact tagline />
        </div>

        <div className="relative z-10 mx-auto mt-7 w-full max-w-xl lg:my-auto lg:mt-5">
          <div className="relative h-[215px] sm:h-[290px] lg:h-[350px]">
            <img
              src={loginHeroImage}
              alt="Illustration of a student coding at a laptop, surrounded by campus assessment symbols"
              className="h-full w-full object-contain"
            />
          </div>

          <div className="mx-auto mt-5 max-w-lg text-center">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Smart Campus Assessments &amp; Coding Arena</h1>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
              Practice technical MCQs, solve coding challenges in an isolated sandbox, and track your campus leaderboard rank.
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-5 flex flex-wrap justify-center gap-2 lg:mt-6">
          {featurePills.map(({ icon: Icon, label, color }) => (
            <span key={label} className="inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/70 px-2.5 py-1.5 text-[10px] font-medium text-slate-700 shadow-sm backdrop-blur-sm sm:text-[11px]">
              <Icon className={`h-3.5 w-3.5 ${color}`} />{label}
            </span>
          ))}
        </div>
      </section>

      <section className="relative flex min-h-[610px] flex-col bg-white px-5 py-6 dark:bg-navy-950 sm:px-10 lg:min-h-screen lg:px-12 lg:py-8">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-5">
          <div className="mb-6 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Sign in to your account</h2>
            <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:text-sm">
              Enter your campus credentials to access your examination portal.
            </p>
          </div>

          <div className="mb-5 grid grid-cols-2 rounded-lg bg-slate-100 p-1 dark:bg-navy-850" role="tablist" aria-label="Choose a sign-in portal">
            {[
              { id: 'student', label: 'Student Portal' },
              { id: 'admin', label: 'Admin Console' }
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={portal === item.id}
                onClick={() => { setPortal(item.id); setError(''); }}
                className={`rounded-md px-3 py-2 text-xs font-semibold transition sm:text-sm ${portal === item.id
                  ? 'bg-white text-[#2852a0] shadow-sm dark:bg-navy-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {isSessionExpired && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0" />Session expired. Please sign in again.
            </div>
          )}
          {error && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
            </div>
          )}
          {loginSuccess && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />Signed in. Opening your portal…
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-slate-800 dark:text-slate-200">College Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="21cs104@college.edu"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-navy-700 dark:bg-navy-850 dark:text-white dark:focus:border-blue-400"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-slate-800 dark:text-slate-200">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-14 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-navy-700 dark:bg-navy-850 dark:text-white dark:focus:border-blue-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 rounded-r-lg px-3 text-xs font-medium text-slate-500 hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : 'Show'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                Remember me
              </label>
              <Link to="/forgot-password" className="text-xs font-medium text-[#2852a0] hover:underline dark:text-blue-300">
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              className="mt-1 w-full rounded-lg bg-[#2f65df] py-2.5 text-sm font-semibold shadow-[0_5px_12px_-5px_rgba(37,99,235,0.7)] hover:bg-[#2858c9]"
              disabled={isLoading || loginSuccess}
            >
              {isLoading ? <><Loader2 className="h-4 w-4 animate-spin" />Signing in…</> : loginSuccess ? <><CheckCircle2 className="h-4 w-4" />Success</> : <>Sign In as {portal === 'admin' ? 'Admin' : 'Student'}<ArrowRight className="ml-1 h-4 w-4" /></>}
            </Button>
          </form>

          {portal === 'student' && (
            <p className="mt-4 text-center text-[11px] text-slate-500 dark:text-slate-400">
              Student accounts are provided by your institution administrator.
            </p>
          )}
          <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-500 dark:border-navy-800 dark:text-slate-400">
            Need an administrator account?{' '}
            <Link to="/register" className="font-semibold text-[#2852a0] hover:underline dark:text-blue-300">Create one</Link>
          </div>
        </div>
      </section>
    </main>
  );
};

export default Login;
