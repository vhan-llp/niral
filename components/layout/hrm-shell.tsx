'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Calendar,
  Clock,
  Users,
  CalendarDays,
  Settings,
  UserCheck,
  Building,
  X,
  Building2,
  Lock,
  Sparkles,
  Inbox,
} from 'lucide-react';
import { AppSwitcher } from './app-switcher';
import { Header } from './header';
import { ToastContainer } from '../ui/toast-container';
import { useWorkspace } from '../providers/workspace-provider';
import { getHrmEnabledOrgIds } from '../../lib/services/app-service';
import { hasPermission } from '../../lib/permissions';
import { toast } from '../../lib/stores/toast-store';

const hrmNav = [
  { name: 'Leave & WFH', href: '/hrm', icon: Calendar, roles: null },
  { name: 'Team Requests', href: '/hrm/team-requests', icon: Inbox, roles: ['owner', 'admin', 'hr', 'manager'] },
  { name: 'Attendance', href: '/hrm/attendance', icon: Clock, roles: ['owner', 'admin', 'hr', 'manager'] },
  { name: 'Employees', href: '/hrm/employees', icon: Users, roles: ['owner', 'admin', 'hr', 'manager'] },
  { name: 'Holidays', href: '/hrm/holidays', icon: CalendarDays, roles: null },
  { name: 'Policy Settings', href: '/hrm/settings', icon: Settings, roles: ['owner', 'admin', 'hr'] },
];

const orgNav = [
  { name: 'Team & Invites', employeeName: 'Team Members', href: '/team?app=hrm', icon: UserCheck, adminOnly: false },
  { name: 'Org Settings', employeeName: 'Profile Settings', href: '/settings?app=hrm', icon: Building, adminOnly: false },
];

export function HrmAccessRestricted({
  description = 'You do not have permission to access this page.',
}: {
  description?: string;
}) {
  return (
    <div className="max-w-lg mx-auto my-12 rounded-xl border border-border bg-card p-8 text-center space-y-3">
      <div className="w-11 h-11 rounded-xl bg-muted mx-auto flex items-center justify-center">
        <Lock className="w-5 h-5 text-muted-foreground" />
      </div>
      <h1 className="text-lg font-semibold">Access Restricted</h1>
      <p className="text-sm text-muted-foreground">{description}</p>
      <div className="pt-1">
        <Link
          href="/hrm"
          className="inline-flex items-center px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium"
        >
          Back to Leave &amp; WFH
        </Link>
      </div>
    </div>
  );
}

export function HrmShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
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
  const [hrmOrgIds, setHrmOrgIds] = useState<Set<string>>(new Set());
  const [checkingApps, setCheckingApps] = useState(true);
  const [activating, setActivating] = useState(false);

  const isAdmin = hasPermission(currentRole, currentStatus, 'members:manage_roles');
  const roleLower = (currentRole ?? '').toLowerCase();
  const canViewTeamRequests =
    currentStatus === 'approved' && ['owner', 'admin', 'hr', 'manager'].includes(roleLower);

  useEffect(() => {
    try {
      sessionStorage.setItem('niral_active_app', 'hrm');
    } catch {}
  }, []);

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

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E7EAF0] w-60 select-none">
      {/* Brand Header matching CRM Sidebar */}
      <div className="h-14 px-4 border-b border-[#E7EAF0] flex items-center justify-between flex-shrink-0">
        <Link href="/apps" className="flex items-center space-x-2.5 group">
          <img
            src="/niral-icon.png"
            alt="Niral"
            className="w-7 h-7 object-contain"
          />
          <div className="flex items-center space-x-1.5">
            <img
              src="/niral-wordmark.png"
              alt="NIRAL"
              className="h-3.5 w-auto object-contain"
            />
            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-50 text-[#3659C9]">
              HRM
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 rounded-md text-[#697386] hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* HRM-only Organization Selector + App Switcher */}
      <div className="p-2.5 border-b border-[#E7EAF0] flex-shrink-0">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#697386] px-1 mb-1">
          HRM Organization
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={isCurrentOrgHrmEnabled && currentOrg ? currentOrg.id : ''}
            onChange={(e) => {
              if (e.target.value) switchOrganization(e.target.value);
            }}
            className="flex-1 min-w-0 rounded-lg border border-[#E7EAF0] bg-slate-50 px-2.5 py-2 text-xs font-semibold text-[#171B26] focus:border-[#3659C9] focus:outline-none"
          >
            {!isCurrentOrgHrmEnabled && (
              <option value="" disabled>
                Select HRM org...
              </option>
            )}
            {hrmMemberships.map((m) => (
              <option key={m.organization.id} value={m.organization.id}>
                {m.organization.name}
              </option>
            ))}
          </select>
          <AppSwitcher iconOnly />
        </div>
      </div>

      {/* Navigation matching CRM Sidebar */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {hrmNav
          .filter(
            (item) =>
              !item.roles ||
              (currentStatus === 'approved' && item.roles.includes(roleLower))
          )
          .map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center space-x-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#EEF2FF] text-[#1D3775] font-semibold'
                  : 'text-[#4F5B6B] hover:bg-slate-50 hover:text-[#171B26]'
              }`}
            >
              <Icon
                className={`w-4 h-4 flex-shrink-0 ${
                  isActive ? 'text-[#3659C9]' : 'text-[#8792A2]'
                }`}
              />
              <span>{item.name}</span>
            </Link>
          );
        })}

        <div className="pt-4 mt-4 border-t border-[#E7EAF0]">
          <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8792A2]">
            Organization
          </div>
          {orgNav
            .filter((item) => !item.adminOnly || isAdmin)
            .map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href.split('?')[0];
            const label = !canViewTeamRequests ? item.employeeName : item.name;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center space-x-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[#EEF2FF] text-[#1D3775] font-semibold'
                    : 'text-[#4F5B6B] hover:bg-slate-50 hover:text-[#171B26]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 flex-shrink-0 ${
                    isActive ? 'text-[#3659C9]' : 'text-[#8792A2]'
                  }`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );

  return (
    <div className="h-screen flex bg-slate-50 overflow-hidden">
      <aside className="hidden lg:block flex-shrink-0">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-screen overflow-hidden">
        <Header onOpenMobileSidebar={() => setMobileOpen(true)} />
        <main data-lenis-prevent className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 lg:p-8">
          {(currentOrg as any)?.is_disabled ? (
            <div className="max-w-lg mx-auto my-12 p-8 rounded-xl border border-slate-200 bg-white shadow-xs text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 mx-auto flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Organization Currently Disabled</h2>
                <p className="text-sm text-slate-600 mt-1">
                  <strong>{currentOrg?.name}</strong> is currently disabled by the platform administrator. Your data is preserved—contact Niral support to re-enable it.
                </p>
              </div>
              <Link
                href="/apps"
                className="inline-block px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Back to App Launcher
              </Link>
            </div>
          ) : isLoading || checkingApps ? (
            <div className="p-8 text-sm text-slate-500">
              Checking HRM workspace access...
            </div>
          ) : !isCurrentOrgHrmEnabled ? (
            <div className="max-w-lg mx-auto my-12 p-8 rounded-xl border border-slate-200 bg-white shadow-xs text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-slate-100 mx-auto flex items-center justify-center">
                <Lock className="w-5 h-5 text-slate-500" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  HRM is not enabled for {currentOrg?.name ?? 'this organization'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  CRM organizations do not appear in HRM unless they have registered for Niral HRM.
                </p>
              </div>

              {hrmMemberships.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="text-xs font-medium text-slate-500">
                    Switch to an HRM-enabled organization:
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {hrmMemberships.map((m) => (
                      <button
                        key={m.organization.id}
                        type="button"
                        onClick={() => switchOrganization(m.organization.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-sm hover:bg-slate-50 cursor-pointer"
                      >
                        <Building2 className="w-3.5 h-3.5 text-[#3659C9]" />
                        {m.organization.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 flex flex-wrap justify-center gap-2">
                {isAdmin && currentOrg && (
                  <button
                    type="button"
                    onClick={handleRequestHrm}
                    disabled={activating}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#3659C9] text-white text-sm font-medium hover:bg-[#2B47A1] disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    {activating ? 'Sending Request...' : `Request HRM for ${currentOrg.name}`}
                  </button>
                )}
                <Link
                  href="/apps"
                  className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Back to App Launcher
                </Link>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
      <ToastContainer />
    </div>
  );
}
