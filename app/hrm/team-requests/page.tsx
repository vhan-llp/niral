'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, Inbox, Lock, XCircle } from 'lucide-react';
import { HrmShell } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { HRMService } from '../../../lib/services/hrm-service';
import { HrmLeaveRequest } from '../../../lib/types/hrm';
import { toast } from '../../../lib/stores/toast-store';
import { PageHeader } from '../../../components/ui/page-header';
import { StatusBadge } from '../../../components/ui/status-badge';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { ListSkeleton } from '../../../components/ui/skeleton';
import { SlideOverDrawer } from '../../../components/ui/drawer';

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
  const [selectedRequest, setSelectedRequest] = useState<RequestRow | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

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
    const previous = requests;
    setReviewingId(id);
    // Optimistically update status immediately so Approve/Reject feels instant
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    try {
      await HRMService.reviewLeaveRequest(id, status);
      toast.success(`Request ${status}`);
      loadData();
    } catch (err: any) {
      setRequests(previous);
      toast.error(err?.message || 'Failed to update request');
    } finally {
      setReviewingId(null);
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
      <div className="space-y-5">
        {!canReviewTeamRequests ? (
          <div className="rounded-lg border border-[#E7EAF0] bg-white p-8 text-center space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#F1F3F7] mx-auto flex items-center justify-center">
              <Lock className="w-5 h-5 text-[#697386]" />
            </div>
            <h1 className="text-lg font-semibold text-[#171B26]">Access Restricted</h1>
            <p className="text-sm text-[#697386] max-w-md mx-auto">
              Team leave &amp; WFH requests are only accessible to Owners, Admins, HR, and Managers.
            </p>
            <div>
              <Link
                href="/hrm"
                className="inline-flex items-center px-4 py-2 rounded-md bg-[#0A0D14] text-white text-xs font-medium"
              >
                Go to My Leave &amp; WFH
              </Link>
            </div>
          </div>
        ) : (
          <>
            <PageHeader
              title="Team Requests"
              description={`${currentOrg?.name || 'Workspace'} · ${pendingCount} pending review`}
              actions={
                <Link
                  href="/hrm"
                  className="px-3 py-1.5 rounded-md border border-[#E7EAF0] bg-white text-xs font-medium text-[#171B26] hover:bg-[#F1F3F7] transition-colors"
                >
                  &larr; My Leave &amp; WFH
                </Link>
              }
            />

            <div className="rounded-lg border border-[#E7EAF0] bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E7EAF0] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex rounded-md bg-[#F1F3F7] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setScopeFilter('all')}
                      className={`px-2.5 py-1 rounded font-medium cursor-pointer transition-colors ${
                        scopeFilter === 'all'
                          ? 'bg-white text-[#171B26] shadow-xs'
                          : 'text-[#697386] hover:text-[#171B26]'
                      }`}
                    >
                      All Teams ({otherRequests.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setScopeFilter('direct')}
                      className={`px-2.5 py-1 rounded font-medium cursor-pointer transition-colors ${
                        scopeFilter === 'direct'
                          ? 'bg-white text-[#171B26] shadow-xs'
                          : 'text-[#697386] hover:text-[#171B26]'
                      }`}
                    >
                      Reporting to Me ({directReportRequests.length})
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 bg-[#F1F3F7] p-0.5 rounded-md text-xs">
                  {['pending', 'all', 'approved', 'rejected', 'cancelled'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatusFilter(s)}
                      className={`px-2.5 py-1 rounded capitalize cursor-pointer transition-colors ${
                        statusFilter === s
                          ? 'bg-white text-[#171B26] shadow-xs font-medium'
                          : 'text-[#697386] hover:text-[#171B26]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <ListSkeleton rows={4} />
              ) : filteredRequests.length === 0 ? (
                <EmptyState
                  icon={Inbox}
                  title="No requests found"
                  description={`No ${statusFilter === 'all' ? '' : statusFilter + ' '}requests from team members.`}
                />
              ) : (
                <div className="divide-y divide-[#E7EAF0]">
                  {filteredRequests.map((req) => {
                    const overlapping =
                      req.status === 'pending'
                        ? requests.filter(
                            (other) =>
                              other.id !== req.id &&
                              other.status === 'approved' &&
                              other.organization_member_id !== req.organization_member_id &&
                              other.start_date <= req.end_date &&
                              other.end_date >= req.start_date
                          )
                        : [];

                    return (
                    <div
                      key={req.id}
                      onClick={() => setSelectedRequest(req)}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-sm hover:bg-[#FAFBFD] transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-[#171B26] flex flex-wrap items-center gap-2">
                          <span>
                            {req.member_name || req.member_email || 'Employee'} ·{' '}
                            {req.leave_type?.name ?? 'Leave'} ({req.total_days}d)
                          </span>
                          {req.is_emergency && <StatusBadge variant="warning">Emergency</StatusBadge>}
                          {req.is_advance_credit && <StatusBadge variant="info">Advance</StatusBadge>}
                          {overlapping.length > 0 && (
                            <Link
                              href="/hrm/calendar"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium hover:bg-amber-100 transition-colors"
                              title={overlapping.map((o) => o.member_name || 'Teammate').join(', ')}
                            >
                              {overlapping.length}{' '}
                              {overlapping.length === 1 ? 'teammate off' : 'teammates off'} on these dates
                            </Link>
                          )}
                        </div>
                        <div className="text-xs text-[#697386] mt-0.5">
                          {req.start_date} → {req.end_date}
                          {req.is_half_day ? ` (${req.half_day_session?.replace('_', ' ')})` : ''}
                          {req.reporting_manager_name ? ` · Reports to: ${req.reporting_manager_name}` : ''}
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

                        {req.status === 'pending' && (
                          <>
                            <Button
                              size="sm"
                              loading={reviewingId === req.id}
                              disabled={Boolean(reviewingId)}
                              className="h-7 px-2.5 bg-emerald-600 hover:bg-emerald-700"
                              onClick={() => handleReview(req.id, 'approved')}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              loading={reviewingId === req.id}
                              disabled={Boolean(reviewingId)}
                              className="h-7 px-2.5"
                              onClick={() => handleReview(req.id, 'rejected')}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <SlideOverDrawer
        open={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        title={
          selectedRequest
            ? `${selectedRequest.member_name || selectedRequest.member_email || 'Employee'} · ${selectedRequest.leave_type?.name ?? 'Leave'}`
            : ''
        }
        subtitle={
          selectedRequest
            ? `${selectedRequest.start_date} → ${selectedRequest.end_date} (${selectedRequest.total_days}d)`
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
              {selectedRequest.status === 'pending' && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    loading={reviewingId === selectedRequest.id}
                    disabled={Boolean(reviewingId)}
                    onClick={async () => {
                      await handleReview(selectedRequest.id, 'rejected');
                      setSelectedRequest(null);
                    }}
                  >
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    loading={reviewingId === selectedRequest.id}
                    disabled={Boolean(reviewingId)}
                    className="bg-emerald-600 hover:bg-emerald-700"
                    onClick={async () => {
                      await handleReview(selectedRequest.id, 'approved');
                      setSelectedRequest(null);
                    }}
                  >
                    Approve
                  </Button>
                </div>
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
                <span className="text-[#697386]">Employee</span>
                <span className="font-medium text-[#171B26] text-right">
                  {selectedRequest.member_name || selectedRequest.member_email || 'Employee'}
                </span>
              </div>
              {selectedRequest.member_email && (
                <div className="px-3.5 py-2.5 flex justify-between gap-4">
                  <span className="text-[#697386]">Email</span>
                  <span className="text-[#171B26] text-right">{selectedRequest.member_email}</span>
                </div>
              )}
              {selectedRequest.reporting_manager_name && (
                <div className="px-3.5 py-2.5 flex justify-between gap-4">
                  <span className="text-[#697386]">Reporting Manager</span>
                  <span className="font-medium text-[#171B26] text-right">
                    {selectedRequest.reporting_manager_name}
                  </span>
                </div>
              )}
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
