import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  BudgetAlert,
  BudgetProgressData,
  BudgetRecord,
  BudgetWithEnvelopes,
  DailySpendingPoint,
  EnvelopeInput,
  EnvelopeProgress,
  EnvelopeRecord,
  ExpenseRecord,
  ExpenseWithEnvelope,
  RolloverPreviewData,
  RolloverPreviewRecord,
} from '../src/types/budget.ts';
import { formatINR } from '../src/lib/money.ts';
import { hashPassword, verifyPassword, type AuthUser } from './auth.ts';

export class StoreError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface StoredUser {
  id: string;
  name: string;
  email: string;
  hostel?: string;
  passwordHash: string;
}

interface PersistedDatabase {
  users: StoredUser[];
  budgets: BudgetRecord[];
  envelopes: EnvelopeRecord[];
  expenses: ExpenseRecord[];
  rollover_previews: RolloverPreviewRecord[];
}

export const DEMO_USER_ID = '11111111-1111-4111-8111-111111111111';

function getCategoryColor(category: string): string {
  const map: Record<string, string> = {
    Food: '#2563eb',
    Travel: '#d4af37',
    Shopping: '#0ea5e9',
    Education: '#4f46e5',
    Entertainment: '#f59e0b',
    'Emergency Savings': '#16a34a',
  };
  if (map[category]) return map[category];
  const palette = ['#1d4ed8', '#ca8a04', '#0284c7', '#7c3aed', '#d97706', '#059669'];
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = (hash * 31 + category.charCodeAt(i)) | 0;
  }
  return palette[Math.abs(hash) % palette.length];
}

function getNextMonthString(month: string): string {
  const [yStr, mStr] = month.split('-');
  const y = Number.parseInt(yStr, 10);
  const m = Number.parseInt(mStr, 10);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return '2027-01';
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}

function buildSeedDatabase(): PersistedDatabase {
  const demoPasswordHash = hashPassword('student123');

  const users: StoredUser[] = [
    {
      id: DEMO_USER_ID,
      name: 'Aarav Sharma',
      email: 'aarav.hostel@university.edu',
      hostel: 'Hostel Block C',
      passwordHash: demoPasswordHash,
    },
  ];

  const budgetDecId = '22222222-2222-4222-8222-222222222222';
  const budgetNovId = '33333333-3333-4333-8333-333333333333';

  const budgets: BudgetRecord[] = [
    {
      id: budgetNovId,
      user_id: DEMO_USER_ID,
      month: '2026-11',
      allowance_paise: 1000000, // ₹10,000
    },
    {
      id: budgetDecId,
      user_id: DEMO_USER_ID,
      month: '2026-12',
      allowance_paise: 1000000, // ₹10,000
    },
  ];

  const envelopes: EnvelopeRecord[] = [
    // November 2026 (₹8,500 spent -> ₹1,500 remaining)
    { id: '44444444-4444-4444-8444-444444444301', budget_id: budgetNovId, category: 'Food', limit_paise: 500000 },
    { id: '44444444-4444-4444-8444-444444444302', budget_id: budgetNovId, category: 'Education', limit_paise: 350000 },

    // December 2026 (exact seed.sql spec: Food 3000, Travel 1500, Shopping 1500, Education 2000, Entertainment 1000, Emergency Savings 1000)
    { id: '44444444-4444-4444-8444-444444444401', budget_id: budgetDecId, category: 'Food', limit_paise: 300000 },
    { id: '44444444-4444-4444-8444-444444444402', budget_id: budgetDecId, category: 'Travel', limit_paise: 150000 },
    { id: '44444444-4444-4444-8444-444444444403', budget_id: budgetDecId, category: 'Shopping', limit_paise: 150000 },
    { id: '44444444-4444-4444-8444-444444444404', budget_id: budgetDecId, category: 'Education', limit_paise: 200000 },
    { id: '44444444-4444-4444-8444-444444444405', budget_id: budgetDecId, category: 'Entertainment', limit_paise: 100000 },
    { id: '44444444-4444-4444-8444-444444444406', budget_id: budgetDecId, category: 'Emergency Savings', limit_paise: 100000 },
  ];

  const expenses: ExpenseRecord[] = [
    // November 2026
    { id: 'exp-nov-1', envelope_id: '44444444-4444-4444-8444-444444444301', amount_paise: 500000, date: '2026-11-15', note: 'November hostel mess & meals' },
    { id: 'exp-nov-2', envelope_id: '44444444-4444-4444-8444-444444444302', amount_paise: 350000, date: '2026-11-20', note: 'Exam fees & reference books' },

    // December 2026 (10 sample expenses, Food at ₹2,550 / ₹3,000 = 85%)
    { id: 'exp-dec-1', envelope_id: '44444444-4444-4444-8444-444444444401', amount_paise: 150000, date: '2026-12-01', note: 'Monthly hostel mess coupons' },
    { id: 'exp-dec-2', envelope_id: '44444444-4444-4444-8444-444444444404', amount_paise: 65000, date: '2026-12-02', note: 'Semester textbooks & spiral binding' },
    { id: 'exp-dec-3', envelope_id: '44444444-4444-4444-8444-444444444402', amount_paise: 50000, date: '2026-12-03', note: 'Metro smart card recharge' },
    { id: 'exp-dec-4', envelope_id: '44444444-4444-4444-8444-444444444401', amount_paise: 60000, date: '2026-12-04', note: 'Night canteen & fruit groceries' },
    { id: 'exp-dec-5', envelope_id: '44444444-4444-4444-8444-444444444403', amount_paise: 55000, date: '2026-12-05', note: 'Laundry detergent & desk lamp' },
    { id: 'exp-dec-6', envelope_id: '44444444-4444-4444-8444-444444444405', amount_paise: 40000, date: '2026-12-06', note: 'Weekend movie & chai with friends' },
    { id: 'exp-dec-7', envelope_id: '44444444-4444-4444-8444-444444444404', amount_paise: 35000, date: '2026-12-07', note: 'Lab manual & project printouts' },
    { id: 'exp-dec-8', envelope_id: '44444444-4444-4444-8444-444444444401', amount_paise: 45000, date: '2026-12-08', note: 'Lunch outside with study group' },
    { id: 'exp-dec-9', envelope_id: '44444444-4444-4444-8444-444444444402', amount_paise: 35000, date: '2026-12-08', note: 'Auto rickshaw to railway station' },
    { id: 'exp-dec-10', envelope_id: '44444444-4444-4444-8444-444444444403', amount_paise: 25000, date: '2026-12-08', note: 'Phone cable & notebook pack' },
  ];

  const rollover_previews: RolloverPreviewRecord[] = [
    { budget_id: budgetNovId, amount_paise: 150000 },
  ];

  return { users, budgets, envelopes, expenses, rollover_previews };
}

export class BudgetStore {
  private data: PersistedDatabase;
  private persistPath: string | null;

  constructor(persistPath: string | null = path.resolve(process.cwd(), '.data', 'budget-db.json')) {
    this.persistPath = persistPath;
    if (this.persistPath && fs.existsSync(this.persistPath)) {
      try {
        const raw = fs.readFileSync(this.persistPath, 'utf8');
        this.data = JSON.parse(raw) as PersistedDatabase;
      } catch {
        this.data = buildSeedDatabase();
        this.flush();
      }
    } else {
      this.data = buildSeedDatabase();
      this.flush();
    }
  }

  private flush(): void {
    if (!this.persistPath) return;
    const serialized = JSON.stringify(this.data, null, 2);
    try {
      fs.mkdirSync(path.dirname(this.persistPath), { recursive: true });
      fs.writeFileSync(this.persistPath, serialized, 'utf8');
    } catch {
      const tmpPath = path.join(os.tmpdir(), 'student-budget-manager', 'budget-db.json');
      try {
        fs.mkdirSync(path.dirname(tmpPath), { recursive: true });
        fs.writeFileSync(tmpPath, serialized, 'utf8');
        this.persistPath = tmpPath;
      } catch {
        this.persistPath = null;
      }
    }
  }

  /**
   * Database-level constraint/trigger guard:
   * Raises StoreError(422) if SUM(limit_paise) > allowance_paise for a budget.
   */
  private assertEnvelopeSumWithinAllowance(
    budgets: BudgetRecord[],
    envelopes: EnvelopeRecord[],
    budgetId: string,
  ): void {
    const budget = budgets.find((b) => b.id === budgetId);
    if (!budget) throw new StoreError('Budget not found.', 404);
    const totalAllocated = envelopes
      .filter((e) => e.budget_id === budgetId)
      .reduce((sum, e) => sum + e.limit_paise, 0);

    if (totalAllocated > budget.allowance_paise) {
      const excess = totalAllocated - budget.allowance_paise;
      throw new StoreError(
        `Your category allocation (${formatINR(totalAllocated)}) exceeds your monthly allowance (${formatINR(budget.allowance_paise)}) by ${formatINR(excess)}.`,
        422,
      );
    }
  }

  // --- Auth & Users ---

  getDemoUser(): AuthUser {
    const u = this.data.users.find((usr) => usr.id === DEMO_USER_ID) ?? this.data.users[0];
    return { id: u.id, name: u.name, email: u.email, hostel: u.hostel };
  }

  registerUser(params: { name: string; email: string; password: string; hostel?: string }): AuthUser {
    const cleanEmail = params.email.trim().toLowerCase();
    const existing = this.data.users.find((u) => u.email === cleanEmail);
    if (existing) {
      throw new StoreError('An account with this email already exists.', 409);
    }
    const user: StoredUser = {
      id: crypto.randomUUID(),
      name: params.name.trim(),
      email: cleanEmail,
      hostel: params.hostel?.trim() || 'Campus Residence',
      passwordHash: hashPassword(params.password),
    };
    this.data.users.push(user);
    this.flush();
    return { id: user.id, name: user.name, email: user.email, hostel: user.hostel };
  }

  authenticateUser(email: string, password: string): AuthUser {
    const cleanEmail = email.trim().toLowerCase();
    const user = this.data.users.find((u) => u.email === cleanEmail);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new StoreError('Invalid email or password.', 401);
    }
    return { id: user.id, name: user.name, email: user.email, hostel: user.hostel };
  }

  upsertOAuthUser(params: { uid: string; email: string; name: string; hostel?: string }): AuthUser {
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanName = params.name.trim() || cleanEmail.split('@')[0] || 'Student';
    let existing = this.data.users.find(
      (u) => u.id === params.uid || u.email === cleanEmail,
    );

    if (existing) {
      if (cleanName && existing.name !== cleanName) {
        existing.name = cleanName;
        this.flush();
      }
      return {
        id: existing.id,
        name: existing.name,
        email: existing.email,
        hostel: existing.hostel,
      };
    }

    const created: StoredUser = {
      id: params.uid || crypto.randomUUID(),
      name: cleanName,
      email: cleanEmail,
      hostel: params.hostel?.trim() || 'Google Student Account',
      passwordHash: hashPassword(crypto.randomBytes(32).toString('hex')),
    };
    this.data.users.push(created);
    this.flush();
    return {
      id: created.id,
      name: created.name,
      email: created.email,
      hostel: created.hostel,
    };
  }

  resetDemoForUser(userId: string): void {
    const seeded = buildSeedDatabase();
    if (userId === DEMO_USER_ID) {
      this.data.budgets = [
        ...this.data.budgets.filter((b) => b.user_id !== DEMO_USER_ID),
        ...seeded.budgets,
      ];
      const decEnvIds = new Set(seeded.envelopes.map((e) => e.id));
      const userBudgetIds = new Set(seeded.budgets.map((b) => b.id));
      this.data.envelopes = [
        ...this.data.envelopes.filter((e) => !userBudgetIds.has(e.budget_id) && !decEnvIds.has(e.id)),
        ...seeded.envelopes,
      ];
      this.data.expenses = [
        ...this.data.expenses.filter((exp) => !decEnvIds.has(exp.envelope_id)),
        ...seeded.expenses,
      ];
      this.data.rollover_previews = [
        ...this.data.rollover_previews.filter((r) => !userBudgetIds.has(r.budget_id)),
        ...seeded.rollover_previews,
      ];
      this.flush();
      return;
    }

    // Remove only this user's existing data and clone fresh sample budgets/envelopes/expenses with unique IDs
    const existingBudgetIds = new Set(
      this.data.budgets.filter((b) => b.user_id === userId).map((b) => b.id),
    );
    const existingEnvelopeIds = new Set(
      this.data.envelopes.filter((e) => existingBudgetIds.has(e.budget_id)).map((e) => e.id),
    );

    this.data.budgets = this.data.budgets.filter((b) => b.user_id !== userId);
    this.data.envelopes = this.data.envelopes.filter((e) => !existingBudgetIds.has(e.budget_id));
    this.data.expenses = this.data.expenses.filter((ex) => !existingEnvelopeIds.has(ex.envelope_id));
    this.data.rollover_previews = this.data.rollover_previews.filter(
      (r) => !existingBudgetIds.has(r.budget_id),
    );

    const budgetIdMap = new Map<string, string>();
    const envIdMap = new Map<string, string>();

    const userBudgets = seeded.budgets.map((b) => {
      const nextId = crypto.randomUUID();
      budgetIdMap.set(b.id, nextId);
      return { ...b, id: nextId, user_id: userId };
    });

    const userEnvelopes = seeded.envelopes.map((e) => {
      const nextId = crypto.randomUUID();
      envIdMap.set(e.id, nextId);
      return { ...e, id: nextId, budget_id: budgetIdMap.get(e.budget_id)! };
    });

    const userExpenses = seeded.expenses.map((ex) => ({
      ...ex,
      id: crypto.randomUUID(),
      envelope_id: envIdMap.get(ex.envelope_id)!,
    }));

    const userRollovers = seeded.rollover_previews.map((r) => ({
      ...r,
      budget_id: budgetIdMap.get(r.budget_id)!,
    }));

    this.data.budgets.push(...userBudgets);
    this.data.envelopes.push(...userEnvelopes);
    this.data.expenses.push(...userExpenses);
    this.data.rollover_previews.push(...userRollovers);
    this.flush();
  }

  // --- Budgets & Envelopes (Atomic Transaction + Trigger Guard) ---

  getBudget(userId: string, month: string): BudgetWithEnvelopes | null {
    const budget = this.data.budgets.find((b) => b.user_id === userId && b.month === month);
    if (!budget) return null;
    const envelopes = this.data.envelopes.filter((e) => e.budget_id === budget.id);
    return { budget: { ...budget }, envelopes: envelopes.map((e) => ({ ...e })) };
  }

  /**
   * Layer 2 Atomic Transaction: stages changes on deep clones, verifies Layer 3 trigger guard,
   * and only commits if every invariant passes. Zero partial saves on error.
   */
  saveBudgetAtomic(
    userId: string,
    params: { month: string; allowancePaise: number; envelopes: EnvelopeInput[] },
  ): BudgetWithEnvelopes {
    const nextBudgets = this.data.budgets.map((b) => ({ ...b }));
    const nextEnvelopes = this.data.envelopes.map((e) => ({ ...e }));
    const nextExpenses = this.data.expenses.map((ex) => ({ ...ex }));

    let budget = nextBudgets.find((b) => b.user_id === userId && b.month === params.month);
    if (budget) {
      budget.allowance_paise = params.allowancePaise;
    } else {
      budget = {
        id: crypto.randomUUID(),
        user_id: userId,
        month: params.month,
        allowance_paise: params.allowancePaise,
      };
      nextBudgets.push(budget);
    }

    const existingForBudget = nextEnvelopes.filter((e) => e.budget_id === budget!.id);
    const updatedEnvelopes: EnvelopeRecord[] = params.envelopes.map((env) => {
      const cleanCat = env.category.trim();
      const matchById = env.id ? existingForBudget.find((e) => e.id === env.id) : undefined;
      const matchByCat = existingForBudget.find(
        (e) => e.category.toLowerCase() === cleanCat.toLowerCase(),
      );
      return {
        id: matchById?.id ?? matchByCat?.id ?? crypto.randomUUID(),
        budget_id: budget!.id,
        category: cleanCat,
        limit_paise: env.limitPaise,
      };
    });

    const keptIds = new Set(updatedEnvelopes.map((e) => e.id));
    const removedIds = new Set(existingForBudget.filter((e) => !keptIds.has(e.id)).map((e) => e.id));

    const finalEnvelopes = [
      ...nextEnvelopes.filter((e) => e.budget_id !== budget!.id),
      ...updatedEnvelopes,
    ];

    // Layer 3 Trigger Guard check BEFORE committing
    this.assertEnvelopeSumWithinAllowance(nextBudgets, finalEnvelopes, budget.id);

    // Commit atomically
    this.data.budgets = nextBudgets;
    this.data.envelopes = finalEnvelopes;
    if (removedIds.size > 0) {
      this.data.expenses = nextExpenses.filter((exp) => !removedIds.has(exp.envelope_id));
    }
    this.flush();

    return {
      budget: { ...budget },
      envelopes: updatedEnvelopes.map((e) => ({ ...e })),
    };
  }

  /**
   * Direct envelope insert (exposes trigger behavior for testing Layer 3 database guard).
   */
  insertEnvelopeDirect(userId: string, budgetId: string, category: string, limitPaise: number): EnvelopeRecord {
    const budget = this.data.budgets.find((b) => b.id === budgetId && b.user_id === userId);
    if (!budget) {
      throw new StoreError('Budget not found or access denied.', 404);
    }
    const cleanCat = category.trim();
    if (!cleanCat) throw new StoreError('Category cannot be empty.', 422);
    if (!Number.isInteger(limitPaise) || limitPaise <= 0) {
      throw new StoreError('Envelope limit must be a positive integer in paise.', 422);
    }
    const duplicate = this.data.envelopes.some(
      (e) => e.budget_id === budgetId && e.category.toLowerCase() === cleanCat.toLowerCase(),
    );
    if (duplicate) {
      throw new StoreError(`Duplicate category "${cleanCat}".`, 422);
    }

    const candidate: EnvelopeRecord = {
      id: crypto.randomUUID(),
      budget_id: budgetId,
      category: cleanCat,
      limit_paise: limitPaise,
    };
    const stagedEnvelopes = [...this.data.envelopes, candidate];
    this.assertEnvelopeSumWithinAllowance(this.data.budgets, stagedEnvelopes, budgetId);

    this.data.envelopes = stagedEnvelopes;
    this.flush();
    return { ...candidate };
  }

  // --- Expenses (RLS ownership checked via envelope -> budget -> user_id) ---

  addExpense(
    userId: string,
    params: { envelopeId: string; amountPaise: number; date: string; note: string },
  ): ExpenseRecord & { overLimit: boolean; overagePaise: number } {
    const envelope = this.data.envelopes.find((e) => e.id === params.envelopeId);
    if (!envelope) {
      throw new StoreError('Envelope not found or access denied.', 404);
    }
    const budget = this.data.budgets.find((b) => b.id === envelope.budget_id);
    if (!budget || budget.user_id !== userId) {
      throw new StoreError('Envelope not found or access denied.', 403);
    }

    const spentBefore = this.data.expenses
      .filter((exp) => exp.envelope_id === envelope.id)
      .reduce((sum, exp) => sum + exp.amount_paise, 0);

    const record: ExpenseRecord = {
      id: crypto.randomUUID(),
      envelope_id: envelope.id,
      amount_paise: params.amountPaise,
      date: params.date,
      note: params.note.trim(),
    };

    this.data.expenses.unshift(record);
    this.flush();

    const newTotal = spentBefore + params.amountPaise;
    const overLimit = newTotal > envelope.limit_paise;
    return {
      ...record,
      overLimit,
      overagePaise: overLimit ? newTotal - envelope.limit_paise : 0,
    };
  }

  listExpenses(
    userId: string,
    filters?: {
      month?: string;
      envelopeId?: string;
      dateFrom?: string;
      dateTo?: string;
      search?: string;
      sortBy?: 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';
    },
  ): ExpenseWithEnvelope[] {
    const userBudgets = this.data.budgets.filter((b) => b.user_id === userId);
    const budgetMap = new Map(userBudgets.map((b) => [b.id, b]));
    const userEnvelopes = this.data.envelopes.filter((e) => budgetMap.has(e.budget_id));
    const envelopeMap = new Map(userEnvelopes.map((e) => [e.id, e]));

    let rows: ExpenseWithEnvelope[] = this.data.expenses
      .filter((exp) => envelopeMap.has(exp.envelope_id))
      .map((exp) => {
        const env = envelopeMap.get(exp.envelope_id)!;
        const bgt = budgetMap.get(env.budget_id)!;
        return {
          ...exp,
          category: env.category,
          month: bgt.month,
        };
      });

    if (filters?.month) rows = rows.filter((r) => r.month === filters.month);
    if (filters?.envelopeId && filters.envelopeId !== 'all') {
      rows = rows.filter((r) => r.envelope_id === filters.envelopeId);
    }
    if (filters?.dateFrom) rows = rows.filter((r) => r.date >= filters.dateFrom!);
    if (filters?.dateTo) rows = rows.filter((r) => r.date <= filters.dateTo!);
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (r) => r.note.toLowerCase().includes(q) || r.category.toLowerCase().includes(q),
      );
    }

    const sortBy = filters?.sortBy ?? 'date-desc';
    rows.sort((a, b) => {
      if (sortBy === 'date-desc') return b.date.localeCompare(a.date);
      if (sortBy === 'date-asc') return a.date.localeCompare(b.date);
      if (sortBy === 'amount-desc') return b.amount_paise - a.amount_paise;
      return a.amount_paise - b.amount_paise;
    });

    return rows;
  }

  deleteExpense(userId: string, expenseId: string): { id: string } {
    const expense = this.data.expenses.find((e) => e.id === expenseId);
    if (!expense) {
      throw new StoreError('Expense not found.', 404);
    }
    const envelope = this.data.envelopes.find((e) => e.id === expense.envelope_id);
    const budget = envelope ? this.data.budgets.find((b) => b.id === envelope.budget_id) : undefined;
    if (!budget || budget.user_id !== userId) {
      throw new StoreError('Expense not found or access denied.', 403);
    }

    this.data.expenses = this.data.expenses.filter((e) => e.id !== expenseId);
    this.flush();
    return { id: expenseId };
  }

  // --- Progress & Rollover ---

  getProgress(userId: string, month: string): BudgetProgressData {
    const budget = this.data.budgets.find((b) => b.user_id === userId && b.month === month);
    if (!budget) {
      return {
        month,
        hasBudget: false,
        totalAllowancePaise: 0,
        totalAllocatedPaise: 0,
        totalSpentPaise: 0,
        remainingBalancePaise: 0,
        availableForEssentialsPaise: 0,
        envelopes: [],
        dailySpending: [],
        alerts: [],
      };
    }

    const budgetEnvelopes = this.data.envelopes.filter((e) => e.budget_id === budget.id);
    const envIds = new Set(budgetEnvelopes.map((e) => e.id));
    const monthExpenses = this.data.expenses.filter((exp) => envIds.has(exp.envelope_id));

    const spentByEnv = new Map<string, number>();
    let totalSpentPaise = 0;
    for (const exp of monthExpenses) {
      spentByEnv.set(exp.envelope_id, (spentByEnv.get(exp.envelope_id) ?? 0) + exp.amount_paise);
      totalSpentPaise += exp.amount_paise;
    }

    let totalAllocatedPaise = 0;
    const alerts: BudgetAlert[] = [];

    const envelopes: EnvelopeProgress[] = budgetEnvelopes.map((env) => {
      const spentPaise = spentByEnv.get(env.id) ?? 0;
      const remainingPaise = env.limit_paise - spentPaise;
      totalAllocatedPaise += env.limit_paise;
      const percentUsed =
        env.limit_paise > 0 ? Math.round((spentPaise * 100) / env.limit_paise) : 0;

      let status: EnvelopeProgress['status'] = 'under';
      if (spentPaise > env.limit_paise) {
        status = 'over';
        alerts.push({
          id: `alert-${env.id}`,
          envelopeId: env.id,
          category: env.category,
          percentUsed,
          severity: 'danger',
          message: `${env.category} is ${percentUsed}% used (${formatINR(spentPaise - env.limit_paise)} over budget)`,
        });
      } else if (percentUsed >= 70) {
        status = 'warning';
        alerts.push({
          id: `alert-${env.id}`,
          envelopeId: env.id,
          category: env.category,
          percentUsed,
          severity: 'warning',
          message: `${env.category} is ${percentUsed}% used`,
        });
      }

      return {
        envelopeId: env.id,
        category: env.category,
        limitPaise: env.limit_paise,
        spentPaise,
        remainingPaise,
        percentUsed,
        status,
        color: getCategoryColor(env.category),
      };
    });

    const dailyMap = new Map<string, number>();
    for (const exp of monthExpenses) {
      dailyMap.set(exp.date, (dailyMap.get(exp.date) ?? 0) + exp.amount_paise);
    }
    const sortedDates = Array.from(dailyMap.keys()).sort();
    let runningPaise = 0;
    const dailySpending: DailySpendingPoint[] = sortedDates.map((date) => {
      const amt = dailyMap.get(date) ?? 0;
      runningPaise += amt;
      const parsed = new Date(`${date}T00:00:00`);
      const label = Number.isNaN(parsed.getTime())
        ? date.slice(-2)
        : parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      return {
        date,
        label,
        amountPaise: amt,
        cumulativePaise: runningPaise,
      };
    });

    const remainingBalancePaise = budget.allowance_paise - totalSpentPaise;
    // Unallocated allowance kept aside for essentials = allowance - sum(allocated envelope limits)
    const availableForEssentialsPaise = Math.max(0, budget.allowance_paise - totalAllocatedPaise);

    return {
      month,
      hasBudget: true,
      totalAllowancePaise: budget.allowance_paise,
      totalAllocatedPaise,
      totalSpentPaise,
      remainingBalancePaise,
      availableForEssentialsPaise,
      envelopes,
      dailySpending,
      alerts,
    };
  }

  getRolloverPreview(
    userId: string,
    month: string,
    overrideNextAllowancePaise?: number,
  ): RolloverPreviewData {
    const nextMonth = getNextMonthString(month);
    const currentBudget = this.data.budgets.find((b) => b.user_id === userId && b.month === month);
    const nextBudget = this.data.budgets.find((b) => b.user_id === userId && b.month === nextMonth);

    const progress = this.getProgress(userId, month);
    const previousRemainingPaise = progress.hasBudget
      ? Math.max(0, progress.remainingBalancePaise)
      : 0;

    // Upsert preview into rollover_previews ONLY (never modifies any budget!)
    if (currentBudget) {
      const idx = this.data.rollover_previews.findIndex((r) => r.budget_id === currentBudget.id);
      const rec: RolloverPreviewRecord = {
        budget_id: currentBudget.id,
        amount_paise: previousRemainingPaise,
      };
      if (idx >= 0) this.data.rollover_previews[idx] = rec;
      else this.data.rollover_previews.push(rec);
      this.flush();
    }

    const nextMonthAllowancePaise =
      overrideNextAllowancePaise && Number.isInteger(overrideNextAllowancePaise) && overrideNextAllowancePaise > 0
        ? overrideNextAllowancePaise
        : nextBudget?.allowance_paise ?? currentBudget?.allowance_paise ?? 1000000;

    return {
      currentMonth: month,
      nextMonth,
      previousRemainingPaise,
      nextMonthAllowancePaise,
      totalPlannedPaise: previousRemainingPaise + nextMonthAllowancePaise,
      hasNextMonthBudget: Boolean(nextBudget),
    };
  }
}

export const defaultStore = new BudgetStore();
