import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, PlusCircle, Search, Trash2, ArrowUpDown } from 'lucide-react';
import { WalletVaultScene } from '../components/three/LazyScenes';
import { DatePicker, MonthPicker, getTodayISO } from '../components/ui/DatePicker';
import { useAppContext } from '../context/AppContext';
import {
  addExpense,
  deleteExpense,
  formatMonthLabel,
  getCategoryColor,
  getProgress,
  listExpenses,
} from '../lib/api';
import { formatINR, rupeesInputToPaise } from '../lib/money';
import { BudgetProgressData, ExpenseWithEnvelope } from '../types/budget';

const expenseSchema = z.object({
  envelopeId: z.string().min(1, 'Please pick an envelope'),
  amountInput: z
    .string()
    .trim()
    .refine((val) => {
      const p = rupeesInputToPaise(val);
      return p !== null && p > 0;
    }, 'Enter a valid amount greater than ₹0'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a valid date')
    .refine((d) => !Number.isNaN(Date.parse(d)), 'Invalid date'),
  note: z.string().max(120, 'Note must be 120 characters or fewer').optional(),
});

type ExpenseFormValues = z.infer<typeof expenseSchema>;

export default function LogSpendingPage() {
  const { activeMonth, setActiveMonth, showToast } = useAppContext();
  const [selectedMonth, setSelectedMonth] = useState(activeMonth);
  const [progress, setProgress] = useState<BudgetProgressData | null>(null);
  const [expenses, setExpenses] = useState<ExpenseWithEnvelope[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Filters
  const [filterEnvelope, setFilterEnvelope] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'>(
    'date-desc',
  );

  // Non-blocking over-budget confirmation state
  const [pendingConfirm, setPendingConfirm] = useState<{
    values: ExpenseFormValues;
    amountPaise: number;
    category: string;
    overagePaise: number;
  } | null>(null);

  const getDefaultDateForMonth = (month: string) => {
    const today = getTodayISO();
    return today.startsWith(month) ? today : `${month}-01`;
  };

  useEffect(() => {
    setActiveMonth(selectedMonth);
  }, [selectedMonth, setActiveMonth]);

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      envelopeId: '',
      amountInput: '',
      date: getDefaultDateForMonth(selectedMonth),
      note: '',
    },
  });

  useEffect(() => {
    const currentDate = form.getValues('date');
    if (!currentDate || !currentDate.startsWith(selectedMonth)) {
      form.setValue('date', getDefaultDateForMonth(selectedMonth), { shouldValidate: true });
    }
  }, [selectedMonth, form]);

  const loadData = async () => {
    setLoading(true);
    setFetchError(null);
    const [progRes, expRes] = await Promise.all([
      getProgress(selectedMonth),
      listExpenses({
        month: selectedMonth,
        envelopeId: filterEnvelope,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        search,
        sortBy,
      }),
    ]);
    if (progRes.error || expRes.error) {
      setFetchError(progRes.error ?? expRes.error ?? 'Failed to load spending data.');
    }
    if (progRes.data) {
      setProgress(progRes.data);
      const currentEnvId = form.getValues('envelopeId');
      if (
        progRes.data.envelopes.length > 0 &&
        !progRes.data.envelopes.some((e) => e.envelopeId === currentEnvId)
      ) {
        form.setValue('envelopeId', progRes.data.envelopes[0].envelopeId);
      }
    }
    if (expRes.data) setExpenses(expRes.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, [selectedMonth, filterEnvelope, dateFrom, dateTo, search, sortBy]);

  const watchedEnvelopeId = form.watch('envelopeId');
  const selectedEnvelopeProgress = useMemo(
    () => progress?.envelopes.find((e) => e.envelopeId === watchedEnvelopeId) ?? null,
    [progress, watchedEnvelopeId],
  );

  const commitExpense = async (values: ExpenseFormValues, amountPaise: number) => {
    const res = await addExpense({
      envelopeId: values.envelopeId,
      amountPaise,
      date: values.date,
      note: values.note,
    });
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }
    setPendingConfirm(null);
    form.reset({
      envelopeId: values.envelopeId,
      amountInput: '',
      date: values.date,
      note: '',
    });
    await loadData();
    showToast(`Logged ${formatINR(amountPaise)} expense.`);
  };

  const onSubmit = async (values: ExpenseFormValues) => {
    const amountPaise = rupeesInputToPaise(values.amountInput);
    if (!amountPaise || amountPaise <= 0) return;

    const env = progress?.envelopes.find((e) => e.envelopeId === values.envelopeId);
    if (env && env.spentPaise + amountPaise > env.limitPaise) {
      const overagePaise = env.spentPaise + amountPaise - env.limitPaise;
      setPendingConfirm({
        values,
        amountPaise,
        category: env.category,
        overagePaise,
      });
      return;
    }

    await commitExpense(values, amountPaise);
  };

  const handleDeleteExpense = async (id: string) => {
    const res = await deleteExpense(id);
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }
    await loadData();
    showToast('Expense removed and envelope balance updated.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-900 dark:text-red-50">
            Log Spending
          </h1>
          <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1">
            Record expenses for {formatMonthLabel(selectedMonth)} and see each envelope&apos;s remaining balance update right away.
          </p>
        </div>
        <div>
          <label htmlFor="log-month" className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
            Month
          </label>
          <MonthPicker
            id="log-month"
            ariaLabel="Select month"
            value={selectedMonth}
            onChange={(nextMonth) => {
              setSelectedMonth(nextMonth);
              setFilterEnvelope('all');
              setDateFrom('');
              setDateTo('');
              setPendingConfirm(null);
            }}
          />
        </div>
      </div>

      {fetchError ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm text-red-700 dark:text-red-200"
        >
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      ) : !loading && (!progress?.hasBudget || progress.envelopes.length === 0) ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-red-500/35 bg-[#FFFDF8] dark:bg-[#09090B] p-8 text-center space-y-3">
          <p className="text-base font-semibold text-stone-900 dark:text-red-50">
            No envelopes set up for {formatMonthLabel(selectedMonth)}
          </p>
          <p className="text-sm text-stone-600 dark:text-zinc-400 max-w-md mx-auto">
            Create your monthly allowance and at least one spending envelope first so you have somewhere to log expenses.
          </p>
          <Link
            to="/monthly-plan"
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-700 hover:bg-zinc-800 dark:bg-red-600 dark:hover:bg-red-500 text-white px-4 py-2 text-sm font-semibold transition-colors"
          >
            Go to Monthly Plan
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Expense Form + 3D Wallet Vault */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 sm:p-6 space-y-4 shadow-xs">
              <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-red-50">
                Add an Expense
              </h2>

              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="exp-envelope"
                    className="block text-sm font-medium text-stone-700 dark:text-zinc-300 mb-1.5"
                  >
                    Envelope
                  </label>
                  <select
                    id="exp-envelope"
                    {...form.register('envelopeId')}
                    onChange={(e) => {
                      form.setValue('envelopeId', e.target.value);
                      setPendingConfirm(null);
                    }}
                    className="w-full rounded-xl border border-zinc-300 dark:border-red-500/45 bg-zinc-200/85 dark:bg-red-950/55 px-3 py-2.5 text-sm font-semibold text-zinc-900 dark:text-red-200"
                  >
                    {progress?.envelopes.map((env) => (
                      <option
                        key={env.envelopeId}
                        value={env.envelopeId}
                        className="bg-zinc-100 text-zinc-900 dark:bg-black dark:text-red-200"
                      >
                        {env.category} ({formatINR(env.remainingPaise)} left)
                      </option>
                    ))}
                  </select>
                  {form.formState.errors.envelopeId && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {form.formState.errors.envelopeId.message}
                    </p>
                  )}

                  {selectedEnvelopeProgress && (
                    <div className="mt-2 flex items-center justify-between text-xs text-stone-600 dark:text-zinc-400">
                      <span>
                        Spent: <strong className="font-mono-num text-stone-900 dark:text-red-50">{formatINR(selectedEnvelopeProgress.spentPaise)}</strong> of{' '}
                        <span className="font-mono-num">{formatINR(selectedEnvelopeProgress.limitPaise)}</span>
                      </span>
                      <span
                        className={`font-mono-num font-semibold ${
                          selectedEnvelopeProgress.remainingPaise < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-zinc-700 dark:text-red-400'
                        }`}
                      >
                        {formatINR(selectedEnvelopeProgress.remainingPaise)} remaining
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="exp-amount"
                      className="block text-sm font-medium text-stone-700 dark:text-zinc-300 mb-1.5"
                    >
                      Amount (₹)
                    </label>
                    <div className="relative">
                      <span
                        className="absolute left-3 top-1/2 -translate-y-1/2 font-mono-num text-sm text-stone-500 dark:text-red-400"
                        aria-hidden="true"
                      >
                        ₹
                      </span>
                      <input
                        id="exp-amount"
                        type="text"
                        inputMode="decimal"
                        {...form.register('amountInput')}
                        onChange={(e) => {
                          form.setValue('amountInput', e.target.value, { shouldValidate: false });
                          setPendingConfirm(null);
                        }}
                        placeholder="150"
                        className="w-full rounded-xl border border-stone-300 dark:border-zinc-800 bg-white dark:bg-black pl-7 pr-3 py-2.5 font-mono-num text-sm text-stone-900 dark:text-red-50"
                      />
                    </div>
                    {form.formState.errors.amountInput && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {form.formState.errors.amountInput.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="exp-date"
                      className="block text-sm font-medium text-stone-700 dark:text-zinc-300 mb-1.5"
                    >
                      Date
                    </label>
                    <Controller
                      control={form.control}
                      name="date"
                      render={({ field }) => (
                        <DatePicker
                          id="exp-date"
                          ariaLabel="Expense date"
                          value={field.value}
                          defaultMonth={selectedMonth}
                          onChange={(nextDate) => {
                            field.onChange(nextDate);
                            setPendingConfirm(null);
                          }}
                        />
                      )}
                    />
                    {form.formState.errors.date && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {form.formState.errors.date.message}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="exp-note"
                    className="block text-sm font-medium text-stone-700 dark:text-zinc-300 mb-1.5"
                  >
                    Note (optional)
                  </label>
                  <input
                    id="exp-note"
                    type="text"
                    {...form.register('note')}
                    placeholder="e.g. Hostel canteen dinner"
                    className="w-full rounded-xl border border-stone-300 dark:border-zinc-800 bg-white dark:bg-black px-3 py-2.5 text-sm text-stone-900 dark:text-red-50"
                  />
                  {form.formState.errors.note && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {form.formState.errors.note.message}
                    </p>
                  )}
                </div>

                {/* Non-blocking Over-Budget Warning */}
                {pendingConfirm && (
                  <div
                    role="alert"
                    className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/50 p-3.5 space-y-3"
                  >
                    <div className="flex items-start gap-2.5 text-sm text-amber-900 dark:text-amber-200">
                      <AlertTriangle
                        className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        This will put <strong>{pendingConfirm.category}</strong>{' '}
                        <strong className="font-mono-num">{formatINR(pendingConfirm.overagePaise)}</strong> over budget.
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void commitExpense(pendingConfirm.values, pendingConfirm.amountPaise)
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
                      >
                        Confirm &amp; Log Anyway
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingConfirm(null)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-300 hover:bg-amber-100 dark:hover:bg-amber-900/40"
                      >
                        Edit Amount
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={form.formState.isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-700 hover:bg-zinc-800 dark:bg-gradient-to-r dark:from-red-600 dark:to-rose-600 dark:hover:from-red-500 dark:hover:to-rose-500 text-white py-2.5 px-4 text-sm font-semibold shadow-sm transition-all disabled:opacity-50"
                >
                  <PlusCircle className="w-4 h-4" aria-hidden="true" />
                  <span>{form.formState.isSubmitting ? 'Saving...' : 'Log Expense'}</span>
                </button>
              </form>
            </div>

            <WalletVaultScene
              spentCount={expenses.length}
              totalSpentPaise={progress?.totalSpentPaise ?? 0}
            />
          </div>

          {/* Expense History Table */}
          <div className="lg:col-span-7 rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] shadow-xs">
            <div className="p-4 sm:p-5 border-b border-[#E6DEC8] dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-red-50">
                  Expense History
                </h2>
                <span className="font-mono-num text-xs text-zinc-700 dark:text-red-400 font-medium">
                  {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-stone-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <label htmlFor="filter-search" className="sr-only">
                    Search notes
                  </label>
                  <input
                    id="filter-search"
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search note..."
                    className="w-full rounded-xl border border-stone-300 dark:border-zinc-800 bg-white dark:bg-black pl-8 pr-3 py-1.5 text-xs text-stone-900 dark:text-red-50"
                  />
                </div>

                <div>
                  <label htmlFor="filter-env" className="sr-only">
                    Filter by envelope
                  </label>
                  <select
                    id="filter-env"
                    value={filterEnvelope}
                    onChange={(e) => setFilterEnvelope(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 dark:border-red-500/45 bg-zinc-200/85 dark:bg-red-950/55 px-2.5 py-1.5 text-xs font-semibold text-zinc-900 dark:text-red-200"
                  >
                    <option value="all" className="bg-zinc-100 text-zinc-900 dark:bg-black dark:text-red-200">
                      All envelopes
                    </option>
                    {progress?.envelopes.map((env) => (
                      <option
                        key={env.envelopeId}
                        value={env.envelopeId}
                        className="bg-zinc-100 text-zinc-900 dark:bg-black dark:text-red-200"
                      >
                        {env.category}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <ArrowUpDown className="w-3.5 h-3.5 text-zinc-700 dark:text-red-400 shrink-0" aria-hidden="true" />
                  <label htmlFor="sort-expenses" className="sr-only">
                    Sort expenses
                  </label>
                  <select
                    id="sort-expenses"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc',
                      )
                    }
                    className="w-full rounded-xl border border-zinc-300 dark:border-red-500/45 bg-zinc-200/85 dark:bg-red-950/55 px-2.5 py-1.5 text-xs font-semibold text-zinc-900 dark:text-red-200"
                  >
                    <option value="date-desc" className="bg-zinc-100 text-zinc-900 dark:bg-black dark:text-red-200">Newest first</option>
                    <option value="date-asc" className="bg-zinc-100 text-zinc-900 dark:bg-black dark:text-red-200">Oldest first</option>
                    <option value="amount-desc" className="bg-zinc-100 text-zinc-900 dark:bg-black dark:text-red-200">Highest amount</option>
                    <option value="amount-asc" className="bg-zinc-100 text-zinc-900 dark:bg-black dark:text-red-200">Lowest amount</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="w-36">
                    <label htmlFor="filter-date-from" className="sr-only">
                      From date
                    </label>
                    <DatePicker
                      id="filter-date-from"
                      ariaLabel="Filter from date"
                      placeholder="From date"
                      value={dateFrom}
                      defaultMonth={selectedMonth}
                      clearable
                      compact
                      onChange={setDateFrom}
                    />
                  </div>
                  <span className="text-xs text-stone-500 dark:text-zinc-500">to</span>
                  <div className="w-36">
                    <label htmlFor="filter-date-to" className="sr-only">
                      To date
                    </label>
                    <DatePicker
                      id="filter-date-to"
                      ariaLabel="Filter to date"
                      placeholder="To date"
                      value={dateTo}
                      defaultMonth={selectedMonth}
                      clearable
                      compact
                      align="right"
                      onChange={setDateTo}
                    />
                  </div>
                </div>

                {(dateFrom || dateTo || search || filterEnvelope !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterEnvelope('all');
                      setDateFrom('');
                      setDateTo('');
                      setSearch('');
                    }}
                    className="text-xs text-zinc-700 dark:text-red-400 hover:underline font-medium"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="p-5 space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-10 rounded-lg bg-zinc-200/70 dark:bg-zinc-900 animate-pulse" />
                ))}
              </div>
            ) : expenses.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-medium text-stone-700 dark:text-red-100">
                  No expenses match your filters
                </p>
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  Use the form on the left to log a canteen meal, bus ticket, or book purchase.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E6DEC8] dark:border-zinc-800 text-xs text-stone-500 dark:text-zinc-400 bg-[#F4EDE0] dark:bg-black">
                      <th className="py-2.5 px-4 font-medium">Date</th>
                      <th className="py-2.5 px-4 font-medium">Envelope</th>
                      <th className="py-2.5 px-4 font-medium">Note</th>
                      <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                      <th className="py-2.5 px-3 font-medium text-right">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7D6] dark:divide-zinc-900">
                    {expenses.map((exp) => (
                      <tr
                        key={exp.id}
                        className="hover:bg-[#F7F1E4] dark:hover:bg-zinc-950 transition-colors"
                      >
                        <td className="py-2.5 px-4 font-mono-num text-xs text-stone-600 dark:text-zinc-400 whitespace-nowrap">
                          {exp.date}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium text-stone-900 dark:text-red-50 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-sm shrink-0"
                              style={{ backgroundColor: getCategoryColor(exp.category) }}
                              aria-hidden="true"
                            />
                            {exp.category}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-stone-600 dark:text-zinc-300 max-w-48 truncate">
                          {exp.note || '—'}
                        </td>
                        <td className="py-2.5 px-4 font-mono-num text-sm font-semibold text-stone-900 dark:text-red-200 text-right whitespace-nowrap">
                          {formatINR(exp.amount_paise)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteExpense(exp.id)}
                            aria-label={`Delete ${exp.category} expense of ${formatINR(exp.amount_paise)}`}
                            className="p-1.5 rounded text-stone-400 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
