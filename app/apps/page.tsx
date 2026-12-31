'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  LayoutGrid,
  ShieldCheck,
  ShieldAlert,
  LogOut,
  Briefcase,
} from 'lucide-react';
import { useWorkspace } from '../../components/providers/workspace-provider';
import { getAvailableAppsForMember, NiralApp } from '../../lib/services/app-service';
import { OrganizationSwitcher } from '../../components/layout/organization-switcher';
import { getAppIcon, getAppTileClass } from '../../components/ui/app-icon';

export default function AppLauncherPage() {
  const router = useRouter();
  const { currentOrg, currentUser, isLoading, isSuperAdmin, signOut } = useWorkspace();
  const [apps, setApps] = useState<NiralApp[]>([]);
  const [loadingApps, setLoadingApps] = useState(true);

  useEffect(() => {
    if (isLoading) return;
    if (!currentUser) {
      router.replace('/auth/login');
      return;
    }
    if (!currentOrg?.id) {
      setApps([]);
      setLoadingApps(false);
      return;
    }

    let active = true;
    setLoadingApps(true);
    getAvailableAppsForMember(currentOrg.id, currentUser.id, isSuperAdmin)
      .then((list) => {
        if (active) setApps(list);
      })
      .finally(() => {
        if (active) setLoadingApps(false);
      });
    return () => {
      active = false;
    };
  }, [isLoading, currentOrg?.id, currentUser, isSuperAdmin, router]);

  const isDisabled = Boolean((currentOrg as any)?.is_disabled);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#0A0D14] flex flex-col">
      <header className="border-b border-[#E5E2DC] bg-[#FAF9F6]/90 backdrop-blur-md px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 group">
          <img
            src="/niral-icon.png"
            alt="Niral"
            className="w-8 h-8 object-contain transition-transform group-hover:scale-105"
          />
          <div>
            <img
              src="/niral-wordmark.png"
              alt="NIRAL"
              className="h-3.5 w-auto object-contain"
            />
            <div className="text-xs text-muted-foreground mt-1">
              One platform. Your workspace.
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {isSuperAdmin && (
            <Link
              href="/admin/requests"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/30 bg-primary/10 text-primary text-xs font-medium hover:bg-primary/15"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Super Admin
            </Link>
          )}
          <div className="w-40 sm:w-56">
            <OrganizationSwitcher />
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            className="p-2 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12">
        <div className="mb-8">
          {isLoading ? (
            <div className="h-4 w-36 rounded bg-[#E5E2DC]/80 animate-pulse mb-2" />
          ) : (
            <p className="text-xs font-medium text-[#5E6470] mb-1">
              {currentOrg?.name ?? 'No workspace selected'}
            </p>
          )}
          <h1 className="text-2xl font-semibold tracking-tight text-[#0A0D14]">
            Applications
          </h1>
          <p className="text-sm text-[#5E6470] mt-1">
            Select an application enabled for your workspace.
          </p>
        </div>

        {isLoading || loadingApps ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="rounded-xl border border-border bg-card p-6 animate-pulse space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div className="w-11 h-11 rounded-xl bg-slate-200/90" />
                  <div className="w-12 h-5 rounded-full bg-slate-200/70" />
                </div>
                <div className="space-y-2">
                  <div className="h-5 w-32 rounded bg-slate-200/90" />
                  <div className="h-3.5 w-full rounded bg-slate-200/70" />
                  <div className="h-3.5 w-3/4 rounded bg-slate-200/60" />
                </div>
                <div className="pt-2 border-t border-border/60">
                  <div className="h-4 w-24 rounded bg-slate-200/80" />
                </div>
              </div>
            ))}
          </div>
        ) : !currentOrg ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center space-y-3">
            <Building2 className="w-8 h-8 mx-auto text-muted-foreground" />
            <p className="text-sm font-medium">No organization selected</p>
            <p className="text-xs text-muted-foreground">
              Join or create an organization workspace to launch your apps.
            </p>
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium"
            >
              Go to Workspace Setup
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : isDisabled ? (
          <div className="rounded-xl border border-red-500/30 bg-card p-8 text-center space-y-2">
            <ShieldAlert className="w-8 h-8 mx-auto text-red-600" />
            <p className="text-base font-semibold">Organization Currently Disabled</p>
            <p className="text-xs text-muted-foreground">
              <strong>{currentOrg.name}</strong> is currently disabled by the platform administrator. Switch to another organization above or contact support.
            </p>
          </div>
        ) : apps.length === 0 ? (
          <div className="rounded-xl border border-border p-8 text-center">
            <LayoutGrid className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm font-medium">No apps enabled</p>
            <p className="text-xs text-muted-foreground mt-1">
              Contact your administrator to enable CRM or HRM for {currentOrg.name}.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {apps
              .filter((app) => app.slug !== 'ats')
              .map((app) => {
                const Icon = getAppIcon(app.slug);
                return (
                  <Link
                    key={app.slug}
                    href={app.base_path}
                    className="group rounded-lg border border-[#E5E2DC] bg-white p-5 hover:border-[#0A0D14] transition-colors flex flex-col justify-between"
                  >
                    <div>
                      <div
                        className={`w-9 h-9 rounded-md flex items-center justify-center mb-3.5 ${getAppTileClass(
                          app.slug
                        )}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <h2 className="text-base font-semibold text-[#0A0D14]">
                        {app.slug === 'hrm' ? 'LMS' : app.slug === 'crm' ? 'CRM' : app.name}
                      </h2>
                      {app.description && (
                        <p className="text-[13px] text-[#5E6470] mt-1">
                          {app.description}
                        </p>
                      )}
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#0A0D14]">
                      Open
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                );
              })}

            {/* ATS — Coming Soon (disabled until ready) */}
            <div
              aria-disabled="true"
              className="rounded-lg border border-dashed border-[#E5E2DC] bg-[#FAF9F6] p-5 flex flex-col justify-between opacity-75 cursor-not-allowed select-none"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3.5">
                  <div className="w-9 h-9 rounded-md flex items-center justify-center bg-[#F1F3F7] text-[#646B7A]">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F1F3F7] text-[#5E6470] border border-[#E5E2DC]">
                    Coming Soon
                  </span>
                </div>
                <h2 className="text-base font-semibold text-[#0A0D14]">ATS</h2>
                <p className="text-[13px] text-[#5E6470] mt-1">
                  Applicant tracking, client requirements, and candidate pipelines.
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#646B7A]">
                Coming Soon
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
