-- ==============================================================================
-- Migration: Re-enable arunkumar@vhan.co.in as hidden Developer Super Admin
-- Grants universal org visibility & RLS access alongside arunkumar@vhanbe.com,
-- while HIDDEN_ACCOUNT_EMAILS keeps it hidden from org member/directory UIs.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(
    (auth.jwt() ->> 'email') ILIKE 'arunkumar@vhanbe.com'
    OR (auth.jwt() ->> 'email') ILIKE 'arunkumar@vhan.co.in',
    false
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION public.check_user_org_creation_limit()
RETURNS TRIGGER AS $$
DECLARE
  creator_email TEXT;
  existing_org_count INT;
BEGIN
  SELECT email INTO creator_email FROM auth.users WHERE id = NEW.created_by;
  IF creator_email IS NULL THEN
    SELECT email INTO creator_email FROM public.profiles WHERE id = NEW.created_by;
  END IF;

  -- Platform Super Admins / Developer account are exempt from the 1-organization limit
  IF creator_email ILIKE 'arunkumar@vhanbe.com' OR creator_email ILIKE 'arunkumar@vhan.co.in' THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO existing_org_count
  FROM public.organizations
  WHERE created_by = NEW.created_by;

  IF existing_org_count >= 1 THEN
    RAISE EXCEPTION 'Organization creation limit reached: You can only create 1 organization of your own. You may still join existing organizations if invited.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP POLICY IF EXISTS "Super admins manage org creation invites" ON public.organization_creation_invites;
CREATE POLICY "Super admins manage org creation invites"
ON public.organization_creation_invites
FOR ALL
TO authenticated
USING (
  (SELECT email FROM auth.users WHERE id = auth.uid()) ILIKE 'arunkumar@vhanbe.com'
  OR (SELECT email FROM auth.users WHERE id = auth.uid()) ILIKE 'arunkumar@vhan.co.in'
  OR lower(email) = (SELECT lower(email) FROM auth.users WHERE id = auth.uid())
);
