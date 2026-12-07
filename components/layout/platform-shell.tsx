'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell } from './app-shell';
import { HrmShell } from './hrm-shell';

function PlatformShellInner({ children }: { children: React.ReactNode }) {
  const searchParams = useSearchParams();
  const appParam = searchParams.get('app');
  const [storedApp, setStoredApp] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      if (appParam === 'hrm' || appParam === 'crm') {
        sessionStorage.setItem('niral_active_app', appParam);
        setStoredApp(appParam);
      } else {
        setStoredApp(sessionStorage.getItem('niral_active_app'));
      }
    } catch {
      // ignore storage errors
    } finally {
      setReady(true);
    }
  }, [appParam]);

  const activeApp = appParam || (ready ? storedApp : null);

  if (activeApp === 'hrm') {
    return <HrmShell>{children}</HrmShell>;
  }
  return <AppShell>{children}</AppShell>;
}

export function PlatformShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="h-screen bg-slate-50" />}>
      <PlatformShellInner>{children}</PlatformShellInner>
    </Suspense>
  );
}
