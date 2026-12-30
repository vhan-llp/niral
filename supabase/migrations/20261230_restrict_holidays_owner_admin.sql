-- ==============================================================================
-- Migration: Restrict hrm_holidays management to Owner and Admin only
-- ==============================================================================

DROP POLICY IF EXISTS "Org admins can manage hrm_holidays" ON public.hrm_holidays;
CREATE POLICY "Org admins can manage hrm_holidays"
ON public.hrm_holidays
FOR ALL
TO authenticated
USING (
  public.is_super_admin()
  OR EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.organization_id = hrm_holidays.organization_id
      AND om.user_id = auth.uid()
      AND om.status = 'approved'
      AND lower(om.role) IN ('owner', 'admin')
  )
)
WITH CHECK (
  public.is_super_admin()
  OR EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.organization_id = hrm_holidays.organization_id
      AND om.user_id = auth.uid()
      AND om.status = 'approved'
      AND lower(om.role) IN ('owner', 'admin')
  )
);
