'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useWorkspace } from '../providers/workspace-provider';
import { Sidebar } from './sidebar';
import { Header } from './header';
import { ToastContainer } from '../ui/toast-container';
import { ShieldAlert, Clock, ArrowRight, Loader2 } from 'lucide-react';
import Link from 'next/link';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { currentOrg, currentRole, currentStatus, isLoading, isSwitchingOrg, switchingOrgName } = useWorkspace();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Only show initial loading skeleton if we don't have an organization yet
  if (isLoading && !currentOrg) {
    return (
      <div className="h-screen flex bg-slate-50 overflow-hidden animate-pulse">
        {/* Sidebar Skeleton */}
        <aside className="hidden md:flex w-60 flex-col border-r border-slate-200 bg-white p-4 space-y-6">
          <div className="flex items-center space-x-2.5">
            <div className="w-7 h-7 rounded-lg bg-slate-200/90" />
            <div className="h-4 w-20 rounded bg-slate-200/90" />
          </div>
          <div className="h-9 w-full rounded-lg bg-slate-200/70" />
          <div className="space-y-2.5 pt-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-8 w-full rounded-lg bg-slate-200/60" />
            ))}
          </div>
        </aside>

        {/* Main Content Skeleton */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-slate-200 bg-white px-6 flex items-center justify-between">
            <div className="h-4 w-36 rounded bg-slate-200/80" />
            <div className="flex items-center space-x-3">
              <div className="h-8 w-24 rounded-lg bg-slate-200/70" />
              <div className="w-8 h-8 rounded-full bg-slate-200/80" />
            </div>
          </header>
          <main className="flex-1 p-6 lg:p-8 space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5">
                  <div className="h-3 w-20 rounded bg-slate-200/80" />
                  <div className="h-6 w-28 rounded bg-slate-200/90" />
                </div>
              ))}
            </div>
            <div className="h-72 rounded-xl bg-white border border-slate-200/80 p-6 space-y-4">
              <div className="h-4 w-44 rounded bg-slate-200/90" />
              <div className="space-y-3 pt-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-10 w-full rounded-lg bg-slate-100" />
                ))}
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // Handle organization disabled by Super Admin
  if ((currentOrg as any)?.is_disabled) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg border border-slate-200 p-8 text-center">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Organization Currently Disabled</h2>
          <p className="text-sm text-slate-600 mb-6">
            <strong>{currentOrg?.name}</strong> is currently disabled by the platform administrator. Your data is safe—contact Niral support to re-enable access.
          </p>
          <Link
            href="/apps"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            Back to App Launcher
          </Link>
        </div>
      </div>
    );
  }

  // Handle suspended, revoked, or pending membership state
  if (currentStatus && currentStatus !== 'approved') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg border border-slate-200 p-8 text-center">
          {currentStatus === 'pending' ? (
            <>
              <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Clock className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">Membership Pending Approval</h2>
              <p className="text-sm text-slate-600 mb-6">
                Your request to join <strong>{currentOrg?.name}</strong> has been submitted and is currently awaiting administrator approval. You cannot access company records until approved.
              </p>
            </>
          ) : (
            <>
              <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">Access Suspended or Revoked</h2>
              <p className="text-sm text-slate-600 mb-6">
                Your membership status in <strong>{currentOrg?.name}</strong> is currently <strong>{currentStatus}</strong>. You do not have permission to view or manage company records.
              </p>
            </>
          )}

          <div className="space-y-3">
            <Link
              href="/onboarding"
              className="w-full inline-flex items-center justify-center space-x-2 py-2.5 px-4 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-medium text-sm transition-colors"
            >
              <span>Switch Organization or Create New</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] flex bg-slate-50 overflow-hidden">
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-[100dvh] overflow-hidden">
        <Header onOpenMobileSidebar={() => setMobileSidebarOpen(true)} />
        <main className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5">
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </main>
      </div>
      <ToastContainer />

      {/* Workspace Switching Feedback Overlay */}
      <AnimatePresence>
        {isSwitchingOrg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.14 }}
              className="bg-white rounded-lg shadow-xl border border-[#E7EAF0] p-5 flex flex-col items-center max-w-xs text-center space-y-2.5"
            >
              <Loader2 className="w-5 h-5 animate-spin text-[#3659C9]" />
              <div>
                <h4 className="text-sm font-semibold text-[#171B26]">Switching Workspace</h4>
                <p className="text-xs text-[#697386] mt-0.5 truncate max-w-[200px]">
                  {switchingOrgName || 'Workspace'}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
