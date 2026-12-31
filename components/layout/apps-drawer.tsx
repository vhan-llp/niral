'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowRight, Briefcase, Check, LayoutGrid } from 'lucide-react';
import { useWorkspace } from '../providers/workspace-provider';
import { getAvailableAppsForMember, NiralApp } from '../../lib/services/app-service';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '../ui/sheet';
import { AppIcon, getAppTileClass } from '../ui/app-icon';
import { cn } from '../../lib/utils';

const APP_BRANDING: Record<string, { title: string; subtitle: string }> = {
  crm: {
    title: 'CRM',
    subtitle: 'Sales, contacts, leads & deal pipelines',
  },
  hrm: {
    title: 'LMS',
    subtitle: 'Leave, WFH, employees & biometric attendance',
  },
};

export function AppsDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, currentOrg, isSuperAdmin } = useWorkspace();
  const [apps, setApps] = useState<NiralApp[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !currentOrg?.id || !currentUser?.id) return;
    let active = true;
    setLoading(true);
    getAvailableAppsForMember(currentOrg.id, currentUser.id, isSuperAdmin)
      .then((list) => {
        if (active) setApps(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, currentOrg?.id, currentUser?.id, isSuperAdmin]);

  const isHrmContext =
    pathname.startsWith('/hrm') ||
    ((pathname === '/team' || pathname === '/settings') &&
      typeof window !== 'undefined' &&
      sessionStorage.getItem('niral_active_app') === 'hrm');

  const activeAppSlug = isHrmContext ? 'hrm' : 'crm';

  const handleOpenApp = (app: NiralApp) => {
    try {
      sessionStorage.setItem('niral_active_app', app.slug);
    } catch {}
    onOpenChange(false);
    router.push(app.base_path);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} side="left">
      <SheetContent side="left" onClose={() => onOpenChange(false)} className="max-w-xs">
        <SheetHeader className="pr-11">
          <div className="flex items-center gap-2.5">
            <img src="/niral-icon.png" alt="Niral" className="w-7 h-7 object-contain" />
            <div>
              <SheetTitle>Niral Apps</SheetTitle>
              <SheetDescription className="truncate">
                {currentOrg?.name || 'Workspace'}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loading && apps.length === 0 ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-16 rounded-lg bg-[#F1F3F7] animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {apps
                .filter((app) => app.slug !== 'ats')
                .map((app) => {
                  const isActive = activeAppSlug === app.slug;
                  const brand = APP_BRANDING[app.slug] ?? {
                    title: `Niral ${app.name}`,
                    subtitle: app.description || 'Workspace application',
                  };
                  return (
                    <button
                      key={app.slug}
                      type="button"
                      onClick={() => handleOpenApp(app)}
                      className={cn(
                        'w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors cursor-pointer',
                        isActive
                          ? 'border-[#0A0D14] bg-[#FAFAFA]'
                          : 'border-[#E6E8EC] bg-white hover:bg-[#F4F5F7]'
                      )}
                    >
                      <div
                        className={cn(
                          'w-10 h-10 rounded-lg flex items-center justify-center shrink-0',
                          getAppTileClass(app.slug)
                        )}
                      >
                        <AppIcon slugOrIcon={app.slug} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#0A0D14] truncate">
                            {brand.title}
                          </span>
                          {isActive && <Check className="w-4 h-4 text-[#0A0D14] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[#697386] line-clamp-1 mt-0.5">
                          {brand.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}

              {/* ATS — Coming Soon (disabled until ready) */}
              <div
                aria-disabled="true"
                className="w-full flex items-center gap-3 p-3 rounded-lg border border-dashed border-[#E6E8EC] bg-[#FAF9F6] text-left opacity-75 cursor-not-allowed select-none"
              >
                <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-[#F1F3F7] text-[#646B7A]">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0A0D14] truncate">ATS</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F1F3F7] text-[#5E6470] border border-[#E5E2DC] shrink-0">
                      Coming Soon
                    </span>
                  </div>
                  <p className="text-[11px] text-[#697386] line-clamp-1 mt-0.5">
                    Applicant tracking &amp; candidate pipelines
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        <SheetFooter>
          <Link
            href="/apps"
            onClick={() => onOpenChange(false)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-md border border-[#E7EAF0] bg-white hover:bg-[#F7F8FA] text-xs font-medium text-[#171B26] transition-colors"
          >
            <span className="flex items-center gap-2">
              <LayoutGrid className="w-3.5 h-3.5 text-[#3659C9]" />
              <span>View All Apps</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#697386]" />
          </Link>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
