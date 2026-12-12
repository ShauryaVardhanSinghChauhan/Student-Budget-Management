import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Info, Sparkles } from 'lucide-react';
import { RolloverFlowScene } from '../components/three/LazyScenes';
import { MonthPicker } from '../components/ui/DatePicker';
import { useAppContext } from '../context/AppContext';
import { formatMonthLabel, getRolloverPreview } from '../lib/api';
import { formatINR, paiseToInputString, rupeesInputToPaise } from '../lib/money';
import { RolloverPreviewData } from '../types/budget';

export default function NextMonthPage() {
  const { activeMonth, setActiveMonth } = useAppContext();
  const navigate = useNavigate();

  // Default to activeMonth's rollover into next month (and user can also check 2026-11 -> 2026-12)
  const [sourceMonth, setSourceMonth] = useState(activeMonth);
  const [preview, setPreview] = useState<RolloverPreviewData | null>(null);
  const [nextAllowanceInput, setNextAllowanceInput] = useState('10000');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    setActiveMonth(sourceMonth);
  }, [sourceMonth, setActiveMonth]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setFetchError(null);
      const res = await getRolloverPreview(sourceMonth);
      if (cancelled) return;
      if (res.error) {
        setFetchError(res.error);
        setPreview(null);
      } else if (res.data) {
        setPreview(res.data);
        setNextAllowanceInput(paiseToInputString(res.data.nextMonthAllowancePaise));
      }
      setLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [sourceMonth, reloadNonce]);

  // Integer paise rollover math
  const rolloverCalc = useMemo(() => {
    const prevRemainingPaise = preview?.previousRemainingPaise ?? 0;
    const parsedNextAllowance = rupeesInputToPaise(nextAllowanceInput);
    const isValidAllowance = parsedNextAllowance !== null && parsedNextAllowance > 0;
    const safeNextAllowancePaise = isValidAllowance ? parsedNextAllowance! : 0;
    const totalPlannedPaise = prevRemainingPaise + safeNextAllowancePaise;
    return {
      prevRemainingPaise,
      isValidAllowance,
      nextAllowancePaise: safeNextAllowancePaise,
      totalPlannedPaise,
    };
  }, [preview, nextAllowanceInput]);

  const handleUseAsNextMonthPlan = () => {
    if (!preview || !rolloverCalc.isValidAllowance) return;
    navigate(
      `/monthly-plan?month=${encodeURIComponent(preview.nextMonth)}&allowancePaise=${rolloverCalc.totalPlannedPaise}`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-900 dark:text-red-50">
            Next Month Rollover
          </h1>
          <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1">
            See how your unspent money from one month adds onto next month&apos;s allowance.
          </p>
        </div>

        <div>
          <label
            htmlFor="rollover-source-month"
            className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1"
          >
            Rollover from month
          </label>
          <MonthPicker
            id="rollover-source-month"
            ariaLabel="Rollover from month"
            value={sourceMonth}
            onChange={setSourceMonth}
          />
        </div>
      </div>

      {/* Preview Note */}
      <div className="rounded-xl border border-zinc-300 dark:border-red-500/30 bg-[#F2EBDC] dark:bg-[#09090B] px-4 py-3 flex items-center gap-2.5 text-sm text-stone-800 dark:text-red-100">
        <Info className="w-4 h-4 text-zinc-700 dark:text-red-400 shrink-0" aria-hidden="true" />
        <span>This is a preview only. Nothing changes until you save.</span>
      </div>

      {fetchError ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm text-red-700 dark:text-red-200"
        >
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      ) : loading || !preview ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 h-72 rounded-2xl bg-[#FFFDF8] dark:bg-[#09090B] border border-[#E6DEC8] dark:border-zinc-800 animate-pulse" />
          <div className="lg:col-span-6 h-72 rounded-2xl bg-[#FFFDF8] dark:bg-[#09090B] border border-[#E6DEC8] dark:border-zinc-800 animate-pulse" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Rollover Calculator */}
          <div className="lg:col-span-6 rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-zinc-700 dark:text-red-400">
                {formatMonthLabel(preview.currentMonth)} → {formatMonthLabel(preview.nextMonth)}
              </div>
              <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-red-50">
                Rollover Calculation
              </h2>
            </div>

            <div className="space-y-4">
              {/* Previous Month Remaining */}
              <div className="rounded-xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FAF5E9]/80 dark:bg-black p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-stone-600 dark:text-zinc-400">
                    Previous month remaining ({formatMonthLabel(preview.currentMonth)})
                  </div>
                  <div className="text-xs text-stone-500 dark:text-zinc-500 mt-0.5">
                    Unspent money carried over
                  </div>
                </div>
                <div className="font-mono-num text-xl font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                  {formatINR(rolloverCalc.prevRemainingPaise)}
                </div>
              </div>

              {/* Next Month Allowance Input */}
              <div className="rounded-xl border border-[#E6DEC8] dark:border-zinc-800 p-4 space-y-2">
                <label
                  htmlFor="next-allowance"
                  className="block text-sm font-medium text-stone-800 dark:text-red-100"
                >
                  Next month allowance for {formatMonthLabel(preview.nextMonth)} (₹)
                </label>
                <div className="relative">
                  <span
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-sm text-stone-500 dark:text-red-400"
                    aria-hidden="true"
                  >
                    ₹
                  </span>
                  <input
                    id="next-allowance"
                    type="text"
                    inputMode="decimal"
                    value={nextAllowanceInput}
                    onChange={(e) => setNextAllowanceInput(e.target.value)}
                    placeholder="10000"
                    className="w-full rounded-xl border border-stone-300 dark:border-zinc-800 bg-white dark:bg-black pl-8 pr-3.5 py-2.5 font-mono-num text-base font-semibold text-stone-900 dark:text-red-50"
                  />
                </div>
                {!rolloverCalc.isValidAllowance && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    Enter a valid allowance greater than ₹0.
                  </p>
                )}
              </div>

              {/* Total Planned Funds Equation */}
              <div className="rounded-xl border border-zinc-300 dark:border-red-500/35 bg-zinc-200/75 dark:bg-red-950/45 p-4 space-y-2">
                <div className="text-xs font-semibold text-zinc-800 dark:text-red-300">
                  Total planned funds
                </div>
                <div className="font-mono-num text-2xl sm:text-3xl font-bold text-stone-900 dark:text-red-50">
                  {rolloverCalc.isValidAllowance
                    ? formatINR(rolloverCalc.totalPlannedPaise)
                    : '—'}
                </div>
                <div className="font-mono-num text-xs text-stone-700 dark:text-red-200/80">
                  {formatINR(rolloverCalc.prevRemainingPaise)} +{' '}
                  {rolloverCalc.isValidAllowance
                    ? formatINR(rolloverCalc.nextAllowancePaise)
                    : '₹0'}{' '}
                  ={' '}
                  <strong>
                    {rolloverCalc.isValidAllowance
                      ? formatINR(rolloverCalc.totalPlannedPaise)
                      : '—'}
                  </strong>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleUseAsNextMonthPlan}
              disabled={!rolloverCalc.isValidAllowance}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-700 hover:bg-zinc-800 dark:bg-gradient-to-r dark:from-red-600 dark:to-rose-600 dark:hover:from-red-500 dark:hover:to-rose-500 text-white py-2.5 px-5 text-sm font-semibold shadow-sm transition-all disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Use as next month&apos;s plan</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* 3D Coin Flow */}
          <div className="lg:col-span-6 space-y-4">
            <RolloverFlowScene
              previousRemainingPaise={rolloverCalc.prevRemainingPaise}
              nextAllowancePaise={rolloverCalc.nextAllowancePaise}
              totalPlannedPaise={rolloverCalc.totalPlannedPaise}
            />

            <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-4 text-xs text-stone-600 dark:text-zinc-400 leading-relaxed">
              Tip: Want to test the classic <strong className="font-mono-num text-zinc-800 dark:text-red-300">₹1,500 + ₹10,000 = ₹11,500</strong> example?
              Switch &ldquo;Rollover from month&rdquo; above to <strong className="text-stone-900 dark:text-red-100">November 2026</strong>.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
