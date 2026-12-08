'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building,
  CheckCircle2,
  CheckSquare,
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
import { Activity, Contact, Deal, Task } from '../../../../lib/types/crm';
import { hasPermission } from '../../../../lib/permissions';
import { toast } from '../../../../lib/stores/toast-store';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Textarea } from '../../../../components/ui/textarea';
import { StatusBadge } from '../../../../components/ui/status-badge';
import { Tabs, TabsList, TabsTrigger } from '../../../../components/ui/tabs';
import { ConfirmDialog } from '../../../../components/ui/confirm-dialog';
import { ListSkeleton } from '../../../../components/ui/skeleton';

interface OrderRow {
  id: string;
  order_number?: string | null;
  total_amount?: number | null;
  value?: number | null;
  status?: string | null;
  created_at: string;
}

export default function ContactDetailPage() {
  const params = useParams();
  const router = useRouter();
  const contactId = params.id as string;
  const { currentOrg, currentRole, currentStatus, currentUser, isSuperAdmin } = useWorkspace();

  const [contact, setContact] = useState<Contact | null>(null);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  // Inline edits & quick logging
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    job_title: '',
    company_name: '',
    notes: '',
  });
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canUpdate =
    isSuperAdmin || hasPermission(currentRole, currentStatus, 'crm:contacts:update', currentUser);
  const canDelete =
    isSuperAdmin || hasPermission(currentRole, currentStatus, 'crm:contacts:delete', currentUser);

  const loadContact360 = useCallback(async () => {
    if (!contactId) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: row, error } = await supabase
        .from('contacts')
        .select('*, organization:organizations(id, name, slug, logo_url)')
        .eq('id', contactId)
        .maybeSingle();

      if (error || !row) {
        setContact(null);
        setLoading(false);
        return;
      }

      const c = row as Contact;
      setContact(c);
      setEditForm({
        first_name: c.first_name || '',
        last_name: c.last_name || '',
        email: c.email || '',
        phone: c.phone || '',
        job_title: c.job_title || '',
        company_name: c.company_name || '',
        notes: c.notes || '',
      });

      const orgId = c.organization_id || currentOrg?.id;
      if (orgId) {
        const [allDeals, allTasks, allActivities, orderRes] = await Promise.all([
          CRMService.getDeals(orgId),
          CRMService.getTasks(orgId),
          CRMService.getActivities(orgId),
          supabase
            .from('orders')
            .select('id, order_number, total_amount, value, status, created_at')
            .eq('organization_id', orgId)
            .eq('contact_id', c.id)
            .order('created_at', { ascending: false }),
        ]);

        setDeals(allDeals.filter((d) => d.contact_id === c.id));
        setTasks(allTasks.filter((t) => t.related_type === 'contact' && t.related_id === c.id));
        setActivities(
          allActivities.filter((a) => a.related_type === 'contact' && a.related_id === c.id)
        );
        setOrders((orderRes.data ?? []) as OrderRow[]);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load contact');
    } finally {
      setLoading(false);
    }
  }, [contactId, currentOrg?.id]);

  useEffect(() => {
    loadContact360();
  }, [loadContact360]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact) return;
    setSavingEdit(true);
    try {
      await CRMService.updateContact(contact.id, contact.organization_id, {
        first_name: editForm.first_name.trim(),
        last_name: editForm.last_name.trim(),
        email: editForm.email.trim() || null,
        phone: editForm.phone.trim() || null,
        job_title: editForm.job_title.trim() || null,
        company_name: editForm.company_name.trim() || null,
        notes: editForm.notes.trim() || null,
      });
      toast.success('Contact updated');
      setIsEditing(false);
      loadContact360();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update contact');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleLogNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact || !currentUser?.id || !noteText.trim()) return;
    setSavingNote(true);
    try {
      await CRMService.createActivity(
        contact.organization_id,
        {
          type: 'note',
          title: `Note on ${contact.first_name} ${contact.last_name}`,
          description: noteText.trim(),
          related_type: 'contact',
          related_id: contact.id,
        },
        currentUser.id
      );
      toast.success('Activity logged');
      setNoteText('');
      loadContact360();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to log note');
    } finally {
      setSavingNote(false);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact || !currentUser?.id || !newTaskTitle.trim()) return;
    setSavingTask(true);
    try {
      await CRMService.createTask(
        contact.organization_id,
        {
          title: newTaskTitle.trim(),
          related_type: 'contact',
          related_id: contact.id,
          priority: 'medium',
        },
        currentUser.id
      );
      toast.success('Task added');
      setNewTaskTitle('');
      loadContact360();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to add task');
    } finally {
      setSavingTask(false);
    }
  };

  const handleDeleteContact = async () => {
    if (!contact) return;
    try {
      await CRMService.deleteContact(contact.id, contact.organization_id);
      toast.success('Contact deleted');
      router.push('/crm/contacts');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete contact');
    }
  };

  const openDealsVal = deals
    .filter((d) => d.status === 'open')
    .reduce((s, d) => s + parseNumericValue(d.value), 0);
  const wonDealsVal = deals
    .filter((d) => d.status === 'won')
    .reduce((s, d) => s + parseNumericValue(d.value), 0);

  return (
    <AppShell>
      {loading ? (
        <div className="rounded-lg border border-[#E6E8EC] bg-white">
          <ListSkeleton rows={6} />
        </div>
      ) : !contact ? (
        <div className="rounded-lg border border-[#E6E8EC] bg-white p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#0A0D14]">Contact not found</p>
          <Link href="/crm/contacts" className="text-xs font-medium text-[#1246A8] hover:underline">
            ← Back to Contacts
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Breadcrumb & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <Link
                href="/crm/contacts"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#646B7A] hover:text-[#0A0D14] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Contacts</span>
              </Link>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-[#0A0D14]">
                  {contact.first_name} {contact.last_name}
                </h1>
                <StatusBadge
                  variant={
                    contact.status === 'customer'
                      ? 'success'
                      : contact.status === 'partner'
                      ? 'info'
                      : contact.status === 'lead'
                      ? 'warning'
                      : 'neutral'
                  }
                  className="capitalize"
                >
                  {contact.status}
                </StatusBadge>
              </div>
              <p className="text-xs text-[#646B7A]">
                {[contact.job_title, contact.company_name, contact.organization?.name]
                  .filter(Boolean)
                  .join(' · ') || 'Independent Contact'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canUpdate && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setActiveTab('overview');
                    setIsEditing((prev) => !prev);
                  }}
                >
                  {isEditing ? 'Cancel Edit' : 'Edit Contact'}
                </Button>
              )}
              {canDelete && (
                <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </Button>
              )}
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList>
              <TabsTrigger value="overview">Basic Info</TabsTrigger>
              <TabsTrigger value="deals">Deals ({deals.length})</TabsTrigger>
              <TabsTrigger value="transactions">Transactions ({orders.length})</TabsTrigger>
              <TabsTrigger value="activity">
                Tasks &amp; Activity ({tasks.length + activities.length})
              </TabsTrigger>
            </TabsList>

            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 rounded-lg border border-[#E6E8EC] bg-white p-6">
                  {isEditing ? (
                    <form onSubmit={handleSaveEdit} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#0A0D14] mb-1">
                            First Name *
                          </label>
                          <Input
                            required
                            value={editForm.first_name}
                            onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#0A0D14] mb-1">
                            Last Name *
                          </label>
                          <Input
                            required
                            value={editForm.last_name}
                            onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#0A0D14] mb-1">Email</label>
                          <Input
                            type="email"
                            value={editForm.email}
                            onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#0A0D14] mb-1">Phone</label>
                          <Input
                            value={editForm.phone}
                            onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#0A0D14] mb-1">
                            Job Title
                          </label>
                          <Input
                            value={editForm.job_title}
                            onChange={(e) => setEditForm({ ...editForm, job_title: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#0A0D14] mb-1">
                            Company
                          </label>
                          <Input
                            value={editForm.company_name}
                            onChange={(e) =>
                              setEditForm({ ...editForm, company_name: e.target.value })
                            }
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#0A0D14] mb-1">Notes</label>
                        <Textarea
                          rows={3}
                          value={editForm.notes}
                          onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                        />
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" loading={savingEdit}>
                          Save Changes
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="space-y-4">
                      <h2 className="text-sm font-semibold text-[#0A0D14]">Contact Details</h2>
                      <div className="divide-y divide-[#E6E8EC] text-sm">
                        <div className="py-3 flex items-center justify-between gap-4">
                          <span className="text-xs text-[#646B7A]">Email</span>
                          {contact.email ? (
                            <a
                              href={`mailto:${contact.email}`}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1246A8] hover:underline"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>{contact.email}</span>
                            </a>
                          ) : (
                            <span className="text-xs text-[#9AA2B1]">Not provided</span>
                          )}
                        </div>
                        <div className="py-3 flex items-center justify-between gap-4">
                          <span className="text-xs text-[#646B7A]">Phone</span>
                          {contact.phone ? (
                            <a
                              href={`tel:${contact.phone}`}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1246A8] hover:underline"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>{contact.phone}</span>
                            </a>
                          ) : (
                            <span className="text-xs text-[#9AA2B1]">Not provided</span>
                          )}
                        </div>
                        <div className="py-3 flex items-center justify-between gap-4">
                          <span className="text-xs text-[#646B7A]">Company</span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A0D14]">
                            <Building className="w-3.5 h-3.5 text-[#646B7A]" />
                            <span>{contact.company_name || 'Independent'}</span>
                          </span>
                        </div>
                        <div className="py-3 flex items-center justify-between gap-4">
                          <span className="text-xs text-[#646B7A]">Created</span>
                          <span className="text-xs font-medium text-[#0A0D14] tabular-nums">
                            {new Date(contact.created_at).toLocaleDateString(undefined, {
                              dateStyle: 'medium',
                            })}
                          </span>
                        </div>
                      </div>
                      {contact.notes && (
                        <div className="pt-2">
                          <span className="text-xs font-medium text-[#646B7A] block mb-1.5">
                            Notes
                          </span>
                          <div className="p-3.5 rounded-md bg-[#FAFAFA] border border-[#E6E8EC] text-xs text-[#0A0D14] whitespace-pre-wrap leading-relaxed">
                            {contact.notes}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-4 space-y-4">
                  <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#646B7A]">
                      Account Summary
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-md bg-[#FAFAFA] border border-[#E6E8EC]">
                        <p className="text-[11px] text-[#646B7A]">Open Pipeline</p>
                        <p className="mt-1 text-base font-semibold text-[#0A0D14] tabular-nums">
                          ₹{openDealsVal.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="p-3 rounded-md bg-[#FAFAFA] border border-[#E6E8EC]">
                        <p className="text-[11px] text-[#646B7A]">Won Revenue</p>
                        <p className="mt-1 text-base font-semibold text-emerald-700 tabular-nums">
                          ₹{wonDealsVal.toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'deals' && (
              <div className="rounded-lg border border-[#E6E8EC] bg-white overflow-hidden">
                {deals.length === 0 ? (
                  <p className="p-8 text-center text-xs text-[#646B7A]">
                    No deals linked to this contact yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E6E8EC]">
                    {deals.map((d) => (
                      <Link
                        key={d.id}
                        href={`/crm/deals/${d.id}`}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#0A0D14]">{d.title}</p>
                          <p className="text-xs text-[#646B7A] capitalize mt-0.5">
                            {d.stage?.name || 'Pipeline'} · {d.status}
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-[#0A0D14] tabular-nums">
                          ₹{parseNumericValue(d.value).toLocaleString('en-IN')}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'transactions' && (
              <div className="rounded-lg border border-[#E6E8EC] bg-white overflow-hidden">
                {orders.length === 0 ? (
                  <p className="p-8 text-center text-xs text-[#646B7A]">
                    No orders or transactions linked to this contact.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E6E8EC]">
                    {orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#0A0D14]">
                            {ord.order_number || `Order #${ord.id.slice(0, 8)}`}
                          </p>
                          <p className="text-[#646B7A] mt-0.5 capitalize">
                            {ord.status || 'Completed'} ·{' '}
                            {new Date(ord.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="font-semibold text-[#0A0D14] tabular-nums">
                          ₹{Number(ord.total_amount ?? ord.value ?? 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Linked Tasks */}
                <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#0A0D14] flex items-center gap-2">
                      <CheckSquare className="w-4 h-4" />
                      <span>Tasks ({tasks.length})</span>
                    </h3>
                  </div>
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
                    <p className="text-xs text-[#646B7A]">No tasks linked to this contact.</p>
                  ) : (
                    <div className="divide-y divide-[#E6E8EC]">
                      {tasks.map((t) => (
                        <div key={t.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <button
                            type="button"
                            onClick={async () => {
                              const next = t.status === 'completed' ? 'todo' : 'completed';
                              await CRMService.updateTask(t.id, contact.organization_id, { status: next });
                              loadContact360();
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
                          {t.due_date && (
                            <span className="text-[11px] text-[#646B7A] tabular-nums">
                              {new Date(t.due_date).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Activity Log */}
                <div className="rounded-lg border border-[#E6E8EC] bg-white p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-[#0A0D14]">Activity Log</h3>
                  <form onSubmit={handleLogNote} className="space-y-2">
                    <Textarea
                      rows={2}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Log a call summary or customer note..."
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
            title="Delete Contact"
            message={`Permanently delete ${contact.first_name} ${contact.last_name}?`}
            confirmText="Delete Contact"
            variant="danger"
            onConfirm={handleDeleteContact}
            onCancel={() => setConfirmDelete(false)}
          />
        </div>
      )}
    </AppShell>
  );
}
