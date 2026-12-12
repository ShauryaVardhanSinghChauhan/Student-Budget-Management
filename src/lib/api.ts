import {
  ApiResponse,
  BudgetProgressData,
  BudgetWithEnvelopes,
  EnvelopeInput,
  ExpenseRecord,
  ExpenseWithEnvelope,
  RolloverPreviewData,
  StudentUser,
  SuggestedSplitData,
} from '../types/budget';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from './firebase';

const DISPLAY_USER_KEY = 'sbm_auth_user_v2';
const SIGNED_OUT_KEY = 'sbm_signed_out_v1';

// Auth token kept strictly in JS memory (never stored in localStorage/sessionStorage).
let inMemoryToken: string | null = null;
let demoBootstrapPromise: Promise<boolean> | null = null;
const authExpiredListeners = new Set<() => void>();

export function subscribeAuthExpired(listener: () => void): () => void {
  authExpiredListeners.add(listener);
  return () => {
    authExpiredListeners.delete(listener);
  };
}

function notifyAuthExpired(): void {
  inMemoryToken = null;
  saveDisplayUser(null);
  authExpiredListeners.forEach((listener) => listener());
}

export const PRESET_CATEGORIES = [
  'Food',
  'Travel',
  'Shopping',
  'Education',
  'Entertainment',
  'Emergency Savings',
] as const;

const CATEGORY_COLORS: Record<string, string> = {
  Food: '#2563eb',
  Travel: '#d4af37',
  Shopping: '#0ea5e9',
  Education: '#4f46e5',
  Entertainment: '#f59e0b',
  'Emergency Savings': '#16a34a',
};

const FALLBACK_PALETTE = [
  '#1d4ed8',
  '#ca8a04',
  '#0284c7',
  '#7c3aed',
  '#d97706',
  '#059669',
];

export function getCategoryColor(category: string): string {
  const exact = CATEGORY_COLORS[category];
  if (exact) return exact;
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = (hash * 31 + category.charCodeAt(i)) | 0;
  }
  return FALLBACK_PALETTE[Math.abs(hash) % FALLBACK_PALETTE.length];
}

export function getDefaultMonth(): string {
  return '2026-12';
}

export function getNextMonthString(month: string): string {
  const [yStr, mStr] = month.split('-');
  const y = Number.parseInt(yStr, 10);
  const m = Number.parseInt(mStr, 10);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return '2027-01';
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(month: string): string {
  const [yStr, mStr] = month.split('-');
  const y = Number.parseInt(yStr, 10);
  const m = Number.parseInt(mStr, 10);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return month;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

const DEFAULT_DISPLAY_USER: StudentUser = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Aarav Sharma',
  email: 'aarav.hostel@university.edu',
  hostel: 'Hostel Block C',
};

function saveDisplayUser(user: StudentUser | null): void {
  if (typeof window === 'undefined') return;
  if (user) {
    window.localStorage.setItem(DISPLAY_USER_KEY, JSON.stringify(user));
    window.localStorage.removeItem(SIGNED_OUT_KEY);
  } else {
    window.localStorage.removeItem(DISPLAY_USER_KEY);
    window.localStorage.setItem(SIGNED_OUT_KEY, '1');
  }
}

export function getCurrentUser(): StudentUser | null {
  if (typeof window === 'undefined') return null;
  if (window.localStorage.getItem(SIGNED_OUT_KEY) === '1') return null;
  try {
    const raw = window.localStorage.getItem(DISPLAY_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StudentUser;
  } catch {
    return null;
  }
}

async function parseJsonResponse<T>(response: Response): Promise<ApiResponse<T>> {
  const text = await response.text();
  if (!text) {
    return {
      data: null,
      error: response.ok ? 'Empty response from server.' : `Request failed with status ${response.status}.`,
    };
  }
  try {
    return JSON.parse(text) as ApiResponse<T>;
  } catch {
    return {
      data: null,
      error: response.ok ? 'Invalid server response.' : `Request failed with status ${response.status}.`,
    };
  }
}

async function exchangeGoogleIdToken(idToken: string): Promise<ApiResponse<StudentUser>> {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify({ idToken }),
  });
  const body = await parseJsonResponse<{ user: StudentUser; token: string }>(res);
  if (!res.ok || body.error || !body.data) {
    return { data: null, error: body.error ?? 'Could not complete Google sign-in.' };
  }
  inMemoryToken = body.data.token;
  saveDisplayUser(body.data.user);
  return { data: body.data.user, error: null };
}

async function ensureSessionFromAuth(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (window.localStorage.getItem(SIGNED_OUT_KEY) === '1') return false;
  if (demoBootstrapPromise) return demoBootstrapPromise;

  demoBootstrapPromise = (async () => {
    try {
      // Wait for Firebase Auth IndexedDB hydration before checking currentUser.
      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady().catch(() => undefined);
      }

      // If user is already signed in via Firebase Google Auth (e.g. after a page reload
      // when third-party iframe cookies are restricted), restore their Google backend session.
      if (auth.currentUser) {
        try {
          const idToken = await auth.currentUser.getIdToken();
          const googleRes = await exchangeGoogleIdToken(idToken);
          if (googleRes.data) {
            return true;
          }
        } catch {
          // Fall through to demo bootstrap if token exchange failed
        }
      }

      // Restore session only for an already-authenticated user (Google Firebase or explicit Demo).
      const storedUser = getCurrentUser();
      if (storedUser?.email === DEFAULT_DISPLAY_USER.email) {
        const res = await fetch('/api/auth/demo', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
        });
        if (!res.ok) return false;
        const body = await parseJsonResponse<{ user: StudentUser; token: string }>(res);
        if (body.data?.token) {
          inMemoryToken = body.data.token;
          saveDisplayUser(body.data.user);
          return true;
        }
      }
      return false;
    } catch {
      return false;
    } finally {
      demoBootstrapPromise = null;
    }
  })();

  return demoBootstrapPromise;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<ApiResponse<T>> {
  const buildHeaders = () => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (inMemoryToken) {
      headers.Authorization = `Bearer ${inMemoryToken}`;
    }
    return headers;
  };

  try {
    let response = await fetch(path, {
      ...init,
      credentials: 'include',
      headers: buildHeaders(),
    });

    if (
      response.status === 401 &&
      typeof window !== 'undefined' &&
      window.localStorage.getItem(SIGNED_OUT_KEY) !== '1'
    ) {
      const ok = await ensureSessionFromAuth();
      if (ok) {
        response = await fetch(path, {
          ...init,
          credentials: 'include',
          headers: buildHeaders(),
        });
      }
    }

    if (response.status === 401) {
      notifyAuthExpired();
    }

    const json = await parseJsonResponse<T>(response);
    if (!response.ok && !json.error) {
      return { data: null, error: `Request failed with status ${response.status}.` };
    }
    return json;
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Network error connecting to backend API.',
    };
  }
}

export async function verifyBackendSession(): Promise<ApiResponse<StudentUser>> {
  return apiFetch<StudentUser>('/api/auth/me');
}

// --- Auth API ---

export async function loginStudent(
  email: string,
  password: string,
): Promise<ApiResponse<StudentUser>> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ email, password }),
    });
    const body = await parseJsonResponse<{ user: StudentUser; token: string }>(res);
    if (!res.ok || body.error || !body.data) {
      return { data: null, error: body.error ?? 'Could not sign in.' };
    }
    inMemoryToken = body.data.token;
    saveDisplayUser(body.data.user);
    return { data: body.data.user, error: null };
  } catch (err) {
    return { data: null, error: err instanceof Error ? err.message : 'Could not sign in.' };
  }
}

export async function signupStudent(
  name: string,
  email: string,
  hostel?: string,
  password?: string,
): Promise<ApiResponse<StudentUser>> {
  try {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ name, email, hostel, password }),
    });
    const body = await parseJsonResponse<{ user: StudentUser; token: string }>(res);
    if (!res.ok || body.error || !body.data) {
      return { data: null, error: body.error ?? 'Could not create account.' };
    }
    inMemoryToken = body.data.token;
    saveDisplayUser(body.data.user);
    return { data: body.data.user, error: null };
  } catch (err) {
    return { data: null, error: err instanceof Error ? err.message : 'Could not create account.' };
  }
}

export async function loginWithGoogle(): Promise<ApiResponse<StudentUser>> {
  try {
    const credential = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await credential.user.getIdToken();
    return await exchangeGoogleIdToken(idToken);
  } catch (err) {
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { data: null, error: 'Google sign-in window was closed before completing login.' };
    }
    if (code === 'auth/popup-blocked') {
      return {
        data: null,
        error: 'Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.',
      };
    }
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return {
        data: null,
        error: `Google sign-in is not yet authorized for ${host}. Add it to Firebase Auth → Settings → Authorized domains, or sign in with your student email.`,
      };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        data: null,
        error: 'Google sign-in provider is disabled in Firebase Authentication settings.',
      };
    }
    if (code === 'auth/network-request-failed') {
      return {
        data: null,
        error: 'Network error contacting Google authentication. Please check your connection and try again.',
      };
    }
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Could not sign in with Google.',
    };
  }
}

export function logoutStudent(): void {
  inMemoryToken = null;
  saveDisplayUser(null);
  void signOut(auth).catch(() => undefined);
  if (typeof window !== 'undefined') {
    void fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    }).catch(() => undefined);
  }
}

export async function resetDemoData(): Promise<ApiResponse<boolean>> {
  return apiFetch<boolean>('/api/demo/reset', { method: 'POST' });
}

// --- Budget & Expense API ---

export async function getBudget(month: string): Promise<ApiResponse<BudgetWithEnvelopes>> {
  return apiFetch<BudgetWithEnvelopes>(`/api/budget?month=${encodeURIComponent(month)}`);
}

export async function saveBudget(params: {
  month: string;
  allowancePaise: number;
  envelopes: EnvelopeInput[];
}): Promise<ApiResponse<BudgetWithEnvelopes>> {
  return apiFetch<BudgetWithEnvelopes>('/api/budget', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function addExpense(params: {
  envelopeId: string;
  amountPaise: number;
  date: string;
  note?: string;
}): Promise<ApiResponse<ExpenseRecord & { overLimit?: boolean; overagePaise?: number }>> {
  return apiFetch<ExpenseRecord & { overLimit?: boolean; overagePaise?: number }>('/api/expenses', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function listExpenses(filters?: {
  month?: string;
  envelopeId?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  sortBy?: 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';
}): Promise<ApiResponse<ExpenseWithEnvelope[]>> {
  const qs = new URLSearchParams();
  if (filters?.month) qs.set('month', filters.month);
  if (filters?.envelopeId) qs.set('envelopeId', filters.envelopeId);
  if (filters?.dateFrom) qs.set('dateFrom', filters.dateFrom);
  if (filters?.dateTo) qs.set('dateTo', filters.dateTo);
  if (filters?.search) qs.set('search', filters.search);
  if (filters?.sortBy) qs.set('sortBy', filters.sortBy);
  const query = qs.toString();
  return apiFetch<ExpenseWithEnvelope[]>(`/api/expenses${query ? `?${query}` : ''}`);
}

export async function deleteExpense(id: string): Promise<ApiResponse<{ id: string }>> {
  return apiFetch<{ id: string }>(`/api/expenses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function getProgress(month: string): Promise<ApiResponse<BudgetProgressData>> {
  return apiFetch<BudgetProgressData>(`/api/progress?month=${encodeURIComponent(month)}`);
}

export async function getRolloverPreview(
  month: string,
  nextAllowancePaise?: number,
): Promise<ApiResponse<RolloverPreviewData>> {
  const qs = new URLSearchParams({ month });
  if (nextAllowancePaise && Number.isInteger(nextAllowancePaise)) {
    qs.set('nextAllowancePaise', String(nextAllowancePaise));
  }
  return apiFetch<RolloverPreviewData>(`/api/rollover?${qs.toString()}`);
}

export async function suggestSplit(params: {
  allowancePaise: number;
  month: string;
}): Promise<ApiResponse<SuggestedSplitData & { source?: 'api' | 'mock' }>> {
  return apiFetch<SuggestedSplitData & { source?: 'api' | 'mock' }>('/api/ai/suggest-split', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
