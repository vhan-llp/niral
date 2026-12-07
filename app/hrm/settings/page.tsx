'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Cpu, Plus, ShieldCheck, Sparkles, Save, X, Trash2, Edit2 } from 'lucide-react';
import { HrmShell, HrmAccessRestricted } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { createClient } from '../../../lib/supabase/client';
import { toast } from '../../../lib/stores/toast-store';
import { hasPermission, canAccessHrmManagement } from '../../../lib/permissions';

const LEAVE_ORDER: Record<string, number> = {
  CL: 1,
  SL: 2,
  EL: 3,
  WFH: 4,
  MATERNITY: 5,
  PATERNITY: 6,
  LOP: 7,
};

const WEEKDAYS = [
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
  { id: 7, label: 'Sun' },
];

export default function HrmSettingsPage() {
  const { currentOrg, currentRole, currentStatus } = useWorkspace();
  const [policies, setPolicies] = useState<any[]>([]);
  const [policy, setPolicy] = useState<any>(null);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [isEditingPolicy, setIsEditingPolicy] = useState(false);
  const [syncingBalances, setSyncingBalances] = useState(false);

  // Add / Edit custom leave type state
  const [showAddLeave, setShowAddLeave] = useState(false);
  const [editingLeaveId, setEditingLeaveId] = useState<string | null>(null);
  const [deletingLeave, setDeletingLeave] = useState<any | null>(null);
  const [newLt, setNewLt] = useState({
    code: '',
    name: '',
    category: 'leave' as 'leave' | 'wfh' | 'unpaid',
    accrual_cadence: 'monthly' as 'monthly' | 'quarterly' | 'annual_upfront' | 'none',
    is_unlimited: false,
    annual_quota: 12,
    monthly_accrual: 1,
    max_carry_forward: 0,
    allow_half_day: true,
    allow_advance_credit: false,
    is_paid: true,
  });

  const [deviceName, setDeviceName] = useState('Main Office Bio Park B100');
  const [deviceSerial, setDeviceSerial] = useState('');

  const isAdmin = hasPermission(currentRole, currentStatus, 'members:manage_roles');
  const canAccessSettings = canAccessHrmManagement(currentRole, currentStatus, false);
  const isVhanOrg = Boolean(currentOrg?.name?.toLowerCase().includes('vhan'));

  const loadSettings = useCallback(async () => {
    if (!currentOrg?.id || !canAccessSettings) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const [{ data: pols }, { data: types }, { data: devs }] = await Promise.all([
        supabase
          .from('hrm_work_policies')
          .select('*')
          .eq('organization_id', currentOrg.id)
          .order('created_at', { ascending: true }),
        supabase
          .from('hrm_leave_types')
          .select('*')
          .eq('organization_id', currentOrg.id)
          .order('code'),
        supabase
          .from('hrm_biometric_devices')
          .select('*')
          .eq('organization_id', currentOrg.id)
          .order('created_at', { ascending: false }),
      ]);
      const policyList = pols ?? [];
      setPolicies(policyList);
      const activePol = policyList.find((p: any) => p.is_active) ?? policyList[0];
      setPolicy(
        activePol ?? {
          name: 'Standard Working Policy',
          work_days: [1, 2, 3, 4, 5],
          standard_day_hours: 9,
          break_hours: 1,
          net_work_hours: 8,
          permitted_variation_hours: 1,
          advance_notice_days: 1,
          joining_cutoff_day: 15,
          count_sandwich_days: false,
        }
      );
      setLeaveTypes(types ?? []);
      setDevices(devs ?? []);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load HRM settings');
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSeedDefaultPolicy() {
    if (!currentOrg?.id) return;
    setSeeding(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('bootstrap_hrm_for_org', {
        p_org_id: currentOrg.id,
      });
      if (error) throw error;
      toast.success('Standard policy & leave types initialized for this organization');
      loadSettings();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to apply policy');
    } finally {
      setSeeding(false);
    }
  }

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!currentOrg?.id || !policy) return;
    setSavingPolicy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('hrm_work_policies').upsert(
        {
          organization_id: currentOrg.id,
          name: (policy.name || 'Standard Working Policy').trim(),
          work_days: Array.isArray(policy.work_days) && policy.work_days.length > 0 ? policy.work_days : [1, 2, 3, 4, 5],
          standard_day_hours: Number(policy.standard_day_hours),
          break_hours: Number(policy.break_hours),
          net_work_hours: Number(policy.net_work_hours),
          permitted_variation_hours: Number(policy.permitted_variation_hours),
          advance_notice_days: Number(policy.advance_notice_days),
          joining_cutoff_day: Number(policy.joining_cutoff_day),
          count_sandwich_days: Boolean(policy.count_sandwich_days),
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'organization_id,name' }
      );
      if (error) throw error;
      toast.success('Working policy saved');
      setIsEditingPolicy(false);
      loadSettings();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save working policy');
    } finally {
      setSavingPolicy(false);
    }
  }

  async function handleSyncBalances() {
    if (!currentOrg?.id) return;
    setSyncingBalances(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('sync_hrm_balances_for_org', {
        p_org_id: currentOrg.id,
      });
      if (error) throw error;
      toast.success('Employee leave & WFH balances synced with active policies');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to sync balances');
    } finally {
      setSyncingBalances(false);
    }
  }

  function openAddLeaveModal() {
    setEditingLeaveId(null);
    setNewLt({
      code: '',
      name: '',
      category: 'leave',
      accrual_cadence: 'monthly',
      is_unlimited: false,
      annual_quota: 12,
      monthly_accrual: 1,
      max_carry_forward: 0,
      allow_half_day: true,
      allow_advance_credit: false,
      is_paid: true,
    });
    setShowAddLeave(true);
  }

  function openEditLeaveModal(lt: any) {
    setEditingLeaveId(lt.id);
    setNewLt({
      code: lt.code || '',
      name: lt.name || '',
      category: lt.category ?? (lt.code === 'WFH' ? 'wfh' : lt.code === 'LOP' ? 'unpaid' : 'leave'),
      accrual_cadence:
        lt.accrual_cadence ??
        (Number(lt.monthly_accrual) > 0
          ? 'monthly'
          : Number(lt.annual_quota) > 0
            ? 'annual_upfront'
            : 'none'),
      is_unlimited: Boolean(lt.is_unlimited),
      annual_quota: Number(lt.annual_quota ?? 0),
      monthly_accrual: Number(lt.monthly_accrual ?? 0),
      max_carry_forward: Number(lt.max_carry_forward ?? 0),
      allow_half_day: lt.allow_half_day !== false,
      allow_advance_credit: Boolean(lt.allow_advance_credit),
      is_paid: lt.is_paid !== false,
    });
    setShowAddLeave(true);
  }

  async function handleAddLeaveType(e: React.FormEvent) {
    e.preventDefault();
    if (!currentOrg?.id || !newLt.name.trim()) return;
    const derivedCode =
      newLt.code.trim().toUpperCase() ||
      newLt.name
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 8);
    try {
      const supabase = createClient();
      const payload = {
        organization_id: currentOrg.id,
        code: derivedCode,
        name: newLt.name.trim(),
        category: newLt.category,
        accrual_cadence: newLt.is_unlimited || newLt.category === 'unpaid' ? 'none' : newLt.accrual_cadence,
        is_unlimited: newLt.is_unlimited,
        annual_quota: newLt.is_unlimited || newLt.category === 'unpaid' ? 0 : Number(newLt.annual_quota),
        monthly_accrual:
          newLt.is_unlimited || newLt.category === 'unpaid' || newLt.accrual_cadence !== 'monthly'
            ? 0
            : Number(newLt.monthly_accrual),
        max_carry_forward: Number(newLt.max_carry_forward),
        allow_half_day: newLt.allow_half_day,
        allow_advance_credit: newLt.allow_advance_credit,
        is_paid: newLt.category === 'unpaid' ? false : newLt.is_paid,
        is_active: true,
      };

      const { error } = editingLeaveId
        ? await supabase.from('hrm_leave_types').update(payload).eq('id', editingLeaveId)
        : await supabase.from('hrm_leave_types').upsert(payload, { onConflict: 'organization_id,code' });
      if (error) throw error;
      toast.success(`Leave type "${newLt.name.trim()}" ${editingLeaveId ? 'updated' : 'saved'}`);
      setShowAddLeave(false);
      setEditingLeaveId(null);
      setNewLt({
        code: '',
        name: '',
        category: 'leave',
        accrual_cadence: 'monthly',
        is_unlimited: false,
        annual_quota: 12,
        monthly_accrual: 1,
        max_carry_forward: 0,
        allow_half_day: true,
        allow_advance_credit: false,
        is_paid: true,
      });
      loadSettings();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save leave type');
    }
  }

  async function handleToggleLeaveActive(lt: any) {
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('hrm_leave_types')
        .update({ is_active: !lt.is_active })
        .eq('id', lt.id);
      if (error) throw error;
      toast.success(`${lt.code} ${!lt.is_active ? 'enabled' : 'disabled'}`);
      loadSettings();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update leave type');
    }
  }

  async function handleDeleteLeaveType() {
    if (!deletingLeave) return;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('hrm_leave_types')
        .delete()
        .eq('id', deletingLeave.id);
      if (error) {
        if (error.code === '23503') {
          toast.error(
            `${deletingLeave.name} has existing leave history. Disable it instead so past records stay intact.`
          );
        } else {
          throw error;
        }
      } else {
        toast.success(`${deletingLeave.name} deleted`);
        loadSettings();
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete leave type');
    } finally {
      setDeletingLeave(null);
    }
  }

  async function handleAddDevice(e: React.FormEvent) {
    e.preventDefault();
    if (!currentOrg?.id || !deviceName || !deviceSerial) return;
    try {
      const supabase = createClient();
      const secret = crypto.randomUUID().replace(/-/g, '');
      const { error } = await supabase.from('hrm_biometric_devices').insert({
        organization_id: currentOrg.id,
        device_name: deviceName,
        device_serial: deviceSerial.trim(),
        model: 'Team Office Bio Park B100',
        webhook_secret: secret,
        is_active: true,
      });
      if (error) throw error;
      toast.success('Biometric device registered');
      setDeviceSerial('');
      loadSettings();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to register device');
    }
  }

  return (
    <HrmShell>
      {!canAccessSettings ? (
        <HrmAccessRestricted description="HRM Policy & Device Settings are only accessible to Owners, Admins, and HR." />
      ) : (
      <>
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">HRM Policy & Device Settings</h1>
            <p className="text-sm text-muted-foreground">
              Custom working hours, leave entitlements, and Bio Park B100 devices for{' '}
              <strong>{currentOrg?.name}</strong>
            </p>
          </div>
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              {isVhanOrg && (
                <button
                  type="button"
                  onClick={handleSeedDefaultPolicy}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border bg-card text-xs font-medium hover:bg-muted disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  {seeding ? 'Applying...' : 'Load VHAN Standard Policy'}
                </button>
              )}
              <button
                type="button"
                onClick={handleSyncBalances}
                disabled={syncingBalances}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border bg-card text-xs font-medium hover:bg-muted disabled:opacity-50 cursor-pointer"
              >
                {syncingBalances ? 'Syncing...' : 'Sync Member Balances'}
              </button>
            </div>
          )}
        </div>

        {/* Working Policy (View Mode by default, Edit Mode on button click) */}
        <form onSubmit={handleSavePolicy} className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium text-sm">
              <ShieldCheck className="w-4 h-4 text-primary" />
              Organization Working Policy
              {policies.length > 1 && !isEditingPolicy && (
                <select
                  value={policy?.id || ''}
                  onChange={(e) => {
                    const found = policies.find((p) => p.id === e.target.value);
                    if (found) setPolicy(found);
                  }}
                  className="ml-2 rounded-md border border-border bg-background px-2 py-1 text-xs"
                >
                  {policies.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2">
                {!isEditingPolicy ? (
                  <>
                    <button
                      key="new-policy-btn"
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setPolicy({
                          name: 'New Custom Policy',
                          work_days: [1, 2, 3, 4, 5],
                          standard_day_hours: 9,
                          break_hours: 1,
                          net_work_hours: 8,
                          permitted_variation_hours: 1,
                          advance_notice_days: 1,
                          joining_cutoff_day: 15,
                        });
                        setIsEditingPolicy(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New Policy
                    </button>
                    <button
                      key="edit-policy-btn"
                      type="button"
                      disabled={loading || !policy}
                      onClick={(e) => {
                        e.preventDefault();
                        setIsEditingPolicy(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Edit Policy
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      key="cancel-policy-btn"
                      type="button"
                      onClick={() => {
                        setIsEditingPolicy(false);
                        loadSettings();
                      }}
                      className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      key="save-policy-btn"
                      type="submit"
                      disabled={savingPolicy || loading}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingPolicy ? 'Saving...' : 'Save Policy'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {loading || !policy ? (
            <p className="text-sm text-muted-foreground">Loading policy...</p>
          ) : !isEditingPolicy ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground">Policy Name</div>
                  <div className="font-medium mt-0.5">{policy.name || 'Standard Working Policy'}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Working Days</div>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {WEEKDAYS.filter((wd) =>
                      (Array.isArray(policy.work_days) ? policy.work_days : [1, 2, 3, 4, 5]).includes(wd.id)
                    ).map((wd) => (
                      <span
                        key={wd.id}
                        className="px-2 py-0.5 rounded-md bg-muted text-xs font-medium"
                      >
                        {wd.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm pt-2 border-t border-border/60">
                <div>
                  <div className="text-xs text-muted-foreground">Standard Day</div>
                  <div className="font-medium mt-0.5">{policy.standard_day_hours} hrs</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Break</div>
                  <div className="font-medium mt-0.5">{policy.break_hours} hrs</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Net Work</div>
                  <div className="font-medium mt-0.5">{policy.net_work_hours} hrs</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Permitted Variation</div>
                  <div className="font-medium mt-0.5">{policy.permitted_variation_hours} hrs</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Advance Notice</div>
                  <div className="font-medium mt-0.5">{policy.advance_notice_days} day(s)</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Joining Cutoff Day</div>
                  <div className="font-medium mt-0.5">{policy.joining_cutoff_day}th of month</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Policy Name</label>
                  <input
                    type="text"
                    value={policy.name || ''}
                    onChange={(e) => setPolicy({ ...policy, name: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Working Days</label>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAYS.map((wd) => {
                      const currentDays: number[] = Array.isArray(policy.work_days)
                        ? policy.work_days
                        : [1, 2, 3, 4, 5];
                      const active = currentDays.includes(wd.id);
                      return (
                        <button
                          key={wd.id}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? currentDays.filter((d) => d !== wd.id)
                              : [...currentDays, wd.id].sort((a, b) => a - b);
                            setPolicy({ ...policy, work_days: next });
                          }}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer ${
                            active
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-background text-muted-foreground border-border'
                          }`}
                        >
                          {wd.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Standard Day (hrs)</label>
                <input
                  type="number"
                  step="0.5"
                  disabled={!isAdmin}
                  value={policy.standard_day_hours}
                  onChange={(e) => setPolicy({ ...policy, standard_day_hours: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Break (hrs)</label>
                <input
                  type="number"
                  step="0.5"
                  disabled={!isAdmin}
                  value={policy.break_hours}
                  onChange={(e) => setPolicy({ ...policy, break_hours: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Net Work (hrs)</label>
                <input
                  type="number"
                  step="0.5"
                  disabled={!isAdmin}
                  value={policy.net_work_hours}
                  onChange={(e) => setPolicy({ ...policy, net_work_hours: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Permitted Variation (hrs)</label>
                <input
                  type="number"
                  step="0.5"
                  disabled={!isAdmin}
                  value={policy.permitted_variation_hours}
                  onChange={(e) => setPolicy({ ...policy, permitted_variation_hours: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Advance Notice (days)</label>
                <input
                  type="number"
                  min="0"
                  disabled={!isAdmin}
                  value={policy.advance_notice_days}
                  onChange={(e) => setPolicy({ ...policy, advance_notice_days: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Joining Cutoff Day</label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={policy.joining_cutoff_day}
                  onChange={(e) => setPolicy({ ...policy, joining_cutoff_day: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            </div>
          )}
        </form>

        {/* Leave Types */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
            <span className="font-medium text-sm">
              Organization Leave Types ({leaveTypes.length})
            </span>
            {isAdmin && (
              <button
                type="button"
                onClick={openAddLeaveModal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Leave Type
              </button>
            )}
          </div>

          {leaveTypes.length === 0 ? (
            <div className="p-5 text-sm text-muted-foreground">No leave types configured yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-border text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">Leave Type</th>
                    <th className="px-5 py-3">Allowance</th>
                    <th className="px-5 py-3">Year-End</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[...leaveTypes]
                    .sort((a, b) => (LEAVE_ORDER[a.code] ?? 99) - (LEAVE_ORDER[b.code] ?? 99))
                    .map((lt) => {
                    const allowance =
                      lt.is_unlimited
                        ? 'Unlimited (No cap)'
                        : lt.category === 'unpaid' || lt.code === 'LOP'
                          ? 'As needed (Unpaid)'
                          : lt.accrual_cadence === 'quarterly'
                            ? `${lt.annual_quota} days/year (Quarterly)`
                            : Number(lt.monthly_accrual) > 0
                              ? `${lt.annual_quota} days/year (${lt.monthly_accrual}/month)`
                              : `${lt.annual_quota} days/year (Upfront)`;

                    const yearEnd =
                      lt.code === 'LOP' || lt.code === 'MATERNITY' || lt.code === 'PATERNITY'
                        ? '—'
                        : Number(lt.max_carry_forward) > 0
                          ? `Carry forward up to ${lt.max_carry_forward} days`
                          : 'Resets Dec 31';

                    return (
                      <tr key={lt.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3.5 font-medium">
                          {lt.name}{' '}
                          <span className="text-xs text-muted-foreground font-normal">
                            ({lt.code})
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-700">{allowance}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">{yearEnd}</td>
                        <td className="px-5 py-3.5 text-right">
                          {isAdmin ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleToggleLeaveActive(lt)}
                                className={`px-3 py-1 rounded-md text-xs font-medium border cursor-pointer ${
                                  lt.is_active
                                    ? 'border-emerald-500/30 text-emerald-700 bg-emerald-50'
                                    : 'border-border text-muted-foreground bg-muted'
                                }`}
                              >
                                {lt.is_active ? 'Active' : 'Disabled'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditLeaveModal(lt)}
                                className="p-1.5 rounded-md border border-border text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                                title={`Edit ${lt.name}`}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingLeave(lt)}
                                className="p-1.5 rounded-md border border-border text-red-600 hover:bg-red-50 cursor-pointer"
                                title={`Delete ${lt.name}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {lt.is_active ? 'Active' : 'Disabled'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Biometric Devices */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center gap-2 font-medium text-sm">
            <Cpu className="w-4 h-4 text-primary" />
            Biometric Devices (Team Office Bio Park B100)
          </div>
          <p className="text-xs text-muted-foreground">
            Webhook endpoint: <code>POST /api/webhooks/biometric</code>
          </p>

          {isAdmin && (
            <form onSubmit={handleAddDevice} className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[180px]">
                <label className="block text-xs font-medium mb-1">Device Name</label>
                <input
                  type="text"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  required
                />
              </div>
              <div className="flex-1 min-w-[180px]">
                <label className="block text-xs font-medium mb-1">Device Serial Number</label>
                <input
                  type="text"
                  value={deviceSerial}
                  onChange={(e) => setDeviceSerial(e.target.value)}
                  placeholder="e.g. B100-SN-12345"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Register Device
              </button>
            </form>
          )}

          {devices.length > 0 && (
            <div className="divide-y divide-border border-t border-border pt-2">
              {devices.map((d) => (
                <div key={d.id} className="py-2.5 text-xs flex flex-wrap justify-between gap-2">
                  <div>
                    <div className="font-medium text-sm">{d.device_name}</div>
                    <div className="text-muted-foreground">
                      Serial: <code>{d.device_serial}</code> · Model: {d.model}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-muted-foreground">
                      Webhook Secret: <code>{d.webhook_secret}</code>
                    </div>
                    <div className="text-muted-foreground">
                      Last Sync: {d.last_sync_at ? new Date(d.last_sync_at).toLocaleString() : 'Never'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Leave Type Popup Modal */}
      {showAddLeave && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-semibold">
                {editingLeaveId ? 'Edit Leave / WFH Type' : 'Add Leave Type'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddLeave(false)}
                className="p-1 rounded-lg text-muted-foreground hover:bg-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddLeaveType} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium mb-1">Leave / WFH Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Bereavement Leave or Hybrid WFH"
                  value={newLt.name}
                  onChange={(e) => setNewLt({ ...newLt, name: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Short Code</label>
                  <input
                    type="text"
                    placeholder="e.g. BL"
                    value={newLt.code}
                    onChange={(e) => setNewLt({ ...newLt, code: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select
                    value={newLt.category}
                    onChange={(e) =>
                      setNewLt({
                        ...newLt,
                        category: e.target.value as 'leave' | 'wfh' | 'unpaid',
                        is_paid: e.target.value !== 'unpaid',
                      })
                    }
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-sm"
                  >
                    <option value="leave">Leave</option>
                    <option value="wfh">WFH / Remote</option>
                    <option value="unpaid">Unpaid (LOP)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Accrual</label>
                  <select
                    value={newLt.accrual_cadence}
                    disabled={newLt.is_unlimited || newLt.category === 'unpaid'}
                    onChange={(e) =>
                      setNewLt({
                        ...newLt,
                        accrual_cadence: e.target.value as
                          | 'monthly'
                          | 'quarterly'
                          | 'annual_upfront'
                          | 'none',
                      })
                    }
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-sm disabled:opacity-50"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="annual_upfront">Annual Upfront</option>
                    <option value="none">None / Fixed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Days / Year</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    disabled={newLt.is_unlimited || newLt.category === 'unpaid'}
                    value={newLt.annual_quota}
                    onChange={(e) => setNewLt({ ...newLt, annual_quota: Number(e.target.value) })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Monthly Credit</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    disabled={
                      newLt.is_unlimited ||
                      newLt.category === 'unpaid' ||
                      newLt.accrual_cadence !== 'monthly'
                    }
                    value={newLt.monthly_accrual}
                    onChange={(e) =>
                      setNewLt({ ...newLt, monthly_accrual: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Max Carry Fwd</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    disabled={newLt.is_unlimited || newLt.category === 'unpaid'}
                    value={newLt.max_carry_forward}
                    onChange={(e) =>
                      setNewLt({ ...newLt, max_carry_forward: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs pt-1">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newLt.is_unlimited}
                    onChange={(e) => setNewLt({ ...newLt, is_unlimited: e.target.checked })}
                  />
                  Unlimited (No balance cap)
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newLt.allow_half_day}
                    onChange={(e) => setNewLt({ ...newLt, allow_half_day: e.target.checked })}
                  />
                  Allow Half-Day
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newLt.allow_advance_credit}
                    onChange={(e) =>
                      setNewLt({ ...newLt, allow_advance_credit: e.target.checked })
                    }
                  />
                  Allow Advance Credit
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowAddLeave(false)}
                  className="px-4 py-2 rounded-lg border border-border text-xs font-medium hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
                >
                  Save Leave Type
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Leave Type Confirmation Modal */}
      {deletingLeave && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-semibold">Delete {deletingLeave.name}?</h3>
            <p className="text-sm text-muted-foreground">
              Are you sure you want to remove <strong>{deletingLeave.name} ({deletingLeave.code})</strong> from {currentOrg?.name}? Employees will no longer see it when applying for leave.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingLeave(null)}
                className="px-4 py-2 rounded-lg border border-border text-xs font-medium hover:bg-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteLeaveType}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </HrmShell>
  );
}
