-- ==============================================================================
-- Migration: Super Admin Organization Deletion RPC
-- Allows Super Admins to permanently delete an organization without being
-- blocked by the "Cannot demote or remove the last active Owner" trigger on
-- organization_members during cascade deletion.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.delete_organization_by_super_admin(p_org_id UUID)
RETURNS VOID AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Super Admin access required';
  END IF;

  -- Temporarily disable user triggers on organization_members within this transaction
  -- so removing the last Owner during whole-org deletion is permitted.
  ALTER TABLE public.organization_members DISABLE TRIGGER USER;

  BEGIN
    DELETE FROM public.organization_members WHERE organization_id = p_org_id;
    DELETE FROM public.organizations WHERE id = p_org_id;
  EXCEPTION WHEN OTHERS THEN
    ALTER TABLE public.organization_members ENABLE TRIGGER USER;
    RAISE;
  END;

  ALTER TABLE public.organization_members ENABLE TRIGGER USER;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
