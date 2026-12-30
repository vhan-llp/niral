'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import { HrmShell } from '../../../components/layout/hrm-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { createClient } from '../../../lib/supabase/client';
import { toast } from '../../../lib/stores/toast-store';
import { isOrgAdmin } from '../../../lib/permissions';
import { PageHeader } from '../../../components/ui/page-header';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { StatusBadge } from '../../../components/ui/status-badge';
import { EmptyState } from '../../../components/ui/empty-state';
import { ListSkeleton } from '../../../components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select';

interface HolidayRow {
  id: string;
  year: number;
  holiday_date: string;
  name: string;
  is_optional: boolean;
}

export default function HrmHolidaysPage() {
  const { currentOrg, currentRole, currentStatus, currentUser } = useWorkspace();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [hasAutoSwitchedYear, setHasAutoSwitchedYear] = useState(false);
  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [isOptional, setIsOptional] = useState(false);

  const isAdmin = isOrgAdmin(currentRole, currentStatus, currentUser);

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
      if ((data ?? []).length === 0 && !hasAutoSwitchedYear) {
        const nextYear = year + 1;
        const { data: nextData } = await supabase
          .from('hrm_holidays')
          .select('id')
          .eq('organization_id', currentOrg.id)
          .eq('year', nextYear)
          .limit(1);
        setHasAutoSwitchedYear(true);
        if ((nextData ?? []).length > 0) {
          setYear(nextYear);
          return;
        }
      }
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
    if (!isAdmin || !currentOrg?.id || !name || !date) return;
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
    if (!isAdmin) return;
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
      <div className="space-y-6">
        <PageHeader
          title="Public Holidays"
          description={`${holidays.length} holiday(s) configured for ${year}`}
          actions={
            <div className="w-28">
              <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[year - 1, year, year + 1].map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        />

        {isAdmin && (
          <form
            onSubmit={handleAdd}
            className="rounded-lg border border-[#E7EAF0] bg-white p-4 flex flex-wrap items-end gap-3"
          >
            <div className="flex-1 min-w-[180px]">
              <label className="block text-xs font-medium text-[#171B26] mb-1">Holiday Name</label>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Republic Day"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171B26] mb-1">Date</label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171B26] pb-2">
              <input
                type="checkbox"
                checked={isOptional}
                onChange={(e) => setIsOptional(e.target.checked)}
              />
              Optional
            </label>
            <Button type="submit">
              <Plus className="w-3.5 h-3.5" />
              <span>Add Holiday</span>
            </Button>
          </form>
        )}

        <div className="rounded-lg border border-[#E7EAF0] bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E7EAF0] flex items-center gap-2 font-semibold text-[#171B26] text-sm">
            <CalendarDays className="w-4 h-4 text-[#3659C9]" />
            Holiday Calendar ({year})
          </div>
          {loading ? (
            <ListSkeleton rows={4} />
          ) : holidays.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={`No holidays for ${year}`}
              description="Add public or optional holidays above to exclude them from leave day counts."
            />
          ) : (
            <div className="divide-y divide-[#E7EAF0]">
              {holidays.map((h) => (
                <div
                  key={h.id}
                  className="px-5 py-3 flex items-center justify-between text-sm hover:bg-[#FAFBFD] transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[#171B26]">{h.name}</span>
                      {h.is_optional && <StatusBadge variant="neutral">Optional</StatusBadge>}
                    </div>
                    <div className="text-xs text-[#697386] mt-0.5">{h.holiday_date}</div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(h.id)}
                      className="p-1.5 rounded-md text-[#697386] hover:text-[#B91C1C] hover:bg-red-50 transition-colors"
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
