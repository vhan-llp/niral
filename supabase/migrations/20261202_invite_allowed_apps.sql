-- ==============================================================================
-- Migration: Add allowed_apps (CRM / HRM / Both) to organization_creation_invites
-- Date: 2026-12-02
-- ==============================================================================

ALTER TABLE public.organization_creation_invites
ADD COLUMN IF NOT EXISTS allowed_apps TEXT[] NOT NULL DEFAULT '{crm,hrm}';

-- Allow invited users to read their own pending invite to see allowed_apps
DROP POLICY IF EXISTS "Invitees can view own creation invites" ON public.organization_creation_invites;
CREATE POLICY "Invitees can view own creation invites"
ON public.organization_creation_invites FOR SELECT
TO authenticated
USING (lower(email) = lower(auth.jwt() ->> 'email'));
