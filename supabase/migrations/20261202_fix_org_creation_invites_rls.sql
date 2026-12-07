-- ==============================================================================
-- Migration: Fix organization_creation_invites RLS (Remove direct auth.users query)
-- Date: 2026-12-02
-- ==============================================================================
-- The legacy policy "Super admins manage org creation invites" queried auth.users
-- directly, which causes:
--   code: '42501', message: 'permission denied for table users'
-- Replacing it with JWT-based checks (public.is_super_admin() and auth.jwt()).

DROP POLICY IF EXISTS "Super admins manage org creation invites" ON public.organization_creation_invites;

CREATE POLICY "Super admins manage org creation invites"
ON public.organization_creation_invites
FOR ALL
TO authenticated
USING (
  public.is_super_admin()
  OR lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
)
WITH CHECK (
  public.is_super_admin()
);
