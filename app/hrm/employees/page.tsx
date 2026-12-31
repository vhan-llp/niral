'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, Edit2, RefreshCw, Search } from 'lucide-react';
import { HrmShell, HrmAccessRestricted } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { createClient } from '../../../lib/supabase/client';
import { toast } from '../../../lib/stores/toast-store';
import { hasPermission, canAccessHrmManagement, isHiddenAccount } from '../../../lib/permissions';
import { invalidateHRMCache } from '../../../lib/services/hrm-service';
import { PageHeader } from '../../../components/ui/page-header';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { SlideOverDrawer } from '../../../components/ui/drawer';
import { ListSkeleton } from '../../../components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select';

interface EmployeeRow {
  memberId: string;
  userId: string;
  role: string;
  fullName: string;
  email: string;
  biometricUserId: string;
  department: string;
  designation: string;
  joiningDate: string;
  gender: string;
  reportingManagerId: string;
}

export default function HrmEmployeesPage() {
  const { currentOrg, currentRole, currentStatus } = useWorkspace();
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<EmployeeRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const isAdmin = hasPermission(currentRole, currentStatus, 'members:manage_roles');
  const canView = canAccessHrmManagement(currentRole, currentStatus, true);

  const loadEmployees = useCallback(async () => {
    if (!currentOrg?.id || !canView) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const profileSelect = canView
        ? 'organization_member_id, biometric_user_id, department, designation, joining_date, gender, reporting_manager_id'
        : 'organization_member_id, department, designation, reporting_manager_id';

      const [{ data: members, error: memErr }, { data: profiles }] = await Promise.all([
        supabase
          .from('organization_members')
          .select('id, user_id, role, status, joined_at, created_at')
          .eq('organization_id', currentOrg.id)
          .eq('status', 'approved'),
        supabase
          .from('hrm_employee_profiles')
          .select(profileSelect)
          .eq('organization_id', currentOrg.id),
      ]);

      if (memErr) throw memErr;

      const userIds = Array.from(new Set((members ?? []).map((m: any) => m.user_id).filter(Boolean)));
      const { data: userProfiles } = userIds.length
        ? await supabase.from('profiles').select('id, full_name, email').in('id', userIds)
        : { data: [] };

      const userMap = new Map<string, any>();
      (userProfiles ?? []).forEach((u: any) => userMap.set(u.id, u));

      const profMap = new Map<string, any>();
      (profiles ?? []).forEach((p: any) => profMap.set(p.organization_member_id, p));

      const rows: EmployeeRow[] = (members ?? [])
        .filter((m: any) => !isHiddenAccount(userMap.get(m.user_id)))
        .map((m: any) => {
        const p = profMap.get(m.id);
        const u = userMap.get(m.user_id);
        return {
          memberId: m.id,
          userId: m.user_id,
          role: m.role,
          fullName: u?.full_name || u?.email || 'Member',
          email: u?.email || '',
          biometricUserId: p?.biometric_user_id || '',
          department: p?.department || '',
          designation: p?.designation || '',
          joiningDate: p?.joining_date || (m.joined_at || m.created_at ? String(m.joined_at || m.created_at).slice(0, 10) : ''),
          gender: p?.gender || '',
          reportingManagerId: p?.reporting_manager_id || '',
        };
      });

      setEmployees(rows);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id, canView]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  if (!canView) {
    return (
      <HrmShell>
        <HrmAccessRestricted description="Only Owners, Admins, HR, and Managers can view the team directory." />
      </HrmShell>
    );
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!currentOrg?.id || !editing) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('hrm_employee_profiles').upsert(
        {
          organization_id: currentOrg.id,
          organization_member_id: editing.memberId,
          biometric_user_id: editing.biometricUserId || null,
          department: editing.department || null,
          designation: editing.designation || null,
          joining_date: editing.joiningDate || null,
          gender: editing.gender || null,
          reporting_manager_id: editing.reportingManagerId || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'organization_member_id' }
      );
      if (error) throw error;
      try {
        await supabase.rpc('sync_hrm_balances_for_org', { p_org_id: currentOrg.id });
      } catch {
        // Ignore if RPC is not yet available
      }
      invalidateHRMCache(currentOrg.id);
      toast.success('Employee HRM profile saved');
      setEditing(null);
      loadEmployees();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  }

  async function handleInitializeBalances() {
    if (!currentOrg?.id) return;
    setInitializing(true);
    try {
      const supabase = createClient();
      const year = new Date().getFullYear();
      const currentMonth = new Date().getMonth() + 1; // 1..12

      const { data: leaveTypes, error: ltErr } = await supabase
        .from('hrm_leave_types')
        .select('*')
        .eq('organization_id', currentOrg.id)
        .eq('is_active', true);
      if (ltErr) throw ltErr;
      if (!leaveTypes || leaveTypes.length === 0) {
        toast.error('Please configure leave types in Policy Settings first.');
        return;
      }

      const upserts: any[] = [];
      for (const emp of employees) {
        for (const lt of leaveTypes) {
          if (lt.code === 'LOP' || lt.code === 'MATERNITY' || lt.code === 'PATERNITY') continue;
          let allocated = Number(lt.annual_quota);

          // If monthly accrual (e.g. CL/SL/EL = 1/mo) or WFH, calculate YTD or pro-rata if joined this year
          if (Number(lt.monthly_accrual) > 0) {
            let monthsCredit = currentMonth;
            if (emp.joiningDate) {
              const jd = new Date(emp.joiningDate);
              if (jd.getFullYear() === year) {
                const joinMonth = jd.getMonth() + 1;
                const joinDay = jd.getDate();
                const fullMonths = Math.max(0, currentMonth - joinMonth);
                const joinMonthCredit = joinDay <= 15 ? 1 : 0.5;
                monthsCredit = joinMonth <= currentMonth ? fullMonths + joinMonthCredit : 0;
              }
            }
            allocated = Number((monthsCredit * Number(lt.monthly_accrual)).toFixed(2));
          } else if (lt.code === 'WFH' && emp.joiningDate) {
            const jd = new Date(emp.joiningDate);
            if (jd.getFullYear() === year) {
              const joinMonth = jd.getMonth() + 1;
              const joinDay = jd.getDate();
              const remainingMonths = Math.max(0, 12 - joinMonth);
              allocated = remainingMonths + (joinDay <= 15 ? 1 : 0.5);
            }
          }

          upserts.push({
            organization_id: currentOrg.id,
            organization_member_id: emp.memberId,
            leave_type_id: lt.id,
            year,
            allocated_days: allocated,
            updated_at: new Date().toISOString(),
          });
        }
      }

      if (upserts.length > 0) {
        const { error: upErr } = await supabase
          .from('hrm_leave_balances')
          .upsert(upserts, { onConflict: 'organization_member_id,leave_type_id,year' });
        if (upErr) throw upErr;
      }
      invalidateHRMCache(currentOrg.id);

      toast.success(`Initialized ${year} leave balances for ${employees.length} employees`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to initialize balances');
    } finally {
      setInitializing(false);
    }
  }

  const filteredEmployees = employees.filter((emp) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      emp.fullName.toLowerCase().includes(q) ||
      emp.email.toLowerCase().includes(q) ||
      emp.department.toLowerCase().includes(q) ||
      emp.designation.toLowerCase().includes(q)
    );
  });

  return (
    <HrmShell>
      <div className="space-y-5">
        <PageHeader
          title={canView ? 'Employees & Directory' : 'People Directory'}
          description={
            canView
              ? 'Team directory, reporting managers, and joining dates'
              : 'Browse teammates, departments, and roles across your organization'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#9AA2B1] absolute left-2.5 pointer-events-none" />
                <Input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search people..."
                  className="h-8 pl-8 w-44 sm:w-56"
                />
              </div>
              {isAdmin && (
                <Button
                  onClick={handleInitializeBalances}
                  disabled={initializing || employees.length === 0}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${initializing ? 'animate-spin' : ''}`} />
                  <span>{initializing ? 'Calculating...' : 'Sync Leave Balances'}</span>
                </Button>
              )}
            </div>
          }
        />

        <SlideOverDrawer
          open={Boolean(editing)}
          onClose={() => setEditing(null)}
          title={editing ? `Edit Profile: ${editing.fullName}` : ''}
          subtitle={editing?.email}
        >
          {editing && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Biometric ID hidden while biometric attendance is disabled
              <div>
                <label className="block text-xs font-medium text-[#171B26] mb-1">Biometric User ID (B100)</label>
                <Input
                  type="text"
                  value={editing.biometricUserId}
                  onChange={(e) => setEditing({ ...editing, biometricUserId: e.target.value })}
                  placeholder="e.g. 101"
                />
              </div>
              */}
              <div>
                <label className="block text-xs font-medium text-[#171B26] mb-1">Joining Date</label>
                <Input
                  type="date"
                  value={editing.joiningDate}
                  onChange={(e) => setEditing({ ...editing, joiningDate: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171B26] mb-1">Reporting Manager</label>
                <Select
                  value={editing.reportingManagerId || '__none__'}
                  onValueChange={(val) =>
                    setEditing({ ...editing, reportingManagerId: val === '__none__' ? '' : val })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {employees
                      .filter((e) => e.memberId !== editing.memberId)
                      .map((e) => (
                        <SelectItem key={e.memberId} value={e.memberId}>
                          {e.fullName}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171B26] mb-1">Department</label>
                <Input
                  type="text"
                  value={editing.department}
                  onChange={(e) => setEditing({ ...editing, department: e.target.value })}
                  placeholder="e.g. Engineering"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171B26] mb-1">Designation</label>
                <Input
                  type="text"
                  value={editing.designation}
                  onChange={(e) => setEditing({ ...editing, designation: e.target.value })}
                  placeholder="e.g. Software Engineer"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171B26] mb-1">Gender</label>
                <Select
                  value={editing.gender || '__unset__'}
                  onValueChange={(val) =>
                    setEditing({ ...editing, gender: val === '__unset__' ? '' : val })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__unset__">Select...</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E7EAF0]">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Profile'}
                </Button>
              </div>
            </form>
          )}
        </SlideOverDrawer>

        <div className="rounded-lg border border-[#E7EAF0] bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E7EAF0] flex items-center justify-between gap-2 font-semibold text-[#171B26] text-sm">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0A0D14]" />
              <span>Team Directory ({filteredEmployees.length})</span>
            </div>
          </div>
          {loading ? (
            <ListSkeleton rows={5} />
          ) : filteredEmployees.length === 0 ? (
            <div className="p-6 text-xs text-[#697386]">No matching teammates found.</div>
          ) : (
            <div className="divide-y divide-[#E7EAF0]">
              {filteredEmployees.map((emp) => (
                <div
                  key={emp.memberId}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-sm hover:bg-[#FAFBFD] transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/hrm/employees/${emp.memberId}`}
                        className="font-medium text-[#0A0D14] hover:underline"
                      >
                        {emp.fullName}
                      </Link>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#F4F5F7] border border-[#E6E8EC] text-[#646B7A]">
                        {emp.role}
                      </span>
                    </div>
                    <div className="text-xs text-[#697386] mt-0.5">
                      {emp.email}
                      {emp.designation ? ` · ${emp.designation}` : ''}
                      {emp.department ? ` (${emp.department})` : ''}
                      {/* Biometric ID hidden while biometric attendance is disabled
                      {canView
                        ? emp.biometricUserId
                          ? ` · Bio ID: ${emp.biometricUserId}`
                          : ' · No Bio ID'
                        : ''}
                      */}
                      {canView && emp.joiningDate ? ` · Joined: ${emp.joiningDate}` : ''}
                    </div>
                  </div>
                  {isAdmin && (
                    <Button variant="outline" size="sm" onClick={() => setEditing(emp)}>
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit Info</span>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </HrmShell>
  );
}
