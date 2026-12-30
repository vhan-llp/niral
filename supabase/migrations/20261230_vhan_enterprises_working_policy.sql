-- ==============================================================================
-- Migration: VHAN Enterprises LLP Working Policy (Effective 01 January 2027)
-- - Aligns CL, SL, EL, WFH, LOP, Maternity, and Paternity leave rules
-- - Fixes new-joiner / signup proration:
--     Joined on or before 15th of month -> 1.0 CL, 1.0 SL, 1.0 EL
--     Joined after 15th of month        -> 0.5 CL, 0.5 SL, 0.5 EL
-- - Uses COALESCE(ep.joining_date, om.joined_at::date, om.created_at::date, CURRENT_DATE)
--   so new signups without an HR profile yet are still prorated accurately.
-- - Auto-initializes leave balances when a new member joins / is approved.
-- ==============================================================================

-- 1. Update bootstrap_hrm_for_org with exact VHAN Enterprises LLP Working Policy
CREATE OR REPLACE FUNCTION public.bootstrap_hrm_for_org(p_org_id UUID)
RETURNS VOID AS $$
DECLARE
  v_year INT := EXTRACT(YEAR FROM CURRENT_DATE)::INT;
  v_month INT := EXTRACT(MONTH FROM CURRENT_DATE)::INT;
  v_member RECORD;
  v_lt RECORD;
  v_join_date DATE;
  v_join_month INT;
  v_join_day INT;
  v_alloc NUMERIC(5,2);
BEGIN
  IF auth.uid() IS NOT NULL AND NOT (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = p_org_id
        AND om.user_id = auth.uid()
        AND om.status = 'approved'
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized for this organization';
  END IF;

  -- 1. Seed Standard Working Policy (Mon-Fri, 9h total / 1h break / 8h net, 1h flex, 1d notice, cutoff 15th, Jan-Dec)
  INSERT INTO public.hrm_work_policies (
    organization_id, name, work_days, standard_day_hours, break_hours,
    net_work_hours, permitted_variation_hours, shortfall_half_day_min_hours,
    shortfall_half_day_max_hours, shortfall_full_day_min_hours,
    advance_notice_days, joining_cutoff_day, policy_year_start_month, is_active
  ) VALUES (
    p_org_id, 'Standard Working Policy', '{1,2,3,4,5}', 9.00, 1.00,
    8.00, 1.00, 1.00, 4.00, 4.00, 1, 15, 1, true
  )
  ON CONFLICT (organization_id, name) DO UPDATE SET
    work_days = EXCLUDED.work_days,
    standard_day_hours = EXCLUDED.standard_day_hours,
    break_hours = EXCLUDED.break_hours,
    net_work_hours = EXCLUDED.net_work_hours,
    permitted_variation_hours = EXCLUDED.permitted_variation_hours,
    shortfall_half_day_min_hours = EXCLUDED.shortfall_half_day_min_hours,
    shortfall_half_day_max_hours = EXCLUDED.shortfall_half_day_max_hours,
    shortfall_full_day_min_hours = EXCLUDED.shortfall_full_day_min_hours,
    advance_notice_days = EXCLUDED.advance_notice_days,
    joining_cutoff_day = EXCLUDED.joining_cutoff_day,
    policy_year_start_month = EXCLUDED.policy_year_start_month,
    is_active = true,
    updated_at = timezone('utc'::text, now());

  -- 2. Seed all 7 Leave & WFH Types per VHAN Enterprises LLP Working Policy:
  --    CL:  1/mo (max 12/yr), 0 carry-forward, no year-end or exit encashment
  --    SL:  1/mo (max 12/yr), 30 carry-forward, encashed >30 at year-end & full on exit
  --    EL:  1/mo (max 12/yr), 30 carry-forward, encashed >30 at year-end & full on exit
  --    WFH: 12/yr, full days only (allow_half_day = false), lapses 31 Dec
  --    LOP: Unpaid
  --    MATERNITY: 182 days (26 weeks)
  --    PATERNITY: 20 working days
  INSERT INTO public.hrm_leave_types (
    organization_id, code, name, annual_quota, monthly_accrual,
    max_carry_forward, encashable_at_year_end, encashable_on_exit,
    allow_half_day, allow_advance_credit, is_paid, is_active,
    accrual_cadence, category
  ) VALUES
    (p_org_id, 'CL',        'Casual Leave',    12, 1, 0,  false, false, true,  true,  true,  true, 'monthly', 'leave'),
    (p_org_id, 'SL',        'Sick Leave',      12, 1, 30, true,  true,  true,  true,  true,  true, 'monthly', 'leave'),
    (p_org_id, 'EL',        'Earned Leave',    12, 1, 30, true,  true,  true,  true,  true,  true, 'monthly', 'leave'),
    (p_org_id, 'WFH',       'Work From Home',  12, 1, 0,  false, false, false, false, true,  true, 'monthly', 'wfh'),
    (p_org_id, 'LOP',       'Loss of Pay',     0,  0, 0,  false, false, true,  false, false, true, 'none',    'unpaid'),
    (p_org_id, 'MATERNITY', 'Maternity Leave', 182,0, 0,  false, false, false, false, true,  true, 'annual_upfront', 'leave'),
    (p_org_id, 'PATERNITY', 'Paternity Leave', 20, 0, 0,  false, false, false, false, true,  true, 'annual_upfront', 'leave')
  ON CONFLICT (organization_id, code) DO UPDATE SET
    annual_quota = EXCLUDED.annual_quota,
    monthly_accrual = EXCLUDED.monthly_accrual,
    max_carry_forward = EXCLUDED.max_carry_forward,
    encashable_at_year_end = EXCLUDED.encashable_at_year_end,
    encashable_on_exit = EXCLUDED.encashable_on_exit,
    allow_half_day = EXCLUDED.allow_half_day,
    allow_advance_credit = EXCLUDED.allow_advance_credit,
    accrual_cadence = EXCLUDED.accrual_cadence,
    category = EXCLUDED.category;

  -- 3. Initialize / sync current-year leave balances for all approved members
  FOR v_member IN
    SELECT
      om.id AS member_id,
      COALESCE(ep.joining_date, om.joined_at::date, om.created_at::date, CURRENT_DATE) AS effective_join_date
    FROM public.organization_members om
    LEFT JOIN public.hrm_employee_profiles ep ON ep.organization_member_id = om.id
    WHERE om.organization_id = p_org_id AND om.status = 'approved'
  LOOP
    v_join_date := v_member.effective_join_date;

    FOR v_lt IN
      SELECT * FROM public.hrm_leave_types
      WHERE organization_id = p_org_id AND is_active = true
        AND UPPER(code) NOT IN ('LOP', 'MATERNITY', 'PATERNITY')
    LOOP
      v_alloc := v_lt.annual_quota;

      IF v_lt.monthly_accrual > 0 THEN
        IF EXTRACT(YEAR FROM v_join_date)::INT = v_year THEN
          v_join_month := EXTRACT(MONTH FROM v_join_date)::INT;
          v_join_day := EXTRACT(DAY FROM v_join_date)::INT;
          IF v_join_month <= v_month THEN
            v_alloc := LEAST(
              v_lt.annual_quota,
              ((v_month - v_join_month) + CASE WHEN v_join_day <= 15 THEN 1.0 ELSE 0.5 END) * v_lt.monthly_accrual
            );
          ELSE
            v_alloc := 0;
          END IF;
        ELSIF EXTRACT(YEAR FROM v_join_date)::INT < v_year THEN
          v_alloc := LEAST(v_lt.annual_quota, v_month * v_lt.monthly_accrual);
        ELSE
          v_alloc := 0;
        END IF;
      END IF;

      INSERT INTO public.hrm_leave_balances (
        organization_id, organization_member_id, leave_type_id, year, allocated_days
      ) VALUES (
        p_org_id, v_member.member_id, v_lt.id, v_year, v_alloc
      )
      ON CONFLICT (organization_member_id, leave_type_id, year) DO UPDATE SET
        allocated_days = EXCLUDED.allocated_days,
        updated_at = timezone('utc'::text, now());
    END LOOP;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Update sync_hrm_balances_for_org so new signups use effective_join_date
CREATE OR REPLACE FUNCTION public.sync_hrm_balances_for_org(p_org_id UUID)
RETURNS VOID AS $$
DECLARE
  v_year INT := EXTRACT(YEAR FROM CURRENT_DATE)::INT;
  v_month INT := EXTRACT(MONTH FROM CURRENT_DATE)::INT;
  v_quarter INT := CEIL(EXTRACT(MONTH FROM CURRENT_DATE) / 3.0)::INT;
  v_member RECORD;
  v_lt RECORD;
  v_join_date DATE;
  v_join_month INT;
  v_join_day INT;
  v_alloc NUMERIC(5,2);
BEGIN
  IF auth.uid() IS NOT NULL AND NOT (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = p_org_id
        AND om.user_id = auth.uid()
        AND om.status = 'approved'
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized for this organization';
  END IF;

  FOR v_member IN
    SELECT
      om.id AS member_id,
      COALESCE(ep.joining_date, om.joined_at::date, om.created_at::date, CURRENT_DATE) AS effective_join_date,
      ep.work_policy_id
    FROM public.organization_members om
    LEFT JOIN public.hrm_employee_profiles ep ON ep.organization_member_id = om.id
    WHERE om.organization_id = p_org_id AND om.status = 'approved'
  LOOP
    v_join_date := v_member.effective_join_date;

    FOR v_lt IN
      SELECT * FROM public.hrm_leave_types
      WHERE organization_id = p_org_id
        AND is_active = true
        AND is_unlimited = false
        AND category <> 'unpaid'
        AND UPPER(code) NOT IN ('LOP', 'MATERNITY', 'PATERNITY')
        AND (work_policy_id IS NULL OR work_policy_id = v_member.work_policy_id)
    LOOP
      v_alloc := v_lt.annual_quota;

      IF v_lt.accrual_cadence = 'monthly' AND v_lt.monthly_accrual > 0 THEN
        IF EXTRACT(YEAR FROM v_join_date)::INT = v_year THEN
          v_join_month := EXTRACT(MONTH FROM v_join_date)::INT;
          v_join_day := EXTRACT(DAY FROM v_join_date)::INT;
          IF v_join_month <= v_month THEN
            v_alloc := LEAST(
              v_lt.annual_quota,
              ((v_month - v_join_month) + CASE WHEN v_join_day <= 15 THEN 1.0 ELSE 0.5 END) * v_lt.monthly_accrual
            );
          ELSE
            v_alloc := 0;
          END IF;
        ELSIF EXTRACT(YEAR FROM v_join_date)::INT < v_year THEN
          v_alloc := LEAST(v_lt.annual_quota, v_month * v_lt.monthly_accrual);
        ELSE
          v_alloc := 0;
        END IF;
      ELSIF v_lt.accrual_cadence = 'quarterly' THEN
        v_alloc := LEAST(v_lt.annual_quota, ROUND((v_lt.annual_quota / 4.0) * v_quarter, 2));
      ELSIF v_lt.accrual_cadence = 'annual_upfront' THEN
        v_alloc := v_lt.annual_quota;
      ELSIF v_lt.accrual_cadence = 'none' THEN
        v_alloc := v_lt.annual_quota;
      END IF;

      INSERT INTO public.hrm_leave_balances (
        organization_id, organization_member_id, leave_type_id, year, allocated_days
      ) VALUES (
        p_org_id, v_member.member_id, v_lt.id, v_year, v_alloc
      )
      ON CONFLICT (organization_member_id, leave_type_id, year) DO UPDATE SET
        allocated_days = EXCLUDED.allocated_days,
        updated_at = timezone('utc'::text, now());
    END LOOP;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Trigger: Automatically credit Month 1 prorated leave (1.0 if <=15th, 0.5 if >15th)
--    whenever a new member signs up / is approved into an organization with LMS leave types.
CREATE OR REPLACE FUNCTION public.init_hrm_balances_for_new_member()
RETURNS TRIGGER AS $$
DECLARE
  v_year INT := EXTRACT(YEAR FROM CURRENT_DATE)::INT;
  v_month INT := EXTRACT(MONTH FROM CURRENT_DATE)::INT;
  v_join_date DATE;
  v_join_month INT;
  v_join_day INT;
  v_lt RECORD;
  v_alloc NUMERIC(5,2);
BEGIN
  IF NEW.status <> 'approved' THEN
    RETURN NEW;
  END IF;

  -- Skip if this org has not initialized HRM leave types yet
  IF NOT EXISTS (
    SELECT 1 FROM public.hrm_leave_types WHERE organization_id = NEW.organization_id AND is_active = true
  ) THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(ep.joining_date, NEW.joined_at::date, NEW.created_at::date, CURRENT_DATE)
  INTO v_join_date
  FROM public.hrm_employee_profiles ep
  WHERE ep.organization_member_id = NEW.id;

  IF v_join_date IS NULL THEN
    v_join_date := COALESCE(NEW.joined_at::date, NEW.created_at::date, CURRENT_DATE);
  END IF;

  FOR v_lt IN
    SELECT * FROM public.hrm_leave_types
    WHERE organization_id = NEW.organization_id
      AND is_active = true
      AND is_unlimited = false
      AND category <> 'unpaid'
      AND UPPER(code) NOT IN ('LOP', 'MATERNITY', 'PATERNITY')
  LOOP
    v_alloc := v_lt.annual_quota;

    IF v_lt.accrual_cadence = 'monthly' AND v_lt.monthly_accrual > 0 THEN
      IF EXTRACT(YEAR FROM v_join_date)::INT = v_year THEN
        v_join_month := EXTRACT(MONTH FROM v_join_date)::INT;
        v_join_day := EXTRACT(DAY FROM v_join_date)::INT;
        IF v_join_month <= v_month THEN
          v_alloc := LEAST(
            v_lt.annual_quota,
            ((v_month - v_join_month) + CASE WHEN v_join_day <= 15 THEN 1.0 ELSE 0.5 END) * v_lt.monthly_accrual
          );
        ELSE
          v_alloc := 0;
        END IF;
      ELSIF EXTRACT(YEAR FROM v_join_date)::INT < v_year THEN
        v_alloc := LEAST(v_lt.annual_quota, v_month * v_lt.monthly_accrual);
      ELSE
        v_alloc := 0;
      END IF;
    END IF;

    INSERT INTO public.hrm_leave_balances (
      organization_id, organization_member_id, leave_type_id, year, allocated_days
    ) VALUES (
      NEW.organization_id, NEW.id, v_lt.id, v_year, v_alloc
    )
    ON CONFLICT (organization_member_id, leave_type_id, year) DO NOTHING;
  END LOOP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_init_hrm_balances_on_member_join ON public.organization_members;
CREATE TRIGGER trg_init_hrm_balances_on_member_join
AFTER INSERT OR UPDATE OF status ON public.organization_members
FOR EACH ROW
EXECUTE FUNCTION public.init_hrm_balances_for_new_member();

-- 4. Apply VHAN Enterprises LLP Working Policy immediately to any existing VHAN organization(s)
DO $$
DECLARE
  v_org RECORD;
BEGIN
  FOR v_org IN
    SELECT id FROM public.organizations
    WHERE lower(name) LIKE '%vhan%' OR lower(slug) LIKE '%vhan%'
  LOOP
    INSERT INTO public.hrm_work_policies (
      organization_id, name, work_days, standard_day_hours, break_hours,
      net_work_hours, permitted_variation_hours, shortfall_half_day_min_hours,
      shortfall_half_day_max_hours, shortfall_full_day_min_hours,
      advance_notice_days, joining_cutoff_day, policy_year_start_month, is_active
    ) VALUES (
      v_org.id, 'Standard Working Policy', '{1,2,3,4,5}', 9.00, 1.00,
      8.00, 1.00, 1.00, 4.00, 4.00, 1, 15, 1, true
    )
    ON CONFLICT (organization_id, name) DO UPDATE SET
      work_days = EXCLUDED.work_days,
      standard_day_hours = EXCLUDED.standard_day_hours,
      break_hours = EXCLUDED.break_hours,
      net_work_hours = EXCLUDED.net_work_hours,
      permitted_variation_hours = EXCLUDED.permitted_variation_hours,
      shortfall_half_day_min_hours = EXCLUDED.shortfall_half_day_min_hours,
      shortfall_half_day_max_hours = EXCLUDED.shortfall_half_day_max_hours,
      shortfall_full_day_min_hours = EXCLUDED.shortfall_full_day_min_hours,
      advance_notice_days = EXCLUDED.advance_notice_days,
      joining_cutoff_day = EXCLUDED.joining_cutoff_day,
      policy_year_start_month = EXCLUDED.policy_year_start_month,
      is_active = true,
      updated_at = timezone('utc'::text, now());

    INSERT INTO public.hrm_leave_types (
      organization_id, code, name, annual_quota, monthly_accrual,
      max_carry_forward, encashable_at_year_end, encashable_on_exit,
      allow_half_day, allow_advance_credit, is_paid, is_active,
      accrual_cadence, category
    ) VALUES
      (v_org.id, 'CL',        'Casual Leave',    12, 1, 0,  false, false, true,  true,  true,  true, 'monthly', 'leave'),
      (v_org.id, 'SL',        'Sick Leave',      12, 1, 30, true,  true,  true,  true,  true,  true, 'monthly', 'leave'),
      (v_org.id, 'EL',        'Earned Leave',    12, 1, 30, true,  true,  true,  true,  true,  true, 'monthly', 'leave'),
      (v_org.id, 'WFH',       'Work From Home',  12, 1, 0,  false, false, false, false, true,  true, 'monthly', 'wfh'),
      (v_org.id, 'LOP',       'Loss of Pay',     0,  0, 0,  false, false, true,  false, false, true, 'none',    'unpaid'),
      (v_org.id, 'MATERNITY', 'Maternity Leave', 182,0, 0,  false, false, false, false, true,  true, 'annual_upfront', 'leave'),
      (v_org.id, 'PATERNITY', 'Paternity Leave', 20, 0, 0,  false, false, false, false, true,  true, 'annual_upfront', 'leave')
    ON CONFLICT (organization_id, code) DO UPDATE SET
      annual_quota = EXCLUDED.annual_quota,
      monthly_accrual = EXCLUDED.monthly_accrual,
      max_carry_forward = EXCLUDED.max_carry_forward,
      encashable_at_year_end = EXCLUDED.encashable_at_year_end,
      encashable_on_exit = EXCLUDED.encashable_on_exit,
      allow_half_day = EXCLUDED.allow_half_day,
      allow_advance_credit = EXCLUDED.allow_advance_credit,
      accrual_cadence = EXCLUDED.accrual_cadence,
      category = EXCLUDED.category;

    -- Recalculate current-year balances for existing members based on when they actually joined
    PERFORM public.sync_hrm_balances_for_org(v_org.id);
  END LOOP;
END $$;
