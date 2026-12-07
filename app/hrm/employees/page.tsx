'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Users, Edit2, Sparkles } from 'lucide-react';
import { HrmShell, HrmAccessRestricted } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { createClient } from '../../../lib/supabase/client';
import { toast } from '../../../lib/stores/toast-store';
import { hasPermission, canAccessHrmManagement } from '../../../lib/permissions';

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
  }, [currentOrg?.id]);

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
      <div className="p-6 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Employees & Biometric IDs</h1>
            <p className="text-sm text-muted-foreground">
              Map Bio Park B100 user IDs, reporting managers, and joining dates
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={handleInitializeBalances}
              disabled={initializing || employees.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {initializing ? 'Calculating...' : 'Sync Year-to-Date Leave Balances'}
            </button>
          )}
        </div>

        {editing && (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-xl border border-border bg-card p-5 space-y-4"
          >
            <h2 className="text-base font-semibold">Edit HRM Profile: {editing.fullName}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Biometric User ID (B100)</label>
                <input
                  type="text"
                  value={editing.biometricUserId}
                  onChange={(e) => setEditing({ ...editing, biometricUserId: e.target.value })}
                  placeholder="e.g. 101"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Joining Date</label>
                <input
                  type="date"
                  value={editing.joiningDate}
                  onChange={(e) => setEditing({ ...editing, joiningDate: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Reporting Manager</label>
                <select
                  value={editing.reportingManagerId}
                  onChange={(e) => setEditing({ ...editing, reportingManagerId: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="">None</option>
                  {employees
                    .filter((e) => e.memberId !== editing.memberId)
                    .map((e) => (
                      <option key={e.memberId} value={e.memberId}>
                        {e.fullName}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Department</label>
                <input
                  type="text"
                  value={editing.department}
                  onChange={(e) => setEditing({ ...editing, department: e.target.value })}
                  placeholder="e.g. Engineering"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Designation</label>
                <input
                  type="text"
                  value={editing.designation}
                  onChange={(e) => setEditing({ ...editing, designation: e.target.value })}
                  placeholder="e.g. Software Engineer"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Gender</label>
                <select
                  value={editing.gender}
                  onChange={(e) => setEditing({ ...editing, gender: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="">Select...</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-3 py-1.5 rounded-lg border border-border text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium"
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        )}

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border flex items-center gap-2 font-medium text-sm">
            <Users className="w-4 h-4 text-primary" />
            Organization Employees ({employees.length})
          </div>
          {loading ? (
            <div className="p-6 text-sm text-muted-foreground">Loading employees...</div>
          ) : (
            <div className="divide-y divide-border">
              {employees.map((emp) => (
                <div
                  key={emp.memberId}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm"
                >
                  <div>
                    <div className="font-medium">{emp.fullName}</div>
                    <div className="text-xs text-muted-foreground">
                      {emp.email}
                      {emp.designation ? ` · ${emp.designation}` : ''}
                      {emp.department ? ` (${emp.department})` : ''}
                      {emp.biometricUserId ? ` · Bio ID: ${emp.biometricUserId}` : ' · No Bio ID'}
                      {emp.joiningDate ? ` · Joined: ${emp.joiningDate}` : ''}
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setEditing(emp)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs hover:bg-muted"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Edit HRM Info
                    </button>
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
