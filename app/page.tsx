'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { useWorkspace } from '../components/providers/workspace-provider';
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Command,
  Handshake,
  Layers,
  Lock,
  Menu,
  Minus,
  Plus,
  ShieldCheck,
  Target,
  UserCheck,
  Users2,
  X,
} from 'lucide-react';

type CrmStageKey = 'qualified' | 'proposal' | 'negotiation';
type PeopleViewKey = 'requests' | 'attendance';
type TeamKey = 'sales' | 'hr' | 'leadership';

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

const UNSPLASH_IMAGES = {
  heroGallery:
    'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=85',
  suiteStrip:
    'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1600&q=85',
  salesCollaboration:
    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1600&q=85',
  peopleStrategy:
    'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1600&q=85',
  headquartersBuilding:
    'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=85',
} as const;

const CRM_STAGE_DATA: Record<
  CrmStageKey,
  {
    label: string;
    total: string;
    dealName: string;
    contact: string;
    value: string;
    nextTask: string;
    stageBadge: string;
  }
> = {
  qualified: {
    label: 'Qualified',
    total: '₹12,40,000',
    dealName: 'Northstar Logistics',
    contact: 'Vikram Mehta · VP Operations',
    value: '₹4,50,000',
    nextTask: 'Discovery call scheduled · Thu 11:00 AM',
    stageBadge: 'Inbound Lead',
  },
  proposal: {
    label: 'Proposal Sent',
    total: '₹18,80,000',
    dealName: 'Meridian Retail Group',
    contact: 'Rohan Desai · Director of Sales',
    value: '₹8,50,000',
    nextTask: 'Share finalized implementation timeline & pricing',
    stageBadge: 'Commercial Review',
  },
  negotiation: {
    label: 'Negotiation',
    total: '₹9,60,000',
    dealName: 'Solstice Foods',
    contact: 'Priya Menon · Finance Lead',
    value: '₹5,40,000',
    nextTask: 'Confirm annual billing terms & onboarding date',
    stageBadge: 'Final Terms',
  },
};

const PEOPLE_REQUESTS = [
  {
    name: 'Ananya Rao',
    detail: 'Casual Leave · 2 days · Thu 12 Dec – Fri 13 Dec',
    balance: '8.5 CL left',
    status: 'Pending',
  },
  {
    name: 'Karthik Nair',
    detail: 'Work From Home · 1 day · Mon 16 Dec',
    balance: '4.0 WFH left',
    status: 'Pending',
  },
  {
    name: 'Meera Iyer',
    detail: 'Earned Leave · 3 days · Wed 18 Dec – Fri 20 Dec',
    balance: '11.0 EL left',
    status: 'Approved',
  },
] as const;

const TEAM_WORKFLOWS: Record<
  TeamKey,
  {
    label: string;
    title: string;
    description: string;
    image: string;
    imageCaption: string;
    accent: string;
    steps: { title: string; meta: string; status: string }[];
  }
> = {
  sales: {
    label: 'Sales & Revenue',
    title: 'Move deals from first inquiry to signed revenue.',
    description:
      'Capture inbound leads, organize company contacts, progress opportunities through visual stages, and keep follow-up tasks tied to every account.',
    image: UNSPLASH_IMAGES.salesCollaboration,
    imageCaption: 'Revenue teams aligning on active deal stages and customer follow-ups.',
    accent: 'bg-[#D97706]',
    steps: [
      { title: 'Inbound Lead · Northstar Logistics', meta: 'Website · ₹4,50,000', status: 'Qualified' },
      { title: 'Opportunity · Annual Suite Rollout', meta: 'Stage: Proposal Sent', status: 'In Progress' },
      { title: 'Follow-up · Send commercial terms', meta: 'Due tomorrow · Assigned', status: 'Scheduled' },
    ],
  },
  hr: {
    label: 'HR & Team Leads',
    title: 'Keep leave, WFH, and attendance effortless.',
    description:
      'Set leave and remote-work quotas, publish annual holiday calendars, and approve time-off requests with live team coverage visibility.',
    image: UNSPLASH_IMAGES.peopleStrategy,
    imageCaption: 'People leads managing hybrid attendance, leave policies, and team requests.',
    accent: 'bg-[#0D9488]',
    steps: [
      { title: 'Casual Leave · 2 Days', meta: 'Team Lead Approval Queue', status: 'Approved' },
      { title: 'Attendance · Daily Check-In', meta: '09:30 AM – 06:15 PM', status: 'On Time' },
      { title: 'Holiday Calendar · Annual Schedule', meta: 'Published to organization', status: 'Active' },
    ],
  },
  leadership: {
    label: 'Founders & Operations',
    title: 'Keep revenue momentum and team capacity in sync.',
    description:
      'See active sales pipelines alongside team availability and attendance trends without chasing status updates across disconnected tools.',
    image: UNSPLASH_IMAGES.headquartersBuilding,
    imageCaption: 'Modern organizations running customer and people workflows from one system.',
    accent: 'bg-[#1246A8]',
    steps: [
      { title: 'Pipeline Health · Active Quarter', meta: 'CRM · Stage-by-stage totals', status: 'Live' },
      { title: 'Team Availability · Weekly View', meta: 'People · Leave & WFH coverage', status: 'Synced' },
      { title: 'Modular Rollout · CRM & People', meta: 'Activate modules as teams scale', status: 'Ready' },
    ],
  },
};

const FAQS = [
  {
    q: 'Can we use Niral CRM and Niral People independently?',
    a: 'Yes. You can start with Niral CRM, Niral People, or both depending on what your team needs today, and enable additional modules anytime.',
  },
  {
    q: 'What does Niral CRM include out of the box?',
    a: 'Niral CRM covers Contacts, Lead qualification and conversion, a visual Deal Kanban pipeline, Deal-linked Tasks, chronological Activities, and Orders.',
  },
  {
    q: 'How do leave quotas, WFH, and approvals work in Niral People?',
    a: 'Companies configure their own workweeks, holiday calendars, and Casual, Sick, Earned Leave, and WFH policies. Employees submit requests directly and team leads review them in one queue.',
  },
  {
    q: 'How is customer and employee data kept private within a team?',
    a: 'Every organization’s contacts, pipelines, attendance logs, and leave records are strictly isolated, and team members only see the modules and records suited to their role.',
  },
];

export default function LandingPage() {
  const { currentUser, isLoading } = useWorkspace();
  const [crmStage, setCrmStage] = useState<CrmStageKey>('proposal');
  const [peopleView, setPeopleView] = useState<PeopleViewKey>('requests');
  const [activeTeam, setActiveTeam] = useState<TeamKey>('sales');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const workflow = TEAM_WORKFLOWS[activeTeam];
  const activeDeal = CRM_STAGE_DATA[crmStage];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#0A0D14] flex flex-col selection:bg-[#0A0D14] selection:text-white overflow-x-hidden">
      {/* Translucent Warm Gallery Header */}
      <header className="sticky top-0 z-40 bg-[#FAF9F6]/90 backdrop-blur-md border-b border-[#E5E2DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center space-x-2.5 shrink-0">
            <img src="/niral-icon.png" alt="Niral" className="w-7 h-7 sm:w-8 sm:h-8 object-contain" />
            <img src="/niral-wordmark.png" alt="NIRAL" className="h-3.5 sm:h-4 w-auto object-contain" />
          </Link>

          <nav className="hidden md:flex items-center space-x-9 text-sm font-medium text-[#5E6470]">
            <a href="#platform" className="hover:text-[#0A0D14] transition-colors">
              Suite
            </a>
            <a href="#crm" className="hover:text-[#0A0D14] transition-colors">
              CRM
            </a>
            <a href="#people" className="hover:text-[#0A0D14] transition-colors">
              People
            </a>
            <a href="#workflows" className="hover:text-[#0A0D14] transition-colors">
              Teams
            </a>
            <a href="#security" className="hover:text-[#0A0D14] transition-colors">
              Privacy &amp; FAQ
            </a>
          </nav>

          <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
            {isLoading && !currentUser ? (
              <div className="w-24 sm:w-28 h-9 bg-[#F4F1EA] rounded-md animate-pulse" />
            ) : currentUser ? (
              <Link
                href="/apps"
                className="inline-flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 bg-[#0A0D14] text-white text-xs sm:text-sm font-medium rounded-md hover:bg-[#1E2430] transition-colors"
              >
                <span>Access Niral</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="hidden sm:inline-flex px-3.5 py-2 text-sm font-medium text-[#5E6470] hover:text-[#0A0D14] transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  href="/auth/register"
                  className="inline-flex items-center space-x-1.5 px-3.5 sm:px-4 py-2 bg-[#0A0D14] text-white text-xs sm:text-sm font-medium rounded-md hover:bg-[#1E2430] transition-colors"
                >
                  <span>Get started</span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-md border border-[#E5E2DC] bg-white text-[#0A0D14]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="md:hidden overflow-hidden border-t border-[#E5E2DC] bg-[#FAF9F6]"
            >
              <div className="px-4 py-4 flex flex-col space-y-3 text-sm font-medium text-[#0A0D14]">
                {[
                  { label: 'Suite', href: '#platform' },
                  { label: 'Niral CRM', href: '#crm' },
                  { label: 'Niral People', href: '#people' },
                  { label: 'For Teams', href: '#workflows' },
                  { label: 'Privacy & FAQ', href: '#security' },
                ].map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-1.5 border-b border-[#E5E2DC] last:border-b-0"
                  >
                    {link.label}
                  </a>
                ))}
                {!currentUser && (
                  <Link
                    href="/auth/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="pt-1 text-[#5E6470]"
                  >
                    Sign in to existing workspace
                  </Link>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        {/* 1. Warm Luxury Editorial Hero — Exact Desktop Viewport */}
        <section className="lg:h-[calc(100vh-4rem)] lg:min-h-[640px] flex items-center bg-[#FAF9F6] border-b border-[#E5E2DC]">
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-10 sm:py-12 lg:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Editorial Copy */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: LUXURY_EASE }}
              className="lg:col-span-6 space-y-5 sm:space-y-6"
            >
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#F4F1EA] border border-[#E5E2DC] text-xs font-medium text-[#5E6470]">
                <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                <span>Niral CRM &amp; Niral People</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[64px] font-bold tracking-[-0.04em] text-[#0A0D14] leading-[1.03]">
                The quiet standard for revenue and people operations.
              </h1>

              <p className="text-base sm:text-lg lg:text-xl text-[#5E6470] leading-[1.6] max-w-xl">
                Bring your customer pipelines, contacts, attendance logs, and leave approvals
                together inside one calm, precision-built workspace.
              </p>

              <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-3">
                {isLoading && !currentUser ? (
                  <div className="w-44 h-12 bg-[#F4F1EA] rounded-md animate-pulse" />
                ) : (
                  <Link
                    href={currentUser ? '/apps' : '/auth/register'}
                    className="inline-flex items-center justify-center space-x-2 px-6 py-3.5 bg-[#0A0D14] text-white text-sm sm:text-base font-medium rounded-md hover:bg-[#1E2430] transition-colors"
                  >
                    <span>{currentUser ? 'Access Niral' : 'Create a workspace'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
                <a
                  href="#platform"
                  className="inline-flex items-center justify-center space-x-2 px-6 py-3.5 bg-white text-[#0A0D14] border border-[#E5E2DC] text-sm sm:text-base font-medium rounded-md hover:bg-[#F4F1EA] transition-colors"
                >
                  <span>Explore the suite</span>
                </a>
              </div>
            </motion.div>

            {/* Right Gallery Photography + Single Floating Status Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.1, ease: LUXURY_EASE }}
              className="lg:col-span-6 relative"
            >
              <div className="relative h-[280px] sm:h-[420px] lg:h-[520px] rounded-xl overflow-hidden border border-[#E5E2DC] bg-[#F4F1EA]">
                <motion.img
                  initial={{ scale: 1.05 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.9, ease: LUXURY_EASE }}
                  src={UNSPLASH_IMAGES.heroGallery}
                  alt="Sunlit architectural modern workspace"
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0D14]/30 via-transparent to-transparent" />
              </div>

              {/* Single Tactile Gallery-White Pulse Card */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3, ease: LUXURY_EASE }}
                className="mt-3 sm:mt-0 sm:absolute sm:bottom-5 sm:left-5 sm:right-5 lg:right-auto lg:w-[360px] rounded-lg bg-white/95 backdrop-blur-md border border-[#E5E2DC] p-4 sm:p-5 shadow-[0_24px_48px_-16px_rgba(10,13,20,0.18)] space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-2.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#5E6470]">
                    Workspace Pulse
                  </span>
                  <span className="inline-flex items-center space-x-1.5 text-xs font-medium text-[#0D9488]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                    <span>Live</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-[#5E6470]">Niral CRM</p>
                    <p className="mt-0.5 text-sm sm:text-base font-semibold text-[#0A0D14] tabular-nums">
                      ₹18.8L Proposal
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5E6470]">Niral People</p>
                    <p className="mt-0.5 text-sm sm:text-base font-semibold text-[#0A0D14] tabular-nums">
                      49 Active Today
                    </p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* 2. The Suite Showcase — Fits Cleanly Within 1 Desktop Viewport */}
        <section
          id="platform"
          className="lg:h-[calc(100vh-4rem)] lg:min-h-[640px] flex flex-col justify-center bg-white border-b border-[#E5E2DC] scroll-mt-16"
        >
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-14 lg:py-10 space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: LUXURY_EASE }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-end"
            >
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1246A8]">
                  The Suite
                </p>
                <h2 className="mt-2 text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.03em] text-[#0A0D14] leading-[1.08]">
                  Built to replace scattered tabs, not add to them.
                </h2>
              </div>
              <p className="lg:col-span-5 text-base text-[#5E6470] leading-relaxed">
                Every module shares one navigation rail, one{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#E5E2DC] text-xs font-mono text-[#0A0D14]">
                  ⌘K
                </kbd>{' '}
                command bar, and one calm design language.
              </p>
            </motion.div>

            {/* 3-Column Editorial Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E5E2DC] divide-y md:divide-y-0 md:divide-x divide-[#E5E2DC] bg-[#FAF9F6]">
              {[
                {
                  title: 'Niral CRM',
                  icon: Handshake,
                  accent: 'text-[#D97706]',
                  desc: 'Track contacts, qualify leads into deals, manage stage Kanban pipelines, log activities, and coordinate orders.',
                  bullets: ['Lead-to-Deal conversion', 'Tasks & chronological activities'],
                },
                {
                  title: 'Niral People',
                  icon: Users2,
                  accent: 'text-[#0D9488]',
                  desc: 'Run your employee directory, daily attendance tracking, leave and WFH quotas, team approvals, and holiday calendars.',
                  bullets: ['Leave & WFH policies', 'Attendance & holiday calendars'],
                },
                {
                  title: 'Unified Platform',
                  icon: Layers,
                  accent: 'text-[#1246A8]',
                  desc: 'Activate only the modules your business needs today and jump across contacts, deals, or people instantly with ⌘K.',
                  bullets: ['Modular app activation', '⌘K keyboard navigation'],
                },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.45, delay: idx * 0.06, ease: LUXURY_EASE }}
                    className="p-6 sm:p-7 flex flex-col justify-between space-y-6 bg-white"
                  >
                    <div>
                      <Icon className={`w-5 h-5 ${item.accent}`} />
                      <h3 className="mt-4 text-xl font-semibold text-[#0A0D14]">{item.title}</h3>
                      <p className="mt-2 text-sm sm:text-base text-[#5E6470] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#E5E2DC] space-y-2">
                      {item.bullets.map((b) => (
                        <div key={b} className="flex items-center space-x-2 text-sm text-[#0A0D14]">
                          <CheckCircle2 className={`w-4 h-4 ${item.accent} shrink-0`} />
                          <span>{b}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Compact Architectural Banner */}
            <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E5E2DC] bg-[#F4F1EA] overflow-hidden">
              <div className="lg:col-span-6 p-6 sm:p-7 flex flex-col justify-center gap-2 border-b lg:border-b-0 lg:border-r border-[#E5E2DC]">
                <span className="inline-flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#5E6470]">
                  <Command className="w-3.5 h-3.5" />
                  <span>Designed for Speed</span>
                </span>
                <p className="text-base sm:text-lg font-semibold text-[#0A0D14]">
                  Press ⌘K from anywhere to jump to any contact, deal, leave request, or teammate.
                </p>
              </div>

              <div className="lg:col-span-6 relative h-40 sm:h-44 overflow-hidden group">
                <img
                  src={UNSPLASH_IMAGES.suiteStrip}
                  alt="Warm architectural studio interior"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 3. Niral CRM — Exact Desktop Viewport */}
        <section
          id="crm"
          className="lg:h-[calc(100vh-4rem)] lg:min-h-[640px] flex items-center bg-[#FAF9F6] border-b border-[#E5E2DC] scroll-mt-16"
        >
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-14 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: LUXURY_EASE }}
              className="lg:col-span-5 space-y-5"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D97706]">
                Niral CRM
              </p>
              <h2 className="text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-[-0.03em] text-[#0A0D14] leading-[1.06]">
                Pipeline execution with quiet clarity.
              </h2>
              <p className="text-base sm:text-lg text-[#5E6470] leading-relaxed">
                Keep every prospect, deal stage, order, and commercial follow-up structured in one
                place so revenue teams spend their energy closing.
              </p>

              <div className="divide-y divide-[#E5E2DC] border-y border-[#E5E2DC]">
                {[
                  'Convert qualified leads directly into tracked pipeline deals',
                  'Inspect full contact and activity timelines in slide-over drawers',
                  'Link follow-up tasks directly to active customer opportunities',
                ].map((point) => (
                  <div key={point} className="py-3.5 flex items-start space-x-3 text-sm sm:text-base text-[#0A0D14]">
                    <Target className="w-4 h-4 sm:w-5 sm:h-5 text-[#D97706] shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Interactive CRM Opportunity Card */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, delay: 0.08, ease: LUXURY_EASE }}
              className="lg:col-span-7 rounded-xl border border-[#E5E2DC] bg-white p-5 sm:p-8 shadow-[0_24px_60px_-28px_rgba(10,13,20,0.12)] space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E2DC]">
                <div className="flex items-center space-x-5 overflow-x-auto">
                  {(Object.keys(CRM_STAGE_DATA) as CrmStageKey[]).map((key) => {
                    const active = crmStage === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCrmStage(key)}
                        className={`relative pb-3 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                          active ? 'text-[#0A0D14]' : 'text-[#5E6470] hover:text-[#0A0D14]'
                        }`}
                      >
                        {CRM_STAGE_DATA[key].label}
                        {active && (
                          <motion.span
                            layoutId="crm-stage-underline"
                            transition={{ duration: 0.28, ease: LUXURY_EASE }}
                            className="absolute bottom-0 inset-x-0 h-[2px] bg-[#D97706]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                <span className="pb-2 sm:pb-3 text-xs sm:text-sm font-semibold text-[#5E6470] tabular-nums">
                  {activeDeal.total}
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={crmStage}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: LUXURY_EASE }}
                  className="space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-[#5E6470]">Opportunity</p>
                      <h3 className="mt-1 text-xl sm:text-2xl font-semibold text-[#0A0D14]">
                        {activeDeal.dealName}
                      </h3>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#D97706]/10 text-[#D97706] text-xs font-semibold">
                      {activeDeal.stageBadge}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC]">
                      <p className="text-xs text-[#5E6470]">Deal Value</p>
                      <p className="mt-1 text-base sm:text-lg font-semibold text-[#0A0D14] tabular-nums">
                        {activeDeal.value}
                      </p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC]">
                      <p className="text-xs text-[#5E6470]">Primary Contact</p>
                      <p className="mt-1 text-base sm:text-lg font-semibold text-[#0A0D14]">
                        {activeDeal.contact}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                      <CheckSquare className="w-4 h-4 sm:w-5 sm:h-5 text-[#D97706] shrink-0" />
                      <span className="text-sm sm:text-base font-medium text-[#0A0D14] truncate">
                        {activeDeal.nextTask}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-[#5E6470] shrink-0">Task</span>
                  </div>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>
        </section>

        {/* 4. Niral People — Exact Desktop Viewport */}
        <section
          id="people"
          className="lg:h-[calc(100vh-4rem)] lg:min-h-[640px] flex items-center bg-[#F4F1EA] border-b border-[#E5E2DC] scroll-mt-16"
        >
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-14 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Interactive People Card */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, delay: 0.08, ease: LUXURY_EASE }}
              className="lg:col-span-7 order-2 lg:order-1 rounded-xl border border-[#E5E2DC] bg-white p-5 sm:p-8 shadow-[0_24px_60px_-28px_rgba(10,13,20,0.12)] space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E2DC]">
                <div className="flex items-center space-x-5 overflow-x-auto">
                  {(
                    [
                      { id: 'requests', label: 'Leave & WFH Queue' },
                      { id: 'attendance', label: "Today's Attendance" },
                    ] as const
                  ).map((tab) => {
                    const active = peopleView === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPeopleView(tab.id)}
                        className={`relative pb-3 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                          active ? 'text-[#0A0D14]' : 'text-[#5E6470] hover:text-[#0A0D14]'
                        }`}
                      >
                        {tab.label}
                        {active && (
                          <motion.span
                            layoutId="people-view-underline"
                            transition={{ duration: 0.28, ease: LUXURY_EASE }}
                            className="absolute bottom-0 inset-x-0 h-[2px] bg-[#0D9488]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                <span className="self-start sm:self-auto mb-2 sm:mb-3 px-3 py-1 rounded-full bg-[#0D9488]/10 text-[#0D9488] text-xs font-semibold">
                  Synced Policies
                </span>
              </div>

              <AnimatePresence mode="wait">
                {peopleView === 'requests' ? (
                  <motion.div
                    key="people-requests"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: LUXURY_EASE }}
                    className="divide-y divide-[#E5E2DC] border border-[#E5E2DC] rounded-lg bg-[#FAF9F6]"
                  >
                    {PEOPLE_REQUESTS.map((req) => (
                      <div
                        key={req.name}
                        className="p-4 flex flex-wrap items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm sm:text-base font-semibold text-[#0A0D14]">
                            {req.name}
                          </p>
                          <p className="text-xs sm:text-sm text-[#5E6470] mt-0.5">{req.detail}</p>
                        </div>
                        <div className="flex items-center space-x-2.5 shrink-0">
                          <span className="text-xs font-medium text-[#5E6470]">{req.balance}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              req.status === 'Approved'
                                ? 'bg-[#0D9488]/10 text-[#0D9488]'
                                : 'bg-[#D97706]/10 text-[#D97706]'
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </motion.div>
                ) : (
                  <motion.div
                    key="people-attendance"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: LUXURY_EASE }}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      {[
                        { label: 'In Office', value: '38', note: 'Checked in on time' },
                        { label: 'Working Remotely', value: '11', note: 'Approved WFH' },
                        { label: 'On Planned Leave', value: '3', note: 'Team coverage active' },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC]"
                        >
                          <p className="text-xs text-[#5E6470]">{item.label}</p>
                          <p className="mt-1 text-2xl font-bold text-[#0A0D14] tabular-nums">
                            {item.value}
                          </p>
                          <p className="mt-0.5 text-xs text-[#5E6470]">{item.note}</p>
                        </div>
                      ))}
                    </div>
                    <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-[#0A0D14]">
                        Custom workweek &amp; annual holiday calendar automatically applied
                      </span>
                      <Calendar className="w-5 h-5 text-[#0D9488] shrink-0" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: LUXURY_EASE }}
              className="lg:col-span-5 order-1 lg:order-2 space-y-5"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0D9488]">
                Niral People
              </p>
              <h2 className="text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-[-0.03em] text-[#0A0D14] leading-[1.06]">
                Predictable people operations for modern teams.
              </h2>
              <p className="text-base sm:text-lg text-[#5E6470] leading-relaxed">
                Give employees clear visibility into time-off balances while giving team leads a
                calm, structured queue for approvals and daily attendance.
              </p>

              <div className="divide-y divide-[#E5E2DC] border-y border-[#E5E2DC]">
                {[
                  'Configurable Casual, Sick, Earned Leave & WFH balances',
                  'One-click manager approvals with live team coverage context',
                  'Organization work hours and published annual holiday calendars',
                ].map((point) => (
                  <div key={point} className="py-3.5 flex items-start space-x-3 text-sm sm:text-base text-[#0A0D14]">
                    <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-[#0D9488] shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* 5. Built for Every Team — Exact Desktop Viewport */}
        <section
          id="workflows"
          className="lg:h-[calc(100vh-4rem)] lg:min-h-[640px] flex flex-col justify-center bg-white border-b border-[#E5E2DC] scroll-mt-16"
        >
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-14 lg:py-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#E5E2DC]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1246A8]">
                  For Every Team
                </p>
                <h2 className="mt-2 text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.03em] text-[#0A0D14] leading-[1.08]">
                  Tailored to how your teams actually work.
                </h2>
              </div>

              <div className="flex items-center space-x-5 sm:space-x-7 overflow-x-auto border-b md:border-b-0 border-[#E5E2DC]">
                {(Object.keys(TEAM_WORKFLOWS) as TeamKey[]).map((key) => {
                  const active = activeTeam === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveTeam(key)}
                      className={`relative pb-3 md:pb-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                        active ? 'text-[#0A0D14]' : 'text-[#5E6470] hover:text-[#0A0D14]'
                      }`}
                    >
                      <span>{TEAM_WORKFLOWS[key].label}</span>
                      {active && (
                        <motion.span
                          layoutId="team-tab-underline"
                          transition={{ duration: 0.28, ease: LUXURY_EASE }}
                          className="absolute bottom-0 inset-x-0 h-[2px] bg-[#0A0D14]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTeam}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: LUXURY_EASE }}
                className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch"
              >
                {/* Full-Opacity Unsplash Photography Frame */}
                <div className="lg:col-span-5 flex flex-col justify-between space-y-2.5">
                  <div className="relative aspect-[4/3] rounded-lg border border-[#E5E2DC] overflow-hidden bg-[#F4F1EA]">
                    <img
                      src={workflow.image}
                      alt={workflow.imageCaption}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <p className="text-xs sm:text-sm text-[#5E6470] leading-relaxed">
                    {workflow.imageCaption}
                  </p>
                </div>

                {/* Editorial Workflow Card */}
                <div className="lg:col-span-7 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] flex flex-col justify-between overflow-hidden">
                  <div className="p-6 sm:p-7 border-b border-[#E5E2DC] bg-white">
                    <h3 className="text-xl sm:text-2xl font-semibold text-[#0A0D14]">
                      {workflow.title}
                    </h3>
                    <p className="mt-2.5 text-sm sm:text-base text-[#5E6470] leading-relaxed">
                      {workflow.description}
                    </p>
                  </div>

                  <div className="divide-y divide-[#E5E2DC]">
                    {workflow.steps.map((step) => (
                      <div
                        key={step.title}
                        className="px-6 sm:px-7 py-4 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${workflow.accent} shrink-0`}
                          />
                          <div className="min-w-0">
                            <p className="text-sm sm:text-base font-medium text-[#0A0D14] truncate">
                              {step.title}
                            </p>
                            <p className="text-xs sm:text-sm text-[#5E6470] truncate mt-0.5">
                              {step.meta}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 px-2.5 py-1 rounded-full border border-[#E5E2DC] bg-white text-xs font-medium text-[#0A0D14]">
                          {step.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        {/* 6. Privacy & FAQ — Fits Cleanly Within 1 Desktop Viewport */}
        <section
          id="security"
          className="lg:h-[calc(100vh-4rem)] lg:min-h-[640px] flex flex-col justify-center bg-[#FAF9F6] scroll-mt-16"
        >
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-14 lg:py-10 space-y-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1246A8]">
                Privacy &amp; Access Control
              </p>
              <h2 className="mt-2 text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.03em] text-[#0A0D14] leading-[1.08]">
                Structured boundaries for every organization.
              </h2>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 border border-[#E5E2DC] divide-y md:divide-y-0 md:divide-x divide-[#E5E2DC] bg-white">
                {[
                  {
                    icon: Building2,
                    title: 'Strict Organization Isolation',
                    desc: 'Each organization maintains completely separate customer pipelines, employee directories, and leave records.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Role-Appropriate Visibility',
                    desc: 'Sales teams, HR leads, managers, and team members see only the modules and records suited to their work.',
                  },
                  {
                    icon: Lock,
                    title: 'Invite-Only Membership',
                    desc: 'Workspaces stay private to your company and are accessible only to verified, invited team members.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="p-6 space-y-2.5">
                      <Icon className="w-5 h-5 text-[#0A0D14]" />
                      <h3 className="text-base font-semibold text-[#0A0D14]">{item.title}</h3>
                      <p className="text-sm text-[#5E6470] leading-relaxed">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Editorial FAQ */}
            <div
              id="faq"
              className="pt-8 border-t border-[#E5E2DC] grid grid-cols-1 lg:grid-cols-12 gap-8 scroll-mt-20"
            >
              <div className="lg:col-span-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#5E6470]">
                  FAQ
                </p>
                <h3 className="text-2xl font-bold tracking-[-0.025em] text-[#0A0D14]">
                  Common questions from growing teams.
                </h3>
              </div>

              <div className="lg:col-span-8 divide-y divide-[#E5E2DC] border-y border-[#E5E2DC] bg-white px-5 sm:px-6">
                {FAQS.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={faq.q} className="py-3.5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full flex items-center justify-between text-left gap-4"
                      >
                        <span className="text-sm sm:text-base font-semibold text-[#0A0D14]">
                          {faq.q}
                        </span>
                        {isOpen ? (
                          <Minus className="w-4 h-4 text-[#0A0D14] shrink-0" />
                        ) : (
                          <Plus className="w-4 h-4 text-[#5E6470] shrink-0" />
                        )}
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.24, ease: LUXURY_EASE }}
                            className="overflow-hidden"
                          >
                            <p className="pt-2.5 text-sm text-[#5E6470] leading-relaxed">{faq.a}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Dark Ink Monolith CTA */}
        <section className="relative overflow-hidden bg-[#0A0D14] text-white">
          <img
            src={UNSPLASH_IMAGES.suiteStrip}
            alt="Modern collaborative workspace"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-15 mix-blend-luminosity"
            loading="lazy"
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-8 py-16 sm:py-20 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#94A3B8] mb-2.5">
                Get Started
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-white leading-[1.1]">
                Run customer revenue and people operations from one calm workspace.
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {isLoading && !currentUser ? (
                <div className="w-40 h-12 bg-white/10 rounded-md animate-pulse" />
              ) : (
                <>
                  <Link
                    href={currentUser ? '/apps' : '/auth/register'}
                    className="inline-flex items-center space-x-2 px-5 sm:px-6 py-3 bg-white text-[#0A0D14] text-sm sm:text-base font-medium rounded-md hover:bg-[#F4F1EA] transition-colors"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>{currentUser ? 'Access Niral' : 'Get started'}</span>
                  </Link>
                  {!currentUser && (
                    <Link
                      href="/auth/login"
                      className="inline-flex items-center space-x-2 px-5 sm:px-6 py-3 bg-transparent text-white border border-white/25 text-sm sm:text-base font-medium rounded-md hover:bg-white/10 transition-colors"
                    >
                      <span>Sign in</span>
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Public Editorial Footer */}
      <footer className="bg-[#FAF9F6] border-t border-[#E5E2DC] py-12 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-2 lg:grid-cols-12 gap-8 sm:gap-10">
          <div className="col-span-2 lg:col-span-5 space-y-3">
            <div className="flex items-center space-x-2.5">
              <img src="/niral-icon.png" alt="Niral" className="w-7 h-7 object-contain" />
              <img src="/niral-wordmark.png" alt="NIRAL" className="h-3.5 w-auto object-contain" />
            </div>
            <p className="text-sm text-[#5E6470] max-w-sm leading-relaxed">
              Unified operating system for customer pipelines, team attendance, leave approvals,
              and modern business operations.
            </p>
          </div>

          <div className="col-span-1 lg:col-span-2 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0A0D14]">
              Platform
            </p>
            <ul className="space-y-2 text-sm text-[#5E6470]">
              <li>
                <a href="#platform" className="hover:text-[#0A0D14] transition-colors">
                  The Suite
                </a>
              </li>
              <li>
                <a href="#workflows" className="hover:text-[#0A0D14] transition-colors">
                  For Teams
                </a>
              </li>
              <li>
                <a href="#security" className="hover:text-[#0A0D14] transition-colors">
                  Privacy &amp; Access
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-[#0A0D14] transition-colors">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div className="col-span-1 lg:col-span-2 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0A0D14]">
              Modules
            </p>
            <ul className="space-y-2 text-sm text-[#5E6470]">
              <li>
                <Link href="/crm/dashboard" className="hover:text-[#0A0D14] transition-colors">
                  Niral CRM
                </Link>
              </li>
              <li>
                <Link href="/hrm" className="hover:text-[#0A0D14] transition-colors">
                  Niral People
                </Link>
              </li>
              <li>
                <Link href="/apps" className="hover:text-[#0A0D14] transition-colors">
                  App Launcher
                </Link>
              </li>
            </ul>
          </div>

          <div className="col-span-2 lg:col-span-3 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0A0D14]">
              Get Started
            </p>
            <ul className="space-y-2 text-sm text-[#5E6470]">
              <li>
                <Link href="/auth/register" className="hover:text-[#0A0D14] transition-colors">
                  Create a workspace
                </Link>
              </li>
              <li>
                <Link href="/auth/login" className="hover:text-[#0A0D14] transition-colors">
                  Sign in to account
                </Link>
              </li>
              <li>
                <Link href="/onboarding" className="hover:text-[#0A0D14] transition-colors">
                  Workspace setup
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 mt-10 pt-6 border-t border-[#E5E2DC] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm text-[#5E6470]">
          <span>© {new Date().getFullYear()} Niral. All rights reserved.</span>
          <span>Unified Business Operating System</span>
        </div>
      </footer>
    </div>
  );
}
