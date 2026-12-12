import express from 'express';
import { z } from 'zod';
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  type AuthRequest,
} from './auth.ts';
import { BudgetStore, defaultStore, StoreError } from './store.ts';
import { generateBudgetSplitSuggestion } from './aiProvider.ts';
import { verifyGoogleFirebaseIdToken } from './firebaseAdmin.ts';
import {
  createExpenseSchema,
  monthSchema,
  saveBudgetSchema,
  suggestSplitSchema,
} from '../src/lib/validation.ts';

const loginBodySchema = z.object({
  email: z.string().email('Please enter a valid student email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const signupBodySchema = z.object({
  name: z.string().trim().min(1, 'Please enter your full name.').max(80),
  email: z.string().email('Please enter a valid email address.'),
  hostel: z.string().trim().max(80).optional(),
  password: z.string().min(4).optional(),
});

const googleLoginBodySchema = z.object({
  idToken: z.string().min(10, 'Missing or malformed Google sign-in token.'),
});

export function createApiApp(store: BudgetStore = defaultStore) {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // --- Auth Endpoints ---

  app.post('/api/auth/demo', (req, res) => {
    const user = store.getDemoUser();
    const token = signSessionToken(user);
    setSessionCookie(res, token, req);
    res.json({ data: { user, token }, error: null });
  });

  app.post('/api/auth/login', (req, res) => {
    const parsed = loginBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ data: null, error: parsed.error.issues[0]?.message ?? 'Invalid login input.' });
      return;
    }

    const cleanEmail = parsed.data.email.trim().toLowerCase();
    // Allow demo convenience password ('demo1234') alongside seeded password ('student123') for demo account
    const demoUser = store.getDemoUser();
    if (cleanEmail === demoUser.email && parsed.data.password === 'demo1234') {
      const token = signSessionToken(demoUser);
      setSessionCookie(res, token, req);
      res.json({ data: { user: demoUser, token }, error: null });
      return;
    }

    try {
      const user = store.authenticateUser(cleanEmail, parsed.data.password);
      const token = signSessionToken(user);
      setSessionCookie(res, token, req);
      res.json({ data: { user, token }, error: null });
    } catch (err) {
      const status = err instanceof StoreError ? err.statusCode : 401;
      res.status(status).json({ data: null, error: err instanceof Error ? err.message : 'Login failed.' });
    }
  });

  app.post('/api/auth/signup', (req, res) => {
    const parsed = signupBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ data: null, error: parsed.error.issues[0]?.message ?? 'Invalid signup input.' });
      return;
    }
    try {
      const user = store.registerUser({
        name: parsed.data.name,
        email: parsed.data.email,
        hostel: parsed.data.hostel,
        password: parsed.data.password ?? `pwd-${Date.now()}`,
      });
      const token = signSessionToken(user);
      setSessionCookie(res, token, req);
      res.status(201).json({ data: { user, token }, error: null });
    } catch (err) {
      const status = err instanceof StoreError ? err.statusCode : 400;
      res.status(status).json({ data: null, error: err instanceof Error ? err.message : 'Signup failed.' });
    }
  });

  app.post('/api/auth/google', async (req, res) => {
    const parsed = googleLoginBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        data: null,
        error: parsed.error.issues[0]?.message ?? 'Invalid Google sign-in payload.',
      });
      return;
    }

    try {
      const identity = await verifyGoogleFirebaseIdToken(parsed.data.idToken);
      const user = store.upsertOAuthUser({
        uid: identity.uid,
        email: identity.email,
        name: identity.name,
      });
      const token = signSessionToken(user);
      setSessionCookie(res, token, req);
      res.json({ data: { user, token }, error: null });
    } catch (err) {
      console.error('Google sign-in verification failed:', err instanceof Error ? err.message : err);
      const status = err instanceof StoreError ? err.statusCode : 401;
      res.status(status).json({
        data: null,
        error: 'Google sign-in could not be verified. Please try again.',
      });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(res, req);
    res.json({ data: { ok: true }, error: null });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ data: req.authUser ?? null, error: null });
  });

  // --- Budget & Envelopes Endpoints ---

  app.get('/api/budget', requireAuth, (req: AuthRequest, res) => {
    const monthParam = String(req.query.month ?? '');
    const parsed = monthSchema.safeParse(monthParam);
    if (!parsed.success) {
      res.status(422).json({ data: null, error: parsed.error.issues[0]?.message ?? 'Invalid month.' });
      return;
    }
    const result = store.getBudget(req.authUser!.id, parsed.data);
    res.json({ data: result, error: null });
  });

  app.post('/api/budget', requireAuth, (req: AuthRequest, res) => {
    // Reject untrusted user_id overrides; always derive userId from verified session
    const parsed = saveBudgetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        data: null,
        error: parsed.error.issues[0]?.message ?? 'Invalid budget payload.',
      });
      return;
    }

    try {
      const saved = store.saveBudgetAtomic(req.authUser!.id, parsed.data);
      res.json({ data: saved, error: null });
    } catch (err) {
      const status = err instanceof StoreError ? err.statusCode : 500;
      res.status(status).json({
        data: null,
        error: err instanceof Error ? err.message : 'Failed to save budget.',
      });
    }
  });

  // --- Expense Endpoints ---

  app.get('/api/expenses', requireAuth, (req: AuthRequest, res) => {
    const month = typeof req.query.month === 'string' && req.query.month ? req.query.month : undefined;
    if (month) {
      const mCheck = monthSchema.safeParse(month);
      if (!mCheck.success) {
        res.status(422).json({ data: null, error: mCheck.error.issues[0]?.message ?? 'Invalid month.' });
        return;
      }
    }

    const envelopeId =
      typeof req.query.envelopeId === 'string'
        ? req.query.envelopeId
        : typeof req.query.envelope === 'string'
          ? req.query.envelope
          : undefined;

    const sortRaw = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'date-desc';
    const sortBy = ['date-desc', 'date-asc', 'amount-desc', 'amount-asc'].includes(sortRaw)
      ? (sortRaw as 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc')
      : 'date-desc';

    const list = store.listExpenses(req.authUser!.id, {
      month,
      envelopeId,
      dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      sortBy,
    });

    res.json({ data: list, error: null });
  });

  app.post('/api/expenses', requireAuth, (req: AuthRequest, res) => {
    const parsed = createExpenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        data: null,
        error: parsed.error.issues[0]?.message ?? 'Invalid expense data.',
      });
      return;
    }

    try {
      const created = store.addExpense(req.authUser!.id, {
        envelopeId: parsed.data.envelopeId,
        amountPaise: parsed.data.amountPaise,
        date: parsed.data.date,
        note: parsed.data.note ?? '',
      });
      res.status(201).json({ data: created, error: null });
    } catch (err) {
      const status = err instanceof StoreError ? err.statusCode : 500;
      res.status(status).json({
        data: null,
        error: err instanceof Error ? err.message : 'Failed to log expense.',
      });
    }
  });

  app.delete('/api/expenses/:id', requireAuth, (req: AuthRequest, res) => {
    const id = String(req.params.id ?? '');
    if (!id) {
      res.status(422).json({ data: null, error: 'Expense ID is required.' });
      return;
    }
    try {
      const deleted = store.deleteExpense(req.authUser!.id, id);
      res.json({ data: deleted, error: null });
    } catch (err) {
      const status = err instanceof StoreError ? err.statusCode : 500;
      res.status(status).json({
        data: null,
        error: err instanceof Error ? err.message : 'Failed to delete expense.',
      });
    }
  });

  // --- Progress & Rollover Endpoints ---

  app.get('/api/progress', requireAuth, (req: AuthRequest, res) => {
    const monthParam = String(req.query.month ?? '');
    const parsed = monthSchema.safeParse(monthParam);
    if (!parsed.success) {
      res.status(422).json({ data: null, error: parsed.error.issues[0]?.message ?? 'Invalid month.' });
      return;
    }
    const progress = store.getProgress(req.authUser!.id, parsed.data);
    res.json({ data: progress, error: null });
  });

  app.get('/api/rollover', requireAuth, (req: AuthRequest, res) => {
    const monthParam = String(req.query.month ?? '');
    const parsed = monthSchema.safeParse(monthParam);
    if (!parsed.success) {
      res.status(422).json({ data: null, error: parsed.error.issues[0]?.message ?? 'Invalid month.' });
      return;
    }
    const rawNext = req.query.nextAllowancePaise;
    const overrideNext =
      typeof rawNext === 'string' && /^\d+$/.test(rawNext) ? Number.parseInt(rawNext, 10) : undefined;

    const preview = store.getRolloverPreview(req.authUser!.id, parsed.data, overrideNext);
    res.json({ data: preview, error: null });
  });

  // --- AI Split Suggestion Endpoint ---

  app.post('/api/ai/suggest-split', requireAuth, async (req: AuthRequest, res) => {
    const parsed = suggestSplitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        data: null,
        error: parsed.error.issues[0]?.message ?? 'Invalid allowance or month.',
      });
      return;
    }
    try {
      const suggestion = await generateBudgetSplitSuggestion(parsed.data);
      res.json({ data: suggestion, error: null });
    } catch (err) {
      res.status(500).json({
        data: null,
        error: err instanceof Error ? err.message : 'Failed to generate suggestion.',
      });
    }
  });

  // --- Demo Reset ---

  app.post('/api/demo/reset', requireAuth, (req: AuthRequest, res) => {
    store.resetDemoForUser(req.authUser!.id);
    res.json({ data: true, error: null });
  });

  // Return JSON 404 for unknown API endpoints instead of falling through to SPA index.html
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ data: null, error: 'API endpoint not found.' });
  });

  // Structured JSON error handler (handles malformed JSON bodies and unexpected errors)
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (
        typeof err === 'object' &&
        err !== null &&
        'type' in err &&
        (err as { type?: string }).type === 'entity.parse.failed'
      ) {
        res.status(400).json({ data: null, error: 'Invalid JSON request body.' });
        return;
      }
      const status = err instanceof StoreError ? err.statusCode : 500;
      res.status(status).json({
        data: null,
        error: err instanceof Error ? err.message : 'Internal server error.',
      });
    },
  );

  return app;
}
