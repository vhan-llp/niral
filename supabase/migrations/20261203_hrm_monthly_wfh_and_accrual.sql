-- ==============================================================================
-- Migration: Monthly 3 Leaves (CL/SL/EL) + 1 WFH Accrual
-- Date: 2026-12-03
-- ==============================================================================

-- Ensure WFH accrues 1 day at the beginning of every month (alongside CL, SL, EL = 3 leaves + 1 WFH/month)
UPDATE public.hrm_leave_types
SET monthly_accrual = 1
WHERE code = 'WFH' AND monthly_accrual = 0;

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
  IF NOT (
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

  -- 1. Seed Standard Working Policy
  INSERT INTO public.hrm_work_policies (
    organization_id, name, work_days, standard_day_hours, break_hours,
    net_work_hours, permitted_variation_hours, shortfall_half_day_min_hours,
    shortfall_half_day_max_hours, shortfall_full_day_min_hours,
    advance_notice_days, joining_cutoff_day, policy_year_start_month, is_active
  ) VALUES (
    p_org_id, 'Standard Working Policy', '{1,2,3,4,5}', 9.00, 1.00,
    8.00, 1.00, 1.00, 4.00, 4.00, 1, 15, 1, true
  )
  ON CONFLICT (organization_id, name) DO NOTHING;

  -- 2. Seed all 7 Leave & WFH Types (3 leaves/month: CL+SL+EL = 1+1+1, plus 1 WFH/month)
  INSERT INTO public.hrm_leave_types (
    organization_id, code, name, annual_quota, monthly_accrual,
    max_carry_forward, encashable_at_year_end, encashable_on_exit,
    allow_half_day, allow_advance_credit, is_paid, is_active
  ) VALUES
    (p_org_id, 'CL',        'Casual Leave',    12, 1, 0,  true,  false, true,  true,  true,  true),
    (p_org_id, 'SL',        'Sick Leave',      12, 1, 0,  true,  false, true,  true,  true,  true),
    (p_org_id, 'EL',        'Earned Leave',    12, 1, 30, true,  true,  true,  true,  true,  true),
    (p_org_id, 'WFH',       'Work From Home',  12, 1, 0,  false, false, true,  false, true,  true),
    (p_org_id, 'LOP',       'Loss of Pay',     0,  0, 0,  false, false, true,  false, false, true),
    (p_org_id, 'MATERNITY', 'Maternity Leave', 182,0, 0,  false, false, false, false, true,  true),
    (p_org_id, 'PATERNITY', 'Paternity Leave', 20, 0, 0,  false, false, false, false, true,  true)
  ON CONFLICT (organization_id, code) DO UPDATE SET
    monthly_accrual = EXCLUDED.monthly_accrual;

  -- 3. Initialize or sync current-year leave balances up to current month for all approved members
  FOR v_member IN
    SELECT om.id AS member_id, ep.joining_date
    FROM public.organization_members om
    LEFT JOIN public.hrm_employee_profiles ep ON ep.organization_member_id = om.id
    WHERE om.organization_id = p_org_id AND om.status = 'approved'
  LOOP
    v_join_date := v_member.joining_date;

    FOR v_lt IN
      SELECT * FROM public.hrm_leave_types
      WHERE organization_id = p_org_id AND is_active = true
        AND code NOT IN ('LOP', 'MATERNITY', 'PATERNITY')
    LOOP
      v_alloc := v_lt.annual_quota;

      IF v_lt.monthly_accrual > 0 THEN
        IF v_join_date IS NOT NULL AND EXTRACT(YEAR FROM v_join_date)::INT = v_year THEN
          v_join_month := EXTRACT(MONTH FROM v_join_date)::INT;
          v_join_day := EXTRACT(DAY FROM v_join_date)::INT;
          IF v_join_month <= v_month THEN
            v_alloc := ((v_month - v_join_month) + CASE WHEN v_join_day <= 15 THEN 1.0 ELSE 0.5 END) * v_lt.monthly_accrual;
          ELSE
            v_alloc := 0;
          END IF;
        ELSE
          v_alloc := v_month * v_lt.monthly_accrual;
        END IF;
      END IF;

      INSERT INTO public.hrm_leave_balances (
        organization_id, organization_member_id, leave_type_id, year, allocated_days
      ) VALUES (
        p_org_id, v_member.member_id, v_lt.id, v_year, v_alloc
      )
      ON CONFLICT (organization_member_id, leave_type_id, year) DO UPDATE SET
        allocated_days = GREATEST(public.hrm_leave_balances.allocated_days, EXCLUDED.allocated_days),
        updated_at = timezone('utc'::text, now());
    END LOOP;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
