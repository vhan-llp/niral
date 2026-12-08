'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { HrmShell, HrmAccessRestricted } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { createClient } from '../../../lib/supabase/client';
import { HRMService } from '../../../lib/services/hrm-service';
import { HrmLeaveBalance, HrmLeaveRequest, HrmWorkPolicy } from '../../../lib/types/hrm';
import { canAccessHrmManagement } from '../../../lib/permissions';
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

type PeriodFilter = 'month' | 'quarter' | 'year';

interface ReportEmployee {
  memberId: string;
  name: string;
  email: string;
  department: string;
}

interface AttendanceLogRow {
  id: string;
  organization_member_id: string | null;
  biometric_user_id: string;
  punch_time: string;
  work_date: string;
}

export default function HrmReportsPage() {
  const { currentOrg, currentRole, currentStatus } = useWorkspace();
  const canView = canAccessHrmManagement(currentRole, currentStatus, true);

  const [period, setPeriod] = useState<PeriodFilter>('year');
  const [activeTab, setActiveTab] = useState<string>('leave');
  const [loading, setLoading] = useState(true);

  const [policy, setPolicy] = useState<HrmWorkPolicy | null>(null);
  const [requests, setRequests] = useState<HrmLeaveRequest[]>([]);
  const [balances, setBalances] = useState<HrmLeaveBalance[]>([]);
  const [employees, setEmployees] = useState<ReportEmployee[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLogRow[]>([]);

  const currentYear = new Date().getFullYear();

  const periodStartDate = useMemo(() => {
    const now = new Date();
    if (period === 'month') {
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    }
    if (period === 'quarter') {
      const qStartMonth = Math.floor(now.getMonth() / 3) * 3;
      return `${now.getFullYear()}-${String(qStartMonth + 1).padStart(2, '0')}-01`;
    }
    return `${currentYear}-01-01`;
  }, [period, currentYear]);

  const loadHrmReports = useCallback(async () => {
    if (!currentOrg?.id || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const [pol, reqRows, { data: balRows }, { data: memRows }, { data: empProfRows }, { data: logRows }] =
        await Promise.all([
          HRMService.getWorkPolicy(currentOrg.id),
          HRMService.getLeaveRequests(currentOrg.id),
          supabase
            .from('hrm_leave_balances')
            .select('*, leave_type:hrm_leave_types(*)')
            .eq('organization_id', currentOrg.id)
            .eq('year', currentYear),
          supabase
            .from('organization_members')
            .select('id, user_id')
            .eq('organization_id', currentOrg.id)
            .eq('status', 'approved'),
          supabase
            .from('hrm_employee_profiles')
            .select('organization_member_id, department')
            .eq('organization_id', currentOrg.id),
          supabase
            .from('hrm_attendance_logs')
            .select('id, organization_member_id, biometric_user_id, punch_time, work_date')
            .eq('organization_id', currentOrg.id)
            .gte('work_date', periodStartDate)
            .order('punch_time', { ascending: true }),
        ]);

      const userIds = Array.from(
        new Set((memRows ?? []).map((m: { user_id: string }) => m.user_id).filter(Boolean))
      );
      const { data: userProfiles } = userIds.length
        ? await supabase.from('profiles').select('id, full_name, email').in('id', userIds)
        : { data: [] };

      const uMap = new Map<string, { full_name: string | null; email: string | null }>();
      (userProfiles ?? []).forEach((u: { id: string; full_name: string | null; email: string | null }) =>
        uMap.set(u.id, u)
      );
      const deptMap = new Map<string, string>();
      (empProfRows ?? []).forEach((ep: { organization_member_id: string; department: string | null }) => {
        if (ep.department) deptMap.set(ep.organization_member_id, ep.department);
      });

      const empList: ReportEmployee[] = (memRows ?? []).map((m: { id: string; user_id: string }) => {
        const u = uMap.get(m.user_id);
        return {
          memberId: m.id,
          name: u?.full_name || u?.email || 'Employee',
          email: u?.email || '',
          department: deptMap.get(m.id) || 'Unassigned',
        };
      });

      setPolicy(pol);
      setRequests(reqRows);
      setBalances((balRows ?? []) as HrmLeaveBalance[]);
      setEmployees(empList);
      setAttendanceLogs((logRows ?? []) as AttendanceLogRow[]);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load People reports');
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id, canView, currentYear, periodStartDate]);

  useEffect(() => {
    loadHrmReports();
  }, [loadHrmReports]);

  const scopedRequests = useMemo(
    () => requests.filter((r) => r.start_date >= periodStartDate),
    [requests, periodStartDate]
  );

  // Leave KPIs
  const approvedRequests = scopedRequests.filter((r) => r.status === 'approved');
  const pendingRequests = scopedRequests.filter((r) => r.status === 'pending');

  const isWfhReq = (r: HrmLeaveRequest) =>
    r.leave_type?.category === 'wfh' || r.leave_type?.code === 'WFH';

  const approvedLeaveDays = approvedRequests
    .filter((r) => !isWfhReq(r))
    .reduce((s, r) => s + Number(r.total_days || 0), 0);
  const approvedWfhDays = approvedRequests
    .filter((r) => isWfhReq(r))
    .reduce((s, r) => s + Number(r.total_days || 0), 0);
  const pendingDays = pendingRequests.reduce((s, r) => s + Number(r.total_days || 0), 0);

  const avgTurnaroundHours = useMemo(() => {
    const reviewed = scopedRequests.filter((r) => r.reviewed_at && r.created_at);
    if (reviewed.length === 0) return '—';
    const totalHours = reviewed.reduce((sum, r) => {
      const diff = new Date(r.reviewed_at!).getTime() - new Date(r.created_at).getTime();
      return sum + Math.max(0, diff / (1000 * 60 * 60));
    }, 0);
    return `${Math.round(totalHours / reviewed.length)}h`;
  }, [scopedRequests]);

  // 1. Monthly Leave vs WFH Trend
  const monthlyLeaveTrend = useMemo(() => {
    const months = Array.from({ length: 12 }).map((_, mIdx) => {
      const d = new Date(currentYear, mIdx, 1);
      return {
        key: `${currentYear}-${String(mIdx + 1).padStart(2, '0')}`,
        label: d.toLocaleDateString(undefined, { month: 'short' }),
        leave: 0,
        wfh: 0,
      };
    });
    const idxMap = new Map(months.map((m, idx) => [m.key, idx]));
    requests
      .filter((r) => r.status === 'approved' && r.start_date.startsWith(String(currentYear)))
      .forEach((r) => {
        const idx = idxMap.get(r.start_date.slice(0, 7));
        if (idx === undefined) return;
        if (isWfhReq(r)) months[idx].wfh += Number(r.total_days || 0);
        else months[idx].leave += Number(r.total_days || 0);
      });

    return months.map((m) => ({
      label: m.label,
      primary: m.leave,
      secondary: m.wfh,
      primaryFormatted: `${m.leave}d`,
      secondaryFormatted: `${m.wfh}d`,
    }));
  }, [requests, currentYear]);

  // 2. Utilization by Leave Type
  const leaveTypeUtilization = useMemo(() => {
    const map = new Map<string, { label: string; used: number; allocated: number }>();
    balances.forEach((b) => {
      const code = b.leave_type?.code || 'Leave';
      const cur = map.get(code) ?? { label: `${code} · ${b.leave_type?.name || ''}`, used: 0, allocated: 0 };
      cur.used += Number(b.used_days || 0);
      cur.allocated += Number(b.allocated_days || 0) + Number(b.carried_forward_days || 0);
      map.set(code, cur);
    });
    return Array.from(map.values()).map((item) => ({
      label: item.label,
      value: item.used,
      formattedValue: `${item.used}d used`,
      subLabel: item.allocated > 0 ? `/ ${item.allocated}d accrued` : undefined,
      color: item.label.startsWith('WFH') ? '#1246A8' : '#0D9488',
    }));
  }, [balances]);

  // 3. Attendance Compliance Evaluated Against hrm_work_policies
  const attendanceStats = useMemo(() => {
    const dayGroups = new Map<string, { memberId: string | null; punches: AttendanceLogRow[] }>();
    attendanceLogs.forEach((log) => {
      const key = `${log.work_date}::${log.organization_member_id || log.biometric_user_id}`;
      if (!dayGroups.has(key)) {
        dayGroups.set(key, { memberId: log.organization_member_id, punches: [] });
      }
      dayGroups.get(key)!.punches.push(log);
    });

    const breakHours = Number(policy?.break_hours ?? 1);
    const fullMin = Number(policy?.shortfall_full_day_min_hours ?? 4);
    const halfMin = Number(policy?.shortfall_half_day_min_hours ?? 7);

    let present = 0;
    let halfShortfall = 0;
    let fullShortfall = 0;
    let incomplete = 0;
    const shortfallByMember = new Map<string, number>();

    dayGroups.forEach((grp) => {
      if (grp.punches.length < 2) {
        incomplete += 1;
        return;
      }
      const first = new Date(grp.punches[0].punch_time);
      const last = new Date(grp.punches[grp.punches.length - 1].punch_time);
      const gross = (last.getTime() - first.getTime()) / (1000 * 60 * 60);
      const net = Math.max(0, gross > fullMin ? gross - breakHours : gross);

      if (net < fullMin) {
        fullShortfall += 1;
        if (grp.memberId) shortfallByMember.set(grp.memberId, (shortfallByMember.get(grp.memberId) ?? 0) + 1);
      } else if (net < halfMin) {
        halfShortfall += 1;
        if (grp.memberId) shortfallByMember.set(grp.memberId, (shortfallByMember.get(grp.memberId) ?? 0) + 1);
      } else {
        present += 1;
      }
    });

    return {
      totalSessions: dayGroups.size,
      segments: [
        { label: 'Full Day Present', value: present, color: '#0D9488' },
        { label: 'Half-Day Shortfall', value: halfShortfall, color: '#D97706' },
        { label: 'Full-Day Shortfall', value: fullShortfall, color: '#B91C1C' },
        { label: 'Incomplete Punches', value: incomplete, color: '#9AA2B1' },
      ],
      shortfallByMember,
    };
  }, [attendanceLogs, policy]);

  // 4. Department Utilization
  const departmentSummary = useMemo(() => {
    const empById = new Map(employees.map((e) => [e.memberId, e]));
    const deptMap = new Map<
      string,
      { department: string; headcount: number; leaveDays: number; wfhDays: number; shortfalls: number }
    >();
    employees.forEach((emp) => {
      if (!deptMap.has(emp.department)) {
        deptMap.set(emp.department, {
          department: emp.department,
          headcount: 0,
          leaveDays: 0,
          wfhDays: 0,
          shortfalls: 0,
        });
      }
      const row = deptMap.get(emp.department)!;
      row.headcount += 1;
      row.shortfalls += attendanceStats.shortfallByMember.get(emp.memberId) ?? 0;
    });

    approvedRequests.forEach((r) => {
      const emp = empById.get(r.organization_member_id);
      if (!emp) return;
      const row = deptMap.get(emp.department);
      if (!row) return;
      if (isWfhReq(r)) row.wfhDays += Number(r.total_days || 0);
      else row.leaveDays += Number(r.total_days || 0);
    });

    return Array.from(deptMap.values()).sort((a, b) => b.headcount - a.headcount);
  }, [employees, approvedRequests, attendanceStats.shortfallByMember]);

  // 5. Payroll & Balance Summary
  const payrollRows = useMemo(() => {
    return employees
      .map((emp) => {
        const empBals = balances.filter((b) => b.organization_member_id === emp.memberId);
        const allocated = empBals.reduce((s, b) => s + Number(b.allocated_days || 0), 0);
        const carried = empBals.reduce((s, b) => s + Number(b.carried_forward_days || 0), 0);
        const paidUsed = empBals
          .filter((b) => b.leave_type?.is_paid !== false && b.leave_type?.code !== 'LOP')
          .reduce((s, b) => s + Number(b.used_days || 0), 0);
        const lopUsed = empBals
          .filter((b) => b.leave_type?.is_paid === false || b.leave_type?.code === 'LOP')
          .reduce((s, b) => s + Number(b.used_days || 0), 0);
        const remaining = Math.max(0, allocated + carried - paidUsed);

        return {
          ...emp,
          allocated,
          carried,
          paidUsed,
          lopUsed,
          remaining,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, balances]);

  const handleExportPayroll = () => {
    downloadCsv(
      `niral-people-payroll-${currentYear}-${period}.csv`,
      [
        'Employee Name',
        'Email',
        'Department',
        'Allocated Days',
        'Carried Forward',
        'Approved Paid Used',
        'Unpaid LOP Days',
        'Remaining Paid Balance',
      ],
      payrollRows.map((r) => [
        r.name,
        r.email,
        r.department,
        r.allocated,
        r.carried,
        r.paidUsed,
        r.lopUsed,
        r.remaining,
      ])
    );
    toast.success('Payroll & leave balance CSV exported');
  };

  return (
    <HrmShell>
      {!canView ? (
        <HrmAccessRestricted description="People reports and payroll exports are only accessible to Owners, Admins, HR, and Managers." />
      ) : (
        <div className="space-y-5">
          <PageHeader
            title="People Reports"
            description={`Leave trends, attendance compliance, and payroll balance export for ${currentOrg?.name || 'your workspace'}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-md border border-[#E6E8EC] bg-[#F4F5F7] p-0.5">
                  {(
                    [
                      { id: 'month', label: 'This Month' },
                      { id: 'quarter', label: 'Quarter' },
                      { id: 'year', label: `Year ${currentYear}` },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPeriod(p.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                        period === p.id
                          ? 'bg-white text-[#0A0D14] shadow-xs'
                          : 'text-[#646B7A] hover:text-[#0A0D14]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <Button variant="outline" size="sm" onClick={loadHrmReports}>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </Button>
                <Button size="sm" onClick={handleExportPayroll} disabled={payrollRows.length === 0}>
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Payroll CSV</span>
                </Button>
              </div>
            }
          />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              label="Approved Leave Days"
              value={`${approvedLeaveDays}d`}
              loading={loading}
              valueClassName="text-[#0D9488]"
            />
            <StatCard
              label="Approved WFH Days"
              value={`${approvedWfhDays}d`}
              loading={loading}
              valueClassName="text-[#1246A8]"
            />
            <StatCard
              label="Pending Review"
              value={`${pendingDays}d`}
              subtext={`${pendingRequests.length} request(s)`}
              loading={loading}
            />
            <StatCard
              label="Avg Approval Turnaround"
              value={avgTurnaroundHours}
              loading={loading}
            />
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList>
              <TabsTrigger value="leave">Leave &amp; WFH Analytics</TabsTrigger>
              <TabsTrigger value="attendance">Attendance &amp; Punctuality</TabsTrigger>
              <TabsTrigger value="departments">Departments</TabsTrigger>
              <TabsTrigger value="payroll">Payroll &amp; Balances</TabsTrigger>
            </TabsList>

            {activeTab === 'leave' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#0A0D14]">
                    Monthly Leave vs WFH ({currentYear})
                  </h3>
                  <p className="text-xs text-[#646B7A]">Approved days across the policy year</p>
                </div>
                <GroupedColumnChart
                  data={monthlyLeaveTrend}
                  primaryLabel="Leave Days"
                  secondaryLabel="WFH Days"
                  primaryColor="#0D9488"
                  secondaryColor="#1246A8"
                />
              </div>

              <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#0A0D14]">
                    Entitlement Utilization ({currentYear})
                  </h3>
                  <p className="text-xs text-[#646B7A]">Total used vs accrued days per leave type</p>
                </div>
                {loading ? (
                  <ListSkeleton rows={4} />
                ) : (
                  <HorizontalBarChart data={leaveTypeUtilization} />
                )}
              </div>
            </div>
            )}

            {activeTab === 'attendance' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0A0D14]">
                      Attendance Compliance Breakdown
                    </h3>
                    <p className="text-xs text-[#646B7A]">
                      Evaluated against active policy ({policy?.net_work_hours ?? 8}h net work,{' '}
                      {policy?.break_hours ?? 1}h break) · {attendanceStats.totalSessions} daily
                      records
                    </p>
                  </div>
                </div>
                {loading ? (
                  <ListSkeleton rows={3} />
                ) : (
                  <StackedSegmentedBar
                    segments={attendanceStats.segments}
                    emptyText="No biometric attendance punches recorded in this period."
                  />
                )}
              </div>
            </div>
            )}

            {activeTab === 'departments' && (
            <div>
              <div className="rounded-lg border border-[#E6E8EC] bg-white overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E6E8EC]">
                  <h3 className="text-sm font-semibold text-[#0A0D14]">
                    Department Utilization Summary
                  </h3>
                </div>
                {loading ? (
                  <ListSkeleton rows={4} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAFAFA] border-b border-[#E6E8EC] text-[#646B7A] uppercase tracking-wider text-[11px]">
                        <tr>
                          <th className="py-3 px-4">Department</th>
                          <th className="py-3 px-4">Headcount</th>
                          <th className="py-3 px-4">Approved Leave</th>
                          <th className="py-3 px-4">Approved WFH</th>
                          <th className="py-3 px-4">Attendance Shortfalls</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6E8EC]">
                        {departmentSummary.map((dept) => (
                          <tr key={dept.department} className="hover:bg-[#FAFAFA]">
                            <td className="py-3 px-4 font-semibold text-[#0A0D14]">
                              {dept.department}
                            </td>
                            <td className="py-3 px-4 tabular-nums">{dept.headcount}</td>
                            <td className="py-3 px-4 tabular-nums">{dept.leaveDays}d</td>
                            <td className="py-3 px-4 tabular-nums">{dept.wfhDays}d</td>
                            <td className="py-3 px-4 tabular-nums">{dept.shortfalls}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
            )}

            {activeTab === 'payroll' && (
            <div>
              <div className="rounded-lg border border-[#E6E8EC] bg-white overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E6E8EC] flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0A0D14]">
                      Employee Balance &amp; LOP Summary ({currentYear})
                    </h3>
                    <p className="text-xs text-[#646B7A]">
                      Ready for monthly payroll reconciliation
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleExportPayroll}>
                    <Download className="w-3.5 h-3.5" />
                    <span>Download CSV</span>
                  </Button>
                </div>
                {loading ? (
                  <ListSkeleton rows={5} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAFAFA] border-b border-[#E6E8EC] text-[#646B7A] uppercase tracking-wider text-[11px]">
                        <tr>
                          <th className="py-3 px-4">Employee</th>
                          <th className="py-3 px-4">Department</th>
                          <th className="py-3 px-4">Allocated</th>
                          <th className="py-3 px-4">Carried</th>
                          <th className="py-3 px-4">Paid Used</th>
                          <th className="py-3 px-4">Unpaid LOP</th>
                          <th className="py-3 px-4 text-right">Remaining</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6E8EC]">
                        {payrollRows.map((row) => (
                          <tr key={row.memberId} className="hover:bg-[#FAFAFA]">
                            <td className="py-3 px-4 font-semibold text-[#0A0D14]">{row.name}</td>
                            <td className="py-3 px-4 text-[#646B7A]">{row.department}</td>
                            <td className="py-3 px-4 tabular-nums">{row.allocated}d</td>
                            <td className="py-3 px-4 tabular-nums">{row.carried}d</td>
                            <td className="py-3 px-4 tabular-nums">{row.paidUsed}d</td>
                            <td className="py-3 px-4 text-[#B91C1C] font-medium tabular-nums">
                              {row.lopUsed}d
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[#0A0D14] tabular-nums">
                              {row.remaining}d
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
            )}
          </Tabs>
        </div>
      )}
    </HrmShell>
  );
}
