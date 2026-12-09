-- 001_schema_and_triggers.sql
-- Student Budget Manager: PostgreSQL Schema (integer paise BIGINT) + Guard Trigger + Atomic Save Function

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Budgets table
CREATE TABLE IF NOT EXISTS public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month text NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  allowance_paise bigint NOT NULL CHECK (allowance_paise > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, month)
);

-- 2. Envelopes table
CREATE TABLE IF NOT EXISTS public.envelopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_id uuid NOT NULL REFERENCES public.budgets(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (length(trim(category)) > 0),
  limit_paise bigint NOT NULL CHECK (limit_paise > 0),
  UNIQUE (budget_id, category)
);

-- Enforce case-insensitive unique category names per budget
CREATE UNIQUE INDEX IF NOT EXISTS envelopes_budget_category_ci_idx
  ON public.envelopes (budget_id, lower(trim(category)));

-- 3. Expenses table
CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  envelope_id uuid NOT NULL REFERENCES public.envelopes(id) ON DELETE CASCADE,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  date date NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS expenses_envelope_date_idx
  ON public.expenses (envelope_id, date DESC);

-- 4. Rollover Previews table
CREATE TABLE IF NOT EXISTS public.rollover_previews (
  budget_id uuid PRIMARY KEY REFERENCES public.budgets(id) ON DELETE CASCADE,
  amount_paise bigint NOT NULL CHECK (amount_paise >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- Layer 3 Database Guard: Trigger ensuring SUM(limit_paise) <= allowance_paise
-- Fires on envelope INSERT/UPDATE AND when budget allowance_paise is lowered.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.enforce_envelope_allocation_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_budget_id uuid;
  v_allowance bigint;
  v_total_allocated bigint;
BEGIN
  IF TG_TABLE_NAME = 'envelopes' THEN
    v_budget_id := NEW.budget_id;
  ELSE
    v_budget_id := NEW.id;
  END IF;

  SELECT allowance_paise
    INTO v_allowance
    FROM public.budgets
   WHERE id = v_budget_id
   FOR SHARE;

  IF v_allowance IS NULL THEN
    RAISE EXCEPTION 'Budget % not found', v_budget_id;
  END IF;

  SELECT COALESCE(SUM(limit_paise), 0)
    INTO v_total_allocated
    FROM public.envelopes
   WHERE budget_id = v_budget_id;

  IF v_total_allocated > v_allowance THEN
    RAISE EXCEPTION
      'Budget rejected: category allocation (% paise) exceeds monthly allowance (% paise) by % paise.',
      v_total_allocated, v_allowance, (v_total_allocated - v_allowance)
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_envelopes_allocation_guard ON public.envelopes;
CREATE TRIGGER trg_envelopes_allocation_guard
  AFTER INSERT OR UPDATE ON public.envelopes
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_envelope_allocation_limit();

DROP TRIGGER IF EXISTS trg_budgets_allowance_guard ON public.budgets;
CREATE TRIGGER trg_budgets_allowance_guard
  AFTER UPDATE OF allowance_paise ON public.budgets
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_envelope_allocation_limit();

-- ============================================================================
-- Atomic Transactional Save RPC (Layer 2)
-- Creates/updates budget and replaces envelopes in a single transaction.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.save_budget_atomic(
  p_user_id uuid,
  p_month text,
  p_allowance_paise bigint,
  p_envelopes jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_budget public.budgets;
  v_total_allocated bigint := 0;
  v_item jsonb;
  v_cat text;
  v_limit bigint;
BEGIN
  IF p_user_id IS NULL OR p_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized user context' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_allowance_paise <= 0 THEN
    RAISE EXCEPTION 'Monthly allowance must be positive' USING ERRCODE = 'check_violation';
  END IF;

  -- Upsert budget
  INSERT INTO public.budgets (user_id, month, allowance_paise)
  VALUES (p_user_id, p_month, p_allowance_paise)
  ON CONFLICT (user_id, month)
  DO UPDATE SET allowance_paise = EXCLUDED.allowance_paise
  RETURNING * INTO v_budget;

  -- Remove envelopes not kept in incoming payload
  DELETE FROM public.envelopes e
  WHERE e.budget_id = v_budget.id
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(p_envelopes) AS elem
      WHERE lower(trim(elem->>'category')) = lower(trim(e.category))
    );

  -- Upsert incoming envelopes
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_envelopes)
  LOOP
    v_cat := trim(v_item->>'category');
    v_limit := (v_item->>'limit_paise')::bigint;
    v_total_allocated := v_total_allocated + v_limit;

    INSERT INTO public.envelopes (budget_id, category, limit_paise)
    VALUES (v_budget.id, v_cat, v_limit)
    ON CONFLICT (budget_id, category)
    DO UPDATE SET limit_paise = EXCLUDED.limit_paise;
  END LOOP;

  IF v_total_allocated > p_allowance_paise THEN
    RAISE EXCEPTION 'Category allocation exceeds monthly allowance' USING ERRCODE = 'check_violation';
  END IF;

  RETURN jsonb_build_object(
    'budget', row_to_json(v_budget),
    'envelopes', COALESCE(
      (SELECT jsonb_agg(row_to_json(e) ORDER BY e.category)
       FROM public.envelopes e
       WHERE e.budget_id = v_budget.id),
      '[]'::jsonb
    )
  );
END;
$$;
