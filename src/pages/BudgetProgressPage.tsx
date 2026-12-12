import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { ProgressGaugeScene } from '../components/three/LazyScenes';
import { MonthPicker } from '../components/ui/DatePicker';
import { useAppContext } from '../context/AppContext';
import { formatMonthLabel, getProgress } from '../lib/api';
import { formatINR } from '../lib/money';
import { BudgetProgressData } from '../types/budget';

export default function BudgetProgressPage() {
  const { activeMonth, setActiveMonth } = useAppContext();
  const [selectedMonth, setSelectedMonth] = useState(activeMonth);
  const [progress, setProgress] = useState<BudgetProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    setActiveMonth(selectedMonth);
  }, [selectedMonth, setActiveMonth]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setFetchError(null);
      const res = await getProgress(selectedMonth);
      if (cancelled) return;
      if (res.error) {
        setFetchError(res.error);
        setProgress(null);
      } else if (res.data) {
        setProgress(res.data);
      }
      setLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedMonth, reloadNonce]);

  const allocationChartData =
    progress?.envelopes.map((e) => ({
      name: e.category,
      valuePaise: e.limitPaise,
      color: e.color,
    })) ?? [];

  const comparisonChartData =
    progress?.envelopes.map((e) => ({
      category: e.category,
      Limit: e.limitPaise / 100,
      Spent: e.spentPaise / 100,
      limitPaise: e.limitPaise,
      spentPaise: e.spentPaise,
    })) ?? [];

  const dailyChartData =
    progress?.dailySpending.map((d) => ({
      label: d.label,
      Daily: d.amountPaise / 100,
      Cumulative: d.cumulativePaise / 100,
      amountPaise: d.amountPaise,
      cumulativePaise: d.cumulativePaise,
    })) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-900 dark:text-red-50">
            Budget Progress
          </h1>
          <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1">
            See how much of your {formatMonthLabel(selectedMonth)} allowance is used and what stays safe for essentials.
          </p>
        </div>

        <div>
          <label
            htmlFor="prog-month"
            className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1"
          >
            Month
          </label>
          <MonthPicker
            id="prog-month"
            ariaLabel="Select month"
            value={selectedMonth}
            onChange={setSelectedMonth}
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-[#FFFDF8] dark:bg-[#09090B] border border-[#E6DEC8] dark:border-zinc-800 animate-pulse" />
            ))}
          </div>
          <div className="h-72 rounded-2xl bg-[#FFFDF8] dark:bg-[#09090B] border border-[#E6DEC8] dark:border-zinc-800 animate-pulse" />
        </div>
      ) : fetchError ? (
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
      ) : !progress || !progress.hasBudget ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-red-500/35 bg-[#FFFDF8] dark:bg-[#09090B] p-8 text-center space-y-3">
          <p className="text-base font-semibold text-stone-900 dark:text-red-50">
            No budget found for {formatMonthLabel(selectedMonth)}
          </p>
          <p className="text-sm text-stone-600 dark:text-zinc-400 max-w-md mx-auto">
            Set up your monthly allowance and spending envelopes to unlock progress bars, alerts, and spending charts.
          </p>
          <Link
            to="/monthly-plan"
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-700 hover:bg-zinc-800 dark:bg-red-600 dark:hover:bg-red-500 text-white px-4 py-2 text-sm font-semibold transition-colors"
          >
            <span>Set Monthly Plan</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          {/* 4 Summary Cards */}
          <section aria-label="Budget totals" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-4 shadow-xs">
              <div className="text-xs text-stone-500 dark:text-zinc-400">Total Allowance</div>
              <div className="font-mono-num text-xl sm:text-2xl font-bold text-stone-900 dark:text-red-50 mt-1">
                {formatINR(progress.totalAllowancePaise)}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-4 shadow-xs">
              <div className="text-xs text-stone-500 dark:text-zinc-400">Total Spent</div>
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
              <div className="text-xs text-zinc-700 dark:text-red-300 font-medium">Available for Essentials</div>
              <div className="font-mono-num text-xl sm:text-2xl font-bold text-zinc-900 dark:text-red-400 mt-1">
                {formatINR(progress.availableForEssentialsPaise)}
              </div>
            </div>
          </section>

          {/* 3D Gauge + Alerts Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5">
              <ProgressGaugeScene
                spentPaise={progress.totalSpentPaise}
                allowancePaise={progress.totalAllowancePaise}
              />
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-red-50">
                  Envelope Alerts
                </h2>
                <Link
                  to="/log-spending"
                  className="text-xs font-semibold text-zinc-700 dark:text-red-400 hover:underline"
                >
                  Log expense
                </Link>
              </div>

              {progress.alerts.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 flex items-center gap-3 text-sm text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>All envelopes are comfortably under 70% used. Nice pacing!</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {progress.alerts.map((alert) => (
                    <div
                      key={alert.id}
                      className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-sm ${
                        alert.severity === 'danger'
                          ? 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200'
                          : 'border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {alert.severity === 'danger' ? (
                          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                        )}
                        <span className="font-medium">{alert.message}</span>
                      </div>
                      <span className="text-xs font-semibold shrink-0">
                        {alert.severity === 'danger' ? 'Over limit' : 'Watch closely'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick 2D summary of overall pacing */}
              <div className="pt-2 border-t border-[#E6DEC8] dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 dark:text-zinc-400">
                <span>
                  Allocated to envelopes:{' '}
                  <strong className="font-mono-num text-stone-900 dark:text-red-100">
                    {formatINR(progress.totalAllocatedPaise)}
                  </strong>
                </span>
                <span>
                  Overall used:{' '}
                  <strong className="font-mono-num text-zinc-800 dark:text-red-400">
                    {progress.totalAllowancePaise > 0
                      ? Math.round((progress.totalSpentPaise * 100) / progress.totalAllowancePaise)
                      : 0}
                    %
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Per-Envelope Progress Bars */}
          <section
            aria-labelledby="env-bars-heading"
            className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 sm:p-6 space-y-4 shadow-xs"
          >
            <h2 id="env-bars-heading" className="font-display text-lg font-semibold text-stone-900 dark:text-red-50">
              Per-Envelope Progress
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {progress.envelopes.map((env) => {
                const barWidth = Math.min(100, Math.max(0, env.percentUsed));
                const barClass =
                  env.status === 'over'
                    ? 'bg-red-600 dark:bg-red-500'
                    : env.status === 'warning'
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : 'bg-emerald-600 dark:bg-emerald-500';
                const statusLabel =
                  env.status === 'over'
                    ? 'Over budget'
                    : env.status === 'warning'
                      ? 'Near limit'
                      : 'On track';
                const statusTextClass =
                  env.status === 'over'
                    ? 'text-red-600 dark:text-red-400'
                    : env.status === 'warning'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400';

                return (
                  <div
                    key={env.envelopeId}
                    className="rounded-xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FAF5E9]/70 dark:bg-black p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: env.color }}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-sm text-stone-900 dark:text-red-50 truncate">
                          {env.category}
                        </span>
                      </div>
                      <span className={`text-xs font-semibold ${statusTextClass} whitespace-nowrap`}>
                        {statusLabel} · {env.percentUsed}%
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-valuenow={env.percentUsed}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${env.category} budget usage`}
                      className="h-2.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-900 overflow-hidden"
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-stone-600 dark:text-zinc-400 font-mono-num">
                      <span>Spent {formatINR(env.spentPaise)}</span>
                      <span>Limit {formatINR(env.limitPaise)}</span>
                      <span className={env.remainingPaise < 0 ? 'text-red-600 dark:text-red-400 font-semibold' : ''}>
                        {env.remainingPaise < 0
                          ? `${formatINR(Math.abs(env.remainingPaise))} over`
                          : `${formatINR(env.remainingPaise)} left`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3 Recharts 2D Charts */}
          <section aria-label="Spending charts" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Donut Chart: Allocation */}
            <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 space-y-3 shadow-xs">
              <h2 className="font-display text-base font-semibold text-stone-900 dark:text-red-50">
                Envelope Allocation Split
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={allocationChartData}
                      dataKey="valuePaise"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={2}
                    >
                      {allocationChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) => formatINR(Number(val ?? 0))}
                      contentStyle={{
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Bar Chart: Spent vs Limit */}
            <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 space-y-3 shadow-xs">
              <h2 className="font-display text-base font-semibold text-stone-900 dark:text-red-50">
                Spent vs Limit by Envelope
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.3} />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v}`} />
                    <Tooltip
                      formatter={(_v: unknown, name: unknown, props: { payload?: { limitPaise?: number; spentPaise?: number } }) => {
                        const key = String(name);
                        const paise =
                          key === 'Limit'
                            ? props?.payload?.limitPaise ?? 0
                            : props?.payload?.spentPaise ?? 0;
                        return [formatINR(paise), key];
                      }}
                      contentStyle={{ borderRadius: '0.75rem', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Limit" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Spent" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Line Chart: Daily Spending */}
            <div className="lg:col-span-2 rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 space-y-3 shadow-xs">
              <h2 className="font-display text-base font-semibold text-stone-900 dark:text-red-50">
                Daily Spending Trend
              </h2>
              {dailyChartData.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-zinc-400 py-8 text-center">
                  No expenses logged yet for {formatMonthLabel(selectedMonth)}.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dailyChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.3} />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v}`} />
                      <Tooltip
                        formatter={(_v: unknown, name: unknown, props: { payload?: { amountPaise?: number; cumulativePaise?: number } }) => {
                          const key = String(name);
                          const paise =
                            key === 'Daily'
                              ? props?.payload?.amountPaise ?? 0
                              : props?.payload?.cumulativePaise ?? 0;
                          return [formatINR(paise), key === 'Daily' ? 'Spent that day' : 'Total so far'];
                        }}
                        contentStyle={{ borderRadius: '0.75rem', fontSize: '12px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Line
                        type="monotone"
                        dataKey="Daily"
                        stroke="#d4af37"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="Cumulative"
                        stroke="#2563eb"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
