export interface BudgetRecord {
  id: string;
  user_id: string;
  month: string; // YYYY-MM
  allowance_paise: number;
}

export interface EnvelopeRecord {
  id: string;
  budget_id: string;
  category: string;
  limit_paise: number;
}

export interface ExpenseRecord {
  id: string;
  envelope_id: string;
  amount_paise: number;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface RolloverPreviewRecord {
  budget_id: string;
  amount_paise: number;
}

export interface StudentUser {
  id: string;
  name: string;
  email: string;
  hostel?: string;
}

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
}

export interface BudgetWithEnvelopes {
  budget: BudgetRecord;
  envelopes: EnvelopeRecord[];
}

export interface EnvelopeInput {
  id?: string;
  category: string;
  limitPaise: number;
}

export interface ExpenseWithEnvelope extends ExpenseRecord {
  category: string;
  month: string;
}

export type EnvelopeStatus = 'under' | 'warning' | 'over';

export interface EnvelopeProgress {
  envelopeId: string;
  category: string;
  limitPaise: number;
  spentPaise: number;
  remainingPaise: number;
  percentUsed: number; // integer 0..999
  status: EnvelopeStatus;
  color: string;
}

export interface DailySpendingPoint {
  date: string;
  label: string;
  amountPaise: number;
  cumulativePaise: number;
}

export interface BudgetAlert {
  id: string;
  envelopeId: string;
  category: string;
  percentUsed: number;
  severity: 'warning' | 'danger';
  message: string;
}

export interface BudgetProgressData {
  month: string;
  hasBudget: boolean;
  totalAllowancePaise: number;
  totalAllocatedPaise: number;
  totalSpentPaise: number;
  remainingBalancePaise: number;
  availableForEssentialsPaise: number;
  envelopes: EnvelopeProgress[];
  dailySpending: DailySpendingPoint[];
  alerts: BudgetAlert[];
}

export interface RolloverPreviewData {
  currentMonth: string;
  nextMonth: string;
  previousRemainingPaise: number;
  nextMonthAllowancePaise: number;
  totalPlannedPaise: number;
  hasNextMonthBudget: boolean;
}

export interface SuggestedEnvelope {
  category: string;
  limitPaise: number;
  rationale: string;
}

export interface SuggestedSplitData {
  isMock: boolean;
  label: string;
  allowancePaise: number;
  totalSuggestedPaise: number;
  essentialsBufferPaise: number;
  envelopes: SuggestedEnvelope[];
}
