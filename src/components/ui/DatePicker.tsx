import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseISODate(iso: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [yStr, mStr, dStr] = iso.split('-');
  const year = Number.parseInt(yStr, 10);
  const month = Number.parseInt(mStr, 10);
  const day = Number.parseInt(dStr, 10);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function parseYearMonth(ym: string): { year: number; month: number } | null {
  if (!/^\d{4}-\d{2}$/.test(ym)) return null;
  const [yStr, mStr] = ym.split('-');
  const year = Number.parseInt(yStr, 10);
  const month = Number.parseInt(mStr, 10);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return null;
  return { year, month };
}

function formatReadableDate(iso: string): string {
  const parsed = parseISODate(iso);
  if (!parsed) return iso;
  return `${String(parsed.day).padStart(2, '0')} ${SHORT_MONTHS[parsed.month - 1]} ${parsed.year}`;
}

function formatReadableMonth(ym: string): string {
  const parsed = parseYearMonth(ym);
  if (!parsed) return ym;
  return `${MONTH_NAMES[parsed.month - 1]} ${parsed.year}`;
}

function computePopoverCoords(
  triggerEl: HTMLElement | null,
  popoverEl: HTMLElement | null,
  fallbackWidth: number,
  fallbackHeight: number,
  align: 'left' | 'right',
): { top: number; left: number } {
  if (typeof window === 'undefined' || !triggerEl) {
    return { top: 80, left: 16 };
  }
  const rect = triggerEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 8;

  const popWidth = Math.min(popoverEl?.offsetWidth || fallbackWidth, vw - margin * 2);
  const popHeight = Math.min(popoverEl?.offsetHeight || fallbackHeight, vh - margin * 2);

  const desiredLeft = align === 'right' ? rect.right - popWidth : rect.left;
  const left = Math.max(margin, Math.min(desiredLeft, vw - popWidth - margin));

  const spaceBelow = vh - rect.bottom - margin;
  const spaceAbove = rect.top - margin;

  let top: number;
  if (spaceBelow >= popHeight || spaceBelow >= spaceAbove) {
    top = Math.min(rect.bottom + 8, vh - popHeight - margin);
  } else {
    top = Math.max(margin, rect.top - popHeight - 8);
  }

  return { top: Math.max(margin, top), left };
}

export interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (nextDate: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  clearable?: boolean;
  defaultMonth?: string;
  compact?: boolean;
  align?: 'left' | 'right';
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Select date',
  ariaLabel,
  clearable = false,
  defaultMonth,
  compact = false,
  align = 'left',
}: DatePickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 80, left: 16 });

  const initialYM = useMemo(() => {
    const parsedVal = parseISODate(value);
    if (parsedVal) return { year: parsedVal.year, month: parsedVal.month };
    if (defaultMonth) {
      const parsedDefault = parseYearMonth(defaultMonth);
      if (parsedDefault) return parsedDefault;
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }, [value, defaultMonth]);

  const [viewYear, setViewYear] = useState(initialYM.year);
  const [viewMonth, setViewMonth] = useState(initialYM.month);
  const [manualInput, setManualInput] = useState(value);
  const [manualError, setManualError] = useState('');

  useEffect(() => {
    setManualInput(value);
    setManualError('');
  }, [value]);

  useEffect(() => {
    if (open) {
      setViewYear(initialYM.year);
      setViewMonth(initialYM.month);
      setManualInput(value);
      setManualError('');
    }
  }, [open, initialYM.year, initialYM.month, value]);

  const updatePosition = useCallback(() => {
    setCoords(computePopoverCoords(containerRef.current, popoverRef.current, 288, 370, align));
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition, viewYear, viewMonth]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayISO = getTodayISO();

  const shiftMonth = (delta: number) => {
    let nextMonth = viewMonth + delta;
    let nextYear = viewYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setViewYear(nextYear);
    setViewMonth(nextMonth);
  };

  const handleManualCommit = () => {
    const trimmed = manualInput.trim();
    if (!trimmed) {
      if (clearable) {
        onChange('');
        setManualError('');
        setOpen(false);
      }
      return;
    }
    const parsed = parseISODate(trimmed);
    if (!parsed) {
      setManualError('Use YYYY-MM-DD (e.g. 2026-12-08)');
      return;
    }
    setManualError('');
    onChange(trimmed);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
    setOpen(false);
  };

  const popoverContent =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Choose date"
            style={{ top: coords.top, left: coords.left }}
            className="fixed z-[9999] w-72 max-w-[calc(100vw-1rem)] max-h-[calc(100vh-1rem)] overflow-y-auto rounded-2xl border border-stone-300 dark:border-red-500/45 bg-[#FFFDF8] dark:bg-[#09090B] p-3.5 shadow-2xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.95)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-1 mb-3">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="p-1.5 rounded-lg border border-zinc-300 dark:border-red-500/35 bg-zinc-200/85 dark:bg-red-950/60 text-zinc-800 dark:text-red-300 hover:bg-zinc-300 dark:hover:bg-red-900/70"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Calendar month"
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="rounded-lg border border-zinc-300 dark:border-red-500/35 bg-zinc-200/85 dark:bg-red-950/60 px-2 py-1 text-xs font-semibold text-zinc-900 dark:text-red-200"
                >
                  {SHORT_MONTHS.map((name, idx) => (
                    <option
                      key={name}
                      value={idx + 1}
                      className="bg-zinc-100 text-zinc-900 dark:bg-black dark:text-red-200"
                    >
                      {name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Calendar year"
                  value={viewYear}
                  min={2000}
                  max={2100}
                  onChange={(e) => {
                    const y = Number.parseInt(e.target.value, 10);
                    if (Number.isFinite(y) && y >= 1900 && y <= 2100) {
                      setViewYear(y);
                    }
                  }}
                  className="w-16 rounded-lg border border-zinc-300 dark:border-red-500/35 bg-zinc-200/85 dark:bg-red-950/60 px-1.5 py-1 text-xs font-mono-num font-semibold text-center text-zinc-900 dark:text-red-200"
                />
              </div>

              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="p-1.5 rounded-lg border border-zinc-300 dark:border-red-500/35 bg-zinc-200/85 dark:bg-red-950/60 text-zinc-800 dark:text-red-300 hover:bg-zinc-300 dark:hover:bg-red-900/70"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Weekday headings */}
            <div className="grid grid-cols-7 gap-1 mb-1 text-center">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="text-[11px] font-semibold text-stone-500 dark:text-zinc-400 py-1"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Day grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <div key={`empty-${idx}`} className="h-8" />;
                }
                const isSelected = cell.iso === value;
                const isToday = cell.iso === todayISO;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      onChange(cell.iso!);
                      setOpen(false);
                    }}
                    aria-label={cell.iso}
                    aria-pressed={isSelected}
                    className={`h-8 rounded-lg text-xs font-mono-num font-semibold transition-colors ${
                      isSelected
                        ? 'bg-zinc-700 text-white dark:bg-red-600 dark:text-white shadow-xs'
                        : isToday
                          ? 'border border-zinc-500 dark:border-red-400 bg-zinc-200/80 dark:bg-red-950/60 text-zinc-900 dark:text-red-200'
                          : 'text-stone-800 dark:text-red-50 hover:bg-zinc-200 dark:hover:bg-red-900/50'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {/* Manual YYYY-MM-DD entry + Quick actions */}
            <div className="mt-3 pt-2.5 border-t border-stone-200 dark:border-zinc-800 space-y-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => {
                    setManualInput(e.target.value);
                    setManualError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleManualCommit();
                    }
                  }}
                  placeholder="YYYY-MM-DD"
                  aria-label="Type date as YYYY-MM-DD"
                  className="flex-1 min-w-0 rounded-lg border border-stone-300 dark:border-zinc-800 bg-white dark:bg-black px-2 py-1 font-mono-num text-xs text-stone-900 dark:text-red-50"
                />
                <button
                  type="button"
                  onClick={handleManualCommit}
                  className="rounded-lg bg-zinc-700 hover:bg-zinc-800 dark:bg-red-600 dark:hover:bg-red-500 text-white px-2.5 py-1 text-xs font-semibold"
                >
                  Set
                </button>
              </div>
              {manualError && (
                <p className="text-[11px] text-red-600 dark:text-red-400">{manualError}</p>
              )}

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onChange(todayISO);
                    setOpen(false);
                  }}
                  className="font-semibold text-zinc-700 dark:text-red-400 hover:underline"
                >
                  Today ({formatReadableDate(todayISO)})
                </button>
                {clearable && value && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('');
                      setOpen(false);
                    }}
                    className="text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-red-100"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => setOpen((prev) => !prev)}
          className={`w-full flex items-center justify-between gap-2 text-left rounded-xl border transition-colors ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2.5 text-sm'
          } ${
            open
              ? 'border-zinc-500 dark:border-red-400 ring-2 ring-zinc-500/20 dark:ring-red-500/25'
              : 'border-zinc-300 dark:border-red-500/45 hover:border-zinc-400 dark:hover:border-red-400/75'
          } bg-zinc-200/85 dark:bg-red-950/55 font-semibold ${
            value ? 'text-zinc-900 dark:text-red-100' : 'text-zinc-600 dark:text-red-300/75'
          } ${clearable && value ? 'pr-7' : ''}`}
        >
          <span className="truncate font-mono-num">
            {value ? formatReadableDate(value) : placeholder}
          </span>
          <Calendar
            className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 text-zinc-700 dark:text-red-400`}
            aria-hidden="true"
          />
        </button>

        {clearable && value && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
              setOpen(false);
            }}
            aria-label="Clear date"
            className="absolute right-7 p-0.5 rounded text-zinc-600 hover:text-zinc-900 dark:text-red-300/80 dark:hover:text-red-100"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {popoverContent}
    </div>
  );
}

export interface MonthPickerProps {
  id?: string;
  value: string;
  onChange: (nextMonth: string) => void;
  ariaLabel?: string;
}

export function MonthPicker({ id, value, onChange, ariaLabel }: MonthPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 80, left: 16 });

  const parsed = useMemo(() => {
    const p = parseYearMonth(value);
    if (p) return p;
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }, [value]);

  const [viewYear, setViewYear] = useState(parsed.year);

  useEffect(() => {
    if (open) setViewYear(parsed.year);
  }, [open, parsed.year]);

  const updatePosition = useCallback(() => {
    setCoords(computePopoverCoords(containerRef.current, popoverRef.current, 256, 260, 'right'));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition, viewYear]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const currentRealYM = getTodayISO().slice(0, 7);

  const monthPopover =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Choose month"
            style={{ top: coords.top, left: coords.left }}
            className="fixed z-[9999] w-64 max-w-[calc(100vw-1rem)] max-h-[calc(100vh-1rem)] overflow-y-auto rounded-2xl border border-stone-300 dark:border-red-500/45 bg-[#FFFDF8] dark:bg-[#09090B] p-3.5 shadow-2xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.95)]"
          >
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={() => setViewYear((y) => y - 1)}
                aria-label="Previous year"
                className="p-1.5 rounded-lg border border-zinc-300 dark:border-red-500/35 bg-zinc-200/85 dark:bg-red-950/60 text-zinc-800 dark:text-red-300 hover:bg-zinc-300 dark:hover:bg-red-900/70"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="font-mono-num text-sm font-bold text-stone-900 dark:text-red-100">
                {viewYear}
              </span>
              <button
                type="button"
                onClick={() => setViewYear((y) => y + 1)}
                aria-label="Next year"
                className="p-1.5 rounded-lg border border-zinc-300 dark:border-red-500/35 bg-zinc-200/85 dark:bg-red-950/60 text-zinc-800 dark:text-red-300 hover:bg-zinc-300 dark:hover:bg-red-900/70"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {SHORT_MONTHS.map((label, idx) => {
                const ym = `${viewYear}-${String(idx + 1).padStart(2, '0')}`;
                const isSelected = ym === value;
                return (
                  <button
                    key={ym}
                    type="button"
                    onClick={() => {
                      onChange(ym);
                      setOpen(false);
                    }}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-zinc-700 text-white dark:bg-red-600 dark:text-white'
                        : 'bg-zinc-200/80 dark:bg-red-950/45 border border-zinc-300 dark:border-red-500/30 text-zinc-900 dark:text-red-200 hover:bg-zinc-300 dark:hover:bg-red-900/65'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 pt-2 border-t border-stone-200 dark:border-zinc-800 flex justify-between items-center text-xs">
              <button
                type="button"
                onClick={() => {
                  onChange(currentRealYM);
                  setOpen(false);
                }}
                className="font-semibold text-zinc-700 dark:text-red-400 hover:underline"
              >
                This Month
              </button>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center justify-between gap-2.5 min-w-44 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
          open
            ? 'border-zinc-500 dark:border-red-400 ring-2 ring-zinc-500/20 dark:ring-red-500/25'
            : 'border-zinc-300 dark:border-red-500/45 hover:border-zinc-400 dark:hover:border-red-400/75'
        } bg-zinc-200/85 dark:bg-red-950/55 text-zinc-900 dark:text-red-200`}
      >
        <span>{formatReadableMonth(value)}</span>
        <Calendar className="w-4 h-4 shrink-0 text-zinc-700 dark:text-red-400" aria-hidden="true" />
      </button>

      {monthPopover}
    </div>
  );
}
