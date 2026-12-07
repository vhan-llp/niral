'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Cpu, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { HrmShell, HrmAccessRestricted } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { createClient } from '../../../lib/supabase/client';
import { toast } from '../../../lib/stores/toast-store';
import { canAccessHrmManagement } from '../../../lib/permissions';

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

export default function HrmAttendancePage() {
  const { currentOrg, currentRole, currentStatus } = useWorkspace();
  const canView = canAccessHrmManagement(currentRole, currentStatus, true);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [memberNames, setMemberNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const loadAttendance = useCallback(async () => {
    if (!currentOrg?.id || !canView) return;
    setLoading(true);
    try {
      const supabase = createClient();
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

      const userIds = Array.from(new Set((memRows ?? []).map((m: any) => m.user_id).filter(Boolean)));
      const { data: userProfiles } = userIds.length
        ? await supabase.from('profiles').select('id, full_name, email').in('id', userIds)
        : { data: [] };
      const uMap = new Map<string, any>();
      (userProfiles ?? []).forEach((u: any) => uMap.set(u.id, u));

      const map: Record<string, string> = {};
      (memRows ?? []).forEach((m: any) => {
        const u = uMap.get(m.user_id);
        map[m.id] = u?.full_name || u?.email || 'Employee';
      });
      setMemberNames(map);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load attendance logs');
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id, selectedDate]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  // Group punches by biometric_user_id for daily summary
  const grouped = Object.values(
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

  function evaluateDay(punches: AttendanceLog[]) {
    if (punches.length < 2) {
      return {
        firstIn: new Date(punches[0].punch_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        lastOut: '—',
        netHours: 0,
        status: 'Incomplete Punches',
        tone: 'text-amber-600 bg-amber-500/10',
      };
    }
    const first = new Date(punches[0].punch_time);
    const last = new Date(punches[punches.length - 1].punch_time);
    const grossHours = (last.getTime() - first.getTime()) / (1000 * 60 * 60);
    const netHours = Math.max(0, grossHours > 4 ? grossHours - 1 : grossHours);

    let status = 'Present';
    let tone = 'text-emerald-600 bg-emerald-500/10';
    if (netHours < 4) {
      status = 'Full-Day Shortfall (1.0d)';
      tone = 'text-red-600 bg-red-500/10';
    } else if (netHours < 7) {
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
      {!canView ? (
        <HrmAccessRestricted description="Attendance logs are only accessible to Owners, Admins, HR, and Managers." />
      ) : (
      <div className="p-6 max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Biometric Attendance</h1>
            <p className="text-sm text-muted-foreground">
              Team Office Bio Park B100 punch logs & daily working-hour evaluation
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={loadAttendance}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card text-sm hover:bg-muted"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
          </div>
        </div>

        {/* Connected Devices */}
        <div className="rounded-xl border border-border bg-card p-4">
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
              No biometric devices registered yet. Add your Bio Park B100 in Policy Settings.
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
                    · Last sync: {d.last_sync_at ? new Date(d.last_sync_at).toLocaleString() : 'Never'}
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
            <div className="p-6 text-sm text-muted-foreground">Loading attendance...</div>
          ) : grouped.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              No biometric punches recorded for {selectedDate}.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {grouped.map((g) => {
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
      </div>
      )}
    </HrmShell>
  );
}
