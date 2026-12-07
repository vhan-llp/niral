import { createClient } from '../supabase/client';

const appCache = new Map<string, { data: any; expiry: number }>();

function getAppCached<T>(key: string): T | null {
  const item = appCache.get(key);
  if (!item) return null;
  if (Date.now() > item.expiry) {
    appCache.delete(key);
    return null;
  }
  return item.data as T;
}

function setAppCached(key: string, data: any, ttlMs = 60000) {
  appCache.set(key, { data, expiry: Date.now() + ttlMs });
}

export function invalidateAppCache() {
  appCache.clear();
}

export function peekEnabledOrgIdsForApp(
  appSlug: 'crm' | 'hrm',
  orgIds: string[]
): Set<string> | null {
  if (orgIds.length === 0) return new Set();
  const key = `enabled_orgs_${appSlug}_${[...orgIds].sort().join(',')}`;
  return getAppCached<Set<string>>(key);
}

export interface NiralApp {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  base_path: string;
  sort_order: number;
}

const DEFAULT_CRM_FALLBACK: NiralApp = {
  id: 'default-crm',
  slug: 'crm',
  name: 'CRM',
  description: 'Customer relationships, leads, deals, and orders',
  icon: 'briefcase',
  base_path: '/crm/dashboard',
  sort_order: 1,
};

/**
 * Fetches active apps enabled for the organization.
 * Super Admins see all enabled org apps; regular members see enabled org apps
 * unless explicitly disabled in member_app_access.
 */
export async function getAvailableAppsForMember(
  organizationId: string,
  userId: string,
  isSuperAdmin = false
): Promise<NiralApp[]> {
  const cacheKey = `member_apps_${organizationId}_${userId}_${isSuperAdmin}`;
  const cached = getAppCached<NiralApp[]>(cacheKey);
  if (cached) return cached;

  try {
    const supabase = createClient();

    const { data: orgApps, error: orgAppsErr } = await supabase
      .from('organization_apps')
      .select('id, enabled, apps(id, slug, name, description, icon, base_path, is_active, sort_order)')
      .eq('organization_id', organizationId)
      .eq('enabled', true);

    if (orgAppsErr || !orgApps || orgApps.length === 0) {
      return [DEFAULT_CRM_FALLBACK];
    }

    let disabledOrgAppIds = new Set<string>();

    if (!isSuperAdmin) {
      const { data: member } = await supabase
        .from('organization_members')
        .select('id')
        .eq('organization_id', organizationId)
        .eq('user_id', userId)
        .maybeSingle();

      if (member) {
        const { data: accessRows } = await supabase
          .from('member_app_access')
          .select('organization_app_id, enabled')
          .eq('organization_member_id', member.id)
          .eq('enabled', false);

        disabledOrgAppIds = new Set(
          (accessRows ?? []).map((r: { organization_app_id: string }) => r.organization_app_id)
        );
      }
    }

    const apps: NiralApp[] = orgApps
      .filter((oa: any) => oa.apps && oa.apps.is_active && !disabledOrgAppIds.has(oa.id))
      .map((oa: any) => oa.apps as NiralApp)
      .sort((a: NiralApp, b: NiralApp) => a.sort_order - b.sort_order);

    const result = apps.length > 0 ? apps : [DEFAULT_CRM_FALLBACK];
    setAppCached(cacheKey, result);
    return result;
  } catch {
    return [DEFAULT_CRM_FALLBACK];
  }
}

export async function isAppEnabledForOrg(
  organizationId: string,
  appSlug: string
): Promise<boolean> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('organization_apps')
      .select('enabled, apps!inner(slug, is_active)')
      .eq('organization_id', organizationId)
      .eq('enabled', true)
      .eq('apps.slug', appSlug)
      .eq('apps.is_active', true)
      .maybeSingle();

    if (error) return false;
    return Boolean(data?.enabled);
  } catch {
    return false;
  }
}

export async function getEnabledOrgIdsForApp(
  appSlug: 'crm' | 'hrm',
  orgIds: string[]
): Promise<Set<string>> {
  if (orgIds.length === 0) return new Set();
  const cacheKey = `enabled_orgs_${appSlug}_${[...orgIds].sort().join(',')}`;
  const cached = getAppCached<Set<string>>(cacheKey);
  if (cached) return cached;

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('organization_apps')
      .select('organization_id, apps!inner(slug)')
      .in('organization_id', orgIds)
      .eq('enabled', true)
      .eq('apps.slug', appSlug);

    if (error || !data) return new Set();
    const result = new Set<string>(data.map((r: any) => r.organization_id));
    setAppCached(cacheKey, result);
    return result;
  } catch {
    return new Set();
  }
}

export async function getHrmEnabledOrgIds(orgIds: string[]): Promise<Set<string>> {
  return getEnabledOrgIdsForApp('hrm', orgIds);
}

export async function enableHrmForOrg(organizationId: string): Promise<void> {
  await setOrgAppEnabled(organizationId, 'hrm', true);
}

export async function setOrgAppEnabled(
  organizationId: string,
  appSlug: string,
  enabled: boolean
): Promise<void> {
  invalidateAppCache();
  const supabase = createClient();
  const { data: appRow, error: appErr } = await supabase
    .from('apps')
    .select('id')
    .eq('slug', appSlug)
    .single();
  if (appErr || !appRow) throw new Error(`${appSlug.toUpperCase()} app not found in registry`);

  const { data: orgApp, error: oaErr } = await supabase
    .from('organization_apps')
    .upsert(
      {
        organization_id: organizationId,
        app_id: appRow.id,
        enabled,
        enabled_at: enabled ? new Date().toISOString() : null,
      },
      { onConflict: 'organization_id,app_id' }
    )
    .select('id')
    .single();
  if (oaErr || !orgApp) throw oaErr ?? new Error(`Failed to update ${appSlug}`);

  if (enabled) {
    const { data: members } = await supabase
      .from('organization_members')
      .select('id')
      .eq('organization_id', organizationId)
      .eq('status', 'approved');

    if (members && members.length > 0) {
      await supabase.from('member_app_access').upsert(
        members.map((m: { id: string }) => ({
          organization_member_id: m.id,
          organization_app_id: orgApp.id,
          enabled: true,
        })),
        { onConflict: 'organization_member_id,organization_app_id' }
      );
    }
  }
}
