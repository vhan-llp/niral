-- ==============================================================================
-- Migration: Add 'HR' Role to Organization Members, Invitations & HRM RLS
-- Date: 2026-12-03
-- ==============================================================================

-- 1. Update organization_members.role CHECK constraint to include 'HR'
ALTER TABLE public.organization_members
  DROP CONSTRAINT IF EXISTS organization_members_role_check;

ALTER TABLE public.organization_members
  ADD CONSTRAINT organization_members_role_check
  CHECK (role = ANY (ARRAY['Owner'::text, 'Admin'::text, 'HR'::text, 'Manager'::text, 'Employee'::text, 'Intern'::text, 'Viewer'::text]));

-- 2. Update organization_invitations.role CHECK constraint to include 'HR' and 'Intern'
ALTER TABLE public.organization_invitations
  DROP CONSTRAINT IF EXISTS organization_invitations_role_check;

ALTER TABLE public.organization_invitations
  ADD CONSTRAINT organization_invitations_role_check
  CHECK (role = ANY (ARRAY['Owner'::text, 'Admin'::text, 'HR'::text, 'Manager'::text, 'Employee'::text, 'Intern'::text, 'Viewer'::text]));

-- 3. Allow 'HR' alongside 'Owner' and 'Admin' in HRM management RLS
CREATE OR REPLACE FUNCTION public.is_hrm_org_admin(p_org_id UUID)
RETURNS BOOLEAN AS $$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.organization_id = p_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'approved'
      AND LOWER(om.role) IN ('owner', 'admin', 'hr', 'org_admin', 'super_admin')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;
