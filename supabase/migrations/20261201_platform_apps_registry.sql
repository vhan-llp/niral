-- ==============================================================================
-- Migration: Niral Platform App Registry, Org Apps & Member App Access
-- Date: 2026-12-01
-- ==============================================================================

-- 1. Table: apps (Platform-wide application catalogue)
CREATE TABLE IF NOT EXISTS public.apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  base_path TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Seed core Niral apps
INSERT INTO public.apps (slug, name, description, icon, base_path, is_active, sort_order)
VALUES
  ('crm', 'CRM', 'Customer relationships, leads, deals, and orders', 'briefcase', '/crm/dashboard', true, 1),
  ('hrm', 'HRM', 'Employees, leave management, and biometric attendance', 'users', '/hrm', true, 2)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  base_path = EXCLUDED.base_path,
  sort_order = EXCLUDED.sort_order;

-- 2. Table: organization_apps (Apps enabled per organization/workspace)
CREATE TABLE IF NOT EXISTS public.organization_apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT true,
  enabled_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (organization_id, app_id)
);

CREATE INDEX IF NOT EXISTS idx_organization_apps_org_id ON public.organization_apps (organization_id);

-- 3. Table: member_app_access (Per-member app access within an organization)
CREATE TABLE IF NOT EXISTS public.member_app_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_member_id UUID NOT NULL REFERENCES public.organization_members(id) ON DELETE CASCADE,
  organization_app_id UUID NOT NULL REFERENCES public.organization_apps(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (organization_member_id, organization_app_id)
);

CREATE INDEX IF NOT EXISTS idx_member_app_access_member_id ON public.member_app_access (organization_member_id);

-- 4. Backfill existing organizations & members with CRM enabled
INSERT INTO public.organization_apps (organization_id, app_id, enabled)
SELECT o.id, a.id, true
FROM public.organizations o
CROSS JOIN public.apps a
WHERE a.slug = 'crm'
ON CONFLICT (organization_id, app_id) DO NOTHING;

INSERT INTO public.member_app_access (organization_member_id, organization_app_id, enabled)
SELECT om.id, oa.id, true
FROM public.organization_members om
JOIN public.organization_apps oa ON oa.organization_id = om.organization_id
JOIN public.apps a ON a.id = oa.app_id
WHERE a.slug = 'crm' AND oa.enabled = true
ON CONFLICT (organization_member_id, organization_app_id) DO NOTHING;

-- 5. Triggers for new organizations & new members
CREATE OR REPLACE FUNCTION public.handle_new_organization_apps()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.organization_apps (organization_id, app_id, enabled)
  SELECT NEW.id, a.id, true
  FROM public.apps a
  WHERE a.slug = 'crm'
  ON CONFLICT (organization_id, app_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_handle_new_organization_apps ON public.organizations;
CREATE TRIGGER trg_handle_new_organization_apps
AFTER INSERT ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.handle_new_organization_apps();

CREATE OR REPLACE FUNCTION public.handle_new_member_app_access()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.member_app_access (organization_member_id, organization_app_id, enabled)
  SELECT NEW.id, oa.id, true
  FROM public.organization_apps oa
  WHERE oa.organization_id = NEW.organization_id AND oa.enabled = true
  ON CONFLICT (organization_member_id, organization_app_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_handle_new_member_app_access ON public.organization_members;
CREATE TRIGGER trg_handle_new_member_app_access
AFTER INSERT ON public.organization_members
FOR EACH ROW EXECUTE FUNCTION public.handle_new_member_app_access();

-- 6. Row-Level Security (RLS)
ALTER TABLE public.apps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_apps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_app_access ENABLE ROW LEVEL SECURITY;

-- apps: any authenticated user can read active apps
DROP POLICY IF EXISTS "Authenticated users can view apps" ON public.apps;
CREATE POLICY "Authenticated users can view apps"
ON public.apps FOR SELECT
TO authenticated
USING (is_active = true);

-- organization_apps: org members can view; owners/admins can manage
DROP POLICY IF EXISTS "Org members can view organization_apps" ON public.organization_apps;
CREATE POLICY "Org members can view organization_apps"
ON public.organization_apps FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.organization_id = organization_apps.organization_id
      AND om.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Org admins can manage organization_apps" ON public.organization_apps;
CREATE POLICY "Org admins can manage organization_apps"
ON public.organization_apps FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.organization_id = organization_apps.organization_id
      AND om.user_id = auth.uid()
      AND om.role IN ('owner', 'admin')
  )
);

-- member_app_access: org members can view their org's access; owners/admins can manage
DROP POLICY IF EXISTS "Org members can view member_app_access" ON public.member_app_access;
CREATE POLICY "Org members can view member_app_access"
ON public.member_app_access FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.organization_members om_target
    JOIN public.organization_members om_self
      ON om_self.organization_id = om_target.organization_id
    WHERE om_target.id = member_app_access.organization_member_id
      AND om_self.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Org admins can manage member_app_access" ON public.member_app_access;
CREATE POLICY "Org admins can manage member_app_access"
ON public.member_app_access FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.organization_members om_target
    JOIN public.organization_members om_self
      ON om_self.organization_id = om_target.organization_id
    WHERE om_target.id = member_app_access.organization_member_id
      AND om_self.user_id = auth.uid()
      AND om_self.role IN ('owner', 'admin')
  )
);
