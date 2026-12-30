'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Calendar,
  // Clock, // Attendance disabled for now
  Users,
  CalendarDays,
  Settings,
  UserCheck,
  Building,
  Building2,
  Lock,
  Inbox,
  PieChart,
} from 'lucide-react';
import { Sidebar, SidebarNavItem } from './sidebar';
import { Header } from './header';
import { ToastContainer } from '../ui/toast-container';
import { Button } from '../ui/button';
import { useWorkspace } from '../providers/workspace-provider';
import { getHrmEnabledOrgIds, peekEnabledOrgIdsForApp } from '../../lib/services/app-service';
import { hasPermission } from '../../lib/permissions';
import { toast } from '../../lib/stores/toast-store';

const hrmNav = [
  { name: 'Leave & WFH', href: '/hrm', icon: Calendar, roles: null },
  { name: 'Team Calendar', href: '/hrm/calendar', icon: CalendarDays, roles: null },
  { name: 'Team Requests', href: '/hrm/team-requests', icon: Inbox, roles: ['owner', 'admin', 'hr', 'manager'] },
  // { name: 'Attendance', href: '/hrm/attendance', icon: Clock, roles: null },
  { name: 'Directory', href: '/hrm/employees', icon: Users, roles: ['owner', 'admin', 'hr', 'manager'] },
  { name: 'Holidays', href: '/hrm/holidays', icon: CalendarDays, roles: null },
  { name: 'Reports', href: '/hrm/reports', icon: PieChart, roles: ['owner', 'admin', 'hr', 'manager'] },
  { name: 'Policy Settings', href: '/hrm/settings', icon: Settings, roles: ['owner', 'admin', 'hr'] },
];

const orgNav = [
  { name: 'Team & Invites', employeeName: 'Team Members', href: '/team?app=hrm', icon: UserCheck, adminOnly: true },
];

export function HrmAccessRestricted({
  description = 'You do not have permission to access this page.',
}: {
  description?: string;
}) {
  return (
    <div className="max-w-lg mx-auto my-12 rounded-lg border border-[#E7EAF0] bg-white p-8 text-center space-y-3">
      <div className="w-10 h-10 rounded-lg bg-[#F1F3F7] mx-auto flex items-center justify-center">
        <Lock className="w-5 h-5 text-[#697386]" />
      </div>
      <h1 className="text-lg font-semibold text-[#171B26]">Access Restricted</h1>
      <p className="text-sm text-[#697386]">{description}</p>
      <div className="pt-1">
        <Link
          href="/hrm"
          className="inline-flex items-center px-4 py-2 rounded-md bg-[#0A0D14] hover:bg-[#1E2433] text-white text-xs font-medium transition-colors"
        >
          Back to Leave &amp; WFH
        </Link>
      </div>
    </div>
  );
}

export function HrmShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const {
    currentUser,
    currentOrg,
    currentRole,
    currentStatus,
    memberships,
    switchOrganization,
    isLoading,
  } = useWorkspace();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [hrmOrgIds, setHrmOrgIds] = useState<Set<string>>(() => {
    const ids = memberships.map((m) => m.organization.id);
    return peekEnabledOrgIdsForApp('hrm', ids) ?? new Set();
  });
  const [checkingApps, setCheckingApps] = useState<boolean>(() => {
    const ids = memberships.map((m) => m.organization.id);
    if (ids.length === 0) return false;
    return peekEnabledOrgIdsForApp('hrm', ids) === null;
  });
  const [activating, setActivating] = useState(false);

  const isAdmin = hasPermission(currentRole, currentStatus, 'members:manage_roles');
  const roleLower = (currentRole ?? '').toLowerCase();
  const canViewTeamRequests =
    currentStatus === 'approved' && ['owner', 'admin', 'hr', 'manager'].includes(roleLower);

  useEffect(() => {
    if (!isLoading && (!currentUser || !currentOrg)) {
      router.replace('/onboarding?app=hrm');
    }
  }, [isLoading, currentUser, currentOrg, router]);

  const refreshHrmOrgs = useCallback(async () => {
    const ids = memberships.map((m) => m.organization.id);
    if (ids.length === 0) {
      setHrmOrgIds(new Set());
      setCheckingApps(false);
      return;
    }
    const cached = peekEnabledOrgIdsForApp('hrm', ids);
    if (cached) {
      setHrmOrgIds(cached);
      setCheckingApps(false);
      return;
    }
    setCheckingApps(true);
    const enabledSet = await getHrmEnabledOrgIds(ids);
    setHrmOrgIds(enabledSet);
    setCheckingApps(false);
  }, [memberships]);

  useEffect(() => {
    refreshHrmOrgs();
  }, [refreshHrmOrgs]);

  const hrmMemberships = memberships.filter((m) => hrmOrgIds.has(m.organization.id));
  const isCurrentOrgHrmEnabled = currentOrg ? hrmOrgIds.has(currentOrg.id) : false;

  async function handleRequestHrm() {
    if (!currentOrg?.id) return;
    setActivating(true);
    try {
      const res = await fetch('/api/admin/app-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_id: currentOrg.id,
          organization_name: currentOrg.name,
          requested_apps: ['hrm'],
          note: 'Requested HRM access from Niral HRM gate',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to submit request');
      toast.success(`HRM request sent to Super Admin for ${currentOrg.name}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to request HRM');
    } finally {
      setActivating(false);
    }
  }

  const primaryItems: SidebarNavItem[] = hrmNav
    .filter(
      (item) =>
        !item.roles ||
        (currentStatus === 'approved' && item.roles.includes(roleLower))
    )
    .map((item) => ({ name: item.name, href: item.href, icon: item.icon }));

  const secondaryItems: SidebarNavItem[] = orgNav
    .filter((item) => !item.adminOnly || isAdmin)
    .map((item) => ({
      name: !canViewTeamRequests ? item.employeeName : item.name,
      href: item.href,
      icon: item.icon,
    }));

  return (
    <div className="h-[100dvh] flex bg-[#F7F8FA] overflow-hidden">
      <Sidebar
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        navItems={primaryItems}
        secondaryLabel="Organization"
        secondaryItems={secondaryItems}
        brandLabel="LMS"
        brandHref="/apps"
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-[100dvh] overflow-hidden">
        <Header onOpenMobileSidebar={() => setMobileOpen(true)} />
        <main className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5">
          {(currentOrg as any)?.is_disabled ? (
            <div className="max-w-lg mx-auto my-12 p-8 rounded-lg border border-[#E7EAF0] bg-white text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-red-50 text-red-600 mx-auto flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#171B26]">Organization Currently Disabled</h2>
                <p className="text-sm text-[#697386] mt-1">
                  <strong>{currentOrg?.name}</strong> is currently disabled by the platform administrator. Your data is preserved—contact Niral support to re-enable it.
                </p>
              </div>
              <Link
                href="/apps"
                className="inline-block px-4 py-2 rounded-md border border-[#E7EAF0] text-xs font-medium text-[#171B26] hover:bg-[#F7F8FA]"
              >
                Back to App Launcher
              </Link>
            </div>
          ) : isLoading || checkingApps ? (
            <div className="space-y-5 animate-pulse">
              <div className="h-7 w-48 rounded-md bg-slate-200/80" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-24 rounded-lg bg-white border border-[#E7EAF0] p-4 space-y-2.5">
                    <div className="h-3 w-20 rounded bg-slate-200/80" />
                    <div className="h-6 w-24 rounded bg-slate-200/90" />
                  </div>
                ))}
              </div>
              <div className="h-64 rounded-lg bg-white border border-[#E7EAF0] p-6 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-10 w-full rounded-md bg-slate-100" />
                ))}
              </div>
            </div>
          ) : !isCurrentOrgHrmEnabled ? (
            <div className="max-w-lg mx-auto my-12 p-8 rounded-lg border border-[#E7EAF0] bg-white text-center space-y-4">
              <div className="w-11 h-11 rounded-lg bg-[#F1F3F7] mx-auto flex items-center justify-center">
                <Lock className="w-5 h-5 text-[#697386]" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#171B26]">
                  People is not enabled for {currentOrg?.name ?? 'this organization'}
                </h2>
                <p className="text-sm text-[#697386] mt-1">
                  Switch to a People-enabled organization or request access for this workspace.
                </p>
              </div>

              {hrmMemberships.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="text-xs font-medium text-[#697386]">
                    Switch to a People-enabled organization:
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {hrmMemberships.map((m) => (
                      <Button
                        key={m.organization.id}
                        variant="outline"
                        size="sm"
                        onClick={() => switchOrganization(m.organization.id, { redirectTo: '/hrm' })}
                      >
                        <Building2 className="w-3.5 h-3.5 text-[#3659C9]" />
                        <span>{m.organization.name}</span>
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 flex flex-wrap justify-center gap-2">
                {isAdmin && currentOrg && (
                  <Button
                    onClick={handleRequestHrm}
                    disabled={activating}
                  >
                    {activating ? 'Sending Request...' : `Request People for ${currentOrg.name}`}
                  </Button>
                )}
                <Link
                  href="/apps"
                  className="px-4 py-2 rounded-md border border-[#E7EAF0] text-xs font-medium text-[#171B26] hover:bg-[#F7F8FA]"
                >
                  Back to App Launcher
                </Link>
              </div>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          )}
        </main>
      </div>
      <ToastContainer />
    </div>
  );
}
