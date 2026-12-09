-- seed.sql
-- Demo student user, ₹10,000 budget with 6 envelopes, and 10 sample expenses

DO $$
DECLARE
  v_user_id uuid := '11111111-1111-4111-8111-111111111111';
  v_budget_dec uuid := '22222222-2222-4222-8222-222222222222';
  v_budget_nov uuid := '33333333-3333-4333-8333-333333333333';
  v_env_food uuid := '44444444-4444-4444-8444-444444444401';
  v_env_travel uuid := '44444444-4444-4444-8444-444444444402';
  v_env_shopping uuid := '44444444-4444-4444-8444-444444444403';
  v_env_edu uuid := '44444444-4444-4444-8444-444444444404';
  v_env_ent uuid := '44444444-4444-4444-8444-444444444405';
  v_env_save uuid := '44444444-4444-4444-8444-444444444406';
BEGIN
  -- Demo Supabase auth user (email: aarav.hostel@university.edu)
  INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, aud, role)
  VALUES (
    v_user_id,
    'aarav.hostel@university.edu',
    crypt('student123', gen_salt('bf')),
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"name":"Aarav Sharma","hostel":"Hostel Block C"}'::jsonb,
    'authenticated',
    'authenticated'
  )
  ON CONFLICT (id) DO NOTHING;

  -- December 2026 Budget: ₹10,000 (1,000,000 paise)
  INSERT INTO public.budgets (id, user_id, month, allowance_paise)
  VALUES (v_budget_dec, v_user_id, '2026-12', 1000000)
  ON CONFLICT (user_id, month) DO NOTHING;

  -- Six Envelopes: Food 3000, Travel 1500, Shopping 1500, Education 2000, Entertainment 1000, Emergency Savings 1000
  INSERT INTO public.envelopes (id, budget_id, category, limit_paise) VALUES
    (v_env_food, v_budget_dec, 'Food', 300000),
    (v_env_travel, v_budget_dec, 'Travel', 150000),
    (v_env_shopping, v_budget_dec, 'Shopping', 150000),
    (v_env_edu, v_budget_dec, 'Education', 200000),
    (v_env_ent, v_budget_dec, 'Entertainment', 100000),
    (v_env_save, v_budget_dec, 'Emergency Savings', 100000)
  ON CONFLICT (budget_id, category) DO NOTHING;

  -- 10 Sample Expenses (Food at ₹2,550 / ₹3,000 = 85% used)
  INSERT INTO public.expenses (envelope_id, amount_paise, date, note) VALUES
    (v_env_food, 150000, '2026-12-01', 'Monthly hostel mess coupons'),
    (v_env_edu, 65000, '2026-12-02', 'Semester textbooks & spiral binding'),
    (v_env_travel, 50000, '2026-12-03', 'Metro smart card recharge'),
    (v_env_food, 60000, '2026-12-04', 'Night canteen & fruit groceries'),
    (v_env_shopping, 55000, '2026-12-05', 'Laundry detergent & desk lamp'),
    (v_env_ent, 40000, '2026-12-06', 'Weekend movie & chai with friends'),
    (v_env_edu, 35000, '2026-12-07', 'Lab manual & project printouts'),
    (v_env_food, 45000, '2026-12-08', 'Lunch outside with study group'),
    (v_env_travel, 35000, '2026-12-08', 'Auto rickshaw to railway station'),
    (v_env_shopping, 25000, '2026-12-08', 'Phone cable & notebook pack');

  -- Previous month (November 2026) budget for rollover preview: ₹1,500 remaining
  INSERT INTO public.budgets (id, user_id, month, allowance_paise)
  VALUES (v_budget_nov, v_user_id, '2026-11', 1000000)
  ON CONFLICT (user_id, month) DO NOTHING;

  INSERT INTO public.envelopes (budget_id, category, limit_paise)
  VALUES (v_budget_nov, 'Food', 500000), (v_budget_nov, 'Education', 350000)
  ON CONFLICT (budget_id, category) DO NOTHING;

  INSERT INTO public.expenses (envelope_id, amount_paise, date, note)
  SELECT id, 500000, '2026-11-15', 'November hostel mess & meals'
  FROM public.envelopes WHERE budget_id = v_budget_nov AND category = 'Food';

  INSERT INTO public.expenses (envelope_id, amount_paise, date, note)
  SELECT id, 350000, '2026-11-20', 'Exam fees & reference books'
  FROM public.envelopes WHERE budget_id = v_budget_nov AND category = 'Education';

  INSERT INTO public.rollover_previews (budget_id, amount_paise)
  VALUES (v_budget_nov, 150000)
  ON CONFLICT (budget_id) DO UPDATE SET amount_paise = EXCLUDED.amount_paise;
END $$;
