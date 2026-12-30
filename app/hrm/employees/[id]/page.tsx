'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Calendar, Clock, Mail, User } from 'lucide-react';
import { HrmShell } from '../../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../../components/providers/workspace-provider';
import { createClient } from '../../../../lib/supabase/client';
import { HRMService } from '../../../../lib/services/hrm-service';
import { HrmLeaveBalance, HrmLeaveRequest } from '../../../../lib/types/hrm';
import { canAccessHrmManagement } from '../../../../lib/permissions';
import { toast } from '../../../../lib/stores/toast-store';
import { StatusBadge } from '../../../../components/ui/status-badge';
import { Tabs, TabsList, TabsTrigger } from '../../../../components/ui/tabs';
import { ListSkeleton } from '../../../../components/ui/skeleton';

interface EmployeeDetail {
  memberId: string;
  organizationId: string;
  role: string;
  fullName: string;
  email: string;
  department: string;
  designation: string;
  joiningDate: string;
  biometricUserId: string;
}

interface AttendanceLog {
  id: string;
  work_date: string;
  punch_time: string;
}

export default function EmployeeDetailPage() {
  const params = useParams();
  const memberId = params.id as string;
  const { currentOrg, currentRole, currentStatus } = useWorkspace();

  const canManage = canAccessHrmManagement(currentRole, currentStatus, true);
  const currentYear = new Date().getFullYear();

  const [employee, setEmployee] = useState<EmployeeDetail | null>(null);
  const [balances, setBalances] = useState<HrmLeaveBalance[]>([]);
  const [requests, setRequests] = useState<HrmLeaveRequest[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('profile');

  const loadEmployee = useCallback(async () => {
    if (!memberId) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: mem, error: memErr } = await supabase
        .from('organization_members')
        .select('id, organization_id, user_id, role, status')
        .eq('id', memberId)
        .maybeSingle();

      if (memErr || !mem) {
        setEmployee(null);
        setLoading(false);
        return;
      }

      const profSelect = canManage
        ? 'department, designation, joining_date, biometric_user_id'
        : 'department, designation';

      const [{ data: userProf }, { data: hrmProf }] = await Promise.all([
        supabase.from('profiles').select('full_name, email').eq('id', mem.user_id).maybeSingle(),
        supabase
          .from('hrm_employee_profiles')
          .select(profSelect)
          .eq('organization_member_id', mem.id)
          .maybeSingle(),
      ]);

      const empData: EmployeeDetail = {
        memberId: mem.id,
        organizationId: mem.organization_id,
        role: mem.role,
        fullName: userProf?.full_name || userProf?.email || 'Team Member',
        email: userProf?.email || '',
        department: (hrmProf as { department?: string | null } | null)?.department || '',
        designation: (hrmProf as { designation?: string | null } | null)?.designation || '',
        joiningDate: canManage
          ? (hrmProf as { joining_date?: string | null } | null)?.joining_date || ''
          : '',
        biometricUserId: canManage
          ? (hrmProf as { biometric_user_id?: string | null } | null)?.biometric_user_id || ''
          : '',
      };
      setEmployee(empData);

      if (canManage && mem.organization_id) {
        const [bals, reqs, { data: logs }] = await Promise.all([
          HRMService.getMemberBalances(mem.organization_id, mem.id, currentYear),
          HRMService.getLeaveRequests(mem.organization_id, mem.id),
          supabase
            .from('hrm_attendance_logs')
            .select('id, work_date, punch_time')
            .eq('organization_id', mem.organization_id)
            .eq('organization_member_id', mem.id)
            .order('work_date', { ascending: false })
            .order('punch_time', { ascending: true })
            .limit(60),
        ]);
        setBalances(bals);
        setRequests(reqs);
        setAttendanceLogs((logs ?? []) as AttendanceLog[]);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load employee profile');
    } finally {
      setLoading(false);
    }
  }, [memberId, canManage, currentYear]);

  useEffect(() => {
    loadEmployee();
  }, [loadEmployee]);

  return (
    <HrmShell>
      {loading ? (
        <div className="rounded-lg border border-[#E6E8EC] bg-white">
          <ListSkeleton rows={5} />
        </div>
      ) : !employee ? (
        <div className="rounded-lg border border-[#E6E8EC] bg-white p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#0A0D14]">Employee not found</p>
          <Link href="/hrm/employees" className="text-xs font-medium text-[#1246A8] hover:underline">
            ← Back to Directory
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-1">
            <Link
              href="/hrm/employees"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#646B7A] hover:text-[#0A0D14] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>People Directory</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-[#0A0D14]">
                {employee.fullName}
              </h1>
              <StatusBadge variant="neutral">{employee.role}</StatusBadge>
            </div>
            <p className="text-xs text-[#646B7A]">
              {[employee.designation, employee.department, currentOrg?.name]
                .filter(Boolean)
                .join(' · ') || 'Organization Member'}
            </p>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList>
              <TabsTrigger value="profile">Profile</TabsTrigger>
              {canManage && <TabsTrigger value="leave">Leave &amp; Balances</TabsTrigger>}
              {canManage && <TabsTrigger value="attendance">Attendance</TabsTrigger>}
            </TabsList>

            {activeTab === 'profile' && (
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-6">
                <div className="divide-y divide-[#E6E8EC] text-xs max-w-2xl">
                  <div className="py-3 flex items-center justify-between">
                    <span className="text-[#646B7A]">Full Name</span>
                    <span className="font-medium text-[#0A0D14] inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#646B7A]" />
                      {employee.fullName}
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between">
                    <span className="text-[#646B7A]">Work Email</span>
                    <span className="font-medium text-[#0A0D14] inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#646B7A]" />
                      {employee.email || '—'}
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between">
                    <span className="text-[#646B7A]">Department</span>
                    <span className="font-medium text-[#0A0D14]">
                      {employee.department || 'Unassigned'}
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between">
                    <span className="text-[#646B7A]">Designation</span>
                    <span className="font-medium text-[#0A0D14]">
                      {employee.designation || '—'}
                    </span>
                  </div>
                  {canManage && (
                    <>
                      <div className="py-3 flex items-center justify-between">
                        <span className="text-[#646B7A]">Joining Date</span>
                        <span className="font-medium text-[#0A0D14] tabular-nums">
                          {employee.joiningDate || 'Not set'}
                        </span>
                      </div>
                      {/* Biometric ID hidden while biometric attendance is disabled
                      <div className="py-3 flex items-center justify-between">
                        <span className="text-[#646B7A]">Biometric ID</span>
                        <span className="font-mono font-medium text-[#0A0D14]">
                          {employee.biometricUserId || 'Not mapped'}
                        </span>
                      </div>
                      */}
                    </>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'leave' && canManage && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {balances.map((b) => {
                    const left =
                      Number(b.allocated_days) + Number(b.carried_forward_days) - Number(b.used_days);
                    return (
                      <div
                        key={b.id}
                        className="rounded-lg border border-[#E6E8EC] bg-white p-4 space-y-1"
                      >
                        <p className="text-[11px] font-medium text-[#646B7A] uppercase">
                          {b.leave_type?.code} · {b.leave_type?.name}
                        </p>
                        <p className="text-xl font-bold text-[#0A0D14] tabular-nums">{left}d left</p>
                        <p className="text-[11px] text-[#646B7A]">Used: {b.used_days}d</p>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-lg border border-[#E6E8EC] bg-white overflow-hidden">
                  <div className="px-5 py-3 border-b border-[#E6E8EC] flex items-center gap-2 text-xs font-semibold text-[#0A0D14]">
                    <Calendar className="w-4 h-4 text-[#0D9488]" />
                    <span>Leave History ({requests.length})</span>
                  </div>
                  {requests.length === 0 ? (
                    <p className="p-6 text-xs text-[#646B7A]">No leave requests recorded.</p>
                  ) : (
                    <div className="divide-y divide-[#E6E8EC]">
                      {requests.map((r) => (
                        <div
                          key={r.id}
                          className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#0A0D14]">
                              {r.leave_type?.name || 'Leave'} ({r.total_days}d)
                            </p>
                            <p className="text-[#646B7A]">
                              {r.start_date} → {r.end_date}
                            </p>
                          </div>
                          <StatusBadge
                            variant={
                              r.status === 'approved'
                                ? 'success'
                                : r.status === 'rejected'
                                ? 'danger'
                                : 'warning'
                            }
                            className="capitalize"
                          >
                            {r.status}
                          </StatusBadge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'attendance' && canManage && (
              <div className="rounded-lg border border-[#E6E8EC] bg-white overflow-hidden">
                <div className="px-5 py-3 border-b border-[#E6E8EC] flex items-center gap-2 text-xs font-semibold text-[#0A0D14]">
                  <Clock className="w-4 h-4 text-[#0D9488]" />
                  <span>Recent Biometric Punches</span>
                </div>
                {attendanceLogs.length === 0 ? (
                  <p className="p-6 text-xs text-[#646B7A]">No biometric punches recorded.</p>
                ) : (
                  <div className="divide-y divide-[#E6E8EC]">
                    {attendanceLogs.map((l) => (
                      <div
                        key={l.id}
                        className="px-5 py-2.5 flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-[#0A0D14] tabular-nums">{l.work_date}</span>
                        <span className="text-[#646B7A] tabular-nums">
                          {new Date(l.punch_time).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Tabs>
        </div>
      )}
    </HrmShell>
  );
}
