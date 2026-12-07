'use client';

import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Check } from 'lucide-react';
import { useWorkspace } from '../providers/workspace-provider';
import { getAvailableAppsForMember, NiralApp } from '../../lib/services/app-service';
import { AppIcon, getAppTileClass } from '../ui/app-icon';

export function AppSwitcher({
  collapsed = false,
  iconOnly = false,
}: {
  collapsed?: boolean;
  iconOnly?: boolean;
}) {
  const pathname = usePathname();
  const { currentOrg, currentUser, isSuperAdmin } = useWorkspace();
  const [apps, setApps] = useState<NiralApp[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!currentOrg?.id || !currentUser?.id) return;
    let active = true;
    getAvailableAppsForMember(currentOrg.id, currentUser.id, isSuperAdmin).then((list) => {
      if (active) setApps(list);
    });
    return () => {
      active = false;
    };
  }, [currentOrg?.id, currentUser?.id, isSuperAdmin]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const currentApp =
    apps.find((a) => pathname.startsWith(`/${a.slug}`)) ?? apps[0];

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={
          iconOnly || collapsed
            ? 'h-9 w-9 flex items-center justify-center rounded-lg border border-border bg-muted/40 hover:bg-muted transition-colors text-primary cursor-pointer'
            : 'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-border bg-muted/40 hover:bg-muted transition-colors text-sm font-medium cursor-pointer'
        }
        title={`Switch App (${currentApp?.name ?? 'CRM'})`}
        aria-label="Switch Niral App"
      >
        <span className="flex items-center gap-2 min-w-0">
          <AppIcon slugOrIcon={currentApp?.slug ?? currentApp?.icon} className="w-4 h-4 shrink-0 text-primary" />
          {!iconOnly && !collapsed && (
            <span className="truncate">{currentApp?.name ?? 'CRM'}</span>
          )}
        </span>
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-2 w-64 rounded-lg border border-[#E7EAF0] bg-white text-[#171B26] shadow-lg p-2.5 z-50">
          <div className="px-1.5 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
            <span>Your Apps</span>
            <Link
              href="/apps"
              onClick={() => setOpen(false)}
              className="text-[11px] font-medium text-primary hover:underline normal-case"
            >
              All Apps
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {apps.map((app) => {
              const isActive = currentApp?.slug === app.slug;
              return (
                <Link
                  key={app.slug}
                  href={app.base_path}
                  onClick={() => setOpen(false)}
                  className={`relative flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border text-center transition-all ${
                    isActive
                      ? 'border-primary/40 bg-primary/10 text-primary font-medium'
                      : 'border-border/60 hover:border-border hover:bg-muted/60'
                  }`}
                >
                  {isActive && (
                    <Check className="w-3 h-3 absolute top-2 right-2 text-primary" />
                  )}
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shadow-xs ${getAppTileClass(
                      app.slug
                    )}`}
                  >
                    <AppIcon slugOrIcon={app.slug} className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-medium">{app.name}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
