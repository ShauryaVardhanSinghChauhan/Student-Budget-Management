import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Plus,
  Sparkles,
  Trash2,
  Check,
  Info,
  Save,
} from 'lucide-react';
import { EnvelopeStackScene } from '../components/three/LazyScenes';
import { MonthPicker } from '../components/ui/DatePicker';
import { useAppContext } from '../context/AppContext';
import {
  PRESET_CATEGORIES,
  formatMonthLabel,
  getBudget,
  getCategoryColor,
  saveBudget,
  suggestSplit,
} from '../lib/api';
import { formatINR, paiseToInputString, rupeesInputToPaise } from '../lib/money';
import { SuggestedSplitData } from '../types/budget';

interface EditableEnvelope {
  localId: string;
  id?: string;
  category: string;
  limitInput: string;
}

export default function MonthlyPlanPage() {
  const { activeMonth, setActiveMonth, showToast } = useAppContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const paramMonth = searchParams.get('month');
    return paramMonth && /^\d{4}-\d{2}$/.test(paramMonth) ? paramMonth : activeMonth;
  });

  const [allowanceInput, setAllowanceInput] = useState<string>('10000');
  const [envelopes, setEnvelopes] = useState<EditableEnvelope[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // AI Suggestion state
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<SuggestedSplitData | null>(null);

  useEffect(() => {
    setActiveMonth(selectedMonth);
  }, [selectedMonth, setActiveMonth]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setFetchError(null);
      setSaveError(null);
      setSuggestion(null);

      const res = await getBudget(selectedMonth);
      if (cancelled) return;

      if (res.error) {
        setFetchError(res.error);
        setLoading(false);
        return;
      }

      const prefillAllowanceParam = searchParams.get('allowancePaise');
      const prefillPaise = prefillAllowanceParam ? Number.parseInt(prefillAllowanceParam, 10) : null;

      if (res.data) {
        const usePrefill =
          prefillPaise !== null && Number.isInteger(prefillPaise) && prefillPaise > 0;
        setAllowanceInput(
          paiseToInputString(usePrefill ? prefillPaise! : res.data.budget.allowance_paise),
        );
        setEnvelopes(
          res.data.envelopes.map((env) => ({
            localId: env.id,
            id: env.id,
            category: env.category,
            limitInput: paiseToInputString(env.limit_paise),
          })),
        );
      } else {
        setAllowanceInput(
          prefillPaise && Number.isInteger(prefillPaise) && prefillPaise > 0
            ? paiseToInputString(prefillPaise)
            : '10000',
        );
        setEnvelopes([
          { localId: 'seed-1', category: 'Food', limitInput: '3500' },
          { localId: 'seed-2', category: 'Travel', limitInput: '1500' },
          { localId: 'seed-3', category: 'Education', limitInput: '1200' },
        ]);
      }

      // Consume URL prefill params after applying so edits aren't overwritten
      if (searchParams.has('allowancePaise') || searchParams.has('month')) {
        setSearchParams({}, { replace: true });
      }
      setLoading(false);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedMonth]);

  // Live validation & paise math (strictly integer paise!)
  const validation = useMemo(() => {
    const allowancePaise = rupeesInputToPaise(allowanceInput);
    const allowanceInvalid = allowancePaise === null || allowancePaise <= 0;

    const rowErrors: Record<string, string> = {};
    const categoryCount = new Map<string, number>();

    envelopes.forEach((env) => {
      const clean = env.category.trim().toLowerCase();
      if (clean) {
        categoryCount.set(clean, (categoryCount.get(clean) ?? 0) + 1);
      }
    });

    let totalAllocatedPaise = 0;

    envelopes.forEach((env) => {
      const clean = env.category.trim();
      const lower = clean.toLowerCase();
      const amtPaise = rupeesInputToPaise(env.limitInput);

      if (!clean) {
        rowErrors[env.localId] = 'Category name cannot be empty.';
      } else if ((categoryCount.get(lower) ?? 0) > 1) {
        rowErrors[env.localId] = `Duplicate category "${clean}".`;
      } else if (amtPaise === null) {
        rowErrors[env.localId] = 'Enter a valid numeric amount (up to 2 decimals).';
      } else if (amtPaise <= 0) {
        rowErrors[env.localId] = 'Amount must be greater than ₹0.';
      }

      if (amtPaise !== null && amtPaise > 0) {
        totalAllocatedPaise += amtPaise;
      }
    });

    const safeAllowance = allowancePaise !== null && allowancePaise > 0 ? allowancePaise : 0;
    const unallocatedPaise = safeAllowance - totalAllocatedPaise;
    const isOverAllowance = !allowanceInvalid && totalAllocatedPaise > safeAllowance;
    const excessPaise = isOverAllowance ? totalAllocatedPaise - safeAllowance : 0;

    const hasRowErrors = Object.keys(rowErrors).length > 0;
    const canSave = !allowanceInvalid && !hasRowErrors && !isOverAllowance;

    return {
      allowancePaise: safeAllowance,
      allowanceInvalid,
      totalAllocatedPaise,
      unallocatedPaise,
      isOverAllowance,
      excessPaise,
      rowErrors,
      hasRowErrors,
      canSave,
    };
  }, [allowanceInput, envelopes]);

  const handleAddEnvelope = (categoryName: string) => {
    const trimmed = categoryName.trim();
    if (trimmed) {
      const alreadyExists = envelopes.some(
        (e) => e.category.trim().toLowerCase() === trimmed.toLowerCase(),
      );
      if (alreadyExists) {
        showToast(`"${trimmed}" is already in your envelopes.`, 'error');
        return;
      }
    }
    setEnvelopes((prev) => [
      ...prev,
      {
        localId: `env-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category: trimmed,
        limitInput: '500',
      },
    ]);
  };

  const handleUpdateEnvelope = (
    localId: string,
    field: 'category' | 'limitInput',
    value: string,
  ) => {
    setEnvelopes((prev) =>
      prev.map((env) => (env.localId === localId ? { ...env, [field]: value } : env)),
    );
  };

  const handleDeleteEnvelope = (localId: string) => {
    setEnvelopes((prev) => prev.filter((env) => env.localId !== localId));
  };

  const handleGetSuggestion = async () => {
    if (validation.allowanceInvalid) {
      showToast('Enter a valid monthly allowance above ₹0 first.', 'error');
      return;
    }
    setSuggestLoading(true);
    const res = await suggestSplit({
      allowancePaise: validation.allowancePaise,
      month: selectedMonth,
    });
    setSuggestLoading(false);

    if (res.error || !res.data) {
      showToast(res.error ?? 'Could not generate suggestion', 'error');
      return;
    }
    setSuggestion(res.data);
  };

  const handleApplySuggestion = () => {
    if (!suggestion) return;
    setEnvelopes(
      suggestion.envelopes.map((item, idx) => ({
        localId: `ai-${Date.now()}-${idx}`,
        category: item.category,
        limitInput: paiseToInputString(item.limitPaise),
      })),
    );
    setSuggestion(null);
    showToast('Suggested envelope split applied. Click Save Plan to store it.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    if (!validation.canSave) return;

    setSaving(true);
    const parsedEnvelopes = envelopes.map((env) => ({
      id: env.id,
      category: env.category.trim(),
      limitPaise: rupeesInputToPaise(env.limitInput) ?? 0,
    }));

    const res = await saveBudget({
      month: selectedMonth,
      allowancePaise: validation.allowancePaise,
      envelopes: parsedEnvelopes,
    });
    setSaving(false);

    if (res.error || !res.data) {
      setSaveError(res.error ?? 'Failed to save budget.');
      return;
    }

    setEnvelopes(
      res.data.envelopes.map((env) => ({
        localId: env.id,
        id: env.id,
        category: env.category,
        limitInput: paiseToInputString(env.limit_paise),
      })),
    );
    showToast(`Saved ${formatMonthLabel(selectedMonth)} budget plan!`);
  };

  // Items for 3D Envelope Stack
  const stackItems = useMemo(
    () =>
      envelopes.map((env) => {
        const parsed = rupeesInputToPaise(env.limitInput);
        return {
          id: env.localId,
          category: env.category.trim() || 'Unnamed',
          limitPaise: parsed && parsed > 0 ? parsed : 10000,
          color: getCategoryColor(env.category.trim() || 'Custom'),
        };
      }),
    [envelopes],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-red-50">
            Monthly Plan
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Set your monthly allowance and split it into envelopes. Any unallocated money remains for hostel essentials.
          </p>
        </div>

        <div className="w-full sm:w-48">
          <label
            htmlFor="plan-month"
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
          >
            Budget Month
          </label>
          <MonthPicker
            id="plan-month"
            ariaLabel="Budget Month"
            value={selectedMonth}
            onChange={setSelectedMonth}
          />
        </div>
      </div>

      {/* Live Summary Bar */}
      <section
        aria-label="Live allowance summary"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-4 shadow-xs">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">Monthly Allowance</div>
          <div className="font-mono-num text-xl sm:text-2xl font-bold text-zinc-900 dark:text-red-50 mt-1">
            {validation.allowanceInvalid ? '—' : formatINR(validation.allowancePaise)}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-4 shadow-xs">
          <div className="text-xs text-zinc-500 dark:text-zinc-400">Total Allocated</div>
          <div
            className={`font-mono-num text-xl sm:text-2xl font-bold mt-1 ${
              validation.isOverAllowance
                ? 'text-red-600 dark:text-red-400'
                : 'text-zinc-900 dark:text-red-50'
            }`}
          >
            {formatINR(validation.totalAllocatedPaise)}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-300 dark:border-red-500/35 bg-[#F2EBDC] dark:bg-[#120709] p-4 shadow-xs">
          <div className="text-xs text-zinc-700 dark:text-red-300 font-medium">
            Unallocated (for essentials)
          </div>
          <div
            className={`font-mono-num text-xl sm:text-2xl font-bold mt-1 ${
              validation.isOverAllowance
                ? 'text-red-600 dark:text-red-400'
                : 'text-zinc-800 dark:text-red-400'
            }`}
          >
            {validation.allowanceInvalid ? '—' : formatINR(validation.unallocatedPaise)}
          </div>
        </div>
      </section>

      {/* CRITICAL Over-Allowance Rejection Banner (live aria-live) */}
      <div aria-live="assertive" className="space-y-2">
        {validation.isOverAllowance && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 p-4 text-red-800 dark:text-red-200"
          >
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm font-medium leading-snug">
              Budget rejected: your category allocation ({formatINR(validation.totalAllocatedPaise)}) exceeds your monthly allowance ({formatINR(validation.allowancePaise)}) by {formatINR(validation.excessPaise)}.
            </div>
          </div>
        )}

        {saveError && !validation.isOverAllowance && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 p-4 text-sm text-red-800 dark:text-red-200"
          >
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{saveError}</span>
          </div>
        )}
      </div>

      {fetchError ? (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-6 text-sm text-red-700 dark:text-red-300">
          {fetchError}
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-96 rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] animate-pulse" />
          <div className="lg:col-span-5 h-72 rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] animate-pulse" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Column */}
          <form
            onSubmit={handleSave}
            className="lg:col-span-7 rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-5 sm:p-6 space-y-6 shadow-xs"
            noValidate
          >
            {/* Allowance Input + AI Suggest */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E6DEC8] dark:border-zinc-800">
              <div className="flex-1">
                <label
                  htmlFor="monthly-allowance"
                  className="block text-sm font-semibold text-zinc-900 dark:text-red-50 mb-1.5"
                >
                  Monthly Allowance (₹)
                </label>
                <div className="relative">
                  <span
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-sm text-zinc-500 dark:text-red-400"
                    aria-hidden="true"
                  >
                    ₹
                  </span>
                  <input
                    id="monthly-allowance"
                    type="text"
                    inputMode="decimal"
                    value={allowanceInput}
                    onChange={(e) => setAllowanceInput(e.target.value)}
                    placeholder="10000"
                    className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-[#FFFDF8] dark:bg-black pl-8 pr-3.5 py-2.5 font-mono-num text-base font-semibold text-zinc-900 dark:text-red-50"
                  />
                </div>
                {validation.allowanceInvalid && (
                  <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                    Enter a valid allowance greater than ₹0 (numbers only, up to 2 decimal places).
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleGetSuggestion}
                disabled={suggestLoading || validation.allowanceInvalid}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 dark:border-red-500/45 bg-zinc-200/85 dark:bg-red-950/55 hover:bg-zinc-300/90 dark:hover:bg-red-900/70 text-zinc-900 dark:text-red-200 px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{suggestLoading ? 'Thinking...' : 'Get AI suggestion'}</span>
              </button>
            </div>

            {/* AI Suggestion Preview Panel */}
            {suggestion && (
              <div className="rounded-xl border border-zinc-300 dark:border-red-500/35 bg-zinc-100/90 dark:bg-black p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-zinc-700 dark:text-red-400" aria-hidden="true" />
                    <span className="text-sm font-semibold text-zinc-900 dark:text-red-50">
                      {suggestion.label}
                    </span>
                    {suggestion.isMock && (
                      <span className="text-xs font-medium text-zinc-700 dark:text-red-200 bg-zinc-200 dark:bg-red-950/60 border border-zinc-300 dark:border-red-500/35 rounded px-2 py-0.5">
                        Mock AI (demo)
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono-num text-zinc-700 dark:text-red-300">
                    Essentials left: {formatINR(suggestion.essentialsBufferPaise)}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {suggestion.envelopes.map((item) => (
                    <div
                      key={item.category}
                      className="flex items-center justify-between gap-2 rounded-lg bg-zinc-200/80 dark:bg-red-950/55 border border-zinc-300 dark:border-red-500/40 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-zinc-900 dark:text-red-100 truncate">
                          {item.category}
                        </div>
                        <div className="text-zinc-600 dark:text-red-200/75 truncate">
                          {item.rationale}
                        </div>
                      </div>
                      <span className="font-mono-num font-semibold text-zinc-800 dark:text-red-300 shrink-0">
                        {formatINR(item.limitPaise)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleApplySuggestion}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-700 hover:bg-zinc-800 dark:bg-red-600 dark:hover:bg-red-500 text-white px-3.5 py-1.5 text-xs font-semibold transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Apply</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSuggestion(null)}
                    className="px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-red-200"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* Preset Category Chips */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Quick-add preset categories
              </div>
              <div className="flex flex-wrap gap-2">
                {PRESET_CATEGORIES.map((cat) => {
                  const exists = envelopes.some(
                    (e) => e.category.trim().toLowerCase() === cat.toLowerCase(),
                  );
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleAddEnvelope(cat)}
                      disabled={exists}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                        exists
                          ? 'border-zinc-200 dark:border-red-500/20 bg-zinc-100/70 dark:bg-red-950/20 text-zinc-400 dark:text-red-400/45 cursor-not-allowed'
                          : 'border-zinc-300 dark:border-red-500/45 bg-zinc-200/85 dark:bg-red-950/55 text-zinc-900 dark:text-red-200 hover:bg-zinc-700 hover:border-zinc-800 hover:text-white dark:hover:bg-red-600 dark:hover:border-red-400 dark:hover:text-white'
                      }`}
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>{cat}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleAddEnvelope('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-800 dark:border-red-400 bg-zinc-700 hover:bg-zinc-800 dark:bg-gradient-to-r dark:from-red-600 dark:to-rose-600 dark:hover:from-red-500 dark:hover:to-rose-500 text-white text-xs font-semibold shadow-xs transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Custom Category</span>
                </button>
              </div>
            </div>

            {/* Envelopes List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-red-50">
                  Spending Envelopes ({envelopes.length})
                </h2>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Exact allowance match is allowed
                </span>
              </div>

              {envelopes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-800 p-6 text-center space-y-2">
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    No envelopes yet. Pick a category above or add a custom one.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {envelopes.map((env, index) => {
                    const rowError = validation.rowErrors[env.localId];
                    const dotColor = getCategoryColor(env.category.trim() || 'Custom');
                    return (
                      <div
                        key={env.localId}
                        className={`rounded-xl border p-3 transition-colors ${
                          rowError
                            ? 'border-red-300 dark:border-red-800 bg-red-50/40 dark:bg-red-950/20'
                            : 'border-zinc-300 dark:border-red-500/35 bg-zinc-200/65 dark:bg-red-950/35'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span
                              className="w-3 h-3 rounded-sm shrink-0"
                              style={{ backgroundColor: dotColor }}
                              aria-hidden="true"
                            />
                            <div className="flex-1 min-w-0">
                              <label htmlFor={`cat-${env.localId}`} className="sr-only">
                                Category name for envelope {index + 1}
                              </label>
                              <input
                                id={`cat-${env.localId}`}
                                type="text"
                                value={env.category}
                                onChange={(e) =>
                                  handleUpdateEnvelope(env.localId, 'category', e.target.value)
                                }
                                placeholder="Category name (e.g. Laundry)"
                                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-800 bg-[#FFFDF8] dark:bg-black px-3 py-2 text-sm text-zinc-900 dark:text-red-50"
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-2 sm:w-48">
                            <div className="relative flex-1">
                              <span
                                className="absolute left-3 top-1/2 -translate-y-1/2 font-mono-num text-xs text-zinc-500 dark:text-red-400"
                                aria-hidden="true"
                              >
                                ₹
                              </span>
                              <label htmlFor={`amt-${env.localId}`} className="sr-only">
                                Limit in rupees for {env.category || `envelope ${index + 1}`}
                              </label>
                              <input
                                id={`amt-${env.localId}`}
                                type="text"
                                inputMode="decimal"
                                value={env.limitInput}
                                onChange={(e) =>
                                  handleUpdateEnvelope(env.localId, 'limitInput', e.target.value)
                                }
                                placeholder="0"
                                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-800 bg-[#FFFDF8] dark:bg-black pl-7 pr-3 py-2 font-mono-num text-sm text-zinc-900 dark:text-red-50"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteEnvelope(env.localId)}
                              aria-label={`Delete ${env.category || 'envelope'}`}
                              className="p-2 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors shrink-0"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        {rowError && (
                          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                            {rowError}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Save Button */}
            <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E6DEC8] dark:border-zinc-800">
              <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0 text-zinc-600 dark:text-red-400" aria-hidden="true" />
                <span>
                  {validation.isOverAllowance
                    ? 'Reduce envelope amounts or raise allowance to save.'
                    : 'All rupee amounts are stored accurately in integer paise.'}
                </span>
              </p>
              <button
                type="submit"
                disabled={!validation.canSave || saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-700 hover:bg-zinc-800 dark:bg-gradient-to-r dark:from-red-600 dark:to-rose-600 dark:hover:from-red-500 dark:hover:to-rose-500 text-white px-5 py-2.5 text-sm font-semibold shadow-sm transition-all disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Save Monthly Plan'}</span>
              </button>
            </div>
          </form>

          {/* 3D + 2D Visual Column */}
          <div className="lg:col-span-5 space-y-4">
            <EnvelopeStackScene
              envelopes={stackItems}
              allowancePaise={validation.allowancePaise}
              isRejected={validation.isOverAllowance}
            />

            {/* Paired 2D proportion breakdown for full accessibility without 3D */}
            <div className="rounded-2xl border border-[#E6DEC8] dark:border-zinc-800 bg-[#FFFDF8] dark:bg-[#09090B] p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-red-100">
                <span>Envelope Breakdown</span>
                <span className="font-mono-num text-zinc-700 dark:text-red-400">
                  {validation.allowancePaise > 0
                    ? `${Math.round((validation.totalAllocatedPaise * 100) / validation.allowancePaise)}% allocated`
                    : '0%'}
                </span>
              </div>
              <div className="space-y-2">
                {stackItems.map((item) => {
                  const pct =
                    validation.allowancePaise > 0
                      ? Math.min(100, Math.round((item.limitPaise * 100) / validation.allowancePaise))
                      : 0;
                  return (
                    <div key={item.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-700 dark:text-zinc-300 truncate pr-2">
                          {item.category}
                        </span>
                        <span className="font-mono-num text-zinc-900 dark:text-red-50 shrink-0">
                          {formatINR(item.limitPaise)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-900 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: validation.isOverAllowance ? '#dc2626' : item.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
