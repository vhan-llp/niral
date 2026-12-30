-- ==============================================================================
-- Migration: VHAN Enterprises LLP Annual Holiday Calendar – 2027 (Tamil Nadu)
-- Statutory Adherence: Tamil Nadu Industrial Establishments (National,
-- Festival and Special Holidays) Act, 1958
-- ==============================================================================

DO $$
DECLARE
  v_org RECORD;
BEGIN
  FOR v_org IN
    SELECT id FROM public.organizations
    WHERE lower(name) LIKE '%vhan%' OR lower(slug) LIKE '%vhan%'
  LOOP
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
