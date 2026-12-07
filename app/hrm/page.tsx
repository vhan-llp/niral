'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2, Clock, Plus, Settings, XCircle, AlertCircle, Sparkles } from 'lucide-react';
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

type RequestRow = HrmLeaveRequest & { member_name?: string; member_email?: string };

function getTomorrowIso() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function countPolicyWorkdays(
  start: string,
  end: string,
  workDays: number[] = [1, 2, 3, 4, 5],
  countSandwich: boolean = false
): number {
  if (!start) return 0;
  const s = new Date(start + 'T00:00:00');
  const e = new Date((end || start) + 'T00:00:00');
  if (e < s) return 0;
  const workSet = new Set(workDays.length > 0 ? workDays : [1, 2, 3, 4, 5]);
  let days = 0;
  const cur = new Date(s);
  while (cur <= e) {
    const jsDay = cur.getDay();
    const isoDay = jsDay === 0 ? 7 : jsDay;
    if (countSandwich || workSet.has(isoDay)) days++;
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

export default function HrmPage() {
  const { currentOrg, currentUser, currentRole, currentStatus } = useWorkspace();
  const [memberId, setMemberId] = useState<string | null>(null);
  const [workPolicy, setWorkPolicy] = useState<HrmWorkPolicy | null>(null);
  const [leaveTypes, setLeaveTypes] = useState<HrmLeaveType[]>([]);
  const [balances, setBalances] = useState<HrmLeaveBalance[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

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

      const [types, reqs, bals, pol] = await Promise.all([
        HRMService.getLeaveTypes(currentOrg.id),
        mId ? HRMService.getLeaveRequests(currentOrg.id, mId) : Promise.resolve([]),
        mId ? HRMService.getMemberBalances(currentOrg.id, mId, currentYear) : Promise.resolve([]),
        HRMService.getWorkPolicy(currentOrg.id, mId),
      ]);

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
              allocated = Math.min(Number(lt.annual_quota || 999), currentMonth * Number(lt.monthly_accrual || 0));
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

  const selectedLeaveType = leaveTypes.find((lt) => lt.id === leaveTypeId);
  const policyWorkDays = workPolicy?.work_days?.length ? workPolicy.work_days : [1, 2, 3, 4, 5];
  const previewDays = isHalfDay
    ? 0.5
    : countPolicyWorkdays(
      startDate,
      endDate || startDate,
      policyWorkDays,
      Boolean(workPolicy?.count_sandwich_days)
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
      setFormError('Selected dates only fall on weekends (Saturday/Sunday).');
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
      <div className="p-6 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Leave & WFH Management</h1>
            <p className="text-sm text-muted-foreground">
              {currentOrg?.name} · Policy Year {currentYear}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canReviewOthers && (
              <Link
                href="/hrm/team-requests"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-card text-sm font-medium hover:bg-muted"
              >
                Team Requests →
              </Link>
            )}
            {isAdmin && leaveTypes.length === 0 && !loading && (
              <Link
                href="/hrm/settings"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted"
              >
                <Settings className="w-4 h-4" />
                Configure Policy
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setShowForm((v) => !v);
              }}
              disabled={leaveTypes.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Apply Leave / WFH
            </button>
          </div>
        </div>

        {/* Active Policy & Overall Summary Bar */}
        <div className="rounded-xl border border-border bg-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-2 font-medium">
              <Sparkles className="w-4 h-4 text-primary" />
              Your Leave &amp; WFH Balances ({currentYear})
            </span>
            {balances.length > 0 && (
              <span className="text-xs text-muted-foreground">
                Total Leaves Left: <strong className="text-foreground">{totalLeaveStats.left}d</strong>
                {' · '}Taken: <strong className="text-foreground">{totalLeaveStats.used}d</strong>
                {totalLeaveStats.pending > 0 && (
                  <>
                    {' · '}Pending: <strong className="text-amber-600">{totalLeaveStats.pending}d</strong>
                  </>
                )}
              </span>
            )}
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium">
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
                <div key={b.id} className="rounded-xl border border-border bg-card p-4 space-y-2">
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
                        <span className="text-2xl font-semibold">{available}</span>
                        <span className="text-xs text-muted-foreground">days left</span>
                      </>
                    )}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>Taken: {used}d</span>
                    <span>Accrued: {totalAccrued}d</span>
                    {pending > 0 && <span className="text-amber-600">Pending: {pending}d</span>}
                    {Number(b.advance_borrowed_days) > 0 && (
                      <span>Advance: {b.advance_borrowed_days}d</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Apply Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-border bg-card p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">New Leave / WFH Request</h2>
              <span className="text-xs text-muted-foreground">
                Duration: <strong>{previewDays} working day(s)</strong>
              </span>
            </div>

            {formError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Leave Type</label>
                <select
                  value={leaveTypeId}
                  onChange={(e) => setLeaveTypeId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  required
                >
                  {leaveTypes.map((lt) => (
                    <option key={lt.id} value={lt.id}>
                      {lt.name} ({lt.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
                  }}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  required
                />
              </div>
              {!isHalfDay && (
                <div>
                  <label className="block text-xs font-medium mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                    required
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm">
              <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
                <button
                  type="button"
                  onClick={() => setIsHalfDay(false)}
                  className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    !isHalfDay
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Full Day
                </button>
                {selectedLeaveType?.allow_half_day !== false && (
                  <button
                    type="button"
                    onClick={() => setIsHalfDay(true)}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      isHalfDay
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Half Day (0.5)
                  </button>
                )}
              </div>
              {isHalfDay && (
                <select
                  value={halfDaySession}
                  onChange={(e) =>
                    setHalfDaySession(e.target.value as 'first_half' | 'second_half')
                  }
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                >
                  <option value="first_half">First Half</option>
                  <option value="second_half">Second Half</option>
                </select>
              )}
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={isEmergency}
                  onChange={(e) => setIsEmergency(e.target.checked)}
                />
                Mark as Emergency
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Reason</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                placeholder="Reason for your reporting authority..."
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3 py-1.5 rounded-lg border border-border text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        )}

        {/* My Leave & WFH Requests */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium text-sm">
              <Calendar className="w-4 h-4 text-primary" />
              My Leave &amp; WFH Requests ({myRequests.length})
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {['all', 'pending', 'approved', 'rejected', 'cancelled'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-2.5 py-1 rounded-md capitalize cursor-pointer ${
                    statusFilter === s
                      ? 'bg-primary text-primary-foreground font-medium'
                      : 'bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="p-6 text-sm text-muted-foreground">Loading your requests...</div>
          ) : filteredMyRequests.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              You have not submitted any {statusFilter === 'all' ? '' : statusFilter} leave or WFH requests yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredMyRequests.map((req) => (
                <div
                  key={req.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium flex flex-wrap items-center gap-2">
                      <span>
                        {req.leave_type?.name ?? 'Leave'} ({req.total_days}d)
                      </span>
                      {req.is_emergency && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 font-medium">
                          Emergency
                        </span>
                      )}
                      {req.is_advance_credit && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 font-medium">
                          Advance
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {req.start_date} → {req.end_date}
                      {req.is_half_day ? ` (${req.half_day_session?.replace('_', ' ')})` : ''}
                      {req.reason ? ` · ${req.reason}` : ''}
                    </div>
                    {req.review_note && (
                      <div className="text-[11px] text-muted-foreground mt-1 italic">
                        Note: {req.review_note}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted capitalize">
                      {req.status === 'pending' && <Clock className="w-3 h-3" />}
                      {req.status === 'approved' && (
                        <CheckCircle2 className="w-3 h-3 text-green-600" />
                      )}
                      {req.status === 'rejected' && (
                        <XCircle className="w-3 h-3 text-red-600" />
                      )}
                      {req.status}
                    </span>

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
    </HrmShell>
  );
}
