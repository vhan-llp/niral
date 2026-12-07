-- ==============================================================================
-- Migration: Allow members to cancel their own pending/approved leave requests
-- Date: 2026-12-03
-- ==============================================================================

DROP POLICY IF EXISTS "Members can cancel own hrm_leave_requests" ON public.hrm_leave_requests;

CREATE POLICY "Members can cancel own hrm_leave_requests"
ON public.hrm_leave_requests
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.id = hrm_leave_requests.organization_member_id
      AND om.user_id = auth.uid()
      AND om.status = 'approved'
  )
)
WITH CHECK (
  status = 'cancelled'
  AND EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.id = hrm_leave_requests.organization_member_id
      AND om.user_id = auth.uid()
      AND om.status = 'approved'
  )
);
