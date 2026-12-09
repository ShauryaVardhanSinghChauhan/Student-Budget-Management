# Student Budget Manager

A beginner-friendly envelope budgeting web application built for students and first-time hostel residents. Every rupee value is stored and computed strictly in **integer paise** (`BIGINT`) with multi-layer validation so category allocations can never exceed a monthly allowance.

---

## Setup & Installation

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template and fill in optional keys
cp .env.example .env

# 3. Start the full-stack server (Express API + Vite frontend on port 3000)
npm run dev

# 4. Run type-check, security rules lint, and tests
npm run lint
npx eslint firestore.rules
npm test
```

### Running the Supabase SQL Migrations & Seed

1. Open your Supabase project's **SQL Editor** (or use `supabase db push` with the Supabase CLI).
2. Run `supabase/migrations/001_schema_and_triggers.sql` to create the tables (`budgets`, `envelopes`, `expenses`, `rollover_previews`), the `enforce_envelope_allocation_limit()` guard trigger, and the `save_budget_atomic` RPC function.
3. Run `supabase/migrations/002_rls_policies.sql` to enable Row Level Security and apply ownership policies across all four tables.
4. Run `supabase/seed.sql` to create the demo student (`aarav.hostel@university.edu`), a ₹10,000 budget (`2026-12`) with six envelopes (`Food` ₹3,000, `Travel` ₹1,500, `Shopping` ₹1,500, `Education` ₹2,000, `Entertainment` ₹1,000, `Emergency Savings` ₹1,000), 10 sample expenses, and a November 2026 rollover baseline (₹1,500 remaining).

---

## Environment Variables

See `.env.example`:

- `GEMINI_API_KEY` — Optional server-side API key for `@google/genai` (`gemini-4-hydrogen`). When omitted, `/api/ai/suggest-split` automatically switches to the deterministic mock provider (`source: "mock"`).
- `APP_URL` — Public URL where the app is hosted.
- `SUPABASE_URL` — Supabase project URL (for PostgreSQL + Auth deployment).
- `SUPABASE_ANON_KEY` — Supabase public anon key.
- `SUPABASE_SERVICE_ROLE_KEY` — Server-only Supabase service-role key (never expose to client code).

---

## Data Storage & Architecture

All monetary values are stored strictly as **integer paise** (`BIGINT` in PostgreSQL, integers in JSON/Firestore) to eliminate floating-point rounding drift. Rupees are formatted for display using `formatINR(paise)`.

### Relational Tables & Relationships

- **`budgets`** (`id`, `user_id`, `month`, `allowance_paise`, `created_at`) — Unique per `(user_id, month)`.
- **`envelopes`** (`id`, `budget_id`, `category`, `limit_paise`) — References `budgets(id)` (`ON DELETE CASCADE`); unique case-insensitive category per budget.
- **`expenses`** (`id`, `envelope_id`, `amount_paise`, `date`, `note`, `created_at`) — References `envelopes(id)` (`ON DELETE CASCADE`).
- **`rollover_previews`** (`budget_id`, `amount_paise`, `updated_at`) — 1:1 preview cache referencing `budgets(id)` (`ON DELETE CASCADE`).

### Three-Layer Allowance Enforcement

1. **Zod API Schema (`src/lib/validation.ts`)**: Validates positive integer paise, valid `YYYY-MM` months, unique categories, and rejects over-budget allocations with HTTP `422`:
   > `"Your category allocation (₹11,000) exceeds your monthly allowance (₹10,000) by ₹1,000."`
2. **Atomic Transactional Save (`server/store.ts` & `save_budget_atomic`)**: Stages budget and envelope mutations together and commits atomically—an invalid save never leaves partial data.
3. **Database Guard Trigger (`enforce_envelope_allocation_limit`)**: Fires on `envelopes` (`INSERT`/`UPDATE`) and `budgets` (`UPDATE OF allowance_paise`) to block any direct insert or allowance reduction that pushes `SUM(limit_paise) > allowance_paise`.

---

## Permission Model (RLS & Auth)

- Every API route requires an authenticated session (`Authorization: Bearer` token or `HttpOnly` session cookie).
- `user_id` is always derived from the verified session on the server—client-supplied `user_id` values are never trusted.
- **PostgreSQL RLS (`002_rls_policies.sql`)**: Enabled on all four tables. `budgets` checks `auth.uid() = user_id`; `envelopes`, `expenses`, and `rollover_previews` verify ownership up the parent `budgets` chain.
- **Firestore Security Rules (`firestore.rules`)**: Mirrors strict per-user document isolation and schema validation, verified with `@firebase/eslint-plugin-security-rules`.

---

## API Reference

All endpoints return `{ data, error }` JSON:

| Method & Path | Purpose | Notes |
| --- | --- | --- |
| `POST /api/auth/login` | Email & password sign-in | Sets `HttpOnly` cookie & returns session token |
| `POST /api/auth/signup` | Create student account | Hashes password with `scrypt` |
| `POST /api/auth/demo` | Start demo hostel session | Convenience sandbox session |
| `GET /api/budget?month=YYYY-MM` | Fetch user's budget + envelopes | Scoped to authenticated user |
| `POST /api/budget` | Create/update budget + envelopes | Atomic save; returns `422` if over allowance |
| `GET /api/expenses` | List filtered/sorted expenses | Query: `month`, `envelopeId`, `dateFrom`, `dateTo`, `search`, `sortBy` |
| `POST /api/expenses` | Log a new expense | Allows over-limit entries, returning `overLimit: true` |
| `DELETE /api/expenses/:id` | Delete an expense | Ownership verified via budget chain |
| `GET /api/progress?month=YYYY-MM` | Compute totals, alerts, & chart data | `availableForEssentialsPaise = allowance - sum(limits)` |
| `GET /api/rollover?month=YYYY-MM` | Preview leftover rollover | Upserts `rollover_previews`; alters no budget |
| `POST /api/ai/suggest-split` | Suggest envelope split | Returns `source: "api" \| "mock"` |

---

## AI-Assisted Split Provider

Implemented in `server/aiProvider.ts` behind the `SplitSuggestionProvider` interface:

- **Real Provider (`GeminiSplitProvider`)**: Calls `@google/genai` (`gemini-4-hydrogen`) with strict `responseSchema` JSON output, a 12-second timeout, and automatic retry when `GEMINI_API_KEY` is configured.
- **Mock Provider (`MockSplitProvider`)**: Automatically selected when no API key is configured, applying deterministic student rules (`Food 30%`, `Travel 15%`, `Shopping 10%`, `Education 20%`, `Entertainment 10%`, `Emergency Savings 10%`, leaving `5%` for essentials) and returning `source: "mock"` so the UI displays `"Mock AI (demo)"`.
- **Server Post-Processing**: All outputs are converted to integer paise and validated against `saveBudgetSchema` so an AI suggestion can never exceed the allowance.

---

## Automated Test Results (`npm test`)

| # | Test Case | Status | Verified Behavior |
| --- | --- | --- | --- |
| 1 | Over-allowance rejection | Passed | `₹11,000` vs `₹10,000` returns HTTP `422` with exact message; nothing saved |
| 2 | Exact-allowance allocation | Passed | `₹10,000 / ₹10,000` accepted (`200`), `availableForEssentialsPaise === 0` |
| 3 | Invalid expense rejection | Passed | `0`, `-500`, and `12.34` all rejected with HTTP `422` |
| 4 | Remaining & essentials math | Passed | Food `₹3,000` with `₹1,000` spent leaves `₹2,000`; over-budget logs `overLimit: true` |
| 5 | Rollover preview math | Passed | `₹1,500 + ₹10,000 = ₹11,500` computed without creating or altering budgets |
| 6 | RLS user isolation | Passed | Unauthenticated -> `401`; User B cannot read, insert into, or delete User A data (`403`) |
| 7 | Database trigger guard | Passed | Direct envelope insert exceeding allowance is blocked |
| 8 | AI split post-processing | Passed | Suggestions stay `<= allowancePaise` and report `source: "api" \| "mock"` |

---

## Deployment (Vercel + Supabase)

1. Provision a Supabase project and run `001_schema_and_triggers.sql`, `002_rls_policies.sql`, and `seed.sql`.
2. Deploy the application to Vercel (or any Node 20+ host) with `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` configured in project Environment Variables.
3. Build command: `npm run build`. Start command: `npm start` (`node server.ts` / `tsx server.ts`).

---

## Viva Demo Script (6 Steps)

1. **Enter ₹10,000**: Open `/monthly-plan` and set **Monthly Allowance** to `10000`.
2. **Try ₹11,000 in envelopes**: Edit envelopes so their sum is `₹11,000` — show the live red rejection banner (`Budget rejected... by ₹1,000`), the disabled **Save Monthly Plan** button, and the 3D envelope stack shaking red.
3. **Fix & save**: Lower an envelope by `₹1,000` (or click **Get AI suggestion** → **Apply**) and click **Save Monthly Plan**.
4. **Log an expense**: Open `/log-spending`, add a `Food` expense, and show the instant update to remaining balance (and the non-blocking confirmation warning if pushing over limit).
5. **Show Budget Progress**: Open `/budget-progress` to inspect the 4 KPI cards, 3D gauge, alerts panel, color-coded progress bars, and Recharts charts.
6. **Show Next Month**: Open `/next-month` (select November 2026 to demo `₹1,500 + ₹10,000 = ₹11,500`) and click **Use as next month's plan** to prefill `/monthly-plan`.
