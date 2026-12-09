'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { MotionConfig } from 'framer-motion';
import { CRMService, invalidateCRMCache } from '../../lib/services/crm-service';
import { invalidateAppCache } from '../../lib/services/app-service';
import { invalidateHRMCache } from '../../lib/services/hrm-service';
import { useOrganizationStore } from '../../lib/stores/organization-store';
import { UserProfile, Organization, MemberRole, MemberStatus } from '../../lib/types/crm';
import { isSuperAdmin } from '../../lib/permissions';
import { useRouter, usePathname } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

interface WorkspaceContextType {
  currentUser: UserProfile | null;
  currentOrg: Organization | null;
  currentRole: MemberRole | null;
  currentStatus: MemberStatus | null;
  memberships: { organization: Organization; role: MemberRole; status: MemberStatus }[];
  isLoading: boolean;
  isSwitchingOrg: boolean;
  switchingOrgName: string | null;
  setCurrentOrg: (org: Organization, role: MemberRole, status: MemberStatus) => void;
  switchOrganization: (orgId: string, options?: { redirectTo?: string }) => Promise<void>;
  refreshWorkspace: (silent?: boolean, preferredOrgId?: string) => Promise<void>;
  signOut: () => Promise<void>;

  // Super Admin Multi-Organization Oversight
  isSuperAdmin: boolean;
  selectedOrgIds: string[];
  effectiveOrgIds: string[];
  isAllOrgsSelected: boolean;
  isMultiOrgActive: boolean;
  setSelectedOrgIds: (ids: string[]) => void;
  toggleOrgSelection: (orgId: string) => void;
  selectAllOrgs: () => void;
  selectCurrentOrgOnly: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

function getStoredActiveOrgId(): string | null {
  if (typeof window !== 'undefined') {
    try {
      const directId = localStorage.getItem('crm_current_org_id');
      if (directId) return directId;
    } catch {}
    try {
      const match = document.cookie.match(/(?:^|;\s*)active_org_id=([^;]+)/);
      if (match && match[1]) {
        return decodeURIComponent(match[1]);
      }
    } catch {}
    try {
      const raw = localStorage.getItem('crm_active_organization');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.state?.currentOrg?.id) {
          return parsed.state.currentOrg.id;
        }
      }
    } catch {}
  }
  return null;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  const {
    currentOrg,
    currentRole,
    currentStatus,
    memberships,
    setCurrentOrg,
    setMemberships,
    reset,
  } = useOrganizationStore();

  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSwitchingOrg, setIsSwitchingOrg] = useState(false);
  const [switchingOrgName, setSwitchingOrgName] = useState<string | null>(null);

  // Super Admin Multi-Organization Oversight
  const isSuper = isSuperAdmin(currentUser);

  const [selectedOrgIds, setSelectedOrgIdsState] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('crm_super_admin_selected_orgs');
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    return [];
  });

  const setSelectedOrgIds = useCallback((ids: string[]) => {
    setSelectedOrgIdsState(ids);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('crm_super_admin_selected_orgs', JSON.stringify(ids));
      } catch {}
    }
  }, []);

  const approvedMemberships = memberships.filter((m) => m.status === 'approved');
  const approvedOrgIds = approvedMemberships.map((m) => m.organization.id);

  // Ensure selectedOrgIds only retain valid org IDs that actually exist in memberships
  const validSelectedOrgIds =
    approvedOrgIds.length > 0 && selectedOrgIds.length > 0
      ? selectedOrgIds.filter((id) => approvedOrgIds.includes(id))
      : selectedOrgIds;

  // Multi-organization mode is ONLY active when the Super Admin explicitly selects multiple organizations
  // The system must NEVER change or expand the active organization on its own!
  const isMultiOrgActive = isSuper && validSelectedOrgIds.length > 1;
  const isAllOrgsSelected = isSuper && approvedMemberships.length > 0 && validSelectedOrgIds.length === approvedMemberships.length;

  const effectiveOrgIds = isMultiOrgActive
    ? validSelectedOrgIds
    : currentOrg?.id
    ? [currentOrg.id]
    : approvedOrgIds.length > 0
    ? [approvedOrgIds[0]]
    : [];

  const toggleOrgSelection = useCallback((orgId: string) => {
    setSelectedOrgIdsState((prev) => {
      const base =
        prev.length > 1
          ? prev
          : prev.length === 1 && (!currentOrg?.id || prev[0] === currentOrg.id)
          ? prev
          : currentOrg?.id
          ? [currentOrg.id]
          : [];
      let next: string[];
      if (base.includes(orgId)) {
        if (base.length <= 1) return base;
        next = base.filter((id) => id !== orgId);
      } else {
        next = [...base, orgId];
      }
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('crm_super_admin_selected_orgs', JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  }, [currentOrg?.id]);

  const selectAllOrgs = useCallback(() => {
    const allIds = approvedMemberships.map((m) => m.organization.id);
    setSelectedOrgIds(allIds);
  }, [approvedMemberships, setSelectedOrgIds]);

  const selectCurrentOrgOnly = useCallback(() => {
    if (currentOrg?.id) {
      setSelectedOrgIds([currentOrg.id]);
    }
  }, [currentOrg?.id, setSelectedOrgIds]);

  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = React.useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const inFlightRefreshRef = useRef<Promise<void> | null>(null);

  const refreshWorkspace = useCallback(async (silent: boolean = false, preferredOrgId?: string) => {
    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current;
    }

    const refreshPromise = (async () => {
      try {
        let user = await CRMService.getActiveUser();
        if (!user) {
          const supabase = createClient();
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user) {
            const u = session.user;
            user = {
              id: u.id,
              email: u.email || '',
              full_name: (u.user_metadata?.full_name as string) || (u.email ? u.email.split('@')[0] : 'User'),
              avatar_url: (u.user_metadata?.avatar_url as string) || null,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            };
          }
        }
        setCurrentUser(user);

        if (!user) {
          reset();
          const currentPath = pathnameRef.current;
          if (
            !currentPath.startsWith('/auth') &&
            currentPath !== '/login' &&
            currentPath !== '/register' &&
            !currentPath.startsWith('/invite') &&
            currentPath !== '/' &&
            !currentPath.startsWith('/onboarding')
          ) {
            router.push('/onboarding');
          }
          setIsLoading(false);
          return;
        }

        const userMemberships = await CRMService.getUserOrganizations(user.id);
        setMemberships(userMemberships);

        const approvedMemberships = userMemberships.filter((m) => m.status === 'approved');

        // Preserve the user's currently chosen organization strictly!
        // Check: 1) preferredOrgId, 2) Zustand store currentOrg, 3) localStorage / cookie storedOrgId
        const activeOrg = useOrganizationStore.getState().currentOrg;
        const storedOrgId = getStoredActiveOrgId();
        const targetId = preferredOrgId || activeOrg?.id || storedOrgId;

        let targetMembership = targetId
          ? approvedMemberships.find((m) => m.organization.id === targetId)
          : null;

        // If the current organization is pending, keep it without auto-switching away!
        if (!targetMembership && targetId) {
          const pending = userMemberships.find((m) => m.organization.id === targetId);
          if (pending) {
            targetMembership = pending;
          }
        }

        if (!targetMembership && (activeOrg?.id || storedOrgId)) {
          const orgStillExists = userMemberships.some((m) => m.organization.id === (activeOrg?.id || storedOrgId));
          if (orgStillExists) {
            return;
          }
          reset();
        }

        // If no valid active organization is selected yet (brand new login or old org removed),
        // pick the first available approved organization
        if (!targetMembership && approvedMemberships.length > 0) {
          targetMembership = approvedMemberships[0];
        }

        if (targetMembership) {
          const storeOrg = useOrganizationStore.getState().currentOrg;
          const storeRole = useOrganizationStore.getState().currentRole;
          const storeStatus = useOrganizationStore.getState().currentStatus;

          // CRUCIAL: Only update if organization details, role, or status have actually changed
          // Never trigger an organization change or re-render if the user is already in this org!
          const hasChanged =
            !storeOrg ||
            storeOrg.id !== targetMembership.organization.id ||
            storeRole !== targetMembership.role ||
            storeStatus !== targetMembership.status ||
            storeOrg.name !== targetMembership.organization.name ||
            storeOrg.logo_url !== targetMembership.organization.logo_url;

          if (hasChanged) {
            setCurrentOrg(targetMembership.organization, targetMembership.role, targetMembership.status);
          }
        } else if (userMemberships.length === 0) {
          const currentPath = pathnameRef.current;
          if (
            currentPath !== '/' &&
            !currentPath.startsWith('/onboarding') &&
            !currentPath.startsWith('/auth') &&
            !currentPath.startsWith('/invite')
          ) {
            router.push('/onboarding');
          }
        }
      } catch (err) {
        console.error('Failed to initialize workspace:', err);
      } finally {
        inFlightRefreshRef.current = null;
        setIsInitialized(true);
        setIsLoading(false);
      }
    })();

    inFlightRefreshRef.current = refreshPromise;
    return refreshPromise;
  }, [router, setCurrentOrg, setMemberships, reset]);

  useEffect(() => {
    const supabase = createClient();

    // Hydrate currentUser immediately from browser session cookie if present,
    // so landing/entry pages never flash "Sign in" when the auth cookie already exists.
    supabase.auth.getSession().then(({ data: { session }, error }: { data: { session: any }; error: any }) => {
      if (error?.code === 'refresh_token_not_found') {
        supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      }
      const storeOrg = useOrganizationStore.getState().currentOrg;
      if (session?.user) {
        const u = session.user;
        setCurrentUser((prev) =>
          prev ?? {
            id: u.id,
            email: u.email || '',
            full_name: (u.user_metadata?.full_name as string) || (u.email ? u.email.split('@')[0] : 'User'),
            avatar_url: (u.user_metadata?.avatar_url as string) || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
        );
        // Unblock pages immediately if org state is already hydrated from localStorage;
        // refreshWorkspace continues silently in the background to revalidate memberships/profile.
        if (storeOrg) {
          setIsInitialized(true);
          setIsLoading(false);
        }
      }
      refreshWorkspace(Boolean(storeOrg || currentOrg || session?.user));
    });

    // Listen to Supabase auth state changes in real time
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event: any) => {
      if (event === 'SIGNED_OUT') {
        invalidateCRMCache();
        invalidateAppCache();
        invalidateHRMCache();
        setCurrentUser(null);
        reset();
        router.push('/auth/login');
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        // Silent revalidation without triggering loading spinners
        refreshWorkspace(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const switchOrganization = async (orgId: string, options?: { redirectTo?: string }) => {
    let membership = memberships.find((m) => m.organization.id === orgId);

    // If not in local store yet, fetch fresh memberships directly from Supabase
    if (!membership) {
      const user = await CRMService.getActiveUser();
      if (user) {
        const freshMemberships = await CRMService.getUserOrganizations(user.id);
        setMemberships(freshMemberships);
        membership = freshMemberships.find((m) => m.organization.id === orgId);
      }
    }

    if (!membership) {
      throw new Error('Not a member of this organization');
    }

    if (membership.status !== 'approved') {
      throw new Error(`Your membership status in this organization is ${membership.status}`);
    }

    setIsSwitchingOrg(true);
    setSwitchingOrgName(membership.organization.name);

    // Invalidate CRM & App caches so the dashboard and modules load fresh data for the new organization
    invalidateCRMCache();
    invalidateAppCache();
    invalidateHRMCache();

    // Instant switch in Zustand store & cookie
    setCurrentOrg(membership.organization, membership.role, membership.status);

    // Focus active multi-org scope strictly on this selected organization
    setSelectedOrgIds([orgId]);

    // Land on the requested path or default dashboard of the newly chosen organization
    router.push(options?.redirectTo ?? '/crm/dashboard');

    setTimeout(() => {
      setIsSwitchingOrg(false);
      setSwitchingOrgName(null);
    }, 150);
  };

  const signOut = async () => {
    await CRMService.signOut();
    invalidateAppCache();
    reset();
    setCurrentUser(null);
    router.push('/auth/login');
  };

  return (
    <MotionConfig reducedMotion="user">
    <WorkspaceContext.Provider
      value={{
        currentUser,
        currentOrg,
        currentRole,
        currentStatus,
        memberships,
        isLoading: !isInitialized || isLoading,
        isSwitchingOrg,
        switchingOrgName,
        setCurrentOrg,
        switchOrganization,
        refreshWorkspace,
        signOut,
        // Super Admin Multi-Org Oversight
        isSuperAdmin: isSuper,
        selectedOrgIds,
        effectiveOrgIds,
        isAllOrgsSelected,
        isMultiOrgActive,
        setSelectedOrgIds,
        toggleOrgSelection,
        selectAllOrgs,
        selectCurrentOrgOnly,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
    </MotionConfig>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
