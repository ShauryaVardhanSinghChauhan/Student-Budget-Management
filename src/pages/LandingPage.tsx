import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RotateCcw, ShieldCheck, Layers, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';
import { HeroPiggyScene } from '../components/three/LazyScenes';
import { useAppContext } from '../context/AppContext';
import { formatMonthLabel, getProgress, resetDemoData } from '../lib/api';
import { formatINR } from '../lib/money';
import { BudgetProgressData } from '../types/budget';

export default function LandingPage() {
  const { activeMonth, showToast } = useAppContext();
  const [progress, setProgress] = useState<BudgetProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadSnapshot = async () => {
    setLoading(true);
    setFetchError(null);
    const res = await getProgress(activeMonth);
    if (res.error) {
      setFetchError(res.error);
      setProgress(null);
    } else if (res.data) {
      setProgress(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadSnapshot();
  }, [activeMonth]);

  const handleResetDemo = async () => {
    const res = await resetDemoData();
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }
    await loadSnapshot();
    showToast('Sample hostel budget data has been restored.');
  };

  return (
    <div className="space-y-10">
      {/* Hero Split with subtle architectural backdrop */}
      <section className="relative rounded-3xl border border-[#E6DEC8] dark:border-red-500/25 bg-[#FFFDF8] dark:bg-[#09090B] p-6 sm:p-8 lg:p-10 shadow-sm dark:shadow-[0_20px_50px_rgba(0,0,0,0.65)] overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-zinc-200/60 dark:bg-red-500/10 blur-3xl"
        />
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-6 space-y-5"
          >
            <p className="text-xs font-semibold tracking-wide uppercase text-zinc-600 dark:text-red-400">
              Student Budget Manager · Built for hostel &amp; campus life
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-stone-900 dark:text-red-50 leading-tight [text-wrap:balance]">
              Split your monthly allowance{' '}
              <span className="italic font-semibold text-zinc-700 dark:text-red-400">
                before it disappears
              </span>
            </h1>
            <p className="text-base text-stone-600 dark:text-zinc-300 leading-relaxed max-w-xl">
              Put your allowance into simple spending envelopes like Food, Travel, and Books.
              Know right away what you can spend freely and how much stays safe for hostel essentials.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/monthly-plan"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-700 hover:bg-zinc-800 dark:bg-gradient-to-r dark:from-red-600 dark:to-rose-600 dark:hover:from-red-500 dark:hover:to-rose-500 text-white text-sm font-semibold shadow-sm transition-all whitespace-nowrap"
              >
                <span>Set Monthly Plan</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/log-spending"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-zinc-300 dark:border-red-500/45 bg-zinc-200/85 dark:bg-red-950/60 hover:bg-zinc-300/90 dark:hover:bg-red-900/70 text-zinc-900 dark:text-red-200 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Log Spending
              </Link>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium text-stone-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-red-300 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset demo data
              </button>
            </div>
          </motion.div>

          <div className="lg:col-span-6">
            <HeroPiggyScene />
          </div>
        </div>
      </section>

      {/* Current Month Snapshot Row */}
      <section aria-labelledby="snapshot-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="snapshot-heading" className="font-display text-lg font-semibold text-stone-900 dark:text-red-50">
            {formatMonthLabel(activeMonth)} at a glance
          </h2>
          <Link
            to="/budget-progress"
            className="text-sm font-semibold text-zinc-700 dark:text-red-400 hover:underline whitespace-nowrap"
          >
            View full progress
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] animate-pulse"
              />
            ))}
          </div>
        ) : fetchError ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm text-red-700 dark:text-red-200"
          >
            <span>{fetchError}</span>
            <button
              type="button"
              onClick={() => void loadSnapshot()}
              className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        ) : progress && progress.hasBudget ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-4 shadow-xs">
              <div className="text-xs text-stone-500 dark:text-zinc-400">Monthly Allowance</div>
              <div className="font-mono-num text-xl sm:text-2xl font-bold text-stone-900 dark:text-red-50 mt-1">
                {formatINR(progress.totalAllowancePaise)}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-4 shadow-xs">
              <div className="text-xs text-stone-500 dark:text-zinc-400">Spent So Far</div>
              <div className="font-mono-num text-xl sm:text-2xl font-bold text-stone-900 dark:text-red-50 mt-1">
                {formatINR(progress.totalSpentPaise)}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-4 shadow-xs">
              <div className="text-xs text-stone-500 dark:text-zinc-400">Remaining Balance</div>
              <div
                className={`font-mono-num text-xl sm:text-2xl font-bold mt-1 ${
                  progress.remainingBalancePaise < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {formatINR(progress.remainingBalancePaise)}
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-300 dark:border-red-500/35 bg-[#F2EBDC] dark:bg-[#120709] p-4 shadow-xs">
              <div className="text-xs text-zinc-700 dark:text-red-300 font-medium">Kept for Essentials</div>
              <div className="font-mono-num text-xl sm:text-2xl font-bold text-zinc-900 dark:text-red-400 mt-1">
                {formatINR(progress.availableForEssentialsPaise)}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-stone-300 dark:border-red-500/35 bg-[#FFFDF8] dark:bg-[#09090B] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-stone-900 dark:text-red-50">
                No budget set for {formatMonthLabel(activeMonth)} yet
              </p>
              <p className="text-xs text-stone-500 dark:text-zinc-400 mt-1">
                Create your first envelope split in less than a minute.
              </p>
            </div>
            <Link
              to="/monthly-plan"
              className="px-4 py-2 rounded-xl bg-zinc-700 hover:bg-zinc-800 dark:bg-red-600 dark:hover:bg-red-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Create Plan
            </Link>
          </div>
        )}
      </section>

      {/* Plain-English How It Works */}
      <section aria-labelledby="guide-heading" className="space-y-4">
        <h2 id="guide-heading" className="font-display text-lg font-semibold text-stone-900 dark:text-red-50">
          How envelope budgeting works
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 space-y-2.5 shadow-xs">
            <div className="w-9 h-9 rounded-xl bg-zinc-200/85 dark:bg-red-950/65 text-zinc-800 dark:text-red-400 flex items-center justify-center">
              <Layers className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-red-50">
              1. Divide your allowance
            </h3>
            <p className="text-sm text-stone-600 dark:text-zinc-400 leading-relaxed">
              Give each category a monthly limit. Whatever you leave unallocated stays untouched for hostel essentials.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 space-y-2.5 shadow-xs">
            <div className="w-9 h-9 rounded-xl bg-zinc-200/85 dark:bg-red-950/65 text-zinc-800 dark:text-red-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-red-50">
              2. Log everyday expenses
            </h3>
            <p className="text-sm text-stone-600 dark:text-zinc-400 leading-relaxed">
              Record canteen snacks, metro rides, or printouts in seconds. You will get a gentle heads-up before crossing an envelope limit.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 space-y-2.5 shadow-xs">
            <div className="w-9 h-9 rounded-xl bg-zinc-200/85 dark:bg-red-950/65 text-zinc-800 dark:text-red-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-red-50">
              3. Carry leftover money forward
            </h3>
            <p className="text-sm text-stone-600 dark:text-zinc-400 leading-relaxed">
              Preview how unspent rupees from this month boost next month&apos;s funds before you lock in your next plan.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
