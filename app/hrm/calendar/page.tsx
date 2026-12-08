'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { HrmShell } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { createClient } from '../../../lib/supabase/client';
import { HRMService } from '../../../lib/services/hrm-service';
import { canAccessHrmManagement } from '../../../lib/permissions';
import { toast } from '../../../lib/stores/toast-store';
import { PageHeader } from '../../../components/ui/page-header';
import { Button } from '../../../components/ui/button';
import { Skeleton } from '../../../components/ui/skeleton';

type FilterType = 'all' | 'leave' | 'wfh' | 'holidays';

interface CalendarLeaveRow {
  id: string;
  organization_member_id: string;
  start_date: string;
  end_date: string;
  status: string;
  is_half_day: boolean;
  leave_type?: { code: string; name: string; category?: string } | null;
}

interface CalendarHoliday {
  id: string;
  holiday_date: string;
  name: string;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function HrmCalendarPage() {
  const { currentOrg, currentRole, currentStatus } = useWorkspace();
  const canManage = canAccessHrmManagement(currentRole, currentStatus, true);

  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [filter, setFilter] = useState<FilterType>('all');
  const [leaves, setLeaves] = useState<CalendarLeaveRow[]>([]);
  const [holidays, setHolidays] = useState<CalendarHoliday[]>([]);
  const [workDays, setWorkDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [memberNames, setMemberNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const year = monthCursor.getFullYear();
  const month = monthCursor.getMonth();

  const monthStartStr = useMemo(
    () => `${year}-${String(month + 1).padStart(2, '0')}-01`,
    [year, month]
  );
  const monthEndStr = useMemo(() => {
    const last = new Date(year, month + 1, 0).getDate();
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
  }, [year, month]);

  const loadCalendar = useCallback(async () => {
    if (!currentOrg?.id) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const statuses = canManage ? ['approved', 'pending'] : ['approved'];

      const [{ data: leaveRows, error: lErr }, { data: holidayRows, error: hErr }, { data: memRows }, policy] =
        await Promise.all([
          supabase
            .from('hrm_leave_requests')
            .select(
              'id, organization_member_id, start_date, end_date, status, is_half_day, leave_type:hrm_leave_types(code, name, category)'
            )
            .eq('organization_id', currentOrg.id)
            .in('status', statuses)
            .lte('start_date', monthEndStr)
            .gte('end_date', monthStartStr),
          supabase
            .from('hrm_holidays')
            .select('id, holiday_date, name')
            .eq('organization_id', currentOrg.id)
            .gte('holiday_date', monthStartStr)
            .lte('holiday_date', monthEndStr),
          supabase
            .from('organization_members')
            .select('id, user_id')
            .eq('organization_id', currentOrg.id)
            .eq('status', 'approved'),
          HRMService.getWorkPolicy(currentOrg.id),
        ]);

      if (lErr) throw lErr;
      if (hErr) throw hErr;
      if (policy?.work_days?.length) {
        setWorkDays(policy.work_days);
      } else {
        setWorkDays([1, 2, 3, 4, 5]);
      }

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

      const names: Record<string, string> = {};
      (memRows ?? []).forEach((m: { id: string; user_id: string }) => {
        const u = uMap.get(m.user_id);
        names[m.id] = u?.full_name || u?.email || 'Member';
      });

      setMemberNames(names);
      setLeaves((leaveRows ?? []) as unknown as CalendarLeaveRow[]);
      setHolidays((holidayRows ?? []) as CalendarHoliday[]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load team calendar';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id, canManage, monthStartStr, monthEndStr]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  // Build Monday-first calendar grid cells
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Convert JS getDay() (0=Sun..6=Sat) to Mon=0..Sun=6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    const cells: { dateStr: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateStr: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        dayNum: d,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateStr: null, dayNum: null });
    }
    return cells;
  }, [year, month]);

  const nowLocal = new Date();
  const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(
    nowLocal.getDate()
  ).padStart(2, '0')}`;
  const workDaysSet = useMemo(() => new Set(workDays), [workDays]);
  const monthLabel = monthCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <HrmShell>
      <div className="space-y-5">
        <PageHeader
          title="Team Calendar"
          description="Approved leave, remote work coverage, and organization holidays"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {canManage && (
                <Link
                  href="/hrm/team-requests"
                  className="px-3 py-1.5 rounded-md border border-[#E6E8EC] bg-white text-xs font-medium text-[#0A0D14] hover:bg-[#F4F5F7] transition-colors"
                >
                  Review Queue
                </Link>
              )}
              <Button variant="outline" size="sm" onClick={loadCalendar}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </Button>
            </div>
          }
        />

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E6E8EC] bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMonthCursor(new Date(year, month - 1, 1))}
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="min-w-[140px] text-center text-sm font-semibold text-[#0A0D14]">
              {monthLabel}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMonthCursor(new Date(year, month + 1, 1))}
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const now = new Date();
                setMonthCursor(new Date(now.getFullYear(), now.getMonth(), 1));
              }}
            >
              Today
            </Button>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'leave', label: 'Leaves' },
                { id: 'wfh', label: 'WFH' },
                { id: 'holidays', label: 'Holidays' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  filter === pill.id
                    ? 'bg-[#0A0D14] text-white'
                    : 'bg-[#F4F5F7] text-[#646B7A] hover:text-[#0A0D14]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#646B7A] px-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488]" />
            Approved Leave
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1246A8]" />
            Work From Home
          </span>
          {canManage && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
              Pending Approval
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0A0D14]" />
            Holiday
          </span>
        </div>

        {/* Monthly Grid */}
        <div className="rounded-lg border border-[#E6E8EC] bg-white overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[#E6E8EC] bg-[#FAFAFA]">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#646B7A] border-r last:border-r-0 border-[#E6E8EC]"
              >
                {day}
              </div>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-7 divide-x divide-y divide-[#E6E8EC]">
              {Array.from({ length: 35 }).map((_, i) => (
                <div key={i} className="min-h-[104px] p-2 space-y-2">
                  <Skeleton className="h-3.5 w-5" />
                  {i % 3 === 0 && <Skeleton className="h-4 w-full" />}
                  {i % 5 === 0 && <Skeleton className="h-4 w-3/4" />}
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-7 divide-x divide-y divide-[#E6E8EC]">
              {calendarDays.map((cell, idx) => {
                if (!cell.dateStr || !cell.dayNum) {
                  return <div key={`empty-${idx}`} className="min-h-[104px] bg-[#FAFAFA]/60" />;
                }

                const dayDate = new Date(cell.dateStr + 'T00:00:00');
                const jsDay = dayDate.getDay();
                const isoDay = jsDay === 0 ? 7 : jsDay;
                const isWorkingDay = workDaysSet.has(isoDay);

                const dayHolidays =
                  filter === 'all' || filter === 'holidays'
                    ? holidays.filter((h) => h.holiday_date === cell.dateStr)
                    : [];

                const dayLeaves =
                  filter === 'holidays' || !isWorkingDay
                    ? []
                    : leaves.filter((l) => {
                        if (cell.dateStr! < l.start_date || cell.dateStr! > l.end_date) return false;
                        const isWfh =
                          l.leave_type?.category === 'wfh' || l.leave_type?.code === 'WFH';
                        if (filter === 'wfh') return isWfh;
                        if (filter === 'leave') return !isWfh;
                        return true;
                      });

                const isToday = cell.dateStr === todayStr;

                return (
                  <div
                    key={cell.dateStr}
                    className={`min-h-[104px] p-2 flex flex-col gap-1.5 ${
                      !isWorkingDay
                        ? 'bg-[#FAFAFA] text-[#9AA2B1]'
                        : isToday
                        ? 'bg-[#F4F5F7]/70'
                        : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          isToday
                            ? 'px-1.5 py-0.5 rounded bg-[#0A0D14] text-white'
                            : !isWorkingDay
                            ? 'text-[#9AA2B1]'
                            : 'text-[#0A0D14]'
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      {!isWorkingDay && (
                        <span className="text-[9px] uppercase tracking-wider text-[#9AA2B1]">Off</span>
                      )}
                    </div>

                    <div className="space-y-1 overflow-y-auto max-h-[82px]">
                      {dayHolidays.map((h) => (
                        <div
                          key={h.id}
                          className="px-1.5 py-0.5 rounded bg-[#0A0D14] text-white text-[10px] font-medium truncate"
                          title={h.name}
                        >
                          {h.name}
                        </div>
                      ))}

                      {dayLeaves.map((l) => {
                        const isWfh =
                          l.leave_type?.category === 'wfh' || l.leave_type?.code === 'WFH';
                        const isPending = l.status === 'pending';
                        const pillStyle = isPending
                          ? 'bg-[#D97706]/10 text-[#D97706] border border-[#D97706]/25'
                          : isWfh
                          ? 'bg-[#1246A8]/10 text-[#1246A8] border border-[#1246A8]/20'
                          : 'bg-[#0D9488]/10 text-[#0D9488] border border-[#0D9488]/20';
                        const name = memberNames[l.organization_member_id] || 'Member';
                        const label = `${name.split(' ')[0]} · ${l.leave_type?.code || 'Leave'}${
                          l.is_half_day ? ' (½)' : ''
                        }`;

                        return (
                          <div
                            key={l.id}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium truncate ${pillStyle}`}
                            title={`${name} — ${l.leave_type?.name || 'Leave'} (${l.status})`}
                          >
                            {label}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </HrmShell>
  );
}
