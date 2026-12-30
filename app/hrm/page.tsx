'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2, Clock, Plus, Settings, XCircle, AlertCircle } from 'lucide-react';
import { HrmShell } from '../../components/layout/hrm-shell';
import { useWorkspace } from '../../components/providers/workspace-provider';
import { createClient } from '../../lib/supabase/client';
import { HRMService } from '../../lib/services/hrm-service';
import {
  HrmLeaveBalance,
  HrmLeaveRequest,
  HrmLeaveType,
  HrmWorkPolicy,
} from '../../lib/types/hrm';
import { toast } from '../../lib/stores/toast-store';
import { hasPermission } from '../../lib/permissions';
import { SlideOverDrawer } from '../../components/ui/drawer';
import { PageHeader } from '../../components/ui/page-header';
import { StatusBadge } from '../../components/ui/status-badge';
import { Button } from '../../components/ui/button';
import { Textarea } from '../../components/ui/textarea';
import { EmptyState } from '../../components/ui/empty-state';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';

type RequestRow = HrmLeaveRequest & { member_name?: string; member_email?: string };

function getTomorrowIso() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  // Jump past Saturday/Sunday by default so initial date isn't a weekend
  if (d.getDay() === 6) d.setDate(d.getDate() + 2);
  else if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function countPolicyWorkdays(
  start: string,
  end: string,
  workDays: number[] = [1, 2, 3, 4, 5],
  countSandwich: boolean = false,
  holidays: Set<string> = new Set()
): number {
  if (!start) return 0;
  const s = new Date(start + 'T00:00:00');
  const e = new Date((end || start) + 'T00:00:00');
  if (e < s) return 0;
  const workSet = new Set(workDays.length > 0 ? workDays : [1, 2, 3, 4, 5]);
  let days = 0;
  let actualWorkingDays = 0;
  const cur = new Date(s);
  while (cur <= e) {
    const jsDay = cur.getDay();
    const isoDay = jsDay === 0 ? 7 : jsDay;
    const yyyy = cur.getFullYear();
    const mm = String(cur.getMonth() + 1).padStart(2, '0');
    const dd = String(cur.getDate()).padStart(2, '0');
    const iso = `${yyyy}-${mm}-${dd}`;
    const isWorking = workSet.has(isoDay) && !holidays.has(iso);
    if (isWorking) actualWorkingDays++;
    if (countSandwich || isWorking) days++;
    cur.setDate(cur.getDate() + 1);
  }
  return actualWorkingDays > 0 ? days : 0;
}

export default function HrmPage() {
  const { currentOrg, currentUser, currentRole, currentStatus } = useWorkspace();
  const [memberId, setMemberId] = useState<string | null>(null);
  const [workPolicy, setWorkPolicy] = useState<HrmWorkPolicy | null>(null);
  const [holidayDates, setHolidayDates] = useState<Set<string>>(new Set());
  const [leaveTypes, setLeaveTypes] = useState<HrmLeaveType[]>([]);
  const [balances, setBalances] = useState<HrmLeaveBalance[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<RequestRow | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState(getTomorrowIso);
  const [endDate, setEndDate] = useState(getTomorrowIso);
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfDaySession, setHalfDaySession] = useState<'first_half' | 'second_half'>('first_half');
  const [isEmergency, setIsEmergency] = useState(false);
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = hasPermission(currentRole, currentStatus, 'members:manage_roles');
  const canReviewOthers =
    currentStatus === 'approved' &&
    ['owner', 'admin', 'hr', 'manager'].includes((currentRole ?? '').toLowerCase());
  const currentYear = new Date().getFullYear();

  const loadData = useCallback(async () => {
    if (!currentOrg?.id || !currentUser?.id) return;
    setLoading(true);
    try {
      const mId = await HRMService.getCurrentMemberId(currentOrg.id, currentUser.id);
      setMemberId(mId);

      const supabase = createClient();
      const [types, reqs, bals, pol, holidayRes] = await Promise.all([
        HRMService.getLeaveTypes(currentOrg.id),
        mId ? HRMService.getLeaveRequests(currentOrg.id, mId) : Promise.resolve([]),
        mId ? HRMService.getMemberBalances(currentOrg.id, mId, currentYear) : Promise.resolve([]),
        HRMService.getWorkPolicy(currentOrg.id, mId),
        supabase
          .from('hrm_holidays')
          .select('holiday_date')
          .eq('organization_id', currentOrg.id)
          .eq('year', currentYear),
      ]);
      setHolidayDates(
        new Set(
          ((holidayRes?.data ?? []) as { holiday_date: string }[]).map((h) => h.holiday_date)
        )
      );

      let finalBalances = bals;

      // Auto-initialize balances for newly joined/invited employees if org has leave types configured
      if (mId && types.length > 0 && finalBalances.length === 0) {
        try {
          const supabase = createClient();
          const { error: syncErr } = await supabase.rpc('sync_hrm_balances_for_org', {
            p_org_id: currentOrg.id,
          });
          if (syncErr) {
            await supabase.rpc('bootstrap_hrm_for_org', { p_org_id: currentOrg.id });
          }
          finalBalances = await HRMService.getMemberBalances(currentOrg.id, mId, currentYear);
        } catch {
          // Fallback below will compute display balances from policy leave types
        }
      }

      const isGenderSpecificLeave = (code?: string | null) =>
        ['MATERNITY', 'PATERNITY'].includes((code ?? '').toUpperCase());
      const visibleTypes = types.filter((lt) => !isGenderSpecificLeave(lt.code));

      // Fallback: compute policy-based status directly from leaveTypes + approved requests if DB rows are missing
      if (mId && visibleTypes.length > 0 && finalBalances.length === 0) {
        const currentMonth = new Date().getMonth() + 1;
        const quarter = Math.ceil(currentMonth / 3);
        const [{ data: empProfile }, { data: memberRow }] = await Promise.all([
          supabase
            .from('hrm_employee_profiles')
            .select('joining_date')
            .eq('organization_member_id', mId)
            .maybeSingle(),
          supabase
            .from('organization_members')
            .select('joined_at, created_at')
            .eq('id', mId)
            .maybeSingle(),
        ]);
        const effectiveJoinRaw = empProfile?.joining_date || memberRow?.joined_at || memberRow?.created_at;
        const joinDate = effectiveJoinRaw ? new Date(effectiveJoinRaw) : new Date();
        const joinYear = joinDate.getFullYear();
        const joinMonth = joinDate.getMonth() + 1;
        const joinDay = joinDate.getDate();

        const approvedByType = reqs
          .filter((r) => r.status === 'approved' && new Date(r.start_date).getFullYear() === currentYear)
          .reduce<Record<string, number>>((acc, r) => {
            acc[r.leave_type_id] = (acc[r.leave_type_id] || 0) + Number(r.total_days || 0);
            return acc;
          }, {});

        finalBalances = visibleTypes
          .filter((lt) => lt.category !== 'unpaid' && lt.code !== 'LOP')
          .map((lt) => {
            let allocated = Number(lt.annual_quota ?? 0);
            if (lt.is_unlimited) {
              allocated = 0;
            } else if (lt.accrual_cadence === 'monthly' || (!lt.accrual_cadence && Number(lt.monthly_accrual) > 0)) {
              let monthsCredit = currentMonth;
              if (joinYear === currentYear) {
                monthsCredit = joinMonth <= currentMonth
                  ? (currentMonth - joinMonth) + (joinDay <= 15 ? 1 : 0.5)
                  : 0;
              } else if (joinYear > currentYear) {
                monthsCredit = 0;
              }
              allocated = Math.min(Number(lt.annual_quota || 999), monthsCredit * Number(lt.monthly_accrual || 0));
            } else if (lt.accrual_cadence === 'quarterly') {
              allocated = Math.min(Number(lt.annual_quota || 999), Number(((Number(lt.annual_quota || 0) / 4) * quarter).toFixed(2)));
            }
            return {
              id: `virtual-${lt.id}`,
              organization_id: currentOrg.id,
              organization_member_id: mId,
              leave_type_id: lt.id,
              year: currentYear,
              allocated_days: allocated,
              carried_forward_days: 0,
              used_days: approvedByType[lt.id] || 0,
              advance_borrowed_days: 0,
              leave_type: lt,
            };
          });
      }

      finalBalances = finalBalances.filter((b) => !isGenderSpecificLeave(b.leave_type?.code));

      setLeaveTypes(visibleTypes);
      setWorkPolicy(pol);
      setLeaveTypeId((prev) => prev || (visibleTypes[0]?.id ?? ''));
      setRequests(reqs);
      setBalances(finalBalances);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load HRM data');
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id, currentUser?.id, isAdmin, currentYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (typeof window === 'undefined' || loading) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('apply') === 'true' && leaveTypes.length > 0) {
      setFormError(null);
      setShowForm(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [loading, leaveTypes.length]);

  const hasAvailablePaidLeave = balances.some((b) => {
    const code = (b.leave_type?.code ?? '').toUpperCase();
    const isLop = code === 'LOP' || b.leave_type?.category === 'unpaid';
    const isWfh = code === 'WFH' || b.leave_type?.category === 'wfh';
    if (isLop || isWfh) return false;
    if (b.leave_type?.is_unlimited) return true;
    const avail = Number(b.allocated_days) + Number(b.carried_forward_days) - Number(b.used_days);
    return avail > 0;
  });

  const selectableLeaveTypes = leaveTypes.filter((lt) => {
    const code = (lt.code ?? '').toUpperCase();
    const isLop = code === 'LOP' || lt.category === 'unpaid';
    if (isLop) return !hasAvailablePaidLeave;
    return true;
  });

  const lopLeaveType = leaveTypes.find(
    (lt) => (lt.code ?? '').toUpperCase() === 'LOP' || lt.category === 'unpaid'
  );

  useEffect(() => {
    if (selectableLeaveTypes.length === 0) return;
    const isCurrentValid = selectableLeaveTypes.some((lt) => lt.id === leaveTypeId);
    if (!isCurrentValid) {
      setLeaveTypeId(
        !hasAvailablePaidLeave && lopLeaveType ? lopLeaveType.id : selectableLeaveTypes[0].id
      );
    } else if (!hasAvailablePaidLeave && lopLeaveType) {
      const currentBal = balances.find((b) => b.leave_type_id === leaveTypeId);
      const currentCode = (currentBal?.leave_type?.code ?? '').toUpperCase();
      const isWfh = currentCode === 'WFH' || currentBal?.leave_type?.category === 'wfh';
      if (currentBal && !isWfh) {
        const avail =
          Number(currentBal.allocated_days) +
          Number(currentBal.carried_forward_days) -
          Number(currentBal.used_days);
        if (avail <= 0 && !currentBal.leave_type?.is_unlimited) {
          setLeaveTypeId(lopLeaveType.id);
        }
      }
    }
  }, [selectableLeaveTypes, leaveTypeId, hasAvailablePaidLeave, lopLeaveType, balances]);

  const selectedLeaveType = leaveTypes.find((lt) => lt.id === leaveTypeId);
  const policyWorkDays = workPolicy?.work_days?.length ? workPolicy.work_days : [1, 2, 3, 4, 5];
  const halfDayWorkdays = isHalfDay
    ? countPolicyWorkdays(startDate, startDate, policyWorkDays, false, holidayDates)
    : 0;
  const previewDays = isHalfDay
    ? halfDayWorkdays > 0
      ? 0.5
      : 0
    : countPolicyWorkdays(
        startDate,
        endDate || startDate,
        policyWorkDays,
        Boolean(workPolicy?.count_sandwich_days),
        holidayDates
      );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!currentOrg?.id || !leaveTypeId || !startDate) {
      setFormError('Please select a leave type and start date.');
      return;
    }

    const effectiveEnd = isHalfDay ? startDate : endDate || startDate;
    if (previewDays <= 0) {
      setFormError("Selected dates fall outside your organization's working days or on a public holiday.");
      return;
    }

    setSubmitting(true);
    try {
      await HRMService.submitLeaveRequest({
        organization_id: currentOrg.id,
        leave_type_id: leaveTypeId,
        start_date: startDate,
        end_date: effectiveEnd,
        total_days: previewDays,
        is_half_day: isHalfDay,
        half_day_session: isHalfDay ? halfDaySession : null,
        is_emergency: isEmergency,
        is_advance_credit: false,
        reason,
      });
      toast.success('Leave request submitted');
      setShowForm(false);
      setReason('');
      setFormError(null);
      loadData();
    } catch (err: any) {
      const msg = err?.message || 'Failed to submit leave request';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReview(id: string, status: 'approved' | 'rejected' | 'cancelled') {
    try {
      await HRMService.reviewLeaveRequest(id, status);
      toast.success(`Request ${status}`);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update request');
    }
  }

  const myRequests = memberId
    ? requests.filter((r) => r.organization_member_id === memberId)
    : requests;

  const filteredMyRequests =
    statusFilter === 'all' ? myRequests : myRequests.filter((r) => r.status === statusFilter);

  // Pending days per leave_type_id for the current user
  const myPendingByType = myRequests
    .filter((r) => r.status === 'pending')
    .reduce<Record<string, number>>((acc, r) => {
      acc[r.leave_type_id] = (acc[r.leave_type_id] || 0) + Number(r.total_days || 0);
      return acc;
    }, {});

  const getCategory = (lt?: HrmLeaveType) =>
    lt?.category ?? (lt?.code === 'WFH' ? 'wfh' : lt?.code === 'LOP' ? 'unpaid' : 'leave');

  // Aggregate Leave vs WFH status for the current user dynamically from policy & categories
  const leaveBalancesOnly = balances.filter((b) => getCategory(b.leave_type) === 'leave' && !b.leave_type?.is_unlimited);
  const wfhBalancesOnly = balances.filter((b) => getCategory(b.leave_type) === 'wfh' && !b.leave_type?.is_unlimited);

  const monthlyLeaveAccrual = leaveTypes
    .filter((lt) => getCategory(lt) === 'leave' && Number(lt.monthly_accrual) > 0)
    .reduce((sum, lt) => sum + Number(lt.monthly_accrual), 0);
  const monthlyWfhAccrual = leaveTypes
    .filter((lt) => getCategory(lt) === 'wfh' && Number(lt.monthly_accrual) > 0)
    .reduce((sum, lt) => sum + Number(lt.monthly_accrual), 0);

  const policyRuleSummary = [
    monthlyLeaveAccrual > 0 ? `+${monthlyLeaveAccrual} Leave(s)/mo` : null,
    monthlyWfhAccrual > 0 ? `+${monthlyWfhAccrual} WFH/mo` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const sumMetrics = (list: HrmLeaveBalance[]) =>
    list.reduce(
      (acc, b) => {
        const accrued = Number(b.allocated_days) + Number(b.carried_forward_days);
        const used = Number(b.used_days);
        const pending = myPendingByType[b.leave_type_id] || 0;
        const left = accrued - used;
        return {
          accrued: acc.accrued + accrued,
          used: acc.used + used,
          pending: acc.pending + pending,
          left: acc.left + left,
        };
      },
      { accrued: 0, used: 0, pending: 0, left: 0 }
    );

  const totalLeaveStats = sumMetrics(leaveBalancesOnly);
  const totalWfhStats = sumMetrics(wfhBalancesOnly);

  return (
    <HrmShell>
      <div className="space-y-6">
        <PageHeader
          title="Leave & WFH"
          description={`${currentOrg?.name || 'Workspace'} · Policy Year ${currentYear}`}
          actions={
            <>
              {canReviewOthers && (
                <Link
                  href="/hrm/team-requests"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E7EAF0] bg-white hover:bg-[#F1F3F7] text-[#171B26] text-xs font-medium transition-colors"
                >
                  Team Requests &rarr;
                </Link>
              )}
              {isAdmin && leaveTypes.length === 0 && !loading && (
                <Link
                  href="/hrm/settings"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E7EAF0] bg-white hover:bg-[#F1F3F7] text-[#171B26] text-xs font-medium transition-colors"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Configure Policy
                </Link>
              )}
              <Button
                onClick={() => {
                  setFormError(null);
                  setShowForm((v) => !v);
                }}
                disabled={leaveTypes.length === 0}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Apply Leave / WFH</span>
              </Button>
            </>
          }
        />

        {/* Active Policy & Overall Summary Bar */}
        <div className="rounded-lg border border-[#E7EAF0] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-[#171B26]">
              Leave &amp; WFH Balances ({currentYear})
            </span>
            {balances.length > 0 && (
              <span className="text-xs text-[#697386]">
                Left: <strong className="text-[#171B26]">{totalLeaveStats.left}d</strong>
                {' · '}Taken: <strong className="text-[#171B26]">{totalLeaveStats.used}d</strong>
                {totalLeaveStats.pending > 0 && (
                  <>
                    {' · '}Pending: <strong className="text-amber-700">{totalLeaveStats.pending}d</strong>
                  </>
                )}
              </span>
            )}
          </div>
          <span className="text-xs text-[#697386]">
            {workPolicy?.name || 'Active Policy'}
            {policyRuleSummary ? ` · ${policyRuleSummary}` : ''}
          </span>
        </div>

        {/* Per-Type Balances */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {balances.length === 0 && !loading ? (
            <div className="col-span-full rounded-xl border border-border p-4 text-sm text-muted-foreground">
              No leave balances initialized for {currentYear}.{' '}
              {isAdmin && (
                <Link href="/hrm/employees" className="text-primary underline">
                  Initialize employee balances →
                </Link>
              )}
            </div>
          ) : (
            balances.map((b) => {
              const totalAccrued = Number(b.allocated_days) + Number(b.carried_forward_days);
              const used = Number(b.used_days);
              const available = totalAccrued - used;
              const pending = myPendingByType[b.leave_type_id] || 0;
              const pct = totalAccrued > 0 ? Math.min(100, (used / totalAccrued) * 100) : 0;

              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setLeaveTypeId(b.leave_type_id);
                    setFormError(null);
                    setShowForm(true);
                  }}
                  className="group text-left rounded-lg border border-[#E6E8EC] bg-white p-4 space-y-2 hover:border-[#0A0D14] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-medium text-muted-foreground uppercase truncate">
                      {b.leave_type?.code} · {b.leave_type?.name}
                    </div>
                    {Number(b.leave_type?.monthly_accrual ?? 0) > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium shrink-0">
                        +{b.leave_type?.monthly_accrual}/mo
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    {b.leave_type?.is_unlimited ? (
                      <span className="text-xl font-semibold">Unlimited</span>
                    ) : (
                      <>
                        <span className="text-2xl font-semibold text-[#0A0D14] tabular-nums">
                          {available}
                        </span>
                        <span className="text-xs text-muted-foreground">days left</span>
                      </>
                    )}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-[#0A0D14] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center justify-between gap-2">
                    <span className="flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>Taken: {used}d</span>
                      <span>Accrued: {totalAccrued}d</span>
                      {pending > 0 && <span className="text-amber-600">Pending: {pending}d</span>}
                    </span>
                    <span className="text-[11px] font-medium text-[#0A0D14] opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      Apply →
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Apply Leave / WFH Slide-Over Drawer */}
        <SlideOverDrawer
          open={showForm}
          onClose={() => setShowForm(false)}
          title="New Leave / WFH Request"
          subtitle={`Duration: ${previewDays} working day(s)`}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="flex items-start gap-2 rounded-md bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#171B26] mb-1">Leave Type</label>
                <Select value={leaveTypeId} onValueChange={setLeaveTypeId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select leave type..." />
                  </SelectTrigger>
                  <SelectContent>
                    {selectableLeaveTypes.map((lt) => (
                      <SelectItem key={lt.id} value={lt.id}>
                        {lt.name} ({lt.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#171B26] mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
                    }}
                    className="w-full h-9 rounded-md border border-[#E7EAF0] bg-white px-3 text-sm focus:border-[#3659C9] focus:outline-none"
                    required
                  />
                </div>
                {!isHalfDay && (
                  <div>
                    <label className="block text-xs font-medium text-[#171B26] mb-1">End Date</label>
                    <input
                      type="date"
                      value={endDate}
                      min={startDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full h-9 rounded-md border border-[#E7EAF0] bg-white px-3 text-sm focus:border-[#3659C9] focus:outline-none"
                      required
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm">
              <div className="inline-flex rounded-md border border-[#E7EAF0] bg-[#F7F8FA] p-0.5">
                <button
                  type="button"
                  onClick={() => setIsHalfDay(false)}
                  className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                    !isHalfDay
                      ? 'bg-white text-[#171B26] shadow-xs'
                      : 'text-[#697386] hover:text-[#171B26]'
                  }`}
                >
                  Full Day
                </button>
                {selectedLeaveType?.allow_half_day !== false && (
                  <button
                    type="button"
                    onClick={() => setIsHalfDay(true)}
                    className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                      isHalfDay
                        ? 'bg-white text-[#171B26] shadow-xs'
                        : 'text-[#697386] hover:text-[#171B26]'
                    }`}
                  >
                    Half Day (0.5)
                  </button>
                )}
              </div>
              {isHalfDay && (
                <div className="w-36">
                  <Select
                    value={halfDaySession}
                    onValueChange={(val) =>
                      setHalfDaySession(val as 'first_half' | 'second_half')
                    }
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="first_half">First Half</SelectItem>
                      <SelectItem value="second_half">Second Half</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171B26] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isEmergency}
                  onChange={(e) => setIsEmergency(e.target.checked)}
                />
                Mark as Emergency
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#171B26] mb-1">Reason</label>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Reason for your reporting authority..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E7EAF0]">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3.5 py-2 rounded-md border border-[#E7EAF0] text-xs font-medium text-[#171B26] hover:bg-[#F1F3F7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-md bg-[#0A0D14] hover:bg-[#1E2433] text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </SlideOverDrawer>

        {/* My Leave & WFH Requests */}
        <div className="rounded-lg border border-[#E7EAF0] bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E7EAF0] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold text-[#171B26] text-sm">
              <Calendar className="w-4 h-4 text-[#3659C9]" />
              My Leave &amp; WFH Requests ({myRequests.length})
            </div>
            <div className="flex flex-wrap gap-1 bg-[#F1F3F7] p-1 rounded-md text-xs">
              {['all', 'pending', 'approved', 'rejected', 'cancelled'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-2.5 py-1 rounded capitalize cursor-pointer transition-colors ${
                    statusFilter === s
                      ? 'bg-white text-[#171B26] shadow-xs font-semibold'
                      : 'text-[#697386] hover:text-[#171B26]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="p-6 text-xs text-[#697386]">Loading your requests...</div>
          ) : filteredMyRequests.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No requests found"
              description={`You have not submitted any ${statusFilter === 'all' ? '' : statusFilter + ' '}leave or WFH requests yet.`}
            />
          ) : (
            <div className="divide-y divide-[#E7EAF0]">
              {filteredMyRequests.map((req) => (
                <div
                  key={req.id}
                  onClick={() => setSelectedRequest(req)}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm hover:bg-[#FAFBFD] transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-[#171B26] flex flex-wrap items-center gap-2">
                      <span>
                        {req.leave_type?.name ?? 'Leave'} ({req.total_days}d)
                      </span>
                      {req.is_emergency && <StatusBadge variant="warning">Emergency</StatusBadge>}
                      {req.is_advance_credit && <StatusBadge variant="info">Advance</StatusBadge>}
                    </div>
                    <div className="text-xs text-[#697386] mt-0.5">
                      {req.start_date} → {req.end_date}
                      {req.is_half_day ? ` (${req.half_day_session?.replace('_', ' ')})` : ''}
                      {req.reason ? ` · ${req.reason}` : ''}
                    </div>
                    {req.review_note && (
                      <div className="text-[11px] text-[#697386] mt-1 italic">
                        Note: {req.review_note}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <StatusBadge
                      variant={
                        req.status === 'approved'
                          ? 'success'
                          : req.status === 'rejected'
                          ? 'danger'
                          : req.status === 'pending'
                          ? 'warning'
                          : 'neutral'
                      }
                      className="capitalize"
                    >
                      {req.status}
                    </StatusBadge>

                    {(req.status === 'pending' || req.status === 'approved') && (
                      <button
                        type="button"
                        onClick={() => handleReview(req.id, 'cancelled')}
                        className="px-2.5 py-1 rounded-md border border-border text-xs hover:bg-muted cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SlideOverDrawer
        open={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        title={selectedRequest ? `${selectedRequest.leave_type?.name ?? 'Leave'} (${selectedRequest.total_days}d)` : ''}
        subtitle={
          selectedRequest
            ? `${selectedRequest.start_date} → ${selectedRequest.end_date}`
            : undefined
        }
        footer={
          selectedRequest ? (
            <div className="w-full flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-[#171B26] bg-white border border-[#E7EAF0] hover:bg-[#F1F3F7] rounded-md transition-colors cursor-pointer"
              >
                Close
              </button>
              {(selectedRequest.status === 'pending' || selectedRequest.status === 'approved') && (
                <button
                  type="button"
                  onClick={async () => {
                    await handleReview(selectedRequest.id, 'cancelled');
                    setSelectedRequest(null);
                  }}
                  className="px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-muted cursor-pointer"
                >
                  Cancel Request
                </button>
              )}
            </div>
          ) : null
        }
      >
        {selectedRequest && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                variant={
                  selectedRequest.status === 'approved'
                    ? 'success'
                    : selectedRequest.status === 'rejected'
                    ? 'danger'
                    : selectedRequest.status === 'pending'
                    ? 'warning'
                    : 'neutral'
                }
                className="capitalize"
              >
                {selectedRequest.status}
              </StatusBadge>
              {selectedRequest.is_emergency && <StatusBadge variant="warning">Emergency</StatusBadge>}
              {selectedRequest.is_advance_credit && <StatusBadge variant="info">Advance Credit</StatusBadge>}
            </div>

            <div className="rounded-lg border border-[#E7EAF0] bg-[#FAFBFD] divide-y divide-[#E7EAF0] text-xs">
              <div className="px-3.5 py-2.5 flex justify-between gap-4">
                <span className="text-[#697386]">Leave Type</span>
                <span className="font-medium text-[#171B26] text-right">
                  {selectedRequest.leave_type?.name ?? 'Leave'}
                  {selectedRequest.leave_type?.code ? ` (${selectedRequest.leave_type.code})` : ''}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex justify-between gap-4">
                <span className="text-[#697386]">Duration Type</span>
                <span className="font-medium text-[#171B26] text-right capitalize">
                  {selectedRequest.is_half_day
                    ? `Half Day (${selectedRequest.half_day_session?.replace('_', ' ') || '0.5 day'})`
                    : 'Full Day'}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex justify-between gap-4">
                <span className="text-[#697386]">Dates</span>
                <span className="font-medium text-[#171B26] tabular-nums text-right">
                  {selectedRequest.start_date} → {selectedRequest.end_date} ({selectedRequest.total_days}d)
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex justify-between gap-4">
                <span className="text-[#697386]">Submitted On</span>
                <span className="text-[#171B26] tabular-nums text-right">
                  {new Date(selectedRequest.created_at).toLocaleString()}
                </span>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#697386] mb-1.5">Reason</div>
              <div className="rounded-lg border border-[#E7EAF0] bg-white p-3 text-xs text-[#171B26] whitespace-pre-wrap leading-relaxed">
                {selectedRequest.reason?.trim() || 'No reason provided.'}
              </div>
            </div>

            {selectedRequest.review_note && (
              <div>
                <div className="text-xs font-medium text-[#697386] mb-1.5">Review Note</div>
                <div className="rounded-lg border border-[#E7EAF0] bg-white p-3 text-xs text-[#171B26] whitespace-pre-wrap leading-relaxed">
                  {selectedRequest.review_note}
                </div>
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>
    </HrmShell>
  );
}
