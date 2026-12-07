-- ==============================================================================
-- Migration: Niral HRMS Core, Leave Management & Biometric Attendance
-- Date: 2026-12-01
-- ==============================================================================

-- 1. hrm_work_policies: Organization-level working hours & leave policy rules
CREATE TABLE IF NOT EXISTS public.hrm_work_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Standard Working Policy',
  work_days INT[] NOT NULL DEFAULT '{1,2,3,4,5}', -- 1=Mon .. 5=Fri
  standard_day_hours NUMERIC(4,2) NOT NULL DEFAULT 9.00, -- 8h work + 1h break
  break_hours NUMERIC(4,2) NOT NULL DEFAULT 1.00,
  net_work_hours NUMERIC(4,2) NOT NULL DEFAULT 8.00,
  permitted_variation_hours NUMERIC(4,2) NOT NULL DEFAULT 1.00, -- down to 7h
  shortfall_half_day_min_hours NUMERIC(4,2) NOT NULL DEFAULT 1.00,
  shortfall_half_day_max_hours NUMERIC(4,2) NOT NULL DEFAULT 4.00,
  shortfall_full_day_min_hours NUMERIC(4,2) NOT NULL DEFAULT 4.00,
  advance_notice_days INT NOT NULL DEFAULT 1,
  joining_cutoff_day INT NOT NULL DEFAULT 15, -- <=15th full credit, >15th 0.5 credit
  policy_year_start_month INT NOT NULL DEFAULT 1, -- January
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (organization_id, name)
);

-- 2. hrm_employee_profiles: Extends organization_members with HRM & biometric fields
CREATE TABLE IF NOT EXISTS public.hrm_employee_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  organization_member_id UUID NOT NULL REFERENCES public.organization_members(id) ON DELETE CASCADE,
  reporting_manager_id UUID REFERENCES public.organization_members(id) ON DELETE SET NULL,
  biometric_user_id TEXT, -- User ID enrolled on Team Office Bio Park B100
  department TEXT,
  designation TEXT,
  joining_date DATE,
  gender TEXT CHECK (gender IN ('male', 'female', 'other')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (organization_member_id),
  UNIQUE (organization_id, biometric_user_id)
);

CREATE INDEX IF NOT EXISTS idx_hrm_emp_org ON public.hrm_employee_profiles (organization_id);

-- 3. hrm_leave_types: Configurable leave & WFH types per organization
CREATE TABLE IF NOT EXISTS public.hrm_leave_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL, -- CL, SL, EL, WFH, LOP, MATERNITY, PATERNITY
  name TEXT NOT NULL,
  annual_quota NUMERIC(5,2) NOT NULL DEFAULT 0,
  monthly_accrual NUMERIC(4,2) NOT NULL DEFAULT 0,
  max_carry_forward NUMERIC(5,2) NOT NULL DEFAULT 0,
  encashable_at_year_end BOOLEAN NOT NULL DEFAULT false,
  encashable_on_exit BOOLEAN NOT NULL DEFAULT false,
  allow_half_day BOOLEAN NOT NULL DEFAULT true,
  allow_advance_credit BOOLEAN NOT NULL DEFAULT false,
  is_paid BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (organization_id, code)
);

-- 4. hrm_leave_balances: Per-employee annual leave balances
CREATE TABLE IF NOT EXISTS public.hrm_leave_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  organization_member_id UUID NOT NULL REFERENCES public.organization_members(id) ON DELETE CASCADE,
  leave_type_id UUID NOT NULL REFERENCES public.hrm_leave_types(id) ON DELETE CASCADE,
  year INT NOT NULL,
  allocated_days NUMERIC(5,2) NOT NULL DEFAULT 0,
  carried_forward_days NUMERIC(5,2) NOT NULL DEFAULT 0,
  used_days NUMERIC(5,2) NOT NULL DEFAULT 0,
  advance_borrowed_days NUMERIC(5,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (organization_member_id, leave_type_id, year)
);

CREATE INDEX IF NOT EXISTS idx_hrm_balances_org_year ON public.hrm_leave_balances (organization_id, year);

-- 5. hrm_leave_requests: Leave & WFH applications + approvals
CREATE TABLE IF NOT EXISTS public.hrm_leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  organization_member_id UUID NOT NULL REFERENCES public.organization_members(id) ON DELETE CASCADE,
  leave_type_id UUID NOT NULL REFERENCES public.hrm_leave_types(id) ON DELETE RESTRICT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days NUMERIC(5,2) NOT NULL CHECK (total_days > 0),
  is_half_day BOOLEAN NOT NULL DEFAULT false,
  half_day_session TEXT CHECK (half_day_session IN ('first_half', 'second_half')),
  is_emergency BOOLEAN NOT NULL DEFAULT false,
  is_advance_credit BOOLEAN NOT NULL DEFAULT false,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by UUID REFERENCES public.organization_members(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_hrm_requests_org_status ON public.hrm_leave_requests (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_hrm_requests_member ON public.hrm_leave_requests (organization_member_id);

-- 6. hrm_holidays: Public holidays per organization & year (e.g. 12/year)
CREATE TABLE IF NOT EXISTS public.hrm_holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  year INT NOT NULL,
  holiday_date DATE NOT NULL,
  name TEXT NOT NULL,
  is_optional BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (organization_id, holiday_date)
);

-- 7. hrm_biometric_devices: Team Office Bio Park B100 & other cloud biometric devices
CREATE TABLE IF NOT EXISTS public.hrm_biometric_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  device_name TEXT NOT NULL,
  device_serial TEXT NOT NULL UNIQUE,
  model TEXT NOT NULL DEFAULT 'Team Office Bio Park B100',
  webhook_secret TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 8. hrm_attendance_logs: Raw & processed punch logs from biometric devices
CREATE TABLE IF NOT EXISTS public.hrm_attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  device_id UUID REFERENCES public.hrm_biometric_devices(id) ON DELETE SET NULL,
  organization_member_id UUID REFERENCES public.organization_members(id) ON DELETE SET NULL,
  biometric_user_id TEXT NOT NULL,
  punch_time TIMESTAMPTZ NOT NULL,
  work_date DATE NOT NULL,
  punch_type TEXT NOT NULL DEFAULT 'unknown' CHECK (punch_type IN ('in', 'out', 'unknown')),
  raw_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_hrm_att_org_date ON public.hrm_attendance_logs (organization_id, work_date);
CREATE INDEX IF NOT EXISTS idx_hrm_att_member_date ON public.hrm_attendance_logs (organization_member_id, work_date);

-- 9. Row-Level Security (RLS)
ALTER TABLE public.hrm_work_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_employee_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_leave_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_leave_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_biometric_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_attendance_logs ENABLE ROW LEVEL SECURITY;

-- Helper: Org members can read their org's HRM config & own records; admins/owners can manage
CREATE POLICY "Org members can view hrm_work_policies" ON public.hrm_work_policies FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_work_policies.organization_id AND om.user_id = auth.uid()));

CREATE POLICY "Org admins can manage hrm_work_policies" ON public.hrm_work_policies FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_work_policies.organization_id AND om.user_id = auth.uid() AND om.role IN ('owner', 'admin')));

CREATE POLICY "Org members can view hrm_employee_profiles" ON public.hrm_employee_profiles FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_employee_profiles.organization_id AND om.user_id = auth.uid()));

CREATE POLICY "Org admins can manage hrm_employee_profiles" ON public.hrm_employee_profiles FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_employee_profiles.organization_id AND om.user_id = auth.uid() AND om.role IN ('owner', 'admin')));

CREATE POLICY "Org members can view hrm_leave_types" ON public.hrm_leave_types FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_leave_types.organization_id AND om.user_id = auth.uid()));

CREATE POLICY "Org admins can manage hrm_leave_types" ON public.hrm_leave_types FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_leave_types.organization_id AND om.user_id = auth.uid() AND om.role IN ('owner', 'admin')));

CREATE POLICY "Org members can view hrm_leave_balances" ON public.hrm_leave_balances FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_leave_balances.organization_id AND om.user_id = auth.uid()));

CREATE POLICY "Org admins can manage hrm_leave_balances" ON public.hrm_leave_balances FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_leave_balances.organization_id AND om.user_id = auth.uid() AND om.role IN ('owner', 'admin')));

CREATE POLICY "Org members can view hrm_leave_requests" ON public.hrm_leave_requests FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_leave_requests.organization_id AND om.user_id = auth.uid()));

CREATE POLICY "Members can create own hrm_leave_requests" ON public.hrm_leave_requests FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.id = hrm_leave_requests.organization_member_id AND om.user_id = auth.uid()));

CREATE POLICY "Org admins can manage hrm_leave_requests" ON public.hrm_leave_requests FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_leave_requests.organization_id AND om.user_id = auth.uid() AND om.role IN ('owner', 'admin')));

CREATE POLICY "Org members can view hrm_holidays" ON public.hrm_holidays FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_holidays.organization_id AND om.user_id = auth.uid()));

CREATE POLICY "Org admins can manage hrm_holidays" ON public.hrm_holidays FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_holidays.organization_id AND om.user_id = auth.uid() AND om.role IN ('owner', 'admin')));

CREATE POLICY "Org admins can manage hrm_biometric_devices" ON public.hrm_biometric_devices FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_biometric_devices.organization_id AND om.user_id = auth.uid() AND om.role IN ('owner', 'admin')));

CREATE POLICY "Org members can view hrm_attendance_logs" ON public.hrm_attendance_logs FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = hrm_attendance_logs.organization_id AND om.user_id = auth.uid()));
