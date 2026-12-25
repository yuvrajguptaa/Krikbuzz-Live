import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Sun, Moon, LogOut, ShieldCheck, Radio } from 'lucide-react';
import { logout } from '../redux/authSlice';
import { toggleTheme, addToast } from '../redux/uiSlice';
import { getInitials, getAvatarColorClass } from '../utils/formatters';

export function Navbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((s) => s.auth);
  const theme = useSelector((s) => s.ui.theme);

  const handleLogout = () => {
    dispatch(logout());
    dispatch(addToast({ type: 'info', message: 'Signed out successfully.' }));
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-white/[0.06] bg-white/85 dark:bg-navy-950/80 backdrop-blur-xl">
      <nav
        className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8"
        aria-label="Main navigation"
      >
        <div className="flex items-center gap-4 lg:gap-7 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-navy-950 shadow-glow transition-transform group-hover:scale-105">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 sm:h-5 sm:w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M5.5 8.5c3.5 2 9.5 2 13 0M5.5 15.5c3.5-2 9.5-2 13 0" strokeLinecap="round" />
              </svg>
            </div>
            <div className="leading-none">
              <span className="font-display text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                Krikbuzz <span className="text-emerald-500">Live</span>
              </span>
              <span className="hidden sm:block text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400 mt-0.5">
                Broadcast Centre
              </span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-1 rounded-xl bg-slate-100/80 dark:bg-white/[0.04] p-1 border border-slate-200/70 dark:border-white/[0.05]">
            <Link
              to="/"
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                location.pathname === '/'
                  ? 'bg-white dark:bg-navy-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Overview
            </Link>
            <Link
              to="/match/demo"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                location.pathname.startsWith('/match')
                  ? 'bg-white dark:bg-navy-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Radio className="h-3 w-3 text-lime-500 animate-pulse" aria-hidden="true" />
              Match Centre
            </Link>
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  location.pathname === '/admin'
                    ? 'bg-white dark:bg-navy-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Admin Ops
              </Link>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            onClick={() => dispatch(toggleTheme())}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-100/70 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:border-emerald-500/40 hover:text-emerald-500 transition-colors"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="hidden sm:flex items-center gap-2 rounded-full border border-slate-200 dark:border-white/[0.08] bg-slate-100/70 dark:bg-white/[0.04] pl-1 pr-3 py-1">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold ${getAvatarColorClass(user.name)}`}
                >
                  {getInitials(user.name)}
                </span>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 max-w-[110px] truncate">
                  {user.name}
                </span>
                {user.role === 'admin' && (
                  <span className="rounded-md bg-lime-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-lime-700 dark:text-lime-300">
                    Admin
                  </span>
                )}
              </div>
              <button
                onClick={handleLogout}
                className="inline-flex h-8 sm:h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-100/70 dark:bg-white/[0.04] px-2.5 sm:px-3 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-red-500/40 hover:text-red-500 transition-colors"
                aria-label="Log out"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                to="/login"
                className="rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-emerald-500 transition-colors"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-emerald-500 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-bold text-navy-950 hover:bg-emerald-400 transition-colors shadow-sm"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
