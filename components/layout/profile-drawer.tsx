'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2,
  Check,
  Loader2,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useWorkspace } from '../providers/workspace-provider';
import { getAvailableAppsForMember } from '../../lib/services/app-service';
import { toast } from '../../lib/stores/toast-store';
import { cn } from '../../lib/utils';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '../ui/sheet';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Separator } from '../ui/separator';

interface ProfileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProfileDrawer({ open, onOpenChange }: ProfileDrawerProps) {
  const pathname = usePathname();
  const {
    currentUser,
    currentOrg,
    currentRole,
    memberships,
    switchOrganization,
    signOut,
    isSuperAdmin,
    effectiveOrgIds,
    isMultiOrgActive,
    isAllOrgsSelected,
    toggleOrgSelection,
    selectAllOrgs,
    selectCurrentOrgOnly,
  } = useWorkspace();

  const [orgSearch, setOrgSearch] = useState('');
  const [switchingOrgId, setSwitchingOrgId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) setOrgSearch('');
  }, [open]);

  const approvedMemberships = memberships.filter((m) => m.status === 'approved');
  const filteredMemberships = approvedMemberships.filter((m) =>
    m.organization.name.toLowerCase().includes(orgSearch.trim().toLowerCase())
  );

  const isHrmContext =
    pathname.startsWith('/hrm') ||
    ((pathname === '/team' || pathname === '/settings') &&
      typeof window !== 'undefined' &&
      sessionStorage.getItem('niral_active_app') === 'hrm');

  const handleSwitchOrg = async (orgId: string) => {
    if (orgId === currentOrg?.id) {
      onOpenChange(false);
      return;
    }
    setSwitchingOrgId(orgId);
    try {
      let redirectTo = '/crm/dashboard';
      if (pathname === '/apps') {
        redirectTo = '/apps';
      } else if (currentUser?.id) {
        const targetApps = await getAvailableAppsForMember(orgId, currentUser.id, isSuperAdmin);
        const preferredSlug = isHrmContext ? 'hrm' : 'crm';
        const match = targetApps.find((a) => a.slug === preferredSlug) ?? targetApps[0];
        redirectTo = match?.base_path ?? '/apps';
        try {
          if (match?.slug) sessionStorage.setItem('niral_active_app', match.slug);
        } catch {}
      } else if (isHrmContext) {
        redirectTo = '/hrm';
      }

      await switchOrganization(orgId, { redirectTo });
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to switch organization');
    } finally {
      setSwitchingOrgId(null);
    }
  };

  const initials =
    currentUser?.full_name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() ||
    currentUser?.email?.[0]?.toUpperCase() ||
    'U';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent onClose={() => onOpenChange(false)}>
        {/* Profile Header */}
        <SheetHeader className="pr-12">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={currentUser?.avatar_url} alt={currentUser?.full_name || 'User'} />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <SheetTitle className="truncate">
                {currentUser?.full_name || currentUser?.email?.split('@')[0] || 'User'}
              </SheetTitle>
              <SheetDescription className="truncate">{currentUser?.email}</SheetDescription>
              <div className="flex items-center gap-1.5 mt-1.5">
                {currentRole && <Badge variant="default">{currentRole}</Badge>}
                {isSuperAdmin && <Badge variant="secondary">Super Admin</Badge>}
              </div>
            </div>
          </div>
        </SheetHeader>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Switch Organization */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#697386]">
                Workspaces ({approvedMemberships.length})
              </span>
              <Link
                href={`/onboarding?from=${encodeURIComponent(pathname)}`}
                onClick={() => onOpenChange(false)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3659C9] hover:underline"
              >
                <Plus className="w-3 h-3" />
                <span>Add / Join</span>
              </Link>
            </div>

            {isSuperAdmin && approvedMemberships.length > 1 && (
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-md bg-[#F4F5F7] border border-[#E6E8EC]">
                  <button
                    type="button"
                    onClick={selectCurrentOrgOnly}
                    className={cn(
                      'px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer',
                      !isMultiOrgActive
                        ? 'bg-white text-[#0A0D14] shadow-2xs'
                        : 'text-[#646B7A] hover:text-[#0A0D14]'
                    )}
                  >
                    Single Org
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isMultiOrgActive) selectAllOrgs();
                    }}
                    className={cn(
                      'px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer',
                      isMultiOrgActive
                        ? 'bg-white text-[#0A0D14] shadow-2xs'
                        : 'text-[#646B7A] hover:text-[#0A0D14]'
                    )}
                  >
                    Multi-Org ({isMultiOrgActive ? effectiveOrgIds.length : approvedMemberships.length})
                  </button>
                </div>

                {isMultiOrgActive && (
                  <div className="flex items-center justify-between px-0.5 text-[11px] text-[#697386]">
                    <span>
                      Viewing {isAllOrgsSelected ? 'all' : effectiveOrgIds.length} of {approvedMemberships.length} orgs
                    </span>
                    {!isAllOrgsSelected ? (
                      <button
                        type="button"
                        onClick={selectAllOrgs}
                        className="text-[#3659C9] font-medium hover:underline cursor-pointer"
                      >
                        Select all
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={selectCurrentOrgOnly}
                        className="text-[#697386] hover:text-[#171B26] hover:underline cursor-pointer"
                      >
                        Current only
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {approvedMemberships.length > 4 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#9AA2B1] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={orgSearch}
                  onChange={(e) => setOrgSearch(e.target.value)}
                  placeholder="Filter organizations..."
                  className="h-8 pl-8"
                />
              </div>
            )}

            <div className="space-y-1 max-h-64 overflow-y-auto pr-0.5">
              {filteredMemberships.length === 0 ? (
                <p className="text-xs text-[#697386] py-3 text-center">
                  No matching organizations.
                </p>
              ) : (
                filteredMemberships.map((m) => {
                  const isCurrent = m.organization.id === currentOrg?.id;
                  const isIncluded = effectiveOrgIds.includes(m.organization.id);
                  const isBusy = switchingOrgId === m.organization.id;
                  const isRowHighlighted = isMultiOrgActive ? isIncluded : isCurrent;
                  return (
                    <button
                      key={m.organization.id}
                      type="button"
                      disabled={Boolean(switchingOrgId)}
                      onClick={() =>
                        isMultiOrgActive
                          ? toggleOrgSelection(m.organization.id)
                          : handleSwitchOrg(m.organization.id)
                      }
                      className={cn(
                        'w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer disabled:opacity-60',
                        isRowHighlighted
                          ? 'bg-[#F0F4FE] text-[#3659C9]'
                          : 'hover:bg-[#F7F8FA] text-[#171B26]'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-md border border-[#E7EAF0] bg-white flex items-center justify-center shrink-0 overflow-hidden">
                          {m.organization.logo_url ? (
                            <img
                              src={m.organization.logo_url}
                              alt={m.organization.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Building2 className="w-3.5 h-3.5 text-[#697386]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate flex items-center gap-1.5">
                            <span className="truncate">{m.organization.name}</span>
                            {isMultiOrgActive && isCurrent && (
                              <span className="text-[9px] font-medium px-1 py-0.2 rounded bg-white/80 text-[#3659C9] border border-[#C7D6F5] shrink-0">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#697386]">{m.role}</div>
                        </div>
                      </div>
                      {isMultiOrgActive ? (
                        <span
                          className={cn(
                            'w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors',
                            isIncluded
                              ? 'bg-[#3659C9] border-[#3659C9] text-white'
                              : 'bg-white border-[#D0D5DD]'
                          )}
                        >
                          {isIncluded && <Check className="w-3 h-3" />}
                        </span>
                      ) : isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#3659C9] shrink-0" />
                      ) : isCurrent ? (
                        <Check className="w-3.5 h-3.5 text-[#3659C9] shrink-0" />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {isSuperAdmin && (
            <>
              <Separator />
              <section className="space-y-1">
                <Link
                  href="/admin/requests"
                  onClick={() => onOpenChange(false)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-[#171B26] hover:bg-[#F7F8FA] transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#3659C9]" />
                  <span>Super Admin Console</span>
                </Link>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <SheetFooter>
          <Button
            variant="ghost"
            className="w-full justify-start text-[#B91C1C] hover:text-[#B91C1C] hover:bg-red-50"
            onClick={() => {
              onOpenChange(false);
              signOut();
            }}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
