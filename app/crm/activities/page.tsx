'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '../../../components/layout/app-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { CRMService } from '../../../lib/services/crm-service';
import { Activity } from '../../../lib/types/crm';
import { toast } from '../../../lib/stores/toast-store';
import { PageHeader } from '../../../components/ui/page-header';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { SlideOverDrawer } from '../../../components/ui/drawer';
import { ListSkeleton } from '../../../components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select';
import {
  Activity as ActivityIcon,
  CalendarClock,
  FileText,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';

type ActivityTypeFilter = 'all' | Activity['type'];

const TYPE_META: Record<
  Activity['type'],
  { label: string; icon: React.ComponentType<{ className?: string }>; badge: string }
> = {
  call: { label: 'Call', icon: Phone, badge: 'bg-[#1246A8]/10 text-[#1246A8]' },
  email: { label: 'Email', icon: Mail, badge: 'bg-[#D97706]/10 text-[#D97706]' },
  meeting: { label: 'Meeting', icon: Users, badge: 'bg-[#0D9488]/10 text-[#0D9488]' },
  follow_up: { label: 'Follow-up', icon: CalendarClock, badge: 'bg-[#0A0D14]/10 text-[#0A0D14]' },
  note: { label: 'Note', icon: FileText, badge: 'bg-[#F4F5F7] text-[#646B7A]' },
};

export default function ActivitiesPage() {
  const {
    currentOrg,
    currentUser,
    effectiveOrgIds,
    isSuperAdmin,
    isMultiOrgActive,
    memberships,
    isLoading: isWorkspaceLoading,
  } = useWorkspace();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<ActivityTypeFilter>('all');
  const [search, setSearch] = useState('');

  // Quick-log drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formType, setFormType] = useState<Activity['type']>('note');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');

  const orgIdsKey = effectiveOrgIds.join(',');

  const loadActivities = useCallback(async () => {
    if (isWorkspaceLoading || effectiveOrgIds.length === 0) return;
    setLoading(true);
    try {
      const list = await CRMService.getActivities(effectiveOrgIds);
      setActivities(list);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load activities';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [isWorkspaceLoading, orgIdsKey]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((act) => {
      if (typeFilter !== 'all' && act.type !== typeFilter) return false;
      if (!q) return true;
      return (
        act.title.toLowerCase().includes(q) ||
        (act.description || '').toLowerCase().includes(q) ||
        (act.performer?.full_name || '').toLowerCase().includes(q)
      );
    });
  }, [activities, typeFilter, search]);

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg?.id || !currentUser?.id) return;
    if (!formTitle.trim()) {
      toast.error('Please enter an activity title.');
      return;
    }
    setSaving(true);
    try {
      await CRMService.createActivity(
        currentOrg.id,
        {
          type: formType,
          title: formTitle.trim(),
          description: formDescription.trim() || null,
        },
        currentUser.id
      );
      toast.success('Activity logged');
      setDrawerOpen(false);
      setFormTitle('');
      setFormDescription('');
      setFormType('note');
      await loadActivities();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to log activity';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader
          title="Activity Timeline"
          description="Chronological log of customer calls, emails, meetings, and team notes"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={loadActivities}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </Button>
              <Button size="sm" onClick={() => setDrawerOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                <span>Log Activity</span>
              </Button>
            </div>
          }
        />

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[#E6E8EC] bg-white p-3.5">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'call', label: 'Calls' },
                { id: 'email', label: 'Emails' },
                { id: 'meeting', label: 'Meetings' },
                { id: 'follow_up', label: 'Follow-ups' },
                { id: 'note', label: 'Notes' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setTypeFilter(pill.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  typeFilter === pill.id
                    ? 'bg-[#0A0D14] text-white'
                    : 'bg-[#F4F5F7] text-[#646B7A] hover:text-[#0A0D14]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="relative flex items-center sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#9AA2B1] absolute left-3 pointer-events-none" />
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activities..."
              className="h-8 pl-8"
            />
          </div>
        </div>

        {/* Timeline List */}
        <div className="rounded-lg border border-[#E6E8EC] bg-white overflow-hidden">
          <div className="px-5 py-3 border-b border-[#E6E8EC] flex items-center justify-between text-xs font-semibold text-[#0A0D14]">
            <div className="flex items-center gap-2">
              <ActivityIcon className="w-4 h-4 text-[#0A0D14]" />
              <span>Activities ({filtered.length})</span>
            </div>
          </div>

          {loading ? (
            <ListSkeleton rows={5} />
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#646B7A]">
              No activities match your current filter. Click <strong>Log Activity</strong> to record one.
            </div>
          ) : (
            <div className="divide-y divide-[#E6E8EC]">
              {filtered.map((act) => {
                const meta = TYPE_META[act.type] || TYPE_META.note;
                const Icon = meta.icon;
                return (
                  <div
                    key={act.id}
                    className="px-5 py-4 flex items-start justify-between gap-4 hover:bg-[#FAFAFA] transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#F4F5F7] border border-[#E6E8EC] flex items-center justify-center shrink-0 mt-0.5 text-[#0A0D14]">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#0A0D14]">{act.title}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${meta.badge}`}>
                            {meta.label}
                          </span>
                          {(isSuperAdmin || isMultiOrgActive || effectiveOrgIds.length > 1) && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#F0F4FE] text-[#3659C9] border border-[#C7D6F5]">
                              {(act as any).organization?.name ||
                                memberships.find((m) => m.organization.id === act.organization_id)?.organization.name ||
                                'Organization'}
                            </span>
                          )}
                        </div>
                        {act.description && (
                          <p className="text-xs text-[#646B7A] mt-1 leading-relaxed">
                            {act.description}
                          </p>
                        )}
                        <p className="text-[11px] text-[#9AA2B1] mt-1.5">
                          Logged by {act.performer?.full_name || act.performer?.email || 'Team member'} ·{' '}
                          {new Date(act.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <SlideOverDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title="Log Activity"
          subtitle="Record a call, email, meeting, or note in your workspace timeline"
        >
          <form onSubmit={handleLogActivity} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#0A0D14] mb-1">Type</label>
              <Select
                value={formType}
                onValueChange={(val) => setFormType(val as Activity['type'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="note">Note</SelectItem>
                  <SelectItem value="call">Call</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="meeting">Meeting</SelectItem>
                  <SelectItem value="follow_up">Follow-up</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0A0D14] mb-1">Title *</label>
              <Input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g. Discovery call with procurement team"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0A0D14] mb-1">Details</label>
              <Textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={4}
                placeholder="Key takeaways, next steps, or blockers..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E8EC]">
              <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Activity'}
              </Button>
            </div>
          </form>
        </SlideOverDrawer>
      </div>
    </AppShell>
  );
}
