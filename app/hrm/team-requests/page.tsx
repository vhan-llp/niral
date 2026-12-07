'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, Inbox, Lock, XCircle } from 'lucide-react';
import { HrmShell } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { HRMService } from '../../../lib/services/hrm-service';
import { HrmLeaveRequest } from '../../../lib/types/hrm';
import { toast } from '../../../lib/stores/toast-store';

type RequestRow = HrmLeaveRequest & {
  member_name?: string;
  member_email?: string;
  reporting_manager_id?: string | null;
  reporting_manager_name?: string;
};

export default function HrmTeamRequestsPage() {
  const { currentOrg, currentUser, currentRole, currentStatus } = useWorkspace();
  const [memberId, setMemberId] = useState<string | null>(null);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('pending');
  const [scopeFilter, setScopeFilter] = useState<'direct' | 'all'>('all');
  const [loading, setLoading] = useState(true);

  const roleLower = (currentRole ?? '').toLowerCase();
  const canReviewTeamRequests =
    currentStatus === 'approved' && ['owner', 'admin', 'hr', 'manager'].includes(roleLower);

  const loadData = useCallback(async () => {
    if (!currentOrg?.id || !currentUser?.id || !canReviewTeamRequests) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const mId = await HRMService.getCurrentMemberId(currentOrg.id, currentUser.id);
      setMemberId(mId);
      const reqs = await HRMService.getLeaveRequests(currentOrg.id);
      setRequests(reqs);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load team requests');
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id, currentUser?.id, canReviewTeamRequests]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleReview(id: string, status: 'approved' | 'rejected') {
    try {
      await HRMService.reviewLeaveRequest(id, status);
      toast.success(`Request ${status}`);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update request');
    }
  }

  const otherRequests = requests.filter((r) => r.organization_member_id !== memberId);
  const directReportRequests = otherRequests.filter(
    (r) => r.reporting_manager_id === memberId
  );

  // Owner, Admin, HR, and Manager can all see All Team requests or filter to Reporting to Me
  const scopedRequests = scopeFilter === 'direct' ? directReportRequests : otherRequests;

  const pendingCount = scopedRequests.filter((r) => r.status === 'pending').length;
  const filteredRequests =
    statusFilter === 'all'
      ? scopedRequests
      : scopedRequests.filter((r) => r.status === statusFilter);

  return (
    <HrmShell>
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        {!canReviewTeamRequests ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-muted mx-auto flex items-center justify-center">
              <Lock className="w-5 h-5 text-muted-foreground" />
            </div>
            <h1 className="text-lg font-semibold">Access Restricted</h1>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Team leave &amp; WFH requests are only accessible to Owners, Admins, HR, and Managers.
            </p>
            <div>
              <Link
                href="/hrm"
                className="inline-flex items-center px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium"
              >
                Go to My Leave &amp; WFH
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
                  Team Leave &amp; WFH Requests
                  {pendingCount > 0 && (
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 font-medium">
                      {pendingCount} pending
                    </span>
                  )}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {currentOrg?.name} · Review and manage requests from other team members
                </p>
              </div>
              <Link
                href="/hrm"
                className="px-3.5 py-2 rounded-lg border border-border bg-card text-sm font-medium hover:bg-muted"
              >
                ← My Leave &amp; WFH
              </Link>
            </div>

            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 font-medium text-sm">
                    <Inbox className="w-4 h-4 text-primary" />
                    {scopeFilter === 'all'
                      ? `All Team Requests (${scopedRequests.length})`
                      : `Reporting to Me (${scopedRequests.length})`}
                  </div>
                  <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setScopeFilter('all')}
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                        scopeFilter === 'all'
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      All Teams ({otherRequests.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setScopeFilter('direct')}
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                        scopeFilter === 'direct'
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Reporting to Me ({directReportRequests.length})
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {['pending', 'all', 'approved', 'rejected', 'cancelled'].map((s) => (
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
                <div className="p-6 text-sm text-muted-foreground">Loading team requests...</div>
              ) : filteredRequests.length === 0 ? (
                <div className="p-6 text-sm text-muted-foreground">
                  No {statusFilter === 'all' ? '' : statusFilter} requests from other team members.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {filteredRequests.map((req) => (
                    <div
                      key={req.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-medium flex flex-wrap items-center gap-2">
                          <span>
                            {req.member_name || req.member_email || 'Employee'} ·{' '}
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
                          {req.reporting_manager_name ? ` · Reports to: ${req.reporting_manager_name}` : ''}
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

                        {req.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReview(req.id, 'approved')}
                              className="px-2.5 py-1 rounded-md bg-green-600 text-white text-xs font-medium cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReview(req.id, 'rejected')}
                              className="px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-medium cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </HrmShell>
  );
}
