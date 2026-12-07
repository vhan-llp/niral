'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useWorkspace } from '../components/providers/workspace-provider';
import {
  Handshake,
  Kanban,
  UserCheck,
  LifeBuoy,
  Landmark,
  PieChart,
  ArrowRight,
  ArrowUpRight,
  Building2,
  KeyRound,
  ShieldCheck,
  RefreshCw,
  Check,
  CheckSquare,
  CalendarDays,
  Clock,
  Briefcase,
  ChevronRight,
  Layers,
  Users,
} from 'lucide-react';

type AppFilter = 'all' | 'live' | 'upcoming';

interface SuiteApp {
  id: string;
  name: string;
  category: string;
  isLive: boolean;
  summary: string;
  highlights: string[];
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tileBg: string;
  tileShadow: string;
  accentText: string;
  href: string;
  cta: string;
}

const SUITE_APPS: SuiteApp[] = [
  {
    id: 'crm',
    name: 'Niral CRM',
    category: 'Sales & Pipeline',
    isLive: true,
    summary: 'Manage leads, contacts, stage-driven deals, and contextual follow-up tasks.',
    highlights: ['Interactive deal pipelines', 'Context-bound tasks', 'INR & USD tracking'],
    icon: Handshake,
    tileBg: 'bg-[#3659C9]',
    tileShadow: 'shadow-[#3659C9]/25',
    accentText: 'text-[#3659C9]',
    href: '/onboarding?from=/',
    cta: 'Launch Niral CRM',
  },
  {
    id: 'people',
    name: 'Niral People',
    category: 'HR & Payroll',
    isLive: true,
    summary: 'Employee directory, daily attendance, leave approvals, and monthly payroll.',
    highlights: ['Unified staff directory', 'Leave approval flows', 'One-click payroll'],
    icon: UserCheck,
    tileBg: 'bg-indigo-600',
    tileShadow: 'shadow-indigo-600/25',
    accentText: 'text-indigo-600',
    href: '/onboarding?app=hrm&from=/',
    cta: 'Launch Niral People',
  },
  {
    id: 'desk',
    name: 'Niral Desk',
    category: 'Customer Support',
    isLive: false,
    summary: 'Shared support inbox, SLA routing, and ticket history tied to CRM records.',
    highlights: ['Omnichannel queues', 'SLA escalation rules'],
    icon: LifeBuoy,
    tileBg: 'bg-teal-600',
    tileShadow: 'shadow-teal-600/20',
    accentText: 'text-teal-700',
    href: '#apps',
    cta: 'In development',
  },
  {
    id: 'books',
    name: 'Niral Books',
    category: 'Accounting & Billing',
    isLive: false,
    summary: 'Recurring invoicing, GST compliance, and payment reconciliation from closed deals.',
    highlights: ['GST e-invoicing', 'Deal-to-invoice sync'],
    icon: Landmark,
    tileBg: 'bg-amber-500',
    tileShadow: 'shadow-amber-500/20',
    accentText: 'text-amber-700',
    href: '#apps',
    cta: 'In development',
  },
  {
    id: 'analytics',
    name: 'Niral Analytics',
    category: 'BI & Reporting',
    isLive: false,
    summary: 'Cross-organization revenue rollups, pipeline velocity, and scheduled digests.',
    highlights: ['Multi-org rollups', 'Executive digests'],
    icon: PieChart,
    tileBg: 'bg-rose-600',
    tileShadow: 'shadow-rose-600/20',
    accentText: 'text-rose-700',
    href: '#apps',
    cta: 'In development',
  },
];

export default function RootLandingPage() {
  const { currentUser, isLoading } = useWorkspace();
  const [filter, setFilter] = useState<AppFilter>('all');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const showLoading = !mounted || isLoading;
  const activeUser = mounted ? currentUser : null;

  const liveApps = SUITE_APPS.filter((a) => a.isLive);
  const upcomingApps = SUITE_APPS.filter((a) => !a.isLive);

  return (
    <div className="min-h-screen bg-white text-[#171B26] selection:bg-[#E2EAFA] selection:text-[#171B26] flex flex-col font-sans antialiased">
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#E5E8EF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-2.5 group">
            <img
              src="/niral-icon.png"
              alt="Niral"
              className="w-8 h-8 object-contain transition-transform group-hover:scale-105"
            />
            <img
              src="/niral-wordmark.png"
              alt="NIRAL"
              className="h-4 w-auto object-contain"
            />
          </Link>

          <nav className="hidden md:flex items-center space-x-8 text-sm font-medium text-[#4A5365]">
            <a href="#apps" className="hover:text-[#3659C9] transition-colors">
              Apps
            </a>
            <a href="#crm" className="hover:text-[#3659C9] transition-colors">
              CRM
            </a>
            <a href="#hrm" className="hover:text-[#3659C9] transition-colors">
              People
            </a>
            <a href="#platform" className="hover:text-[#3659C9] transition-colors">
              Platform
            </a>
          </nav>

          <div className="flex items-center space-x-3">
            {showLoading ? (
              <div className="flex items-center space-x-3 animate-pulse">
                <div className="hidden sm:block h-8 w-16 rounded-md bg-slate-200/80" />
                <div className="h-9 w-28 rounded-lg bg-slate-200/90" />
              </div>
            ) : activeUser ? (
              <div className="flex items-center space-x-3">
                <span className="hidden lg:inline-block text-xs font-medium text-[#697386] bg-[#F7F8FA] border border-[#E5E8EF] px-2.5 py-1 rounded-md">
                  {activeUser.email}
                </span>
                <Link
                  href="/apps"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-[#3659C9] hover:bg-[#2B47A1] text-white text-xs sm:text-sm font-semibold shadow-sm shadow-[#3659C9]/20 transition-all"
                >
                  <span>App Launcher</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                </Link>
              </div>
            ) : (
              <>
                <Link
                  href="/onboarding?from=/"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-[#3659C9] hover:bg-[#2B47A1] text-white text-xs sm:text-sm font-semibold shadow-sm shadow-[#3659C9]/20 transition-all"
                >
                  <span>Sign In</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Zoho / Odoo Split Hero */}
        <section className="relative bg-gradient-to-b from-[#F4F7FE] to-[#F8FAFC] border-b border-[#E5E8EF]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Column */}
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center space-x-2 text-xs font-semibold text-[#3659C9] bg-[#E8EEFC] px-3 py-1 rounded-md">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Invite-Only Enterprise Suite · CRM &amp; People Live</span>
                </div>

                <h1
                  className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#171B26] leading-[1.1]"
                  style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif', textWrap: 'balance' }}
                >
                  Your business software,{' '}
                  <span className="text-[#3659C9]">unified on one platform.</span>
                </h1>

                <p className="text-base sm:text-lg text-[#4A5365] leading-relaxed max-w-xl">
                  Manage sales pipelines, employee operations, support tickets, and billing from a single multi-tenant workspace—built to keep every organization cleanly isolated.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <Link
                    href={activeUser ? '/apps' : '/onboarding?from=/'}
                    className="inline-flex items-center justify-center space-x-2 px-6 py-3.5 rounded-lg bg-[#3659C9] hover:bg-[#2B47A1] text-white text-sm font-semibold shadow-md shadow-[#3659C9]/20 transition-all hover:-translate-y-0.5"
                  >
                    <span>{activeUser ? 'Open App Launcher' : 'Sign In to Workspace'}</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={2} />
                  </Link>
                  <a
                    href="#apps"
                    className="inline-flex items-center justify-center space-x-2 px-6 py-3.5 rounded-lg bg-white border border-[#D4D9E2] hover:border-[#3659C9]/40 hover:bg-[#F9FAFB] text-[#171B26] text-sm font-semibold shadow-xs transition-all"
                  >
                    <span>Explore All Apps</span>
                  </a>
                </div>

                <div className="pt-5 border-t border-[#E2E6F0] grid grid-cols-3 gap-4 max-w-lg">
                  <div>
                    <div className="text-sm font-bold text-[#171B26]">2 Live Apps</div>
                    <div className="text-xs text-[#697386]">CRM &amp; People HRM</div>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#171B26]">Multi-Org</div>
                    <div className="text-xs text-[#697386]">One-click switching</div>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#171B26]">RLS Isolated</div>
                    <div className="text-xs text-[#697386]">Postgres security</div>
                  </div>
                </div>
              </div>

              {/* Right Column: Zoho-Style Featured Applications Card with Odoo-Style Saturated Icon Tiles */}
              <div className="lg:col-span-5">
                <div className="bg-white border border-[#E2E6F0] rounded-xl shadow-[0_10px_30px_rgba(16,24,40,0.06)] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#E5E8EF] flex items-center justify-between bg-[#FAFBFD]">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#4A5365]">
                      Featured Applications
                    </span>
                    <a
                      href="#apps"
                      className="text-xs font-semibold text-[#3659C9] hover:underline inline-flex items-center"
                    >
                      View all <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                    </a>
                  </div>

                  <div className="divide-y divide-[#EFF1F5]">
                    {SUITE_APPS.map((app) => {
                      const Icon = app.icon;
                      const rowContent = (
                        <div className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F6F8FC] transition-colors group">
                          <div className="flex items-center space-x-3.5 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-lg ${app.tileBg} text-white shadow-sm ${app.tileShadow} flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105`}
                            >
                              <Icon className="w-5 h-5" strokeWidth={1.85} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center space-x-2">
                                <span className="text-sm font-semibold text-[#171B26] truncate">
                                  {app.name}
                                </span>
                                {app.isLive ? (
                                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Live
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-[#697386]">
                                    Soon
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#697386] truncate mt-0.5">
                                {app.category}
                              </p>
                            </div>
                          </div>

                          {app.isLive ? (
                            <span className="inline-flex items-center text-xs font-semibold text-[#3659C9] group-hover:translate-x-0.5 transition-transform flex-shrink-0">
                              Launch
                              <ArrowUpRight className="w-3.5 h-3.5 ml-1" strokeWidth={2} />
                            </span>
                          ) : (
                            <Clock className="w-4 h-4 text-[#9AA3B5] flex-shrink-0" strokeWidth={1.75} />
                          )}
                        </div>
                      );

                      return app.isLive ? (
                        <Link key={app.id} href={app.href} className="block">
                          {rowContent}
                        </Link>
                      ) : (
                        <div key={app.id}>{rowContent}</div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Odoo-Style App Suite (Balanced 2 Flagship + 3 Upcoming Grid) */}
        <section id="apps" className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E5E8EF]">
            <div>
              <h2
                className="text-2xl sm:text-3xl font-bold text-[#171B26] tracking-tight"
                style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
              >
                An app for every team
              </h2>
              <p className="mt-1.5 text-sm sm:text-base text-[#525D73]">
                Start with Niral CRM or Niral People today. Add more modules as your operations grow.
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-[#E5E8EF] bg-[#F7F8FA] p-1 self-start">
              {(
                [
                  { key: 'all', label: 'All (5)' },
                  { key: 'live', label: 'Live Now (2)' },
                  { key: 'upcoming', label: 'Upcoming (3)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    filter === tab.key
                      ? 'bg-white text-[#171B26] shadow-xs'
                      : 'text-[#697386] hover:text-[#171B26]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-6 pt-8">
            {/* Flagship Live Apps (2-column balanced row) */}
            {(filter === 'all' || filter === 'live') && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {liveApps.map((app) => {
                  const Icon = app.icon;
                  return (
                    <div
                      key={app.id}
                      className="flex flex-col justify-between p-6 sm:p-7 rounded-xl border border-[#E2E6F0] bg-white shadow-[0_2px_10px_rgba(16,24,40,0.03)] hover:shadow-[0_10px_24px_rgba(54,89,201,0.08)] hover:border-[#C7D6F5] transition-all"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-4">
                          <div className="flex items-center space-x-3.5">
                            <div
                              className={`w-12 h-12 rounded-xl ${app.tileBg} text-white shadow-md ${app.tileShadow} flex items-center justify-center`}
                            >
                              <Icon className="w-6 h-6" strokeWidth={1.85} />
                            </div>
                            <div>
                              <div className="text-xs font-medium text-[#697386]">{app.category}</div>
                              <h3 className="text-xl font-bold text-[#171B26]">{app.name}</h3>
                            </div>
                          </div>
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Live Now
                          </span>
                        </div>

                        <p className="text-sm text-[#525D73] leading-relaxed">{app.summary}</p>

                        <div className="flex flex-wrap gap-2 mt-4">
                          {app.highlights.map((h) => (
                            <span
                              key={h}
                              className="inline-flex items-center space-x-1 text-xs font-medium text-[#374151] bg-[#F7F8FA] border border-[#E5E8EF] px-2.5 py-1 rounded-md"
                            >
                              <Check className={`w-3 h-3 ${app.accentText}`} strokeWidth={2.25} />
                              <span>{h}</span>
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="pt-5 mt-6 border-t border-[#EFF1F5]">
                        <Link
                          href={app.href}
                          className={`inline-flex items-center text-sm font-semibold ${app.accentText} hover:opacity-80 transition-opacity`}
                        >
                          <span>{app.cta}</span>
                          <ArrowRight className="w-4 h-4 ml-1.5" strokeWidth={2} />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Upcoming Modules (3-column balanced row) */}
            {(filter === 'all' || filter === 'upcoming') && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {upcomingApps.map((app) => {
                  const Icon = app.icon;
                  return (
                    <div
                      key={app.id}
                      className="flex flex-col justify-between p-5 sm:p-6 rounded-xl border border-[#E5E8EF] bg-[#FAFBFD] hover:bg-white hover:border-[#CBD5E1] transition-all"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-3.5">
                          <div
                            className={`w-10 h-10 rounded-lg ${app.tileBg} text-white shadow-sm ${app.tileShadow} flex items-center justify-center`}
                          >
                            <Icon className="w-5 h-5" strokeWidth={1.85} />
                          </div>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-[#697386]">
                            Roadmap
                          </span>
                        </div>

                        <div className="text-xs font-medium text-[#697386]">{app.category}</div>
                        <h3 className="text-lg font-bold text-[#171B26] mt-0.5">{app.name}</h3>
                        <p className="text-xs sm:text-sm text-[#525D73] leading-relaxed mt-1.5">
                          {app.summary}
                        </p>
                      </div>

                      <div className="pt-4 mt-4 border-t border-[#EFF1F5] flex items-center text-xs font-medium text-[#697386]">
                        <Clock className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.75} />
                        <span>{app.cta}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Product Spotlight 1: Niral CRM */}
        <section id="crm" className="py-16 lg:py-20 bg-[#F7F8FA] border-y border-[#E5E8EF] scroll-mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-5 space-y-5">
                <div className="inline-flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#3659C9]">
                  <Kanban className="w-4 h-4" strokeWidth={2} />
                  <span>Niral CRM</span>
                </div>

                <h2
                  className="text-2xl sm:text-3xl font-bold text-[#171B26] tracking-tight leading-snug"
                  style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
                >
                  Clear sales pipelines with context-bound tasks.
                </h2>

                <p className="text-sm sm:text-base text-[#525D73] leading-relaxed">
                  Keep leads, contacts, deals, and follow-ups connected in one place. Track deal values in INR or USD, validate stage transitions, and isolate data cleanly per organization.
                </p>

                <ul className="space-y-2.5 pt-1">
                  {[
                    'Stage-driven pipelines with inactive deal tracking',
                    'Tasks anchored directly to Leads, Contacts, and Deals',
                    'Dedicated completed task views and team role permissions',
                  ].map((item) => (
                    <li key={item} className="flex items-start space-x-2.5 text-sm text-[#374151]">
                      <Check className="w-4 h-4 text-[#3659C9] flex-shrink-0 mt-0.5" strokeWidth={2.25} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-2">
                  <Link
                    href="/onboarding?from=/"
                    className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-[#3659C9] hover:bg-[#2B47A1] text-white text-sm font-semibold shadow-sm transition-colors"
                  >
                    <span>Launch Niral CRM</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={2} />
                  </Link>
                </div>
              </div>

              {/* Polished CRM Pipeline Preview */}
              <div className="lg:col-span-7">
                <div className="bg-white border border-[#E2E6F0] rounded-xl shadow-[0_8px_24px_rgba(16,24,40,0.05)] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#E5E8EF] flex flex-wrap items-center justify-between gap-2 bg-[#FAFBFD]">
                    <div className="flex items-center space-x-2">
                      <Kanban className="w-4 h-4 text-[#3659C9]" strokeWidth={1.75} />
                      <span className="text-xs font-bold text-[#171B26]">Deals Pipeline — Q4</span>
                    </div>
                    <div className="flex items-center space-x-3 text-xs text-[#697386] tabular-nums">
                      <span>4 active deals</span>
                      <span className="font-semibold text-[#171B26] bg-[#EEF3FF] text-[#3659C9] px-2 py-0.5 rounded">
                        ₹18,45,000
                      </span>
                    </div>
                  </div>

                  <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F7F8FA]">
                    <div className="bg-white border border-[#E5E8EF] border-t-2 border-t-[#3659C9] rounded-lg p-3 space-y-2.5">
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#4A5365]">
                        <span>Qualification</span>
                        <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px]">2</span>
                      </div>
                      <div className="p-2.5 rounded-md border border-[#E5E8EF] bg-[#FAFBFD] space-y-1.5">
                        <div className="text-xs font-semibold text-[#171B26]">Kaveri Textiles</div>
                        <div className="flex items-center space-x-1.5 text-[11px] text-[#697386]">
                          <span className="w-4 h-4 rounded-full bg-[#E8EEFC] text-[#3659C9] text-[9px] font-bold flex items-center justify-center">
                            PN
                          </span>
                          <span>Priya Nair</span>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs font-bold text-[#3659C9] tabular-nums">₹4,85,000</span>
                          <span className="inline-flex items-center text-[10px] text-[#4A5365]">
                            <CheckSquare className="w-3 h-3 mr-1" /> 2
                          </span>
                        </div>
                      </div>
                      <div className="p-2.5 rounded-md border border-[#E5E8EF] bg-[#FAFBFD] space-y-1.5">
                        <div className="text-xs font-semibold text-[#171B26]">Deccan Foods</div>
                        <div className="flex items-center space-x-1.5 text-[11px] text-[#697386]">
                          <span className="w-4 h-4 rounded-full bg-slate-200 text-[#4A5365] text-[9px] font-bold flex items-center justify-center">
                            RK
                          </span>
                          <span>Rohan Kulkarni</span>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs font-bold text-[#3659C9] tabular-nums">₹2,10,000</span>
                          <span className="inline-flex items-center text-[10px] text-[#4A5365]">
                            <CheckSquare className="w-3 h-3 mr-1" /> 1
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white border border-[#E5E8EF] border-t-2 border-t-amber-500 rounded-lg p-3 space-y-2.5">
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-700">
                        <span>Negotiation</span>
                        <span className="bg-amber-50 px-1.5 py-0.5 rounded text-[10px]">1</span>
                      </div>
                      <div className="p-2.5 rounded-md border border-amber-200 bg-amber-50/40 space-y-1.5">
                        <div className="text-xs font-semibold text-[#171B26]">Meridian Logistics</div>
                        <div className="flex items-center space-x-1.5 text-[11px] text-[#697386]">
                          <span className="w-4 h-4 rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold flex items-center justify-center">
                            AM
                          </span>
                          <span>Arjun Mehta</span>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs font-bold text-[#171B26] tabular-nums">₹6,40,000</span>
                          <span className="text-[10px] font-medium text-amber-800">Proposal</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white border border-[#E5E8EF] border-t-2 border-t-emerald-500 rounded-lg p-3 space-y-2.5">
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        <span>Closed Won</span>
                        <span className="bg-emerald-50 px-1.5 py-0.5 rounded text-[10px]">1</span>
                      </div>
                      <div className="p-2.5 rounded-md border border-emerald-200 bg-emerald-50/40 space-y-1.5">
                        <div className="text-xs font-semibold text-[#171B26]">Surya Healthcare</div>
                        <div className="flex items-center space-x-1.5 text-[11px] text-[#697386]">
                          <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-bold flex items-center justify-center">
                            MR
                          </span>
                          <span>Dr. Meera Rao</span>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs font-bold text-emerald-700 tabular-nums">₹5,10,000</span>
                          <span className="text-[10px] font-medium text-emerald-700">Won</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Product Spotlight 2: Niral People (HRM) */}
        <section id="hrm" className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 order-2 lg:order-1">
              <div className="bg-white border border-[#E2E6F0] rounded-xl shadow-[0_8px_24px_rgba(16,24,40,0.05)] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E5E8EF] flex items-center justify-between bg-[#FAFBFD]">
                  <div className="flex items-center space-x-2">
                    <Briefcase className="w-4 h-4 text-indigo-600" strokeWidth={1.75} />
                    <span className="text-xs font-bold text-[#171B26]">People Directory &amp; Attendance</span>
                  </div>
                  <span className="inline-flex items-center space-x-1 text-xs font-medium text-[#697386] tabular-nums">
                    <Users className="w-3.5 h-3.5" />
                    <span>48 employees</span>
                  </span>
                </div>

                <div className="grid grid-cols-3 divide-x divide-[#E5E8EF] border-b border-[#E5E8EF] bg-[#FAFBFD]">
                  <div className="p-3.5">
                    <div className="text-[11px] text-[#697386]">Present Today</div>
                    <div className="text-base font-bold text-[#171B26] tabular-nums mt-0.5">44 / 48</div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-[11px] text-[#697386]">Leave Requests</div>
                    <div className="text-base font-bold text-indigo-600 tabular-nums mt-0.5">3 Pending</div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-[11px] text-[#697386]">Payroll Cycle</div>
                    <div className="text-base font-bold text-emerald-700 mt-0.5">Ready</div>
                  </div>
                </div>

                <div className="divide-y divide-[#EFF1F5]">
                  {[
                    { initials: 'AS', name: 'Ananya Sharma', dept: 'Engineering', time: '09:14 AM', status: 'Present', badge: 'bg-emerald-50 text-emerald-700' },
                    { initials: 'KR', name: 'Karthik Reddy', dept: 'Sales', time: '09:28 AM', status: 'Present', badge: 'bg-emerald-50 text-emerald-700' },
                    { initials: 'NV', name: 'Neha Verma', dept: 'Operations', time: '1 day leave', status: 'Approved', badge: 'bg-indigo-50 text-indigo-700' },
                  ].map((row) => (
                    <div key={row.name} className="px-5 py-3 flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-3">
                        <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10px] flex items-center justify-center">
                          {row.initials}
                        </div>
                        <div>
                          <div className="font-semibold text-[#171B26]">{row.name}</div>
                          <div className="text-[#697386]">{row.dept}</div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="text-[#697386] hidden sm:inline tabular-nums">{row.time}</span>
                        <span className={`font-semibold px-2 py-0.5 rounded ${row.badge}`}>{row.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5 order-1 lg:order-2">
              <div className="inline-flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
                <CalendarDays className="w-4 h-4" strokeWidth={2} />
                <span>Niral People (HRM)</span>
              </div>

              <h2
                className="text-2xl sm:text-3xl font-bold text-[#171B26] tracking-tight leading-snug"
                style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
              >
                Directory, attendance, and payroll in one system.
              </h2>

              <p className="text-sm sm:text-base text-[#525D73] leading-relaxed">
                Onboard employees, track daily attendance, approve leave requests, and run monthly payroll under the same organization account you use for CRM.
              </p>

              <ul className="space-y-2.5 pt-1">
                {[
                  'Unified employee directory across teams and locations',
                  'Self-service leave policies with manager approval flows',
                  'One-click payroll calculation and statutory payslips',
                ].map((item) => (
                  <li key={item} className="flex items-start space-x-2.5 text-sm text-[#374151]">
                    <Check className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" strokeWidth={2.25} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Link
                  href="/onboarding?app=hrm&from=/"
                  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors"
                >
                  <span>Launch Niral People</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2} />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Foundation */}
        <section id="platform" className="py-16 lg:py-20 bg-[#F7F8FA] border-t border-[#E5E8EF] scroll-mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2
                className="text-2xl sm:text-3xl font-bold text-[#171B26] tracking-tight"
                style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
              >
                Built on one shared platform
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#525D73]">
                Every Niral app shares the same identity, permission model, and tenant database boundaries.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8 border-t border-[#E5E8EF] pt-8">
              {[
                {
                  icon: KeyRound,
                  title: 'Single Global Account',
                  desc: 'Sign in once to access CRM, People (HRM), and upcoming suite apps without juggling separate credentials.',
                },
                {
                  icon: Building2,
                  title: 'Multi-Organization Switching',
                  desc: 'Manage multiple companies or business units from one login and switch workspaces in a single click.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Postgres Row-Level Security',
                  desc: 'Tenant isolation is enforced at the database layer so organization records never leak across workspaces.',
                },
                {
                  icon: RefreshCw,
                  title: 'Sub-Second State Sync',
                  desc: 'Optimistic updates and fast cache invalidation keep sales and operations teams aligned across tabs.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start space-x-4">
                    <div className="w-10 h-10 rounded-lg bg-white border border-[#E2E6F0] text-[#3659C9] shadow-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Icon className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#171B26]">{item.title}</h3>
                      <p className="text-sm text-[#525D73] leading-relaxed mt-1">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Enterprise Royal-Blue Bottom CTA Band */}
        <section className="bg-gradient-to-r from-[#243A80] to-[#3659C9] text-white py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight"
                style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
              >
                Have an invitation to Niral?
              </h2>
              <p className="text-sm sm:text-base text-blue-100">
                Sign in with your authorized account to access your organization’s CRM and People workspaces.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={activeUser ? '/apps' : '/onboarding?from=/'}
                className="inline-flex items-center space-x-2 px-6 py-3 rounded-lg bg-white hover:bg-blue-50 text-[#243A80] text-sm font-bold shadow-sm transition-colors"
              >
                <span>{activeUser ? 'Open App Launcher' : 'Sign In to Niral'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2} />
              </Link>
              <Link
                href="/onboarding?app=hrm&from=/"
                className="inline-flex items-center space-x-2 px-5 py-3 rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/25 text-sm font-semibold transition-colors"
              >
                <span>Open Niral People</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="bg-white border-t border-[#E5E8EF] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-[#E5E8EF]">
            <div className="md:col-span-2 space-y-2.5">
              <div className="flex items-center space-x-2.5">
                <img src="/niral-icon.png" alt="Niral" className="w-6 h-6 object-contain" />
                <img src="/niral-wordmark.png" alt="NIRAL" className="h-3.5 w-auto object-contain" />
              </div>
              <p className="text-xs sm:text-sm text-[#697386] max-w-sm leading-relaxed">
                Connected business operations suite with multi-tenant isolation, role-based access control, and unified workspaces.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#171B26]">Applications</div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#525D73]">
                <li>
                  <Link href="/onboarding?from=/" className="hover:text-[#3659C9] transition-colors">
                    Niral CRM
                  </Link>
                </li>
                <li>
                  <Link href="/onboarding?app=hrm&from=/" className="hover:text-[#3659C9] transition-colors">
                    Niral People (HRM)
                  </Link>
                </li>
                <li>
                  <Link href="/apps" className="hover:text-[#3659C9] transition-colors">
                    App Launcher
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#171B26]">Platform</div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#525D73]">
                <li>
                  <a href="#apps" className="hover:text-[#3659C9] transition-colors">
                    Suite Overview
                  </a>
                </li>
                <li>
                  <a href="#platform" className="hover:text-[#3659C9] transition-colors">
                    Security &amp; RLS
                  </a>
                </li>
                <li>
                  <Link href="/onboarding?from=/" className="hover:text-[#3659C9] transition-colors">
                    Sign In
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#697386]">
            <span>© 2026 NIRAL Inc.</span>
            <div className="flex items-center space-x-4">
              <span className="inline-flex items-center space-x-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.75} />
                <span>Row-Level Security</span>
              </span>
              <span className="inline-flex items-center space-x-1">
                <Layers className="w-3.5 h-3.5 text-[#3659C9]" strokeWidth={1.75} />
                <span>Multi-Org Ready</span>
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
