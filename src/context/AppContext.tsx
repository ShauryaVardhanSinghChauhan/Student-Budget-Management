import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import {
  getCurrentUser,
  getDefaultMonth,
  subscribeAuthExpired,
  verifyBackendSession,
} from '../lib/api';
import { StudentUser } from '../types/budget';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error';
  message: string;
}

interface AppContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeMonth: string;
  setActiveMonth: (month: string) => void;
  user: StudentUser | null;
  setUser: (user: StudentUser | null) => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem('sbm_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [activeMonth, setActiveMonth] = useState<string>(() => getDefaultMonth());
  const [user, setUser] = useState<StudentUser | null>(() => getCurrentUser());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('sbm_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeAuthExpired(() => {
      setUser((prev) => {
        if (prev) {
          showToast('Session expired. Please sign in again.', 'error');
        }
        return null;
      });
    });

    if (getCurrentUser()) {
      void verifyBackendSession().then((res) => {
        if (res.data) {
          setUser(res.data);
        }
      });
    }

    return unsubscribe;
  }, [showToast]);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        activeMonth,
        setActiveMonth,
        user,
        setUser,
        showToast,
      }}
    >
      {children}

      {/* Accessible toast container */}
      <div
        aria-live="polite"
        className="fixed bottom-20 md:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-lg text-sm ${
              toast.type === 'success'
                ? 'bg-[#FFFDF8] dark:bg-[#09090B] border-stone-300 dark:border-red-500/40 text-stone-900 dark:text-red-50'
                : 'bg-[#FFFDF8] dark:bg-[#09090B] border-red-300 dark:border-red-700 text-stone-900 dark:text-red-100'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-zinc-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-stone-400 hover:text-stone-700 dark:text-zinc-400 dark:hover:text-red-200 p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
