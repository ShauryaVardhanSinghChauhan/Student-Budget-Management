-- 002_rls_policies.sql
-- Row Level Security policies across all 4 tables

ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.envelopes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rollover_previews ENABLE ROW LEVEL SECURITY;

-- 1. budgets policies (direct user_id ownership)
DROP POLICY IF EXISTS budgets_select_own ON public.budgets;
CREATE POLICY budgets_select_own ON public.budgets
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS budgets_insert_own ON public.budgets;
CREATE POLICY budgets_insert_own ON public.budgets
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS budgets_update_own ON public.budgets;
CREATE POLICY budgets_update_own ON public.budgets
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS budgets_delete_own ON public.budgets;
CREATE POLICY budgets_delete_own ON public.budgets
  FOR DELETE USING (auth.uid() = user_id);

-- 2. envelopes policies (ownership derived via parent budgets.user_id)
DROP POLICY IF EXISTS envelopes_select_own ON public.envelopes;
CREATE POLICY envelopes_select_own ON public.envelopes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.budgets b
      WHERE b.id = envelopes.budget_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS envelopes_insert_own ON public.envelopes;
CREATE POLICY envelopes_insert_own ON public.envelopes
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.budgets b
      WHERE b.id = envelopes.budget_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS envelopes_update_own ON public.envelopes;
CREATE POLICY envelopes_update_own ON public.envelopes
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.budgets b
      WHERE b.id = envelopes.budget_id AND b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.budgets b
      WHERE b.id = envelopes.budget_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS envelopes_delete_own ON public.envelopes;
CREATE POLICY envelopes_delete_own ON public.envelopes
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.budgets b
      WHERE b.id = envelopes.budget_id AND b.user_id = auth.uid()
    )
  );

-- 3. expenses policies (ownership derived via envelope -> budget -> user_id)
DROP POLICY IF EXISTS expenses_select_own ON public.expenses;
CREATE POLICY expenses_select_own ON public.expenses
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.envelopes e
      JOIN public.budgets b ON b.id = e.budget_id
      WHERE e.id = expenses.envelope_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS expenses_insert_own ON public.expenses;
CREATE POLICY expenses_insert_own ON public.expenses
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.envelopes e
      JOIN public.budgets b ON b.id = e.budget_id
      WHERE e.id = expenses.envelope_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS expenses_update_own ON public.expenses;
CREATE POLICY expenses_update_own ON public.expenses
  FOR UPDATE USING (
    EXISTS (
      SELECT 1
      FROM public.envelopes e
      JOIN public.budgets b ON b.id = e.budget_id
      WHERE e.id = expenses.envelope_id AND b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.envelopes e
      JOIN public.budgets b ON b.id = e.budget_id
      WHERE e.id = expenses.envelope_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS expenses_delete_own ON public.expenses;
CREATE POLICY expenses_delete_own ON public.expenses
  FOR DELETE USING (
    EXISTS (
      SELECT 1
      FROM public.envelopes e
      JOIN public.budgets b ON b.id = e.budget_id
      WHERE e.id = expenses.envelope_id AND b.user_id = auth.uid()
    )
  );

-- 4. rollover_previews policies (ownership derived via parent budgets.user_id)
DROP POLICY IF EXISTS rollover_select_own ON public.rollover_previews;
CREATE POLICY rollover_select_own ON public.rollover_previews
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.budgets b
      WHERE b.id = rollover_previews.budget_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS rollover_insert_own ON public.rollover_previews;
CREATE POLICY rollover_insert_own ON public.rollover_previews
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.budgets b
      WHERE b.id = rollover_previews.budget_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS rollover_update_own ON public.rollover_previews;
CREATE POLICY rollover_update_own ON public.rollover_previews
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.budgets b
      WHERE b.id = rollover_previews.budget_id AND b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.budgets b
      WHERE b.id = rollover_previews.budget_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS rollover_delete_own ON public.rollover_previews;
CREATE POLICY rollover_delete_own ON public.rollover_previews
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.budgets b
      WHERE b.id = rollover_previews.budget_id AND b.user_id = auth.uid()
    )
  );
