-- ==============================================================================
-- Migration: Organization & App Creation Requests for Super Admin Approval
-- Date: 2026-12-01
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.organization_app_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  requester_email TEXT NOT NULL,
  requester_name TEXT,
  organization_name TEXT NOT NULL,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  requested_apps TEXT[] NOT NULL DEFAULT '{crm}', -- e.g. {'crm'}, {'hrm'}, {'crm','hrm'}
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_org_app_requests_status ON public.organization_app_requests (status);
CREATE INDEX IF NOT EXISTS idx_org_app_requests_user ON public.organization_app_requests (user_id);

ALTER TABLE public.organization_app_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own app requests" ON public.organization_app_requests;
CREATE POLICY "Users can view own app requests"
ON public.organization_app_requests FOR SELECT
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can create own app requests" ON public.organization_app_requests;
CREATE POLICY "Users can create own app requests"
ON public.organization_app_requests FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());
