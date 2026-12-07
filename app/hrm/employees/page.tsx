'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Users, Edit2, RefreshCw } from 'lucide-react';
import { HrmShell, HrmAccessRestricted } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { createClient } from '../../../lib/supabase/client';
import { toast } from '../../../lib/stores/toast-store';
import { hasPermission, canAccessHrmManagement } from '../../../lib/permissions';
import { PageHeader } from '../../../components/ui/page-header';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { SlideOverDrawer } from '../../../components/ui/drawer';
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

  const isAdmin = hasPermission(currentRole, currentStatus, 'members:manage_roles');
  const canView = canAccessHrmManagement(currentRole, currentStatus, true);

  const loadEmployees = useCallback(async () => {
    if (!currentOrg?.id || !canView) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const [{ data: members, error: memErr }, { data: profiles }] = await Promise.all([
        supabase
          .from('organization_members')
          .select('id, user_id, role, status')
          .eq('organization_id', currentOrg.id)
          .eq('status', 'approved'),
        supabase
          .from('hrm_employee_profiles')
          .select('*')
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

      const rows: EmployeeRow[] = (members ?? []).map((m: any) => {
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
          joiningDate: p?.joining_date || '',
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

      toast.success(`Initialized ${year} leave balances for ${employees.length} employees`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to initialize balances');
    } finally {
      setInitializing(false);
    }
  }

  return (
    <HrmShell>
      {!canView ? (
        <HrmAccessRestricted description="Employee profiles and biometric mappings are only accessible to Owners, Admins, HR, and Managers." />
      ) : (
      <div className="space-y-5">
        <PageHeader
          title="Employees & Biometric IDs"
          description="Map Bio Park B100 user IDs, reporting managers, and joining dates"
          actions={
            isAdmin ? (
              <Button
                onClick={handleInitializeBalances}
                disabled={initializing || employees.length === 0}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${initializing ? 'animate-spin' : ''}`} />
                <span>{initializing ? 'Calculating...' : 'Sync Year-to-Date Leave Balances'}</span>
              </Button>
            ) : null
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
              <div>
                <label className="block text-xs font-medium text-[#171B26] mb-1">Biometric User ID (B100)</label>
                <Input
                  type="text"
                  value={editing.biometricUserId}
                  onChange={(e) => setEditing({ ...editing, biometricUserId: e.target.value })}
                  placeholder="e.g. 101"
                />
              </div>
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
          <div className="px-4 py-3 border-b border-[#E7EAF0] flex items-center gap-2 font-semibold text-[#171B26] text-sm">
            <Users className="w-4 h-4 text-[#3659C9]" />
            Organization Employees ({employees.length})
          </div>
          {loading ? (
            <div className="p-6 text-xs text-[#697386]">Loading employees...</div>
          ) : (
            <div className="divide-y divide-[#E7EAF0]">
              {employees.map((emp) => (
                <div
                  key={emp.memberId}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-sm hover:bg-[#FAFBFD] transition-colors"
                >
                  <div>
                    <div className="font-medium text-[#171B26]">{emp.fullName}</div>
                    <div className="text-xs text-[#697386]">
                      {emp.email}
                      {emp.designation ? ` · ${emp.designation}` : ''}
                      {emp.department ? ` (${emp.department})` : ''}
                      {emp.biometricUserId ? ` · Bio ID: ${emp.biometricUserId}` : ' · No Bio ID'}
                      {emp.joiningDate ? ` · Joined: ${emp.joiningDate}` : ''}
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
      )}
    </HrmShell>
  );
}
