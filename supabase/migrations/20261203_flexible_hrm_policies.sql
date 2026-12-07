-- ==============================================================================
-- Migration: Flexible Multi-Policy HRM System
-- Supports any accrual cadence, unlimited leave types, custom work days,
-- sandwich rules, and per-employee policy assignment.
-- Date: 2026-12-03
-- ==============================================================================

-- 1. Extend hrm_work_policies
ALTER TABLE public.hrm_work_policies
  ADD COLUMN IF NOT EXISTS count_sandwich_days BOOLEAN NOT NULL DEFAULT false;

-- 2. Extend hrm_leave_types
ALTER TABLE public.hrm_leave_types
  ADD COLUMN IF NOT EXISTS accrual_cadence TEXT NOT NULL DEFAULT 'monthly'
    CHECK (accrual_cadence IN ('monthly', 'quarterly', 'annual_upfront', 'none')),
  ADD COLUMN IF NOT EXISTS is_unlimited BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'leave'
    CHECK (category IN ('leave', 'wfh', 'unpaid')),
  ADD COLUMN IF NOT EXISTS work_policy_id UUID REFERENCES public.hrm_work_policies(id) ON DELETE SET NULL;

-- Backfill category & accrual_cadence for existing rows
UPDATE public.hrm_leave_types
SET category = 'wfh'
WHERE UPPER(code) = 'WFH' AND category = 'leave';

UPDATE public.hrm_leave_types
SET category = 'unpaid', accrual_cadence = 'none'
WHERE (UPPER(code) = 'LOP' OR is_paid = false) AND category = 'leave';

UPDATE public.hrm_leave_types
SET accrual_cadence = 'annual_upfront'
WHERE monthly_accrual = 0 AND annual_quota > 0 AND accrual_cadence = 'monthly';

UPDATE public.hrm_leave_types
SET accrual_cadence = 'none'
WHERE monthly_accrual = 0 AND annual_quota = 0 AND accrual_cadence = 'monthly';

-- 3. Allow assigning a specific work policy per employee
ALTER TABLE public.hrm_employee_profiles
  ADD COLUMN IF NOT EXISTS work_policy_id UUID REFERENCES public.hrm_work_policies(id) ON DELETE SET NULL;

-- 4. Flexible balance initialization / accrual function supporting all cadences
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

  FOR v_member IN
    SELECT om.id AS member_id, ep.joining_date, ep.work_policy_id
    FROM public.organization_members om
    LEFT JOIN public.hrm_employee_profiles ep ON ep.organization_member_id = om.id
    WHERE om.organization_id = p_org_id AND om.status = 'approved'
  LOOP
    v_join_date := v_member.joining_date;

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
        IF v_join_date IS NOT NULL AND EXTRACT(YEAR FROM v_join_date)::INT = v_year THEN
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
        ELSE
          v_alloc := LEAST(v_lt.annual_quota, v_month * v_lt.monthly_accrual);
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
        allocated_days = GREATEST(public.hrm_leave_balances.allocated_days, EXCLUDED.allocated_days),
        updated_at = timezone('utc'::text, now());
    END LOOP;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
