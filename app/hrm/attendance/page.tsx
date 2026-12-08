'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Cpu, RefreshCw, AlertTriangle, CheckCircle2, CalendarDays } from 'lucide-react';
import { HrmShell } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { createClient } from '../../../lib/supabase/client';
import { HRMService } from '../../../lib/services/hrm-service';
import { HrmWorkPolicy } from '../../../lib/types/hrm';
import { toast } from '../../../lib/stores/toast-store';
import { canAccessHrmManagement } from '../../../lib/permissions';
import { PageHeader } from '../../../components/ui/page-header';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { ListSkeleton } from '../../../components/ui/skeleton';

interface AttendanceLog {
  id: string;
  biometric_user_id: string;
  organization_member_id: string | null;
  punch_time: string;
  work_date: string;
  punch_type: string;
}

interface DeviceRow {
  id: string;
  device_name: string;
  device_serial: string;
  model: string;
  is_active: boolean;
  last_sync_at: string | null;
}

function getLocalTodayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function HrmAttendancePage() {
  const { currentOrg, currentUser, currentRole, currentStatus } = useWorkspace();
  const canManage = canAccessHrmManagement(currentRole, currentStatus, true);

  const [viewMode, setViewMode] = useState<'team' | 'mine'>(canManage ? 'team' : 'mine');
  const [selectedDate, setSelectedDate] = useState(getLocalTodayIso);
  const [selectedMonth, setSelectedMonth] = useState(() => getLocalTodayIso().slice(0, 7));

  const [workPolicy, setWorkPolicy] = useState<HrmWorkPolicy | null>(null);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [myLogs, setMyLogs] = useState<AttendanceLog[]>([]);
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [memberNames, setMemberNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setViewMode(canManage ? 'team' : 'mine');
  }, [canManage]);

  const loadAttendance = useCallback(async () => {
    if (!currentOrg?.id || !currentUser?.id) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const [myMemberId, policy] = await Promise.all([
        HRMService.getCurrentMemberId(currentOrg.id, currentUser.id),
        HRMService.getWorkPolicy(currentOrg.id),
      ]);
      setWorkPolicy(policy);

      // Compute month bounds YYYY-MM-01 .. YYYY-MM-31
      const [yearStr, monthStr] = selectedMonth.split('-');
      const monthStart = `${selectedMonth}-01`;
      const lastDay = new Date(Number(yearStr), Number(monthStr), 0).getDate();
      const monthEnd = `${selectedMonth}-${String(lastDay).padStart(2, '0')}`;

      if (canManage && viewMode === 'team') {
        const [{ data: logRows, error: logErr }, { data: devRows }, { data: memRows }] =
          await Promise.all([
            supabase
              .from('hrm_attendance_logs')
              .select('*')
              .eq('organization_id', currentOrg.id)
              .eq('work_date', selectedDate)
              .order('punch_time', { ascending: true }),
            supabase
              .from('hrm_biometric_devices')
              .select('id, device_name, device_serial, model, is_active, last_sync_at')
              .eq('organization_id', currentOrg.id),
            supabase
              .from('organization_members')
              .select('id, user_id')
              .eq('organization_id', currentOrg.id),
          ]);

        if (logErr) throw logErr;
        setLogs(logRows ?? []);
        setDevices(devRows ?? []);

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

        const map: Record<string, string> = {};
        (memRows ?? []).forEach((m: { id: string; user_id: string }) => {
          const u = uMap.get(m.user_id);
          map[m.id] = u?.full_name || u?.email || 'Employee';
        });
        setMemberNames(map);
      } else {
        if (!myMemberId) {
          setMyLogs([]);
        } else {
          const { data: myRows, error: myErr } = await supabase
            .from('hrm_attendance_logs')
            .select('*')
            .eq('organization_id', currentOrg.id)
            .eq('organization_member_id', myMemberId)
            .gte('work_date', monthStart)
            .lte('work_date', monthEnd)
            .order('work_date', { ascending: false })
            .order('punch_time', { ascending: true });

          if (myErr) throw myErr;
          setMyLogs(myRows ?? []);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load attendance logs';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id, currentUser?.id, selectedDate, selectedMonth, canManage, viewMode]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  // Group punches by biometric_user_id for team daily summary
  const groupedTeam = Object.values(
    logs.reduce<Record<string, { bioId: string; memberId: string | null; punches: AttendanceLog[] }>>(
      (acc, log) => {
        const key = log.biometric_user_id;
        if (!acc[key]) {
          acc[key] = { bioId: key, memberId: log.organization_member_id, punches: [] };
        }
        acc[key].punches.push(log);
        return acc;
      },
      {}
    )
  );

  // Group personal punches by work_date for My Attendance
  const groupedMine = Object.values(
    myLogs.reduce<Record<string, { workDate: string; punches: AttendanceLog[] }>>((acc, log) => {
      if (!acc[log.work_date]) {
        acc[log.work_date] = { workDate: log.work_date, punches: [] };
      }
      acc[log.work_date].punches.push(log);
      return acc;
    }, {})
  );

  function evaluateDay(punches: AttendanceLog[]) {
    if (punches.length < 2) {
      return {
        firstIn: new Date(punches[0].punch_time).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        lastOut: '—',
        netHours: 0,
        status: 'Incomplete Punches',
        tone: 'text-amber-600 bg-amber-500/10',
      };
    }
    const first = new Date(punches[0].punch_time);
    const last = new Date(punches[punches.length - 1].punch_time);
    const grossHours = (last.getTime() - first.getTime()) / (1000 * 60 * 60);
    const breakHours = Number(workPolicy?.break_hours ?? 1);
    const fullDayMin = Number(workPolicy?.shortfall_full_day_min_hours ?? 4);
    const halfDayMin = Number(workPolicy?.shortfall_half_day_min_hours ?? 7);
    const netHours = Math.max(0, grossHours > fullDayMin ? grossHours - breakHours : grossHours);

    let status = 'Present';
    let tone = 'text-emerald-600 bg-emerald-500/10';
    if (netHours < fullDayMin) {
      status = 'Full-Day Shortfall (1.0d)';
      tone = 'text-red-600 bg-red-500/10';
    } else if (netHours < halfDayMin) {
      status = 'Half-Day Shortfall (0.5d)';
      tone = 'text-amber-600 bg-amber-500/10';
    }

    return {
      firstIn: first.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      lastOut: last.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      netHours: Number(netHours.toFixed(2)),
      status,
      tone,
    };
  }

  return (
    <HrmShell>
      <div className="space-y-5">
        <PageHeader
          title={viewMode === 'team' && canManage ? 'Team Attendance' : 'My Attendance'}
          description={
            viewMode === 'team' && canManage
              ? 'Daily biometric punch logs and working-hour evaluation across your team'
              : 'Your daily check-in, check-out, and net worked hours'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {canManage && (
                <div className="inline-flex rounded-md border border-[#E6E8EC] bg-[#F4F5F7] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('team')}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                      viewMode === 'team'
                        ? 'bg-white text-[#0A0D14] shadow-xs'
                        : 'text-[#646B7A] hover:text-[#0A0D14]'
                    }`}
                  >
                    Team Daily
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('mine')}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                      viewMode === 'mine'
                        ? 'bg-white text-[#0A0D14] shadow-xs'
                        : 'text-[#646B7A] hover:text-[#0A0D14]'
                    }`}
                  >
                    My Logs
                  </button>
                </div>
              )}

              {viewMode === 'team' && canManage ? (
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-8 w-auto"
                />
              ) : (
                <Input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="h-8 w-auto"
                />
              )}

              <Button variant="outline" size="sm" onClick={loadAttendance}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </Button>
            </div>
          }
        />

        {viewMode === 'team' && canManage ? (
          <>
            {/* Connected Devices */}
            <div className="rounded-lg border border-[#E7EAF0] bg-white p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Cpu className="w-4 h-4 text-primary" />
                  Connected Biometric Devices
                </div>
                <Link href="/hrm/settings" className="text-xs text-primary hover:underline">
                  Manage Devices →
                </Link>
              </div>
              {devices.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No biometric devices registered yet. Add your device in Policy Settings.
                </p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {devices.map((d) => (
                    <div
                      key={d.id}
                      className="px-3 py-2 rounded-lg border border-border bg-muted/30 text-xs flex items-center gap-2"
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          d.is_active ? 'bg-emerald-500' : 'bg-muted-foreground'
                        }`}
                      />
                      <span className="font-medium">{d.device_name}</span>
                      <span className="text-muted-foreground">({d.device_serial})</span>
                      <span className="text-muted-foreground">
                        · Last sync:{' '}
                        {d.last_sync_at ? new Date(d.last_sync_at).toLocaleString() : 'Never'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Daily Summary */}
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-border flex items-center gap-2 font-medium text-sm">
                <Clock className="w-4 h-4 text-primary" />
                Daily Attendance Summary ({selectedDate})
              </div>
              {loading ? (
                <ListSkeleton rows={5} />
              ) : groupedTeam.length === 0 ? (
                <div className="p-6 text-sm text-muted-foreground">
                  No biometric punches recorded for {selectedDate}.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {groupedTeam.map((g) => {
                    const evalRes = evaluateDay(g.punches);
                    const empLabel = g.memberId
                      ? memberNames[g.memberId] || `Bio ID: ${g.bioId}`
                      : `Unmapped Bio ID: ${g.bioId}`;
                    return (
                      <div
                        key={g.bioId}
                        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm"
                      >
                        <div>
                          <div className="font-medium">{empLabel}</div>
                          <div className="text-xs text-muted-foreground">
                            In: {evalRes.firstIn} · Out: {evalRes.lastOut} · Net Work:{' '}
                            {evalRes.netHours}h ({g.punches.length} punches)
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${evalRes.tone}`}
                        >
                          {evalRes.status === 'Present' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          {evalRes.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          /* Self-Scoped My Attendance View */
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-2 font-medium text-sm">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#0D9488]" />
                <span>Monthly Attendance Log ({selectedMonth})</span>
              </div>
              <span className="text-xs text-muted-foreground font-normal tabular-nums">
                {groupedMine.length} {groupedMine.length === 1 ? 'day' : 'days'} recorded
              </span>
            </div>
            {loading ? (
              <ListSkeleton rows={5} />
            ) : groupedMine.length === 0 ? (
              <div className="p-6 text-sm text-muted-foreground">
                No attendance punches recorded for {selectedMonth}.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {groupedMine.map((day) => {
                  const evalRes = evaluateDay(day.punches);
                  const dateLabel = new Date(`${day.workDate}T00:00:00`).toLocaleDateString(
                    undefined,
                    { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }
                  );
                  return (
                    <div
                      key={day.workDate}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm"
                    >
                      <div>
                        <div className="font-medium text-[#0A0D14]">{dateLabel}</div>
                        <div className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                          In: {evalRes.firstIn} · Out: {evalRes.lastOut} · Net Work:{' '}
                          {evalRes.netHours}h ({day.punches.length}{' '}
                          {day.punches.length === 1 ? 'punch' : 'punches'})
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${evalRes.tone}`}
                      >
                        {evalRes.status === 'Present' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        {evalRes.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </HrmShell>
  );
}
