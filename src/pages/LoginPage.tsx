import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserCheck, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { loginStudent, loginWithGoogle, signupStudent } from '../lib/api';

const loginSchema = z.object({
  email: z.string().email('Enter a valid student email address'),
  password: z.string().min(4, 'Password must be at least 4 characters'),
});

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid student email address'),
  hostel: z.string().optional(),
  password: z.string().min(4, 'Password must be at least 4 characters'),
});

type LoginValues = z.infer<typeof loginSchema>;
type SignupValues = z.infer<typeof signupSchema>;

function GoogleLogoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [serverError, setServerError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { setUser, showToast } = useAppContext();
  const navigate = useNavigate();

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'aarav.hostel@university.edu', password: '' },
  });

  const signupForm = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', hostel: '', password: '' },
  });

  const onLoginSubmit = async (values: LoginValues) => {
    setServerError(null);
    const res = await loginStudent(values.email, values.password);
    if (res.error || !res.data) {
      setServerError(res.error ?? 'Could not sign in');
      return;
    }
    setUser(res.data);
    showToast(`Welcome back, ${res.data.name}!`);
    navigate('/monthly-plan');
  };

  const onSignupSubmit = async (values: SignupValues) => {
    setServerError(null);
    const res = await signupStudent(values.name, values.email, values.hostel, values.password);
    if (res.error || !res.data) {
      setServerError(res.error ?? 'Could not create account');
      return;
    }
    setUser(res.data);
    showToast(`Account ready for ${res.data.name}!`);
    navigate('/monthly-plan');
  };

  const handleGoogleLogin = async () => {
    setServerError(null);
    setGoogleLoading(true);
    const res = await loginWithGoogle();
    setGoogleLoading(false);
    if (res.error || !res.data) {
      setServerError(res.error ?? 'Could not sign in with Google');
      return;
    }
    setUser(res.data);
    showToast(`Signed in with Google as ${res.data.email}`);
    navigate('/monthly-plan');
  };

  const handleDemoLogin = async () => {
    setServerError(null);
    const res = await loginStudent('aarav.hostel@university.edu', 'demo1234');
    if (res.data) {
      setUser(res.data);
      showToast('Signed in as Demo Hostel Student.');
      navigate('/monthly-plan');
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-black flex items-center px-4 sm:px-8 lg:px-14 py-8 sm:py-10 pb-12">
      {/* Full-bleed background illustration */}
      <img
        src="/assets/aistudio/Golden_Piggy_Bank_Finance_Workspace_96130784.png"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-right-bottom md:object-center"
      />

      {/* Directional contrast scrim: secures 4.5:1 legibility on left while keeping golden piggy bank & rupee coins clear on right */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B1120]/85 via-[#0F172A]/55 to-[#0B1120]/20 dark:from-black/92 dark:via-black/68 dark:to-black/22"
      />

      <div className="relative z-10 w-full max-w-md space-y-5 lg:ml-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wide text-zinc-200 dark:text-red-300">
            Student Budget Vault · Monthly Allowance Planner
          </p>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white dark:text-red-50 text-balance">
            {mode === 'login' ? 'Student Sign In' : 'Create Student Account'}
          </h1>
          <p className="text-sm text-zinc-200/90 dark:text-zinc-300">
            {mode === 'login'
              ? 'Sign in instantly with Google or your student email to manage monthly envelopes.'
              : 'Set up your profile to keep your monthly envelopes organized.'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-xl bg-[#EFE8D8]/95 dark:bg-black/90 backdrop-blur-md border border-zinc-300 dark:border-red-500/35">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setServerError(null);
            }}
            className={`py-2 text-sm font-semibold rounded-lg transition-all ${
              mode === 'login'
                ? 'bg-zinc-700 text-white dark:bg-gradient-to-r dark:from-red-600 dark:to-rose-600 dark:text-white shadow-sm'
                : 'bg-zinc-200/85 text-zinc-800 hover:bg-zinc-300 dark:bg-red-950/60 dark:text-red-200 dark:hover:bg-red-900/70'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setServerError(null);
            }}
            className={`py-2 text-sm font-semibold rounded-lg transition-all ${
              mode === 'signup'
                ? 'bg-zinc-700 text-white dark:bg-gradient-to-r dark:from-red-600 dark:to-rose-600 dark:text-white shadow-sm'
                : 'bg-zinc-200/85 text-zinc-800 hover:bg-zinc-300 dark:bg-red-950/60 dark:text-red-200 dark:hover:bg-red-900/70'
            }`}
          >
            Sign Up
          </button>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] dark:border-red-500/35 bg-[#FFFDF8]/95 dark:bg-[#09090B]/92 backdrop-blur-md shadow-xl dark:shadow-[0_18px_48px_rgba(0,0,0,0.85)] p-6 space-y-5">
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
            >
              {serverError}
            </div>
          )}

          {/* Primary Google OAuth Button */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-zinc-300 dark:border-red-500/50 bg-zinc-200/90 dark:bg-red-950/65 hover:bg-zinc-300/90 dark:hover:bg-red-900/75 py-2.5 px-4 text-sm font-semibold text-zinc-900 dark:text-red-200 shadow-xs transition-all disabled:opacity-50"
            >
              <GoogleLogoIcon />
              <span>{googleLoading ? 'Connecting Google account...' : 'Continue with Google'}</span>
            </button>
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-stone-500 dark:text-zinc-400">
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-700 dark:text-red-400 shrink-0" aria-hidden="true" />
              <span>Directly signs into your personal budget vault using your Gmail ID</span>
            </p>
          </div>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-stone-200 dark:border-zinc-800" />
            <span className="mx-3 shrink text-xs font-medium text-stone-400 dark:text-zinc-500">
              or use student email
            </span>
            <div className="flex-grow border-t border-stone-200 dark:border-zinc-800" />
          </div>

          {mode === 'login' ? (
            <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Student Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  {...loginForm.register('email')}
                  placeholder="you@university.edu"
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-[#FFFDF8] dark:bg-black px-3.5 py-2.5 text-sm text-zinc-900 dark:text-red-50"
                />
                {loginForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {loginForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  {...loginForm.register('password')}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-[#FFFDF8] dark:bg-black px-3.5 py-2.5 text-sm text-zinc-900 dark:text-red-50"
                />
                {loginForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {loginForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loginForm.formState.isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-700 hover:bg-zinc-800 dark:bg-gradient-to-r dark:from-red-600 dark:to-rose-600 dark:hover:from-red-500 dark:hover:to-rose-500 text-white py-2.5 px-4 text-sm font-semibold shadow-sm transition-all disabled:opacity-50"
              >
                <span>{loginForm.formState.isSubmitting ? 'Signing in...' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <form onSubmit={signupForm.handleSubmit(onSignupSubmit)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="signup-name" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Full Name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  {...signupForm.register('name')}
                  placeholder="e.g. Priya Verma"
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-[#FFFDF8] dark:bg-black px-3.5 py-2.5 text-sm text-zinc-900 dark:text-red-50"
                />
                {signupForm.formState.errors.name && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {signupForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="signup-email" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Student Email
                </label>
                <input
                  id="signup-email"
                  type="email"
                  {...signupForm.register('email')}
                  placeholder="priya@university.edu"
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-[#FFFDF8] dark:bg-black px-3.5 py-2.5 text-sm text-zinc-900 dark:text-red-50"
                />
                {signupForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {signupForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="signup-hostel" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Hostel / Residence (optional)
                </label>
                <input
                  id="signup-hostel"
                  type="text"
                  {...signupForm.register('hostel')}
                  placeholder="e.g. Hostel Block B"
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-[#FFFDF8] dark:bg-black px-3.5 py-2.5 text-sm text-zinc-900 dark:text-red-50"
                />
              </div>

              <div>
                <label htmlFor="signup-password" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Password
                </label>
                <input
                  id="signup-password"
                  type="password"
                  {...signupForm.register('password')}
                  placeholder="Create password"
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-[#FFFDF8] dark:bg-black px-3.5 py-2.5 text-sm text-zinc-900 dark:text-red-50"
                />
                {signupForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {signupForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={signupForm.formState.isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-700 hover:bg-zinc-800 dark:bg-gradient-to-r dark:from-red-600 dark:to-rose-600 dark:hover:from-red-500 dark:hover:to-rose-500 text-white py-2.5 px-4 text-sm font-semibold shadow-sm transition-all disabled:opacity-50"
              >
                <span>{signupForm.formState.isSubmitting ? 'Creating account...' : 'Create Account'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-stone-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={handleDemoLogin}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 dark:border-red-500/50 bg-zinc-200/90 dark:bg-red-950/65 hover:bg-zinc-300/90 dark:hover:bg-red-900/75 py-2.5 px-4 text-sm font-semibold text-zinc-900 dark:text-red-200 transition-colors"
            >
              <UserCheck className="w-4 h-4 text-zinc-700 dark:text-red-400" aria-hidden="true" />
              <span>Continue as Demo Hostel Student</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
