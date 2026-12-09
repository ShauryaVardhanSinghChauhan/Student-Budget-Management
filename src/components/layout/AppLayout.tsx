import React from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Wallet,
  ReceiptIndianRupee,
  PieChart,
  CalendarArrowUp,
  Sun,
  Moon,
  LogIn,
  LogOut,
  Home,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { logoutStudent } from '../../lib/api';
import { BackgroundPattern } from './BackgroundPattern';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: Home },
  { to: '/monthly-plan', label: 'Monthly Plan', icon: Wallet },
  { to: '/log-spending', label: 'Log Spending', icon: ReceiptIndianRupee },
  { to: '/budget-progress', label: 'Budget Progress', icon: PieChart },
  { to: '/next-month', label: 'Next Month', icon: CalendarArrowUp },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme, user, setUser, showToast } = useAppContext();
  const location = useLocation();
  const navigate = useNavigate();
  const isLoginScreen = location.pathname === '/login';
  const showNavigationShell = !isLoginScreen || Boolean(user);

  const handleLogout = () => {
    logoutStudent();
    setUser(null);
    showToast('Signed out. You can sign back in anytime.');
    navigate('/login');
  };

  if (!showNavigationShell) {
    return (
      <div className="relative min-h-screen bg-black text-slate-900 dark:text-[#F5F2EB]">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to bright mode' : 'Switch to dark mode'}
          className="fixed top-4 right-4 z-30 inline-flex items-center gap-2 rounded-xl border border-zinc-400 dark:border-red-500/60 bg-zinc-200/95 hover:bg-zinc-300 dark:bg-red-950/90 dark:hover:bg-red-900 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-zinc-900 dark:text-red-200 shadow-lg transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-red-400" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-zinc-700" aria-hidden="true" />
          )}
          <span>{theme === 'dark' ? 'Bright Mode' : 'Dark Mode'}</span>
        </button>
        <main className="min-h-screen">{children}</main>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col md:flex-row bg-[#FAF5E9] dark:bg-black text-stone-900 dark:text-[#F5F2EB]">
      {!isLoginScreen && <BackgroundPattern />}

      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 z-20 border-r border-[#E6DEC8] dark:border-red-500/25 bg-[#FFFDF8] dark:bg-[#070709] px-4 py-6"
      >
        <Link
          to="/"
          className="flex items-center gap-2.5 px-2.5 mb-8 font-display text-lg font-bold tracking-tight text-stone-900 dark:text-red-50 whitespace-nowrap"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-zinc-700 to-zinc-900 dark:from-red-500 dark:via-red-600 dark:to-rose-700 text-white flex items-center justify-center text-sm font-extrabold shadow-sm shrink-0">
            ₹
          </span>
          <span className="truncate">Student Budget</span>
        </Link>

        <nav className="flex-1 space-y-2">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const isActive = location.pathname === to;
            return (
              <NavLink
                key={to}
                to={to}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap border ${
                  isActive
                    ? 'bg-zinc-700 border-zinc-800 text-white dark:bg-gradient-to-r dark:from-red-600 dark:to-rose-600 dark:border-red-400 dark:text-white shadow-sm'
                    : 'bg-zinc-200/85 border-zinc-300 text-zinc-800 hover:bg-zinc-300/90 hover:border-zinc-400 dark:bg-red-950/55 dark:border-red-500/35 dark:text-red-200 dark:hover:bg-red-900/65 dark:hover:border-red-400/65'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="pt-4 mt-4 border-t border-[#E6DEC8] dark:border-red-500/20 space-y-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to bright mode' : 'Switch to dark mode'}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-900 dark:text-red-200 bg-zinc-200/90 dark:bg-red-950/60 hover:bg-zinc-300/90 dark:hover:bg-red-900/70 border border-zinc-300 dark:border-red-500/45 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-red-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-700" aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? 'Bright Mode' : 'Dark Mode'}</span>
            </span>
          </button>

          {user ? (
            <div className="px-3 py-2.5 rounded-xl bg-zinc-200/75 dark:bg-red-950/45 border border-zinc-300 dark:border-red-500/35">
              <div className="text-xs font-semibold text-zinc-900 dark:text-red-100 truncate">
                {user.name}
              </div>
              <div className="text-xs text-zinc-600 dark:text-red-300/80 truncate">
                {user.email}
              </div>
              <div className="mt-2 flex items-center gap-3">
                <Link
                  to="/login"
                  className="text-xs font-semibold text-zinc-800 dark:text-red-300 hover:underline"
                >
                  Switch
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-red-200/80 hover:text-zinc-950 dark:hover:text-red-100"
                >
                  <LogOut className="w-3 h-3" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <Link
              to="/login"
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold bg-zinc-700 text-white dark:bg-red-600 dark:text-white transition-colors"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Student Sign In</span>
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-4 px-4 py-3 bg-[#FFFDF8]/95 dark:bg-black/95 backdrop-blur-sm border-b border-[#E6DEC8] dark:border-red-500/25">
        <Link
          to="/"
          className="flex items-center gap-2 font-display text-base font-bold text-stone-900 dark:text-red-50 whitespace-nowrap shrink-0"
        >
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-zinc-700 to-zinc-900 dark:from-red-500 dark:to-rose-700 text-white flex items-center justify-center text-xs font-extrabold">
            ₹
          </span>
          <span>Student Budget</span>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to bright mode' : 'Switch to dark mode'}
            className="p-2 rounded-lg border border-zinc-300 dark:border-red-500/45 bg-zinc-200/85 dark:bg-red-950/60 text-zinc-800 dark:text-red-300 hover:bg-zinc-300 dark:hover:bg-red-900/70"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link
            to="/login"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-700 dark:bg-red-950/80 border border-zinc-800 dark:border-red-500/50 text-white dark:text-red-200 whitespace-nowrap"
          >
            {user ? user.name.split(' ')[0] : 'Sign in'}
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className={`relative z-10 flex-1 md:pl-64 ${
          location.pathname === '/login' ? 'pb-16 md:pb-0' : 'pb-24 md:pb-12'
        }`}
      >
        {location.pathname === '/login' ? (
          children
        ) : (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            {children}
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar (under 15% mobile height cap) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFDF8] dark:bg-black border-t border-[#E6DEC8] dark:border-red-500/25 grid grid-cols-5 h-16"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
          const isActive = location.pathname === to;
          const shortLabel =
            label === 'Monthly Plan'
              ? 'Plan'
              : label === 'Log Spending'
                ? 'Log'
                : label === 'Budget Progress'
                  ? 'Progress'
                  : label === 'Next Month'
                    ? 'Next'
                    : 'Home';
          return (
            <NavLink
              key={to}
              to={to}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-zinc-900 dark:text-red-400 font-semibold'
                  : 'text-stone-500 dark:text-zinc-400'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="truncate">{shortLabel}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
