-- ==============================================================================
-- Migration: Super Admin Full RLS Access Across Organizations, Apps & Invites
-- Date: 2026-12-01
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(
    (auth.jwt() ->> 'email') ILIKE 'arunkumar@vhanbe.com'
    OR (auth.jwt() ->> 'email') ILIKE 'arunkumar@vhan.co.in',
    false
  );
$$ LANGUAGE sql STABLE;

-- 1. organizations: Super Admins can view & create all organizations
DROP POLICY IF EXISTS "Super admins can view all organizations" ON public.organizations;
CREATE POLICY "Super admins can view all organizations"
ON public.organizations FOR SELECT
TO authenticated
USING (public.is_super_admin());

DROP POLICY IF EXISTS "Super admins can manage all organizations" ON public.organizations;
CREATE POLICY "Super admins can manage all organizations"
ON public.organizations FOR ALL
TO authenticated
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());

-- 2. organization_members: Super Admins can view & manage all memberships
DROP POLICY IF EXISTS "Super admins can manage all organization_members" ON public.organization_members;
CREATE POLICY "Super admins can manage all organization_members"
ON public.organization_members FOR ALL
TO authenticated
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());

-- 3. organization_apps: Super Admins can view & manage all org apps
DROP POLICY IF EXISTS "Super admins can manage all organization_apps" ON public.organization_apps;
CREATE POLICY "Super admins can manage all organization_apps"
ON public.organization_apps FOR ALL
TO authenticated
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());

-- 4. member_app_access: Super Admins can view & manage all member app access
DROP POLICY IF EXISTS "Super admins can manage all member_app_access" ON public.member_app_access;
CREATE POLICY "Super admins can manage all member_app_access"
ON public.member_app_access FOR ALL
TO authenticated
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());

-- 5. organization_app_requests: Super Admins can view & update all requests
DROP POLICY IF EXISTS "Super admins can manage all organization_app_requests" ON public.organization_app_requests;
CREATE POLICY "Super admins can manage all organization_app_requests"
ON public.organization_app_requests FOR ALL
TO authenticated
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());

-- 6. organization_creation_invites: Super Admins can view & manage all creation invites
ALTER TABLE public.organization_creation_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super admins can manage all organization_creation_invites" ON public.organization_creation_invites;
CREATE POLICY "Super admins can manage all organization_creation_invites"
ON public.organization_creation_invites FOR ALL
TO authenticated
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());
