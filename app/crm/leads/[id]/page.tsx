'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Mail,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../../../../components/layout/app-shell';
import { useWorkspace } from '../../../../components/providers/workspace-provider';
import { createClient } from '../../../../lib/supabase/client';
import { CRMService, parseNumericValue } from '../../../../lib/services/crm-service';
import { Activity, Lead, Task } from '../../../../lib/types/crm';
import { hasPermission } from '../../../../lib/permissions';
import { toast } from '../../../../lib/stores/toast-store';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Textarea } from '../../../../components/ui/textarea';
import { StatusBadge } from '../../../../components/ui/status-badge';
import { Tabs, TabsList, TabsTrigger } from '../../../../components/ui/tabs';
import { ConfirmDialog } from '../../../../components/ui/confirm-dialog';
import { ListSkeleton } from '../../../../components/ui/skeleton';

export default function LeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const leadId = params.id as string;
  const { currentRole, currentStatus, currentUser, isSuperAdmin } = useWorkspace();

  const [lead, setLead] = useState<Lead | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const [converting, setConverting] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canUpdate =
    isSuperAdmin || hasPermission(currentRole, currentStatus, 'crm:leads:update', currentUser);
  const canDelete =
    isSuperAdmin || hasPermission(currentRole, currentStatus, 'crm:leads:delete', currentUser);

  const loadLead = useCallback(async () => {
    if (!leadId) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: row, error } = await supabase
        .from('leads')
        .select('*, organization:organizations(id, name, slug, logo_url)')
        .eq('id', leadId)
        .maybeSingle();

      if (error || !row) {
        setLead(null);
        setLoading(false);
        return;
      }

      const l = row as Lead;
      setLead(l);

      const [allTasks, allActivities] = await Promise.all([
        CRMService.getTasks(l.organization_id),
        CRMService.getActivities(l.organization_id),
      ]);
      setTasks(allTasks.filter((t) => t.related_type === 'lead' && t.related_id === l.id));
      setActivities(
        allActivities.filter((a) => a.related_type === 'lead' && a.related_id === l.id)
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load lead');
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    loadLead();
  }, [loadLead]);

  const handleConvert = async () => {
    if (!lead || !currentUser?.id) return;
    setConverting(true);
    try {
      const res = await CRMService.convertLead(
        lead.id,
        lead.organization_id,
        currentUser.id
      );
      toast.success('Lead converted to Contact & Deal');
      if (res?.deal?.id) {
        router.push(`/crm/deals/${res.deal.id}`);
      } else {
        loadLead();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to convert lead');
    } finally {
      setConverting(false);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead || !currentUser?.id || !newTaskTitle.trim()) return;
    setSavingTask(true);
    try {
      await CRMService.createTask(
        lead.organization_id,
        {
          title: newTaskTitle.trim(),
          related_type: 'lead',
          related_id: lead.id,
          priority: 'medium',
        },
        currentUser.id
      );
      toast.success('Task added');
      setNewTaskTitle('');
      loadLead();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to add task');
    } finally {
      setSavingTask(false);
    }
  };

  const handleLogNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead || !currentUser?.id || !noteText.trim()) return;
    setSavingNote(true);
    try {
      await CRMService.createActivity(
        lead.organization_id,
        {
          type: 'note',
          title: `Note on ${lead.title}`,
          description: noteText.trim(),
          related_type: 'lead',
          related_id: lead.id,
        },
        currentUser.id
      );
      toast.success('Activity logged');
      setNoteText('');
      loadLead();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to log note');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = async () => {
    if (!lead) return;
    try {
      await CRMService.deleteLead(lead.id, lead.organization_id);
      toast.success('Lead deleted');
      router.push('/crm/leads');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete lead');
    }
  };

  return (
    <AppShell>
      {loading ? (
        <div className="rounded-lg border border-[#E6E8EC] bg-white">
          <ListSkeleton rows={5} />
        </div>
      ) : !lead ? (
        <div className="rounded-lg border border-[#E6E8EC] bg-white p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#0A0D14]">Lead not found</p>
          <Link href="/crm/leads" className="text-xs font-medium text-[#1246A8] hover:underline">
            ← Back to Leads
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <Link
                href="/crm/leads"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#646B7A] hover:text-[#0A0D14] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Leads</span>
              </Link>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-[#0A0D14]">
                  {lead.title}
                </h1>
                <StatusBadge
                  variant={
                    lead.status === 'Converted'
                      ? 'success'
                      : lead.status === 'Lost'
                      ? 'danger'
                      : 'warning'
                  }
                >
                  {lead.status}
                </StatusBadge>
              </div>
              <p className="text-xs text-[#646B7A]">
                {[lead.company, lead.source, `₹${parseNumericValue(lead.value).toLocaleString('en-IN')}`]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canUpdate && lead.status !== 'Converted' && (
                <Button size="sm" loading={converting} onClick={handleConvert}>
                  <span>Convert to Deal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              )}
              {lead.converted_deal_id && (
                <Link
                  href={`/crm/deals/${lead.converted_deal_id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E6E8EC] bg-white text-xs font-medium text-[#0A0D14] hover:bg-[#F4F5F7]"
                >
                  View Deal →
                </Link>
              )}
              {canDelete && (
                <Button size="sm" variant="destructive" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </Button>
              )}
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList>
              <TabsTrigger value="overview">Overview &amp; Qualification</TabsTrigger>
              <TabsTrigger value="activity">
                Tasks &amp; Activity ({tasks.length + activities.length})
              </TabsTrigger>
            </TabsList>

            {activeTab === 'overview' && (
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-md bg-[#FAFAFA] border border-[#E6E8EC]">
                    <p className="text-[11px] text-[#646B7A]">Estimated Value</p>
                    <p className="mt-1 text-lg font-semibold text-[#0A0D14] tabular-nums">
                      ₹{parseNumericValue(lead.value).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-md bg-[#FAFAFA] border border-[#E6E8EC]">
                    <p className="text-[11px] text-[#646B7A]">Source</p>
                    <p className="mt-1 text-sm font-semibold text-[#0A0D14]">{lead.source}</p>
                  </div>
                  <div className="p-3.5 rounded-md bg-[#FAFAFA] border border-[#E6E8EC]">
                    <p className="text-[11px] text-[#646B7A]">Priority</p>
                    <p className="mt-1 text-sm font-semibold text-[#0A0D14]">{lead.priority}</p>
                  </div>
                </div>

                <div className="divide-y divide-[#E6E8EC] text-xs">
                  <div className="py-3 flex items-center justify-between">
                    <span className="text-[#646B7A]">Contact Person</span>
                    <span className="font-medium text-[#0A0D14]">
                      {[lead.first_name, lead.last_name].filter(Boolean).join(' ') || '—'}
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between">
                    <span className="text-[#646B7A]">Company</span>
                    <span className="font-medium text-[#0A0D14]">{lead.company || '—'}</span>
                  </div>
                  <div className="py-3 flex items-center justify-between">
                    <span className="text-[#646B7A]">Email</span>
                    {lead.email ? (
                      <a
                        href={`mailto:${lead.email}`}
                        className="inline-flex items-center gap-1.5 font-medium text-[#1246A8] hover:underline"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{lead.email}</span>
                      </a>
                    ) : (
                      <span className="text-[#9AA2B1]">Not provided</span>
                    )}
                  </div>
                  <div className="py-3 flex items-center justify-between">
                    <span className="text-[#646B7A]">Phone</span>
                    {lead.phone ? (
                      <a
                        href={`tel:${lead.phone}`}
                        className="inline-flex items-center gap-1.5 font-medium text-[#1246A8] hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{lead.phone}</span>
                      </a>
                    ) : (
                      <span className="text-[#9AA2B1]">Not provided</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-[#0A0D14]">Tasks ({tasks.length})</h3>
                  <form onSubmit={handleAddTask} className="flex items-center gap-2">
                    <Input
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      placeholder="Add follow-up task..."
                      className="h-8"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      loading={savingTask}
                      disabled={!newTaskTitle.trim()}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </Button>
                  </form>
                  {tasks.length === 0 ? (
                    <p className="text-xs text-[#646B7A]">No tasks linked to this lead.</p>
                  ) : (
                    <div className="divide-y divide-[#E6E8EC]">
                      {tasks.map((t) => (
                        <div key={t.id} className="py-2.5 flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={async () => {
                              const next = t.status === 'completed' ? 'todo' : 'completed';
                              await CRMService.updateTask(t.id, lead.organization_id, { status: next });
                              loadLead();
                            }}
                          >
                            {t.status === 'completed' ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Circle className="w-4 h-4 text-[#9AA2B1]" />
                            )}
                          </button>
                          <span
                            className={
                              t.status === 'completed'
                                ? 'line-through text-[#9AA2B1]'
                                : 'text-[#0A0D14] font-medium'
                            }
                          >
                            {t.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-[#0A0D14]">Activity Log</h3>
                  <form onSubmit={handleLogNote} className="space-y-2">
                    <Textarea
                      rows={2}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Log qualification call or note..."
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        size="sm"
                        loading={savingNote}
                        disabled={!noteText.trim()}
                      >
                        Log Activity
                      </Button>
                    </div>
                  </form>
                  {activities.length === 0 ? (
                    <p className="text-xs text-[#646B7A]">No activity logged yet.</p>
                  ) : (
                    <div className="divide-y divide-[#E6E8EC]">
                      {activities.map((a) => (
                        <div key={a.id} className="py-3 text-xs space-y-1">
                          <div className="font-semibold text-[#0A0D14]">{a.title}</div>
                          {a.description && <p className="text-[#646B7A]">{a.description}</p>}
                          <p className="text-[11px] text-[#9AA2B1]">
                            {new Date(a.created_at).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </Tabs>

          <ConfirmDialog
            isOpen={confirmDelete}
            title="Delete Lead"
            message={`Permanently delete "${lead.title}"?`}
            confirmText="Delete Lead"
            variant="danger"
            onConfirm={handleDelete}
            onCancel={() => setConfirmDelete(false)}
          />
        </div>
      )}
    </AppShell>
  );
}
