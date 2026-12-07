-- ==============================================================================
-- Migration: Fix HRM RLS Policies (Case-insensitive Owner/Admin + Super Admin)
-- Date: 2026-12-02
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.is_hrm_org_admin(p_org_id UUID)
RETURNS BOOLEAN AS $$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.organization_id = p_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'approved'
      AND LOWER(om.role) IN ('owner', 'admin', 'org_admin', 'super_admin')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 1. hrm_work_policies
DROP POLICY IF EXISTS "Org admins can manage hrm_work_policies" ON public.hrm_work_policies;
CREATE POLICY "Org admins can manage hrm_work_policies"
ON public.hrm_work_policies FOR ALL TO authenticated
USING (public.is_hrm_org_admin(organization_id))
WITH CHECK (public.is_hrm_org_admin(organization_id));

-- 2. hrm_employee_profiles
DROP POLICY IF EXISTS "Org admins can manage hrm_employee_profiles" ON public.hrm_employee_profiles;
CREATE POLICY "Org admins can manage hrm_employee_profiles"
ON public.hrm_employee_profiles FOR ALL TO authenticated
USING (public.is_hrm_org_admin(organization_id))
WITH CHECK (public.is_hrm_org_admin(organization_id));

-- 3. hrm_leave_types
DROP POLICY IF EXISTS "Org admins can manage hrm_leave_types" ON public.hrm_leave_types;
CREATE POLICY "Org admins can manage hrm_leave_types"
ON public.hrm_leave_types FOR ALL TO authenticated
USING (public.is_hrm_org_admin(organization_id))
WITH CHECK (public.is_hrm_org_admin(organization_id));

-- 4. hrm_leave_balances
DROP POLICY IF EXISTS "Org admins can manage hrm_leave_balances" ON public.hrm_leave_balances;
CREATE POLICY "Org admins can manage hrm_leave_balances"
ON public.hrm_leave_balances FOR ALL TO authenticated
USING (public.is_hrm_org_admin(organization_id))
WITH CHECK (public.is_hrm_org_admin(organization_id));

-- 5. hrm_leave_requests
DROP POLICY IF EXISTS "Org admins can manage hrm_leave_requests" ON public.hrm_leave_requests;
CREATE POLICY "Org admins can manage hrm_leave_requests"
ON public.hrm_leave_requests FOR ALL TO authenticated
USING (public.is_hrm_org_admin(organization_id))
WITH CHECK (public.is_hrm_org_admin(organization_id));

-- 6. hrm_holidays
DROP POLICY IF EXISTS "Org admins can manage hrm_holidays" ON public.hrm_holidays;
CREATE POLICY "Org admins can manage hrm_holidays"
ON public.hrm_holidays FOR ALL TO authenticated
USING (public.is_hrm_org_admin(organization_id))
WITH CHECK (public.is_hrm_org_admin(organization_id));

-- 7. hrm_biometric_devices
DROP POLICY IF EXISTS "Org admins can manage hrm_biometric_devices" ON public.hrm_biometric_devices;
CREATE POLICY "Org admins can manage hrm_biometric_devices"
ON public.hrm_biometric_devices FOR ALL TO authenticated
USING (public.is_hrm_org_admin(organization_id))
WITH CHECK (public.is_hrm_org_admin(organization_id));
