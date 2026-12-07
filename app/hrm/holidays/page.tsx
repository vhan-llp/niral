'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import { HrmShell } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { createClient } from '../../../lib/supabase/client';
import { toast } from '../../../lib/stores/toast-store';
import { hasPermission } from '../../../lib/permissions';

interface HolidayRow {
  id: string;
  year: number;
  holiday_date: string;
  name: string;
  is_optional: boolean;
}

export default function HrmHolidaysPage() {
  const { currentOrg, currentRole, currentStatus } = useWorkspace();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [isOptional, setIsOptional] = useState(false);

  const isAdmin = hasPermission(currentRole, currentStatus, 'members:manage_roles');

  const loadHolidays = useCallback(async () => {
    if (!currentOrg?.id) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('hrm_holidays')
        .select('*')
        .eq('organization_id', currentOrg.id)
        .eq('year', year)
        .order('holiday_date', { ascending: true });
      if (error) throw error;
      setHolidays(data ?? []);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load holidays');
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id, year]);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!currentOrg?.id || !name || !date) return;
    try {
      const supabase = createClient();
      const holidayYear = new Date(date).getFullYear();
      const { error } = await supabase.from('hrm_holidays').insert({
        organization_id: currentOrg.id,
        year: holidayYear,
        holiday_date: date,
        name,
        is_optional: isOptional,
      });
      if (error) throw error;
      toast.success('Holiday added');
      setName('');
      setDate('');
      setIsOptional(false);
      setYear(holidayYear);
      loadHolidays();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add holiday');
    }
  }

  async function handleDelete(id: string) {
    try {
      const supabase = createClient();
      const { error } = await supabase.from('hrm_holidays').delete().eq('id', id);
      if (error) throw error;
      toast.success('Holiday removed');
      loadHolidays();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete holiday');
    }
  }

  return (
    <HrmShell>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Public Holidays</h1>
            <p className="text-sm text-muted-foreground">
              {holidays.length} holiday(s) configured for {year}
            </p>
          </div>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
          >
            {[year - 1, year, year + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleAdd}
            className="rounded-xl border border-border bg-card p-4 flex flex-wrap items-end gap-3"
          >
            <div className="flex-1 min-w-[180px]">
              <label className="block text-xs font-medium mb-1">Holiday Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Republic Day"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm pb-2">
              <input
                type="checkbox"
                checked={isOptional}
                onChange={(e) => setIsOptional(e.target.checked)}
              />
              Optional
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Holiday
            </button>
          </form>
        )}

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border flex items-center gap-2 font-medium text-sm">
            <CalendarDays className="w-4 h-4 text-primary" />
            Holiday Calendar ({year})
          </div>
          {loading ? (
            <div className="p-6 text-sm text-muted-foreground">Loading holidays...</div>
          ) : holidays.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              No holidays configured for {year}.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {holidays.map((h) => (
                <div
                  key={h.id}
                  className="px-5 py-3 flex items-center justify-between text-sm"
                >
                  <div>
                    <span className="font-medium">{h.name}</span>
                    {h.is_optional && (
                      <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                        Optional
                      </span>
                    )}
                    <div className="text-xs text-muted-foreground">{h.holiday_date}</div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(h.id)}
                      className="p-1.5 rounded-md text-muted-foreground hover:text-red-600 hover:bg-muted"
                      title="Delete holiday"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
