'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, RefreshCw } from 'lucide-react';
import { AppShell } from '../../../components/layout/app-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { CRMService, parseNumericValue } from '../../../lib/services/crm-service';
import { Activity, Deal, Lead, OrganizationMember, Task } from '../../../lib/types/crm';
import { downloadCsv } from '../../../lib/utils';
import { toast } from '../../../lib/stores/toast-store';
import { PageHeader } from '../../../components/ui/page-header';
import { Button } from '../../../components/ui/button';
import { StatCard } from '../../../components/ui/stat-card';
import { Tabs, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import {
  GroupedColumnChart,
  HorizontalBarChart,
  StackedSegmentedBar,
} from '../../../components/ui/charts';
import { ListSkeleton } from '../../../components/ui/skeleton';

type TimeRange = '30d' | 'quarter' | 'ytd' | 'all';

const formatInr = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);

function isWithinRange(dateStr: string | null | undefined, range: TimeRange): boolean {
  if (range === 'all' || !dateStr) return true;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return true;
  const now = new Date();
  if (range === '30d') {
    const cutoff = new Date();
    cutoff.setDate(now.getDate() - 30);
    return d >= cutoff;
  }
  if (range === 'quarter') {
    const qStartMonth = Math.floor(now.getMonth() / 3) * 3;
    return d >= new Date(now.getFullYear(), qStartMonth, 1);
  }
  if (range === 'ytd') {
    return d >= new Date(now.getFullYear(), 0, 1);
  }
  return true;
}

export default function CrmReportsPage() {
  const { currentOrg, effectiveOrgIds, isLoading: workspaceLoading } = useWorkspace();
  const [range, setRange] = useState<TimeRange>('all');
  const [activeTab, setActiveTab] = useState<string>('pipeline');
  const [loading, setLoading] = useState(true);

  const [deals, setDeals] = useState<Deal[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [members, setMembers] = useState<OrganizationMember[]>([]);

  const orgIdsKey = effectiveOrgIds.join(',');

  const loadReports = useCallback(async () => {
    if (workspaceLoading || effectiveOrgIds.length === 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const targetOrgId = currentOrg?.id || effectiveOrgIds[0];
      const [dealRows, leadRows, taskRows, activityRows, memberRows] = await Promise.all([
        CRMService.getDeals(effectiveOrgIds),
        CRMService.getLeads(effectiveOrgIds),
        CRMService.getTasks(effectiveOrgIds),
        targetOrgId ? CRMService.getActivities(targetOrgId) : Promise.resolve([]),
        targetOrgId ? CRMService.getOrganizationMembers(targetOrgId) : Promise.resolve([]),
      ]);
      setDeals(dealRows);
      setLeads(leadRows);
      setTasks(taskRows);
      setActivities(activityRows);
      setMembers(memberRows);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load CRM reports');
    } finally {
      setLoading(false);
    }
  }, [workspaceLoading, orgIdsKey, currentOrg?.id]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const scopedDeals = useMemo(
    () => deals.filter((d) => isWithinRange(d.created_at, range)),
    [deals, range]
  );
  const scopedLeads = useMemo(
    () => leads.filter((l) => isWithinRange(l.created_at, range)),
    [leads, range]
  );
  const scopedActivities = useMemo(
    () => activities.filter((a) => isWithinRange(a.created_at, range)),
    [activities, range]
  );
  const scopedTasks = useMemo(
    () => tasks.filter((t) => isWithinRange(t.created_at, range)),
    [tasks, range]
  );

  // KPIs
  const openDeals = scopedDeals.filter((d) => d.status === 'open');
  const wonDeals = scopedDeals.filter((d) => d.status === 'won');
  const lostDeals = scopedDeals.filter((d) => d.status === 'lost');

  const openPipelineVal = openDeals.reduce((s, d) => s + parseNumericValue(d.value), 0);
  const weightedForecastVal = openDeals.reduce(
    (s, d) => s + parseNumericValue(d.value) * ((d.stage?.probability ?? 50) / 100),
    0
  );
  const wonRevenueVal = wonDeals.reduce((s, d) => s + parseNumericValue(d.value), 0);
  const closedCount = wonDeals.length + lostDeals.length;
  const winRate = closedCount > 0 ? Math.round((wonDeals.length / closedCount) * 100) : 0;

  // 1. Pipeline by Stage
  const stageChartData = useMemo(() => {
    const map = new Map<string, { total: number; count: number; color: string }>();
    openDeals.forEach((d) => {
      const name = d.stage?.name || 'Unstaged';
      const cur = map.get(name) ?? { total: 0, count: 0, color: d.stage?.color || '#0A0D14' };
      cur.total += parseNumericValue(d.value);
      cur.count += 1;
      map.set(name, cur);
    });
    return Array.from(map.entries()).map(([label, v]) => ({
      label,
      value: v.total,
      formattedValue: formatInr(v.total),
      subLabel: `(${v.count})`,
      color: v.color,
    }));
  }, [openDeals]);

  // 2. Last 6 Months Won vs Lost
  const monthlyRevenueData = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string; won: number; lost: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(undefined, { month: 'short' });
      months.push({ key, label, won: 0, lost: 0 });
    }
    const idxMap = new Map(months.map((m, idx) => [m.key, idx]));
    deals.forEach((d) => {
      if (d.status !== 'won' && d.status !== 'lost') return;
      const refDate = d.updated_at || d.created_at;
      const key = refDate.slice(0, 7);
      const idx = idxMap.get(key);
      if (idx === undefined) return;
      if (d.status === 'won') months[idx].won += parseNumericValue(d.value);
      if (d.status === 'lost') months[idx].lost += parseNumericValue(d.value);
    });
    return months.map((m) => ({
      label: m.label,
      primary: m.won,
      secondary: m.lost,
      primaryFormatted: formatInr(m.won),
      secondaryFormatted: formatInr(m.lost),
    }));
  }, [deals]);

  // 3. Lead Attribution by Source
  const leadSourceData = useMemo(() => {
    const map = new Map<string, { total: number; converted: number }>();
    scopedLeads.forEach((l) => {
      const src = l.source || 'Other';
      const cur = map.get(src) ?? { total: 0, converted: 0 };
      cur.total += 1;
      if (l.status === 'Converted' || l.status === 'Qualified') cur.converted += 1;
      map.set(src, cur);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .map(([label, v]) => ({
        label,
        value: v.total,
        subLabel: `${v.total > 0 ? Math.round((v.converted / v.total) * 100) : 0}% qualified/converted`,
        color: '#1246A8',
      }));
  }, [scopedLeads]);

  // 4. Activity Mix
  const activitySegments = useMemo(() => {
    const counts: Record<Activity['type'], number> = {
      call: 0,
      email: 0,
      meeting: 0,
      follow_up: 0,
      note: 0,
    };
    scopedActivities.forEach((a) => {
      if (counts[a.type] !== undefined) counts[a.type] += 1;
    });
    return [
      { label: 'Calls', value: counts.call, color: '#1246A8' },
      { label: 'Emails', value: counts.email, color: '#D97706' },
      { label: 'Meetings', value: counts.meeting, color: '#0D9488' },
      { label: 'Follow-ups', value: counts.follow_up, color: '#0A0D14' },
      { label: 'Notes', value: counts.note, color: '#9AA2B1' },
    ];
  }, [scopedActivities]);

  // 5. Rep Leaderboard
  const repLeaderboard = useMemo(() => {
    const map = new Map<
      string,
      { name: string; openPipeline: number; wonCount: number; wonValue: number; activities: number; completedTasks: number }
    >();
    const ensure = (userId: string, fallbackName?: string | null) => {
      if (!map.has(userId)) {
        const mem = members.find((m) => m.user_id === userId);
        const name = mem?.user?.full_name || mem?.user?.email || fallbackName || 'Team Member';
        map.set(userId, { name, openPipeline: 0, wonCount: 0, wonValue: 0, activities: 0, completedTasks: 0 });
      }
      return map.get(userId)!;
    };

    scopedDeals.forEach((d) => {
      if (!d.owner_id) return;
      const row = ensure(d.owner_id, d.owner?.full_name || d.owner?.email);
      if (d.status === 'open') row.openPipeline += parseNumericValue(d.value);
      if (d.status === 'won') {
        row.wonCount += 1;
        row.wonValue += parseNumericValue(d.value);
      }
    });
    scopedActivities.forEach((a) => {
      if (!a.performed_by) return;
      ensure(a.performed_by, a.performer?.full_name).activities += 1;
    });
    scopedTasks.forEach((t) => {
      if (!t.assigned_to || t.status !== 'completed') return;
      ensure(t.assigned_to, t.assignee?.full_name).completedTasks += 1;
    });

    return Array.from(map.values()).sort(
      (a, b) => b.wonValue - a.wonValue || b.openPipeline - a.openPipeline
    );
  }, [members, scopedDeals, scopedActivities, scopedTasks]);

  // 6. Lost Reasons & Stale / Overdue
  const lostReasonsData = useMemo(() => {
    const map = new Map<string, number>();
    lostDeals.forEach((d) => {
      const reason = d.lost_reason?.trim() || 'No reason recorded';
      map.set(reason, (map.get(reason) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value, color: '#B91C1C' }));
  }, [lostDeals]);

  const staleDeals = useMemo(() => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return openDeals.filter((d) => new Date(d.updated_at || d.created_at) < thirtyDaysAgo);
  }, [openDeals]);

  const overdueTasks = useMemo(() => {
    const now = new Date();
    return scopedTasks.filter(
      (t) =>
        t.status !== 'completed' &&
        t.status !== 'cancelled' &&
        t.due_date &&
        new Date(t.due_date) < now
    );
  }, [scopedTasks]);

  const handleExportCsv = () => {
    downloadCsv(
      `niral-crm-report-${range}.csv`,
      ['Deal Title', 'Company', 'Stage', 'Status', 'Value (INR)', 'Expected Close'],
      scopedDeals.map((d) => [
        d.title,
        d.contact?.company_name || '',
        d.stage?.name || '',
        d.status,
        parseNumericValue(d.value),
        d.expected_close_date || '',
      ])
    );
    toast.success('CRM report exported to CSV');
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader
          title="CRM Reports"
          description={`Pipeline analytics, lead attribution, and team activity for ${currentOrg?.name || 'your workspace'}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-md border border-[#E6E8EC] bg-[#F4F5F7] p-0.5">
                {(
                  [
                    { id: '30d', label: '30D' },
                    { id: 'quarter', label: 'Quarter' },
                    { id: 'ytd', label: 'YTD' },
                    { id: 'all', label: 'All Time' },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRange(r.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                      range === r.id
                        ? 'bg-white text-[#0A0D14] shadow-xs'
                        : 'text-[#646B7A] hover:text-[#0A0D14]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <Button variant="outline" size="sm" onClick={loadReports}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </Button>
              <Button size="sm" onClick={handleExportCsv} disabled={scopedDeals.length === 0}>
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </Button>
            </div>
          }
        />

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard label="Open Pipeline" value={formatInr(openPipelineVal)} loading={loading} />
          <StatCard
            label="Weighted Forecast"
            value={formatInr(weightedForecastVal)}
            loading={loading}
          />
          <StatCard
            label="Closed Won Revenue"
            value={formatInr(wonRevenueVal)}
            loading={loading}
            valueClassName="text-emerald-700"
          />
          <StatCard
            label="Win Rate"
            value={`${winRate}%`}
            subtext={`${wonDeals.length} won · ${lostDeals.length} lost`}
            loading={loading}
          />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="pipeline">Pipeline &amp; Revenue</TabsTrigger>
            <TabsTrigger value="leads">Lead Attribution</TabsTrigger>
            <TabsTrigger value="team">Team &amp; Activity</TabsTrigger>
            <TabsTrigger value="hygiene">Lost &amp; Hygiene</TabsTrigger>
          </TabsList>

          {activeTab === 'pipeline' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0A0D14]">Open Pipeline by Stage</h3>
                <p className="text-xs text-[#646B7A]">Deal value and count across pipeline stages</p>
              </div>
              {loading ? (
                <ListSkeleton rows={4} />
              ) : (
                <HorizontalBarChart data={stageChartData} />
              )}
            </div>

            <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0A0D14]">6-Month Closed Revenue</h3>
                <p className="text-xs text-[#646B7A]">Monthly Closed Won vs Closed Lost value</p>
              </div>
              <GroupedColumnChart
                data={monthlyRevenueData}
                primaryLabel="Closed Won"
                secondaryLabel="Closed Lost"
                primaryColor="#0D9488"
                secondaryColor="#B91C1C"
              />
            </div>
          </div>
          )}

          {activeTab === 'leads' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0A0D14]">Leads by Acquisition Source</h3>
                <p className="text-xs text-[#646B7A]">Total captured leads and qualification rate</p>
              </div>
              {loading ? (
                <ListSkeleton rows={4} />
              ) : (
                <HorizontalBarChart data={leadSourceData} />
              )}
            </div>

            <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0A0D14]">Lead Funnel Distribution</h3>
                <p className="text-xs text-[#646B7A]">Current breakdown across lead statuses</p>
              </div>
              <HorizontalBarChart
                data={(['New', 'Contacted', 'Qualified', 'Converted', 'Lost'] as const).map(
                  (status) => ({
                    label: status,
                    value: scopedLeads.filter((l) => l.status === status).length,
                    color:
                      status === 'Converted'
                        ? '#0D9488'
                        : status === 'Lost'
                        ? '#B91C1C'
                        : '#D97706',
                  })
                )}
              />
            </div>
          </div>
          )}

          {activeTab === 'team' && (
          <div className="space-y-4">
            <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0A0D14]">Activity Mix</h3>
                <p className="text-xs text-[#646B7A]">Distribution of logged customer touchpoints</p>
              </div>
              <StackedSegmentedBar segments={activitySegments} />
            </div>

            <div className="rounded-lg border border-[#E6E8EC] bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E6E8EC]">
                <h3 className="text-sm font-semibold text-[#0A0D14]">Rep Performance Summary</h3>
              </div>
              {loading ? (
                <ListSkeleton rows={4} />
              ) : repLeaderboard.length === 0 ? (
                <p className="p-6 text-xs text-[#646B7A]">No rep activity in this range.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAFAFA] border-b border-[#E6E8EC] text-[#646B7A] uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-4">Team Member</th>
                        <th className="py-3 px-4">Open Pipeline</th>
                        <th className="py-3 px-4">Deals Won</th>
                        <th className="py-3 px-4">Won Revenue</th>
                        <th className="py-3 px-4">Activities</th>
                        <th className="py-3 px-4">Tasks Done</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E8EC]">
                      {repLeaderboard.map((rep) => (
                        <tr key={rep.name} className="hover:bg-[#FAFAFA]">
                          <td className="py-3 px-4 font-semibold text-[#0A0D14]">{rep.name}</td>
                          <td className="py-3 px-4 tabular-nums">{formatInr(rep.openPipeline)}</td>
                          <td className="py-3 px-4 tabular-nums">{rep.wonCount}</td>
                          <td className="py-3 px-4 font-medium text-emerald-700 tabular-nums">
                            {formatInr(rep.wonValue)}
                          </td>
                          <td className="py-3 px-4 tabular-nums">{rep.activities}</td>
                          <td className="py-3 px-4 tabular-nums">{rep.completedTasks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
          )}

          {activeTab === 'hygiene' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0A0D14]">Closed-Lost Reasons</h3>
                <p className="text-xs text-[#646B7A]">Why opportunities exited the pipeline</p>
              </div>
              <HorizontalBarChart
                data={lostReasonsData}
                emptyText="No closed-lost deals recorded in this range."
              />
            </div>

            <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#0A0D14]">Pipeline &amp; Task Hygiene</h3>
                  <p className="text-xs text-[#646B7A]">Stale deals (&gt;30d untouched) &amp; overdue follow-ups</p>
                </div>
                <Link href="/crm/tasks" className="text-xs font-medium text-[#1246A8] hover:underline">
                  Open Tasks →
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-lg bg-[#FAFAFA] border border-[#E6E8EC]">
                  <p className="text-xs text-[#646B7A]">Stale Open Deals</p>
                  <p className="mt-1 text-2xl font-bold text-[#0A0D14] tabular-nums">
                    {staleDeals.length}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#FAFAFA] border border-[#E6E8EC]">
                  <p className="text-xs text-[#646B7A]">Overdue Tasks</p>
                  <p className="mt-1 text-2xl font-bold text-[#B91C1C] tabular-nums">
                    {overdueTasks.length}
                  </p>
                </div>
              </div>
            </div>
          </div>
          )}
        </Tabs>
      </div>
    </AppShell>
  );
}
