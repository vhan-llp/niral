-- ==============================================================================
-- Migration: Apply VHAN Enterprises LLP Working Policy & 2027 Holiday Calendar
-- to Maryam test organization(s)
-- ==============================================================================

DO $$
DECLARE
  v_org RECORD;
BEGIN
  FOR v_org IN
    SELECT id FROM public.organizations
    WHERE lower(name) LIKE '%maryam%' OR lower(slug) LIKE '%maryam%'
  LOOP
    -- 1. Standard Working Policy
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

    -- 2. Leave & WFH Types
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

    -- 3. Recalculate current-year balances based on actual join dates
    PERFORM public.sync_hrm_balances_for_org(v_org.id);

    -- 4. 2027 Holiday Calendar (Tamil Nadu)
    INSERT INTO public.hrm_holidays (
      organization_id, year, holiday_date, name, is_optional
    ) VALUES
      (v_org.id, 2027, '2027-01-01', 'New Year''s Day', false),
      (v_org.id, 2027, '2027-01-15', 'Pongal', false),
      (v_org.id, 2027, '2027-01-16', 'Thiruvalluvar Day', false),
      (v_org.id, 2027, '2027-01-26', 'Republic Day', false),
      (v_org.id, 2027, '2027-03-10', 'Ramzan (Eid-ul-Fitr)', false),
      (v_org.id, 2027, '2027-04-14', 'Tamil New Year & Dr. Ambedkar Jayanti', false),
      (v_org.id, 2027, '2027-05-01', 'May Day / Labour Day', false),
      (v_org.id, 2027, '2027-08-15', 'Independence Day', false),
      (v_org.id, 2027, '2027-10-08', 'Ayudha Pooja', false),
      (v_org.id, 2027, '2027-10-09', 'Vijayadasami', false),
      (v_org.id, 2027, '2027-10-28', 'Deepavali (Diwali)', false),
      (v_org.id, 2027, '2027-12-25', 'Christmas Day', false)
    ON CONFLICT (organization_id, holiday_date) DO UPDATE SET
      year = EXCLUDED.year,
      name = EXCLUDED.name,
      is_optional = EXCLUDED.is_optional;
  END LOOP;
END $$;
