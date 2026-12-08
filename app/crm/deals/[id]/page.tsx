'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  Circle,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import { AppShell } from '../../../../components/layout/app-shell';
import { useWorkspace } from '../../../../components/providers/workspace-provider';
import { createClient } from '../../../../lib/supabase/client';
import { CRMService, parseNumericValue } from '../../../../lib/services/crm-service';
import { Activity, Deal, PipelineStage, Task } from '../../../../lib/types/crm';
import { hasPermission } from '../../../../lib/permissions';
import { toast } from '../../../../lib/stores/toast-store';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Textarea } from '../../../../components/ui/textarea';
import { StatusBadge } from '../../../../components/ui/status-badge';
import { Tabs, TabsList, TabsTrigger } from '../../../../components/ui/tabs';
import { ConfirmDialog } from '../../../../components/ui/confirm-dialog';
import { ListSkeleton } from '../../../../components/ui/skeleton';

export default function DealDetailPage() {
  const params = useParams();
  const router = useRouter();
  const dealId = params.id as string;
  const { currentRole, currentStatus, currentUser, isSuperAdmin } = useWorkspace();

  const [deal, setDeal] = useState<Deal | null>(null);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canUpdate =
    isSuperAdmin || hasPermission(currentRole, currentStatus, 'crm:deals:update', currentUser);
  const canDelete =
    isSuperAdmin || hasPermission(currentRole, currentStatus, 'crm:deals:delete', currentUser);

  const loadDeal = useCallback(async () => {
    if (!dealId) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: row, error } = await supabase
        .from('deals')
        .select(
          '*, organization:organizations(id, name, slug, logo_url), contact:contacts(*), stage:pipeline_stages(*)'
        )
        .eq('id', dealId)
        .maybeSingle();

      if (error || !row) {
        setDeal(null);
        setLoading(false);
        return;
      }

      const d = row as Deal;
      setDeal(d);

      const [pipes, allTasks, allActivities] = await Promise.all([
        CRMService.getPipelines(d.organization_id),
        CRMService.getTasks(d.organization_id),
        CRMService.getActivities(d.organization_id),
      ]);

      const pipe = pipes.find((p) => p.id === d.pipeline_id) ?? pipes[0];
      setStages(pipe?.stages ?? []);
      setTasks(allTasks.filter((t) => t.related_type === 'deal' && t.related_id === d.id));
      setActivities(
        allActivities.filter((a) => a.related_type === 'deal' && a.related_id === d.id)
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load deal');
    } finally {
      setLoading(false);
    }
  }, [dealId]);

  useEffect(() => {
    loadDeal();
  }, [loadDeal]);

  const handleStageChange = async (stageId: string) => {
    if (!deal || !canUpdate) return;
    try {
      await CRMService.updateDeal(deal.id, deal.organization_id, { stage_id: stageId });
      toast.success('Deal stage updated');
      loadDeal();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update stage');
    }
  };

  const handleStatusChange = async (status: Deal['status']) => {
    if (!deal || !canUpdate) return;
    try {
      await CRMService.updateDeal(deal.id, deal.organization_id, { status });
      toast.success(`Deal marked ${status}`);
      loadDeal();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deal || !currentUser?.id || !newTaskTitle.trim()) return;
    setSavingTask(true);
    try {
      await CRMService.createTask(
        deal.organization_id,
        {
          title: newTaskTitle.trim(),
          related_type: 'deal',
          related_id: deal.id,
          priority: 'medium',
        },
        currentUser.id
      );
      toast.success('Task added');
      setNewTaskTitle('');
      loadDeal();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to add task');
    } finally {
      setSavingTask(false);
    }
  };

  const handleLogNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deal || !currentUser?.id || !noteText.trim()) return;
    setSavingNote(true);
    try {
      await CRMService.createActivity(
        deal.organization_id,
        {
          type: 'note',
          title: `Note on ${deal.title}`,
          description: noteText.trim(),
          related_type: 'deal',
          related_id: deal.id,
        },
        currentUser.id
      );
      toast.success('Activity logged');
      setNoteText('');
      loadDeal();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to log activity');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = async () => {
    if (!deal) return;
    try {
      await CRMService.deleteDeal(deal.id, deal.organization_id);
      toast.success('Deal deleted');
      router.push('/crm/deals');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete deal');
    }
  };

  return (
    <AppShell>
      {loading ? (
        <div className="rounded-lg border border-[#E6E8EC] bg-white">
          <ListSkeleton rows={6} />
        </div>
      ) : !deal ? (
        <div className="rounded-lg border border-[#E6E8EC] bg-white p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#0A0D14]">Deal not found</p>
          <Link href="/crm/deals" className="text-xs font-medium text-[#1246A8] hover:underline">
            ← Back to Deals
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <Link
                href="/crm/deals"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#646B7A] hover:text-[#0A0D14] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Deals Pipeline</span>
              </Link>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-[#0A0D14]">
                  {deal.title}
                </h1>
                <StatusBadge
                  variant={
                    deal.status === 'won'
                      ? 'success'
                      : deal.status === 'lost'
                      ? 'danger'
                      : 'info'
                  }
                  className="capitalize"
                >
                  {deal.status}
                </StatusBadge>
              </div>
              <p className="text-xs text-[#646B7A] tabular-nums">
                ₹{parseNumericValue(deal.value).toLocaleString('en-IN')} ·{' '}
                {deal.stage?.name || 'Pipeline'}
                {deal.expected_close_date ? ` · Close: ${deal.expected_close_date}` : ''}
              </p>
            </div>

            {canUpdate && (
              <div className="flex flex-wrap items-center gap-2">
                {deal.status !== 'won' && (
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => handleStatusChange('won')}
                  >
                    Mark Won
                  </Button>
                )}
                {deal.status !== 'lost' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleStatusChange('lost')}
                  >
                    Mark Lost
                  </Button>
                )}
                {canDelete && (
                  <Button size="sm" variant="destructive" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Interactive Stage Progress Bar */}
          {stages.length > 0 && deal.status === 'open' && (
            <div className="rounded-lg border border-[#E6E8EC] bg-white p-3 flex flex-wrap gap-1.5">
              {stages.map((st) => {
                const isCurrent = st.id === deal.stage_id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!canUpdate}
                    onClick={() => handleStageChange(st.id)}
                    className={`flex-1 min-w-[110px] px-3 py-2 rounded-md text-xs font-medium border transition-colors ${
                      isCurrent
                        ? 'bg-[#0A0D14] text-white border-[#0A0D14]'
                        : 'bg-[#FAFAFA] text-[#646B7A] border-[#E6E8EC] hover:text-[#0A0D14] hover:border-[#0A0D14]/40'
                    }`}
                  >
                    {st.name}
                  </button>
                );
              })}
            </div>
          )}

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="tasks">Tasks ({tasks.length})</TabsTrigger>
              <TabsTrigger value="activity">Activity ({activities.length})</TabsTrigger>
            </TabsList>

            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 rounded-lg border border-[#E6E8EC] bg-white p-6 space-y-4">
                  <h2 className="text-sm font-semibold text-[#0A0D14]">Deal Summary</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-md bg-[#FAFAFA] border border-[#E6E8EC]">
                      <p className="text-[11px] text-[#646B7A]">Deal Value</p>
                      <p className="mt-1 text-lg font-semibold text-[#0A0D14] tabular-nums">
                        ₹{parseNumericValue(deal.value).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-md bg-[#FAFAFA] border border-[#E6E8EC]">
                      <p className="text-[11px] text-[#646B7A]">Stage</p>
                      <p className="mt-1 text-sm font-semibold text-[#0A0D14]">
                        {deal.stage?.name || 'Active'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-md bg-[#FAFAFA] border border-[#E6E8EC]">
                      <p className="text-[11px] text-[#646B7A]">Expected Close</p>
                      <p className="mt-1 text-sm font-semibold text-[#0A0D14] tabular-nums">
                        {deal.expected_close_date || 'Not set'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#646B7A]">
                    Primary Contact
                  </h3>
                  {deal.contact ? (
                    <Link
                      href={`/crm/contacts/${deal.contact.id}`}
                      className="block p-3.5 rounded-md bg-[#FAFAFA] border border-[#E6E8EC] hover:border-[#0A0D14] transition-colors space-y-1"
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#0A0D14]">
                        <User className="w-4 h-4 text-[#646B7A]" />
                        <span>
                          {deal.contact.first_name} {deal.contact.last_name}
                        </span>
                      </div>
                      <p className="text-xs text-[#646B7A]">
                        {deal.contact.company_name || deal.contact.email || 'View Contact →'}
                      </p>
                    </Link>
                  ) : (
                    <p className="text-xs text-[#646B7A]">No primary contact attached.</p>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'tasks' && (
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
                <form onSubmit={handleAddTask} className="flex items-center gap-2 max-w-md">
                  <Input
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Add deal task..."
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
                  <p className="text-xs text-[#646B7A]">No tasks connected to this deal.</p>
                ) : (
                  <div className="divide-y divide-[#E6E8EC]">
                    {tasks.map((t) => (
                      <div key={t.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={async () => {
                            const next = t.status === 'completed' ? 'todo' : 'completed';
                            await CRMService.updateTask(t.id, deal.organization_id, { status: next });
                            loadDeal();
                          }}
                          className="flex items-center gap-2 text-left"
                        >
                          {t.status === 'completed' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-[#9AA2B1] shrink-0" />
                          )}
                          <span
                            className={
                              t.status === 'completed'
                                ? 'line-through text-[#9AA2B1]'
                                : 'text-[#0A0D14] font-medium'
                            }
                          >
                            {t.title}
                          </span>
                        </button>
                        <CheckSquare className="w-3.5 h-3.5 text-[#9AA2B1]" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
                <form onSubmit={handleLogNote} className="space-y-2 max-w-xl">
                  <Textarea
                    rows={2}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Log a call summary, pricing update, or meeting note..."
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
                  <p className="text-xs text-[#646B7A]">No activities logged on this deal yet.</p>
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
            )}
          </Tabs>

          <ConfirmDialog
            isOpen={confirmDelete}
            title="Delete Deal"
            message={`Permanently delete "${deal.title}"?`}
            confirmText="Delete Deal"
            variant="danger"
            onConfirm={handleDelete}
            onCancel={() => setConfirmDelete(false)}
          />
        </div>
      )}
    </AppShell>
  );
}
