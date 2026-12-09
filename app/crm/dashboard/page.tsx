'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AppShell } from '../../../components/layout/app-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { CRMService, DashboardMetrics, DashboardRecentRegistration, parseNumericValue } from '../../../lib/services/crm-service';
import { Deal, Task } from '../../../lib/types/crm';
import { isBharatPlay } from '../../../lib/permissions';
import { Skeleton } from '../../../components/ui/skeleton';
import { PageHeader } from '../../../components/ui/page-header';
import { StatCard } from '../../../components/ui/stat-card';
import {
  Users2,
  Target,
  BarChart3,
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  ArrowUpRight,
  Ticket,
  Calendar,
  ArrowRight,
  X,
  Mail,
  Phone,
} from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  const {
    currentOrg,
    currentRole,
    effectiveOrgIds,
    isSuperAdmin: isSuper,
    isAllOrgsSelected,
    isMultiOrgActive,
    memberships,
    isLoading: workspaceLoading,
  } = useWorkspace();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [pipelineDeals, setPipelineDeals] = useState<Deal[]>([]);
  const [openTasks, setOpenTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedReg, setSelectedReg] = useState<DashboardRecentRegistration | null>(null);

  const orgIdsKey = effectiveOrgIds.join(',');

  useEffect(() => {
    if (workspaceLoading || effectiveOrgIds.length === 0) return;

    let isMounted = true;
    if (!metrics) {
      setIsLoading(true);
    }

    Promise.all([
      CRMService.getDashboardMetrics(effectiveOrgIds),
      CRMService.getDeals(effectiveOrgIds),
    ])
      .then(([data, dealsList]) => {
        if (isMounted) {
          setMetrics(data);
          setPipelineDeals(dealsList);
          setOpenTasks(
            (data.upcomingTasks || []).filter(
              (t) => t.status !== 'completed' && t.status !== 'cancelled'
            )
          );
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.error('Failed to load dashboard metrics for orgs:', effectiveOrgIds, err);
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [workspaceLoading, orgIdsKey]);

  const isDashboardLoading = workspaceLoading || isLoading;

  const formatCurrency = (amount: number | string | null | undefined) => {
    const num = parseNumericValue(amount);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(num);
  };

  const showOrgBadge = isSuper || effectiveOrgIds.length > 1;
  const hasBharatPlaySelected = isSuper
    ? effectiveOrgIds.some((id) =>
        isBharatPlay(memberships.find((m) => m.organization.id === id)?.organization)
      )
    : isBharatPlay(currentOrg);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Header */}
        <PageHeader
          title="Dashboard"
          description={
            isSuper && isMultiOrgActive
              ? `Overview across ${isAllOrgsSelected ? `all ${memberships.length} organizations` : `${effectiveOrgIds.length} selected organizations`}.`
              : currentOrg?.name
              ? `Overview and pipeline metrics for ${currentOrg.name}.`
              : 'Overview and pipeline metrics.'
          }
          actions={
            <>
              <Link
                href="/crm/contacts?new=true"
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-md border border-[#E7EAF0] bg-white hover:bg-[#F1F3F7] text-[#171B26] text-[13px] font-medium transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[#697386]" />
                <span>Add Contact</span>
              </Link>
              <Link
                href="/crm/deals?new=true"
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-[#0A0D14] hover:bg-[#1E2433] text-white text-[13px] font-medium transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Deal</span>
              </Link>
            </>
          }
        />

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StatCard
            label="Total Contacts"
            value={metrics?.totalContacts || 0}
            loading={isDashboardLoading}
            href="/crm/contacts"
            subtext={
              <>
                <span>Active directory</span>
                <span className="text-[#3659C9] font-medium group-hover:translate-x-0.5 transition-transform">
                  View &rarr;
                </span>
              </>
            }
          />
          <StatCard
            label="Active Leads"
            value={metrics?.totalLeads || 0}
            loading={isDashboardLoading}
            href="/crm/leads"
            subtext={
              <>
                <span>{metrics?.leadConversionRate || 0}% converted</span>
                <span className="text-[#3659C9] font-medium group-hover:translate-x-0.5 transition-transform">
                  Manage &rarr;
                </span>
              </>
            }
          />
          <StatCard
            label="Open Pipeline"
            value={formatCurrency(metrics?.pipelineRevenue || 0)}
            loading={isDashboardLoading}
            href="/crm/deals"
            subtext={
              <>
                <span>{metrics?.openDeals || 0} in progress</span>
                <span className="text-[#3659C9] font-medium group-hover:translate-x-0.5 transition-transform">
                  Pipeline &rarr;
                </span>
              </>
            }
          />
          <StatCard
            label="Won Revenue"
            value={formatCurrency(metrics?.wonRevenue || 0)}
            loading={isDashboardLoading}
            href="/crm/deals"
            valueClassName="text-emerald-700"
            subtext={
              <>
                <span>{metrics?.closedDeals || 0} deals won</span>
                <span className="text-[#3659C9] font-medium group-hover:translate-x-0.5 transition-transform">
                  Review &rarr;
                </span>
              </>
            }
          />
        </div>

        {/* Two-Column CRM Snapshot */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Upcoming Tasks */}
          <div className="bg-white rounded-lg border border-[#E7EAF0] shadow-[0_1px_2px_rgba(0,0,0,0.03)] p-4 sm:p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7EAF0]">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-[#3659C9]" />
                <h3 className="font-semibold text-[#171B26] text-[14px]">Action Items</h3>
              </div>
              <Link href="/crm/tasks" className="text-xs text-[#3659C9] hover:underline font-medium flex items-center">
                <span>View all</span>
                <ArrowRight className="w-3 h-3 ml-1" />
              </Link>
            </div>

            <div className="overflow-y-auto max-h-[340px] divide-y divide-[#E7EAF0] mt-1 pr-1">
              {isDashboardLoading ? (
                <div className="space-y-3 py-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center space-x-3 py-1">
                      <Skeleton className="w-5 h-5 rounded-full flex-shrink-0" />
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                      <Skeleton className="h-5 w-14 rounded flex-shrink-0" />
                    </div>
                  ))}
                </div>
              ) : metrics?.upcomingTasks?.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#697386]">
                  <CheckCircle2 className="w-7 h-7 text-[#BAC0CE] mx-auto mb-2" />
                  No pending action items for this workspace
                </div>
              ) : (
                metrics?.upcomingTasks?.map((task) => (
                  <div key={task.id} className="py-2.5 flex items-start justify-between hover:bg-[#F8F9FB] rounded px-1.5 -mx-1.5 transition-colors">
                    <div>
                      <div className="flex items-center space-x-1.5 flex-wrap">
                        <p className="text-[13px] font-medium text-[#171B26]">{task.title}</p>
                        {showOrgBadge && task.organization?.name && (
                          <span className="text-[10px] text-[#697386] font-medium bg-[#F7F8FA] border border-[#E7EAF0] px-1.5 py-0.2 rounded">
                            {task.organization.name}
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[#697386] mt-0.5 line-clamp-1">{task.description || 'No description provided'}</p>
                    </div>
                    <div className="flex items-center space-x-2 flex-shrink-0 ml-3">
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded capitalize ${
                        task.priority === 'urgent'
                          ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                          : task.priority === 'high'
                          ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                          : task.priority === 'medium'
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
                          : 'bg-[#F7F8FA] text-[#697386] border-[#E7EAF0]'
                      }`}>
                        {task.priority}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Deals for standard CRM workspaces, or Recent Registrations for Bharat Play */}
          {hasBharatPlaySelected ? (
            <div className="bg-white rounded-lg border border-[#E7EAF0] shadow-[0_1px_2px_rgba(0,0,0,0.03)] p-4 sm:p-5">
              <div className="flex items-center justify-between pb-3 border-b border-[#E7EAF0]">
                <div className="flex items-center space-x-2">
                  <Ticket className="w-4 h-4 text-[#5B21B6]" />
                  <h3 className="font-semibold text-[#171B26] text-[14px]">Recent Registrations</h3>
                </div>
                <Link href="/crm/registrations" className="text-xs text-[#3659C9] hover:underline font-medium flex items-center">
                  <span>View all</span>
                  <ArrowRight className="w-3 h-3 ml-1" />
                </Link>
              </div>

              <div className="overflow-y-auto max-h-[340px] divide-y divide-[#E7EAF0] mt-1 pr-1">
                {isDashboardLoading ? (
                  <div className="space-y-3 py-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center space-x-3 py-1">
                        <Skeleton className="w-6 h-6 rounded flex-shrink-0" />
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <Skeleton className="h-4 w-3/5" />
                          <Skeleton className="h-3 w-2/5" />
                        </div>
                        <div className="space-y-1 text-right flex-shrink-0">
                          <Skeleton className="h-4 w-16 ml-auto" />
                          <Skeleton className="h-3 w-12 ml-auto" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : !metrics?.recentRegistrations || metrics?.recentRegistrations.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#697386]">
                    <Ticket className="w-7 h-7 text-[#BAC0CE] mx-auto mb-2" />
                    No registrations recorded yet
                  </div>
                ) : (
                  metrics.recentRegistrations.map((reg) => {
                    const attendeeName = reg.contact?.first_name
                      ? `${reg.contact.first_name} ${reg.contact.last_name || ''}`.trim()
                      : reg.title || 'Attendee';

                    return (
                      <div
                        key={reg.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedReg(reg)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedReg(reg);
                          }
                        }}
                        className="py-2.5 flex items-start justify-between hover:bg-[#F8F9FB] rounded px-1.5 -mx-1.5 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start space-x-2.5 min-w-0 flex-1">
                          <div className="w-6 h-6 rounded bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE] flex items-center justify-center flex-shrink-0 mt-0.5">
                            <Ticket className="w-3 h-3" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center space-x-1.5 flex-wrap">
                              <p className="text-[13px] font-medium text-[#171B26] truncate">{attendeeName}</p>
                              {showOrgBadge && reg.organization?.name && (
                                <span className="text-[10px] text-[#697386] font-medium bg-[#F7F8FA] border border-[#E7EAF0] px-1.5 py-0.2 rounded">
                                  {reg.organization.name}
                                </span>
                              )}
                            </div>
                            <p className="text-[12px] text-[#697386] mt-0.5 truncate">{reg.contact?.email || reg.source || 'Direct Registration'}</p>
                            <span className="text-[11px] text-[#9AA2B1] mt-0.5 block tabular-nums">
                              {new Date(reg.created_at).toLocaleDateString()} &bull;{' '}
                              {new Date(reg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                        <div className="text-right ml-3 flex-shrink-0">
                          <span className="text-[13px] font-medium text-[#171B26] block tabular-nums">
                            {reg.value ? formatCurrency(reg.value) : '—'}
                          </span>
                          <span className="inline-block mt-0.5 text-[10px] font-medium px-1.5 py-0.2 rounded bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] capitalize">
                            {reg.status || 'Registered'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-[#E7EAF0] shadow-[0_1px_2px_rgba(0,0,0,0.03)] p-4 sm:p-5">
              <div className="flex items-center justify-between pb-3 border-b border-[#E7EAF0]">
                <div className="flex items-center space-x-2">
                  <BarChart3 className="w-4 h-4 text-[#3659C9]" />
                  <h3 className="font-semibold text-[#171B26] text-[14px]">Recent Deals</h3>
                </div>
                <Link href="/crm/deals" className="text-xs text-[#3659C9] hover:underline font-medium flex items-center">
                  <span>View pipeline</span>
                  <ArrowRight className="w-3 h-3 ml-1" />
                </Link>
              </div>

              <div className="overflow-y-auto max-h-[340px] divide-y divide-[#E7EAF0] mt-1 pr-1">
                {isDashboardLoading ? (
                  <div className="space-y-3 py-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center space-x-3 py-1">
                        <Skeleton className="w-6 h-6 rounded flex-shrink-0" />
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <Skeleton className="h-4 w-3/5" />
                          <Skeleton className="h-3 w-2/5" />
                        </div>
                        <div className="space-y-1 text-right flex-shrink-0">
                          <Skeleton className="h-4 w-16 ml-auto" />
                          <Skeleton className="h-3 w-12 ml-auto" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : !metrics?.recentDeals || metrics?.recentDeals.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#697386]">
                    <BarChart3 className="w-7 h-7 text-[#BAC0CE] mx-auto mb-2" />
                    No deals created yet
                  </div>
                ) : (
                  metrics.recentDeals.map((deal) => (
                    <div key={deal.id} className="py-2.5 flex items-start justify-between hover:bg-[#F8F9FB] rounded px-1.5 -mx-1.5 transition-colors">
                      <div className="flex items-start space-x-2.5 min-w-0 flex-1">
                        <div className="w-6 h-6 rounded bg-[#F0F4FE] text-[#3659C9] border border-[#C7D6F5] flex items-center justify-center flex-shrink-0 mt-0.5">
                          <BarChart3 className="w-3 h-3" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-1.5 flex-wrap">
                            <p className="text-[13px] font-medium text-[#171B26] truncate">{deal.name}</p>
                            {showOrgBadge && deal.organization?.name && (
                              <span className="text-[10px] text-[#697386] font-medium bg-[#F7F8FA] border border-[#E7EAF0] px-1.5 py-0.2 rounded">
                                {deal.organization.name}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#9AA2B1] mt-0.5 block tabular-nums">
                            {new Date(deal.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <div className="text-right ml-3 flex-shrink-0">
                        <span className="text-[13px] font-medium text-[#171B26] block tabular-nums">
                          {deal.value ? formatCurrency(deal.value) : '—'}
                        </span>
                        <span className={`inline-block mt-0.5 text-[10px] font-medium px-1.5 py-0.2 rounded capitalize ${
                          deal.status === 'won'
                            ? 'bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]'
                            : deal.status === 'lost'
                            ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                            : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                        }`}>
                          {deal.status || 'Open'}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Pipeline Stage Breakdown & Due/Overdue Tasks */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-lg border border-[#E7EAF0] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#171B26]">Open Pipeline by Stage</h3>
                <p className="text-xs text-[#697386]">Active deal volume grouped across pipeline stages</p>
              </div>
              <Link href="/crm/deals" className="text-xs text-[#3659C9] hover:underline font-medium flex items-center">
                <span>Board</span>
                <ArrowRight className="w-3 h-3 ml-1" />
              </Link>
            </div>
            {(() => {
              const stageMap = new Map<string, { name: string; count: number; total: number }>();
              pipelineDeals
                .filter((d) => d.status === 'open')
                .forEach((d) => {
                  const stageName = d.stage?.name || 'Unstaged';
                  const cur = stageMap.get(stageName) ?? { name: stageName, count: 0, total: 0 };
                  cur.count += 1;
                  cur.total += parseNumericValue(d.value);
                  stageMap.set(stageName, cur);
                });
              const stages = Array.from(stageMap.values());
              const maxTotal = Math.max(1, ...stages.map((s) => s.total));
              if (stages.length === 0) {
                return <p className="text-xs text-[#697386] py-4">No open pipeline deals right now.</p>;
              }
              return (
                <div className="space-y-3">
                  {stages.map((st) => (
                    <div key={st.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#171B26]">
                          {st.name} ({st.count})
                        </span>
                        <span className="font-semibold text-[#171B26] tabular-nums">
                          {formatCurrency(st.total)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#F1F3F7] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0A0D14]"
                          style={{ width: `${Math.max(6, Math.round((st.total / maxTotal) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          <div className="bg-white rounded-lg border border-[#E7EAF0] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#171B26]">Upcoming &amp; Overdue Tasks</h3>
                <p className="text-xs text-[#697386]">Open follow-ups requiring attention</p>
              </div>
              <Link href="/crm/tasks" className="text-xs text-[#3659C9] hover:underline font-medium flex items-center">
                <span>All Tasks</span>
                <ArrowRight className="w-3 h-3 ml-1" />
              </Link>
            </div>
            {openTasks.length === 0 ? (
              <p className="text-xs text-[#697386] py-4">No pending tasks right now.</p>
            ) : (
              <div className="divide-y divide-[#E7EAF0]">
                {openTasks.slice(0, 5).map((task) => {
                  const isOverdue = Boolean(task.due_date && new Date(task.due_date) < new Date());
                  return (
                    <div key={task.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-[#171B26] truncate">{task.title}</p>
                        {task.due_date && (
                          <p className={`text-[11px] mt-0.5 ${isOverdue ? 'text-[#B91C1C] font-medium' : 'text-[#697386]'}`}>
                            {isOverdue ? 'Overdue · ' : 'Due '}
                            {new Date(task.due_date).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded bg-[#F7F8FA] border border-[#E7EAF0] text-[10px] font-medium uppercase text-[#697386]">
                        {task.priority}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Registration Details Modal */}
      {selectedReg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[1px] p-4"
          onClick={() => setSelectedReg(null)}
        >
          <div
            className="bg-white rounded-xl border border-[#E7EAF0] shadow-xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-5 py-4 border-b border-[#E7EAF0]">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE] flex items-center justify-center flex-shrink-0">
                  <Ticket className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-[#171B26] truncate">
                    {selectedReg.full_name ||
                      (selectedReg.contact?.first_name
                        ? `${selectedReg.contact.first_name} ${selectedReg.contact.last_name || ''}`.trim()
                        : selectedReg.title || 'Attendee')}
                  </h3>
                  <p className="text-[11px] text-[#697386] truncate">
                    {selectedReg.registration_id || selectedReg.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReg(null)}
                className="p-1 rounded-md text-[#697386] hover:text-[#171B26] hover:bg-[#F1F3F7] transition-colors"
                aria-label="Close registration details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-3.5 text-[13px]">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[11px] font-medium text-[#697386] uppercase tracking-wider block">Amount</span>
                  <span className="text-[14px] font-semibold text-[#171B26] tabular-nums">
                    {selectedReg.value ? formatCurrency(selectedReg.value) : 'Free / —'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-[#697386] uppercase tracking-wider block">Payment Status</span>
                  <span className="inline-block mt-0.5 text-[11px] font-medium px-2 py-0.5 rounded bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] capitalize">
                    {selectedReg.payment_status || selectedReg.status || 'Registered'}
                  </span>
                </div>
              </div>

              {(selectedReg.event_title || selectedReg.slot || selectedReg.members) && (
                <div className="bg-[#F8F9FB] rounded-lg border border-[#E7EAF0] p-3 space-y-1.5">
                  {selectedReg.event_title && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#697386]">Event</span>
                      <span className="font-medium text-[#171B26] text-right">{selectedReg.event_title}</span>
                    </div>
                  )}
                  {selectedReg.slot && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#697386]">Slot</span>
                      <span className="font-medium text-[#171B26] text-right">{selectedReg.slot}</span>
                    </div>
                  )}
                  {selectedReg.members && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#697386]">Members</span>
                      <span className="font-medium text-[#171B26] text-right">{selectedReg.members}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center space-x-2 text-[#171B26]">
                  <Mail className="w-3.5 h-3.5 text-[#697386] flex-shrink-0" />
                  <span className="truncate">{selectedReg.email || selectedReg.contact?.email || 'No email'}</span>
                </div>
                {selectedReg.phone && (
                  <div className="flex items-center space-x-2 text-[#171B26]">
                    <Phone className="w-3.5 h-3.5 text-[#697386] flex-shrink-0" />
                    <span>{selectedReg.phone}</span>
                  </div>
                )}
                <div className="flex items-center space-x-2 text-[#697386] text-[12px]">
                  <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>
                    {new Date(selectedReg.created_at).toLocaleDateString()} &bull;{' '}
                    {new Date(selectedReg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>

              {selectedReg.payment_id && (
                <div className="text-[12px] text-[#697386]">
                  Payment ID: <span className="font-mono text-[#171B26]">{selectedReg.payment_id}</span>
                </div>
              )}

              {selectedReg.notes && (
                <div className="text-[12px] text-[#697386] bg-[#F8F9FB] rounded p-2.5 border border-[#E7EAF0]">
                  <span className="font-medium text-[#171B26] block mb-0.5">Notes</span>
                  {selectedReg.notes}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-5 py-3 bg-[#F8F9FB] border-t border-[#E7EAF0]">
              <Link
                href="/crm/registrations"
                className="text-xs font-medium text-[#3659C9] hover:underline flex items-center"
              >
                <span>Open Registrations Page</span>
                <ArrowRight className="w-3 h-3 ml-1" />
              </Link>
              <button
                type="button"
                onClick={() => setSelectedReg(null)}
                className="px-3 py-1.5 rounded-md border border-[#E7EAF0] bg-white hover:bg-[#F1F3F7] text-[#171B26] text-xs font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

