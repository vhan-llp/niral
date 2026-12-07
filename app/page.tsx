'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useWorkspace } from '../components/providers/workspace-provider';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Handshake,
  Layers,
  Lock,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
  Users2,
} from 'lucide-react';

const LIVE_APPS = [
  {
    id: 'crm',
    name: 'Niral CRM',
    subtitle: 'Sales & Pipeline',
    description:
      'Manage contacts, qualify inbound leads, move deals through custom pipeline stages, and track follow-up tasks.',
    features: ['Contact & company directory', 'Kanban deal pipelines', 'Task & activity tracking'],
    icon: Handshake,
    accentDot: 'bg-[#D97706]',
    iconWrap: 'bg-amber-50 text-[#B45309]',
    href: '/onboarding?from=/',
    authedHref: '/crm/dashboard',
    cta: 'Open CRM',
  },
  {
    id: 'people',
    name: 'Niral People',
    subtitle: 'HR & Attendance',
    description:
      'Run employee directories, leave & WFH requests, manager approvals, holiday calendars, and biometric punch logs.',
    features: ['Leave & WFH accrual policies', 'Bio Park B100 attendance sync', 'Team approval workflows'],
    icon: UserCheck,
    accentDot: 'bg-[#0D9488]',
    iconWrap: 'bg-teal-50 text-[#0F766E]',
    href: '/onboarding?app=hrm&from=/',
    authedHref: '/hrm',
    cta: 'Open People',
  },
];

export default function LandingPage() {
  const { currentUser, isLoading } = useWorkspace();

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0D14] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E6E8EC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center space-x-2.5 shrink-0">
            <img src="/niral-icon.png" alt="Niral" className="w-7 h-7 object-contain" />
            <img src="/niral-wordmark.png" alt="NIRAL" className="h-3.5 w-auto object-contain" />
          </Link>

          <nav className="hidden md:flex items-center space-x-7 text-xs font-medium text-[#646B7A]">
            <a href="#apps" className="hover:text-[#0A0D14] transition-colors">
              Applications
            </a>
            <a href="#crm" className="hover:text-[#0A0D14] transition-colors">
              CRM
            </a>
            <a href="#people" className="hover:text-[#0A0D14] transition-colors">
              People
            </a>
            <a href="#security" className="hover:text-[#0A0D14] transition-colors">
              Architecture
            </a>
          </nav>

          <div className="flex items-center space-x-3 shrink-0">
            {isLoading ? (
              <div className="h-8 w-24 rounded-md bg-slate-200/80 animate-pulse" />
            ) : currentUser ? (
              <div className="flex items-center space-x-3">
                <span className="hidden lg:inline text-xs text-[#646B7A]">
                  {currentUser.email}
                </span>
                <Link
                  href="/apps"
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-md bg-[#0A0D14] hover:bg-[#1E2433] text-white text-xs font-medium transition-colors"
                >
                  <span>App Launcher</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <Link
                href="/onboarding?from=/"
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-md bg-[#0A0D14] hover:bg-[#1E2433] text-white text-xs font-medium transition-colors"
              >
                <span>Sign in</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative bg-white border-b border-[#E6E8EC] overflow-hidden">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(10,13,20,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(10,13,20,0.03)_1px,transparent_1px)] bg-[size:48px_48px] pointer-events-none" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
                className="lg:col-span-6 space-y-6"
              >
                <div className="flex items-center gap-1.5">
                  <span className="h-1 w-6 rounded-full bg-[#1246A8]" />
                  <span className="h-1 w-4 rounded-full bg-[#0D9488]" />
                  <span className="h-1 w-4 rounded-full bg-[#D97706]" />
                </div>

                <h1
                  className="text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-[#0A0D14] leading-[1.08]"
                  style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
                >
                  CRM and People operations in one workspace.
                </h1>

                <p className="text-base text-[#646B7A] leading-relaxed max-w-lg">
                  Run sales pipelines, customer directories, leave approvals, and biometric attendance under isolated multi-tenant organizations.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href={currentUser ? '/apps' : '/onboarding?from=/'}
                    className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-md bg-[#0A0D14] hover:bg-[#1E2433] text-white text-sm font-medium transition-colors"
                  >
                    <span>{currentUser ? 'Open App Launcher' : 'Sign in to workspace'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href="#apps"
                    className="inline-flex items-center px-5 py-2.5 rounded-md bg-white border border-[#E6E8EC] hover:bg-[#F4F5F7] text-[#0A0D14] text-sm font-medium transition-colors"
                  >
                    Explore applications
                  </a>
                </div>
              </motion.div>

              {/* Architectural Product Preview */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: 0.06, ease: 'easeOut' }}
                className="lg:col-span-6"
              >
                <div className="rounded-lg border border-[#E6E8EC] bg-[#F4F5F7] p-3 shadow-sm">
                  <div className="rounded-md border border-[#E6E8EC] bg-white overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[#E6E8EC] flex items-center justify-between bg-[#FAFAFA]">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                        <span className="text-xs font-semibold text-[#0A0D14]">Niral Workspace</span>
                      </div>
                      <span className="text-[11px] text-[#646B7A]">Multi-Org Suite</span>
                    </div>

                    <div className="p-4 space-y-4">
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="rounded-md border border-[#E6E8EC] p-3">
                          <div className="text-[11px] text-[#646B7A]">Open Pipeline</div>
                          <div className="text-base font-semibold text-[#0A0D14] tabular-nums mt-0.5">
                            ₹24,80,000
                          </div>
                        </div>
                        <div className="rounded-md border border-[#E6E8EC] p-3">
                          <div className="text-[11px] text-[#646B7A]">Active Leads</div>
                          <div className="text-base font-semibold text-[#0A0D14] tabular-nums mt-0.5">
                            148
                          </div>
                        </div>
                        <div className="rounded-md border border-[#E6E8EC] p-3">
                          <div className="text-[11px] text-[#646B7A]">Team Present</div>
                          <div className="text-base font-semibold text-[#0D9488] tabular-nums mt-0.5">
                            94%
                          </div>
                        </div>
                      </div>

                      <div className="rounded-md border border-[#E6E8EC] divide-y divide-[#E6E8EC] text-xs">
                        <div className="px-3 py-2 flex items-center justify-between">
                          <span className="flex items-center gap-2 font-medium text-[#0A0D14]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                            Enterprise Renewal — Q4
                          </span>
                          <span className="text-[#646B7A] tabular-nums">Proposal</span>
                        </div>
                        <div className="px-3 py-2 flex items-center justify-between">
                          <span className="flex items-center gap-2 font-medium text-[#0A0D14]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                            Leave Request · 2d Casual Leave
                          </span>
                          <span className="text-[#0D9488] font-medium">Approved</span>
                        </div>
                        <div className="px-3 py-2 flex items-center justify-between">
                          <span className="flex items-center gap-2 font-medium text-[#0A0D14]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#1246A8]" />
                            Biometric Sync · Bio Park B100
                          </span>
                          <span className="text-[#646B7A]">Synced</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Applications Section */}
        <section id="apps" className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="mb-8">
            <h2
              className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#0A0D14]"
              style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
            >
              One account, modular applications
            </h2>
            <p className="text-sm text-[#646B7A] mt-1">
              Enable Niral CRM, Niral People, or both per organization.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {LIVE_APPS.map((app) => {
              const Icon = app.icon;
              return (
                <div
                  key={app.id}
                  className="bg-white rounded-lg border border-[#E6E8EC] p-6 flex flex-col justify-between hover:border-[#C7CDD6] transition-colors"
                >
                  <div>
                    <div className="flex items-center space-x-3 mb-4">
                      <div className={`w-9 h-9 rounded-md flex items-center justify-center ${app.iconWrap}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-semibold text-[#0A0D14]">{app.name}</h3>
                          <span className={`w-1.5 h-1.5 rounded-full ${app.accentDot}`} />
                        </div>
                        <p className="text-xs text-[#646B7A]">{app.subtitle}</p>
                      </div>
                    </div>
                    <p className="text-sm text-[#646B7A] leading-relaxed">{app.description}</p>
                    <ul className="mt-4 space-y-1.5 text-xs text-[#646B7A]">
                      {app.features.map((feat) => (
                        <li key={feat} className="flex items-center space-x-2">
                          <span className={`w-1 h-1 rounded-full ${app.accentDot}`} />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#E6E8EC]">
                    <Link
                      href={currentUser ? app.authedHref : app.href}
                      className="inline-flex items-center space-x-1.5 text-sm font-medium text-[#0A0D14] hover:text-[#1246A8] transition-colors"
                    >
                      <span>{app.cta}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Niral CRM Deep Dive */}
        <section id="crm" className="bg-white border-y border-[#E6E8EC]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                <span>Niral CRM</span>
              </div>
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#0A0D14]"
                style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
              >
                Pipeline visibility from first lead to closed deal.
              </h2>
              <p className="text-sm text-[#646B7A] leading-relaxed">
                Keep every contact, lead qualification step, deal stage, and follow-up task cleanly organized inside each organization&apos;s workspace.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-4 space-y-1.5">
                <Users2 className="w-4 h-4 text-[#0A0D14]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Contacts Directory</div>
                <p className="text-xs text-[#646B7A]">
                  Searchable customer, lead, and partner directory with slide-over inspection.
                </p>
              </div>
              <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-4 space-y-1.5">
                <Target className="w-4 h-4 text-[#0A0D14]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Lead Qualification</div>
                <p className="text-xs text-[#646B7A]">
                  Track source, priority, and estimated value, then convert leads directly to deals.
                </p>
              </div>
              <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-4 space-y-1.5">
                <BarChart3 className="w-4 h-4 text-[#0A0D14]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Kanban Pipelines</div>
                <p className="text-xs text-[#646B7A]">
                  Drag-and-drop stage progression with closed-won, lost, and dormant views.
                </p>
              </div>
              <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-4 space-y-1.5">
                <CheckSquare className="w-4 h-4 text-[#0A0D14]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Contextual Tasks</div>
                <p className="text-xs text-[#646B7A]">
                  Link follow-ups directly to leads, contacts, or active deals with due dates.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Niral People Deep Dive */}
        <section id="people" className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 order-2 lg:order-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-4 space-y-1.5">
                <Calendar className="w-4 h-4 text-[#0D9488]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Leave &amp; WFH Balances</div>
                <p className="text-xs text-[#646B7A]">
                  Configurable CL, SL, EL, and WFH quotas with monthly accruals and half-day support.
                </p>
              </div>
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-4 space-y-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Manager Approvals</div>
                <p className="text-xs text-[#646B7A]">
                  Direct-report filtering, instant approve/reject actions, and balance updates.
                </p>
              </div>
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-4 space-y-1.5">
                <Clock className="w-4 h-4 text-[#0D9488]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Biometric Attendance</div>
                <p className="text-xs text-[#646B7A]">
                  Bio Park B100 webhook ingestion with automatic net-hour and shortfall calculation.
                </p>
              </div>
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-4 space-y-1.5">
                <Users className="w-4 h-4 text-[#0D9488]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Employee Mapping</div>
                <p className="text-xs text-[#646B7A]">
                  Assign biometric IDs, departments, joining dates, and reporting managers.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 order-1 lg:order-2 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                <span>Niral People</span>
              </div>
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#0A0D14]"
                style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
              >
                Leave policies and daily attendance without spreadsheets.
              </h2>
              <p className="text-sm text-[#646B7A] leading-relaxed">
                Built around your organization&apos;s working days, holiday calendar, and biometric hardware—with self-service for employees and oversight for HR.
              </p>
            </div>
          </div>
        </section>

        {/* Architecture & Security */}
        <section id="security" className="bg-white border-t border-[#E6E8EC]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
            <div className="max-w-xl mb-8">
              <h2
                className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#0A0D14]"
                style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
              >
                Multi-tenant by design
              </h2>
              <p className="text-sm text-[#646B7A] mt-1">
                Every organization is strictly isolated while sharing one unified identity.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-5 space-y-2">
                <Building2 className="w-4 h-4 text-[#1246A8]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Isolated Workspaces</div>
                <p className="text-xs text-[#646B7A] leading-relaxed">
                  Row-level isolation keeps contacts, deals, leave requests, and attendance scoped per organization.
                </p>
              </div>
              <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-5 space-y-2">
                <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Role Governance</div>
                <p className="text-xs text-[#646B7A] leading-relaxed">
                  Granular permissions across Owner, Admin, HR, Manager, Employee, Intern, and Viewer roles.
                </p>
              </div>
              <div className="rounded-lg border border-[#E6E8EC] bg-[#FAFAFA] p-5 space-y-2">
                <Layers className="w-4 h-4 text-[#D97706]" />
                <div className="text-sm font-semibold text-[#0A0D14]">Controlled Onboarding</div>
                <p className="text-xs text-[#646B7A] leading-relaxed">
                  Invite-only workspace creation and per-member app access controlled by administrators.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="bg-[#0A0D14] text-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <h2
                className="text-xl sm:text-2xl font-semibold tracking-[-0.02em]"
                style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
              >
                Ready to open your workspace?
              </h2>
              <p className="text-xs sm:text-sm text-white/60">
                Sign in with your organization email or accept an invitation link.
              </p>
            </div>
            <Link
              href={currentUser ? '/apps' : '/onboarding?from=/'}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-md bg-white text-[#0A0D14] hover:bg-[#F4F5F7] text-xs font-semibold transition-colors shrink-0"
            >
              <span>{currentUser ? 'Open App Launcher' : 'Sign in'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E6E8EC] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#646B7A]">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5" />
            <span>Niral Business Suite</span>
          </div>
          <div className="flex items-center space-x-5">
            <a href="#apps" className="hover:text-[#0A0D14]">
              Applications
            </a>
            <Link href="/onboarding?from=/" className="hover:text-[#0A0D14]">
              Sign in
            </Link>
            <Link href="/apps" className="hover:text-[#0A0D14]">
              App Launcher
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
