'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from '../../../components/layout/app-shell';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { CRMService, parseNumericValue } from '../../../lib/services/crm-service';
import { Lead, OrganizationMember } from '../../../lib/types/crm';
import { hasPermission, isBharatPlay, isSuperAdmin } from '../../../lib/permissions';
import { toast } from '../../../lib/stores/toast-store';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { TableSkeleton } from '../../../components/ui/skeleton';
import { StatCard } from '../../../components/ui/stat-card';
import { SlideOverDrawer } from '../../../components/ui/drawer';
import { StatusBadge } from '../../../components/ui/status-badge';
import { FilterBar } from '../../../components/ui/filter-bar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select';
import {
  Target,
  Plus,
  Search,
  Filter,
  ArrowRightLeft,
  CheckCircle,
  X,
  Trash2,
  Edit,
  Mail,
  Building,
  AlertCircle,
  TrendingUp,
  CheckCircle2,
  Ticket,
  ChevronRight,
  Shield,
  Check,
  Layers,
  ChevronDown,
  CheckSquare,
  Phone,
  Eye,
  ExternalLink,
} from 'lucide-react';

export default function LeadsPage() {
  const router = useRouter();
  const {
    currentOrg,
    currentRole,
    currentStatus,
    currentUser,
    memberships,
    effectiveOrgIds: globalOrgIds,
    isSuperAdmin: isSuper,
    isAllOrgsSelected,
    isMultiOrgActive,
    isLoading: isWorkspaceLoading,
  } = useWorkspace();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [orgMembers, setOrgMembers] = useState<OrganizationMember[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [orgFilter, setOrgFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);

  // Debounce search query to prevent hammering Supabase on every keystroke
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(handler);
  }, [search]);

  const globalOrgIdsKey = globalOrgIds.join(',');

  // Sync org filter with global multi-org selection or currentOrg
  useEffect(() => {
    if (isMultiOrgActive) {
      setOrgFilter('all');
    } else if (currentOrg?.id) {
      setOrgFilter(currentOrg.id);
    }
  }, [currentOrg?.id, isMultiOrgActive, globalOrgIdsKey]);

  // Determine active query org IDs based on orgFilter
  const effectiveOrgIds =
    orgFilter !== 'all'
      ? [orgFilter]
      : globalOrgIds.length > 0
        ? globalOrgIds
        : currentOrg?.id
          ? [currentOrg.id]
          : [];

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [formData, setFormData] = useState({
    organization_id: currentOrg?.id || '',
    title: '',
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    company: '',
    source: 'Website' as Lead['source'],
    status: 'New' as Lead['status'],
    priority: 'Medium' as Lead['priority'],
    value: 10000,
    assigned_to: currentUser?.id || '',
  });

  // Sync formData organization_id when currentOrg changes
  useEffect(() => {
    if (currentOrg?.id) {
      setFormData((prev) => ({
        ...prev,
        organization_id: currentOrg.id,
      }));
    }
  }, [currentOrg?.id]);

  // Lead Details Pop-up state
  const [viewingLead, setViewingLead] = useState<Lead | null>(null);

  // Task for Lead state
  const [taskLead, setTaskLead] = useState<Lead | null>(null);
  const [leadTaskTitle, setLeadTaskTitle] = useState('');
  const [leadTaskDueDate, setLeadTaskDueDate] = useState('');
  const [leadTaskPriority, setLeadTaskPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [isSavingLeadTask, setIsSavingLeadTask] = useState(false);

  const canCreate = isSuper || hasPermission(currentRole, currentStatus, 'crm:leads:create', currentUser);
  const canUpdate = isSuper || hasPermission(currentRole, currentStatus, 'crm:leads:update', currentUser);
  const canDelete = isSuper || hasPermission(currentRole, currentStatus, 'crm:leads:delete', currentUser);

  const orgIdsKey = effectiveOrgIds.join(',');

  const loadLeads = useCallback(async () => {
    if (isWorkspaceLoading) return;
    if (effectiveOrgIds.length === 0) {
      setLeads([]);
      setOrgMembers([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const [data, membersData] = await Promise.all([
        CRMService.getLeads(effectiveOrgIds, debouncedSearch, statusFilter),
        CRMService.getOrganizationMembers(effectiveOrgIds),
      ]);
      setLeads(data);
      const uniqueMembers: OrganizationMember[] = [];
      const seenUserIds = new Set<string>();
      for (const m of membersData) {
        if (m.status === 'approved' && !seenUserIds.has(m.user_id)) {
          seenUserIds.add(m.user_id);
          uniqueMembers.push(m);
        }
      }
      setOrgMembers(uniqueMembers);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [isWorkspaceLoading, orgIdsKey, debouncedSearch, statusFilter]);

  const getOwnerLabel = useCallback(
    (userId?: string | null) => {
      if (!userId) return 'Unassigned';
      const member = orgMembers.find((m) => m.user_id === userId);
      return member?.user?.full_name || member?.user?.email || 'Assigned Member';
    },
    [orgMembers]
  );

  useEffect(() => {
    if (!isWorkspaceLoading && effectiveOrgIds.length > 0) {
      loadLeads();
    }
  }, [isWorkspaceLoading, orgIdsKey, loadLeads]);

  const handleOpenCreate = () => {
    setEditingLead(null);
    setFormData({
      organization_id: currentOrg?.id || effectiveOrgIds[0] || (memberships[0]?.organization.id ?? ''),
      title: '',
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      company: '',
      source: 'Website',
      status: 'New',
      priority: 'Medium',
      value: 15000,
      assigned_to: currentUser?.id || '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (lead: Lead) => {
    setEditingLead(lead);
    setFormData({
      organization_id: lead.organization_id,
      title: lead.title,
      first_name: lead.first_name || '',
      last_name: lead.last_name || '',
      email: lead.email || '',
      phone: lead.phone || '',
      company: lead.company || '',
      source: lead.source,
      status: lead.status,
      priority: lead.priority,
      value: lead.value,
      assigned_to: lead.assigned_to || currentUser?.id || '',
    });
    setIsModalOpen(true);
  };

  const handleOpenTaskForLead = (lead: Lead) => {
    setTaskLead(lead);
    const contactName = [lead.first_name, lead.last_name].filter(Boolean).join(' ');
    setLeadTaskTitle(`Follow up with ${contactName || lead.title}`);
    setLeadTaskDueDate(new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0]);
    setLeadTaskPriority(lead.priority === 'Urgent' ? 'urgent' : lead.priority === 'High' ? 'high' : 'medium');
  };

  const handleCreateLeadTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskLead || !currentUser) return;
    const targetOrgId = taskLead.organization_id || currentOrg?.id;
    if (!targetOrgId) return;

    setIsSavingLeadTask(true);
    try {
      await CRMService.createTask(
        targetOrgId,
        {
          title: leadTaskTitle.trim(),
          due_date: leadTaskDueDate ? new Date(leadTaskDueDate).toISOString() : null,
          priority: leadTaskPriority,
          status: 'todo',
          assigned_to: currentUser.id,
          related_type: 'lead',
          related_id: taskLead.id,
        },
        currentUser.id
      );
      toast.success('Task created and connected to lead!');
      setTaskLead(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to create task');
    } finally {
      setIsSavingLeadTask(false);
    }
  };

  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    variant?: 'danger' | 'primary';
    action?: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOrgId = editingLead?.organization_id || formData.organization_id || currentOrg?.id;
    if (!targetOrgId || !currentUser) return;
    try {
      if (editingLead) {
        await CRMService.updateLead(editingLead.id, targetOrgId, formData);
        toast.success(`Lead "${formData.title}" updated successfully!`);
      } else {
        await CRMService.createLead(targetOrgId, formData, currentUser.id);
        toast.success(`Lead "${formData.title || formData.first_name}" created successfully!`);
      }
      setIsModalOpen(false);
      await loadLeads();
    } catch (err: any) {
      toast.error(err.message || 'Error occurred while saving lead');
    }
  };

  const handleConvert = (lead: Lead) => {
    const orgId = lead.organization_id || currentOrg?.id;
    if (!orgId || !currentUser) return;
    setConfirmState({
      isOpen: true,
      title: 'Convert Lead',
      message: 'Are you sure you want to convert this lead into a pipeline deal?',
      confirmText: 'Convert Lead',
      variant: 'primary',
      action: async () => {
        try {
          await CRMService.convertLead(lead.id, orgId, currentUser.id);
          toast.success('Lead converted to deal!');
          await loadLeads();
        } catch (err: any) {
          toast.error(err.message || 'Conversion failed');
        } finally {
          setConfirmState((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const handleDelete = (lead: Lead) => {
    const orgId = lead.organization_id || currentOrg?.id;
    if (!orgId) return;
    setConfirmState({
      isOpen: true,
      title: 'Delete Lead',
      message: 'Are you sure you want to permanently delete this lead? This cannot be undone.',
      confirmText: 'Delete Lead',
      variant: 'danger',
      action: async () => {
        try {
          await CRMService.deleteLead(lead.id, orgId);
          toast.success('Lead deleted successfully');
          await loadLeads();
        } catch (err: any) {
          toast.error(err.message || 'Failed to delete lead');
        } finally {
          setConfirmState((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  // Dedicated Bharat Play check
  const hasBPSelected = isSuper
    ? effectiveOrgIds.some((id) => {
      const org = memberships.find((m) => m.organization.id === id)?.organization;
      return isBharatPlay(org);
    })
    : isBharatPlay(currentOrg);

  const isBharatPlayRegistration = (lead: Lead) => {
    const leadOrg = lead.organization || memberships.find((m) => m.organization.id === lead.organization_id)?.organization;
    const isLeadBP = isBharatPlay(leadOrg);
    return isLeadBP && (
      lead.company === 'Bharat Play' ||
      lead.source === 'Event' ||
      lead.title?.toLowerCase().startsWith('bharat play:')
    );
  };

  const displayLeads = leads
    .filter((l) => !isBharatPlayRegistration(l))
    .filter((l) => (orgFilter === 'all' ? true : l.organization_id === orgFilter));
  const bharatPlayCount = hasBPSelected ? leads.filter(isBharatPlayRegistration).length : 0;

  const newLeadsCount = displayLeads.filter((l) => l.status === 'New').length;
  const qualifiedCount = displayLeads.filter((l) => l.status === 'Qualified').length;
  const convertedCount = displayLeads.filter((l) => l.status === 'Converted').length;
  const highPriorityCount = displayLeads.filter((l) => l.priority === 'High' || l.priority === 'Urgent').length;

  // Show organization column whenever Super Admin is viewing or multiple orgs are loaded
  const showOrgColumn = isSuper || effectiveOrgIds.length > 1 || memberships.length > 1;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Dedicated Bharat Play Navigation Banner */}
        {hasBPSelected && bharatPlayCount > 0 && (
          <div className="bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border border-blue-200/70 rounded-xl p-3 sm:px-4 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 border border-blue-200 flex items-center justify-center flex-shrink-0">
                <Ticket className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[13px] font-bold text-blue-950">
                  {bharatPlayCount} Bharat Play Workshop {bharatPlayCount === 1 ? 'Registration' : 'Registrations'}
                </p>
                <p className="text-[12px] text-blue-700/90 mt-0.5">
                  Managed separately in the dedicated Bharat Play page with group size, time slots, and WhatsApp messaging.
                </p>
              </div>
            </div>
            <Link
              href="/crm/registrations"
              className="inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold shadow-xs transition-colors whitespace-nowrap self-start sm:self-auto"
            >
              <span>View Registrations</span>
              <ChevronRight className="w-3.5 h-3.5 text-blue-600" />
            </Link>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">Leads Pipeline</h1>
            <p className="text-[13px] text-slate-500 mt-0.5">
              {isSuper && (isMultiOrgActive || orgFilter === 'all')
                ? `Prospects, inbound inquiries, and qualification across ${orgFilter !== 'all'
                  ? memberships.find((m) => m.organization.id === orgFilter)?.organization.name || 'selected organization'
                  : isAllOrgsSelected
                  ? 'all organizations'
                  : `${effectiveOrgIds.length} selected organizations`
                }.`
                : `Prospects, inbound inquiries, and qualification for ${
                    memberships.find((m) => m.organization.id === orgFilter)?.organization.name || currentOrg?.name
                  }.`}
            </p>
          </div>
          {canCreate && (
            <button
              onClick={handleOpenCreate}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Capture Lead</span>
            </button>
          )}
        </div>

        {/* Leads KPI Quick Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Total Leads"
            value={displayLeads.length}
            loading={isWorkspaceLoading || isLoading}
          />
          <StatCard
            label="High / Urgent"
            value={highPriorityCount}
            loading={isWorkspaceLoading || isLoading}
            valueClassName="text-rose-600"
          />
          <StatCard
            label="Qualified Leads"
            value={qualifiedCount}
            loading={isWorkspaceLoading || isLoading}
          />
          <StatCard
            label="Converted to Deal"
            value={convertedCount}
            loading={isWorkspaceLoading || isLoading}
            valueClassName="text-emerald-700"
          />
        </div>

        {/* Filters & Organization Filter Bar */}
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          placeholder="Search leads by title, company, contact..."
          rightContent={
            <div className="flex items-center space-x-1 bg-[#F1F3F7] p-1 rounded-md overflow-x-auto">
              {[
                { id: 'all', label: 'All Leads' },
                { id: 'New', label: 'New' },
                { id: 'Contacted', label: 'Contacted' },
                { id: 'Qualified', label: 'Qualified' },
                { id: 'Converted', label: 'Converted' },
                { id: 'Lost', label: 'Lost' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-white text-[#171B26] shadow-xs font-semibold'
                      : 'text-[#697386] hover:text-[#171B26]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          }
        >
          {(isSuper || memberships.length > 1) && (
            <div className="w-full sm:w-52">
              <Select value={orgFilter} onValueChange={setOrgFilter}>
                <SelectTrigger className="h-8 bg-[#F7F8FA]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {isMultiOrgActive && !isAllOrgsSelected
                      ? `Selected Organizations (${globalOrgIds.length})`
                      : isSuper
                      ? `All Organizations (${memberships.length})`
                      : 'All My Organizations'}
                  </SelectItem>
                  {memberships.map((m) => (
                    <SelectItem key={m.organization.id} value={m.organization.id}>
                      {m.organization.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </FilterBar>

        {/* Leads Table with Dedicated Inner Scroll & Sticky Header */}
        <div className="bg-white rounded-lg border border-[#E7EAF0] overflow-hidden">
          <div className="inner-table-container">
            <table className="w-full text-left text-sm">
              <thead className="sticky-table-header text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  {showOrgColumn && <th className="py-3 px-4">Organization</th>}
                  <th className="py-3 px-4">Lead & Company</th>
                  <th className="py-3 px-4">Lead Owner</th>
                  <th className="py-3 px-4">Estimated Value</th>
                  <th className="py-3 px-4">Status & Priority</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isWorkspaceLoading || isLoading ? (
                  <TableSkeleton columns={showOrgColumn ? 6 : 5} rows={6} />
                ) : displayLeads.length === 0 ? (
                  <tr>
                    <td colSpan={showOrgColumn ? 6 : 5} className="py-12 text-center">
                      <Target className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                      <p className="text-base font-semibold text-slate-800">No leads found</p>
                      <p className="text-sm text-slate-500 mt-1">
                        {orgFilter !== 'all'
                          ? 'No leads recorded for this organization.'
                          : 'Capture new leads to drive pipeline growth.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  displayLeads.map((lead) => {
                    const orgName =
                      lead.organization?.name ||
                      memberships.find((m) => m.organization.id === lead.organization_id)?.organization.name ||
                      'Organization';
                    const orgLogo = lead.organization?.logo_url;
                    const contactFullName =
                      lead.first_name || lead.last_name
                        ? `${lead.first_name || ''} ${lead.last_name || ''}`.trim()
                        : 'Direct Inbound';

                    return (
                      <tr
                        key={lead.id}
                        onClick={() => router.push(`/crm/leads/${lead.id}`)}
                        className="hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
                      >
                        {/* Organization Name Column for Super Admin / Multi-Org View */}
                        {showOrgColumn && (
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center space-x-2.5">
                              <div className="w-6 h-6 rounded-md bg-[#F1F3F7] border border-[#E7EAF0] flex items-center justify-center text-[#3659C9] text-xs font-bold overflow-hidden flex-shrink-0">
                                {orgLogo ? (
                                  <img src={orgLogo} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  orgName.charAt(0).toUpperCase()
                                )}
                              </div>
                              <span className="font-medium text-[#171B26] text-sm truncate max-w-[160px]">
                                {orgName}
                              </span>
                            </div>
                          </td>
                        )}

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#171B26] text-sm group-hover:text-[#3659C9] transition-colors flex items-center space-x-1.5">
                            <span>{lead.title}</span>
                            <Eye className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 transition-opacity text-[#3659C9]" />
                          </div>
                          <div className="text-xs text-[#697386] mt-0.5">
                            {lead.company || 'Private Entity'} • Captured {new Date(lead.created_at).toLocaleDateString()}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="text-[#171B26] font-medium text-sm">
                            {lead.assigned_to ? getOwnerLabel(lead.assigned_to) : contactFullName}
                          </div>
                          <div className="text-xs text-[#697386] truncate max-w-[200px]">
                            {lead.source}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-semibold text-[#171B26] text-sm tabular-nums">
                          ₹{parseNumericValue(lead.value).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border capitalize ${lead.status === 'Converted'
                                  ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                                  : lead.status === 'Qualified'
                                    ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
                                    : lead.status === 'Contacted'
                                      ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                                      : lead.status === 'Lost'
                                        ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                                        : 'bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]'
                                }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${lead.status === 'Converted'
                                  ? 'bg-[#047857]'
                                  : lead.status === 'Qualified'
                                    ? 'bg-[#1D4ED8]'
                                    : lead.status === 'Contacted'
                                      ? 'bg-[#B45309]'
                                      : lead.status === 'Lost'
                                        ? 'bg-[#B91C1C]'
                                        : 'bg-[#5B21B6]'
                                }`} />
                              {lead.status}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-xs font-medium ${lead.priority === 'Urgent'
                                  ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                                  : lead.priority === 'High'
                                    ? 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'
                                    : 'bg-[#F7F8FA] text-[#697386] border border-[#E7EAF0]'
                                }`}
                            >
                              {lead.priority}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end space-x-1">
                            {lead.status !== 'Converted' && canUpdate && (
                              <button
                                onClick={() => handleConvert(lead)}
                                className="px-2.5 py-1 text-xs font-medium bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5] border border-[#A7F3D0] rounded-md flex items-center space-x-1 transition-colors"
                                title="Convert to Contact & Deal"
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5" />
                                <span>Convert</span>
                              </button>
                            )}
                            {canUpdate && (
                              <button
                                onClick={() => handleOpenTaskForLead(lead)}
                                className="p-1.5 text-[#697386] hover:text-[#3659C9] rounded-md hover:bg-[#F0F4FE] transition-colors"
                                title="Add task for this lead"
                              >
                                <CheckSquare className="w-4 h-4" />
                              </button>
                            )}
                            {canUpdate && (
                              <button
                                onClick={() => handleOpenEdit(lead)}
                                className="p-1.5 text-[#697386] hover:text-[#171B26] rounded-md hover:bg-[#F1F3F7] transition-colors"
                                title="Edit Lead"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                onClick={() => handleDelete(lead)}
                                className="p-1.5 text-[#697386] hover:text-[#B91C1C] rounded-md hover:bg-[#FEF2F2] transition-colors"
                                title="Delete Lead"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-[#171B26]/40 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-[0_12px_36px_rgba(0,0,0,0.15)] border border-[#E7EAF0] max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150">
              <div className="px-6 py-4 border-b border-[#E7EAF0] flex items-center justify-between flex-shrink-0 bg-[#F8FAFC]">
                <h3 className="font-semibold text-[#171B26] text-sm">
                  {editingLead ? 'Edit Lead' : 'Create New Lead'}
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-[#697386] hover:text-[#171B26] p-1 rounded-md hover:bg-[#F1F3F7] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
                <div className="p-6 space-y-4 overflow-y-auto flex-1 no-scrollbar">
                  {/* Organization Selector for Super Admin */}
                  {isSuper && !editingLead && (
                    <div>
                      <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">
                        Organization *
                      </label>
                      <Select
                        value={formData.organization_id}
                        onValueChange={(val) => setFormData({ ...formData, organization_id: val })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {memberships.map((m) => (
                            <SelectItem key={m.organization.id} value={m.organization.id}>
                              {m.organization.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div>
                    <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Lead Title / Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Acme Corp Inbound"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full text-[13px] rounded-md border border-[#E7EAF0] bg-white px-3 py-2 text-[#171B26] placeholder:text-[#9AA2B1] focus:outline-none focus:border-[#3659C9] focus:ring-1 focus:ring-[#3659C9] transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Lead Owner</label>
                    <Select
                      value={formData.assigned_to || 'unassigned'}
                      onValueChange={(val) =>
                        setFormData({ ...formData, assigned_to: val === 'unassigned' ? '' : val })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Lead Owner" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                        {orgMembers.map((m) => (
                          <SelectItem key={m.user_id} value={m.user_id}>
                            {m.user?.full_name || m.user?.email || m.user_id}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Optional Contact Details (saved to Contacts module when provided) */}
                  <div className="pt-2 border-t border-[#E7EAF0] space-y-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#697386]">
                      Contact Details (Optional — adds to Contacts)
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Contact First Name</label>
                        <input
                          type="text"
                          placeholder="First name"
                          value={formData.first_name}
                          onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                          className="w-full text-[13px] rounded-md border border-[#E7EAF0] bg-white px-3 py-2 text-[#171B26] placeholder:text-[#9AA2B1] focus:outline-none focus:border-[#3659C9] focus:ring-1 focus:ring-[#3659C9] transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Contact Last Name</label>
                        <input
                          type="text"
                          placeholder="Last name"
                          value={formData.last_name}
                          onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                          className="w-full text-[13px] rounded-md border border-[#E7EAF0] bg-white px-3 py-2 text-[#171B26] placeholder:text-[#9AA2B1] focus:outline-none focus:border-[#3659C9] focus:ring-1 focus:ring-[#3659C9] transition-all"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Contact Email</label>
                        <input
                          type="email"
                          placeholder="contact@company.com"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          className="w-full text-[13px] rounded-md border border-[#E7EAF0] bg-white px-3 py-2 text-[#171B26] placeholder:text-[#9AA2B1] focus:outline-none focus:border-[#3659C9] focus:ring-1 focus:ring-[#3659C9] transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Mobile Number</label>
                        <input
                          type="tel"
                          placeholder="+91 98765 43210"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          className="w-full text-[13px] rounded-md border border-[#E7EAF0] bg-white px-3 py-2 text-[#171B26] placeholder:text-[#9AA2B1] focus:outline-none focus:border-[#3659C9] focus:ring-1 focus:ring-[#3659C9] transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Company Name</label>
                      <input
                        type="text"
                        value={formData.company}
                        onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                        className="w-full text-[13px] rounded-md border border-[#E7EAF0] bg-white px-3 py-2 text-[#171B26] placeholder:text-[#9AA2B1] focus:outline-none focus:border-[#3659C9] focus:ring-1 focus:ring-[#3659C9] transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Est. Deal Value (₹)</label>
                      <input
                        type="number"
                        value={formData.value}
                        onChange={(e) => setFormData({ ...formData, value: Number(e.target.value) })}
                        className="w-full text-[13px] rounded-md border border-[#E7EAF0] bg-white px-3 py-2 text-[#171B26] tabular-nums focus:outline-none focus:border-[#3659C9] focus:ring-1 focus:ring-[#3659C9] transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Source</label>
                      <Select
                        value={formData.source}
                        onValueChange={(val) => setFormData({ ...formData, source: val as any })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Website">Website</SelectItem>
                          <SelectItem value="Referral">Referral</SelectItem>
                          <SelectItem value="Outreach">Outreach</SelectItem>
                          <SelectItem value="Inbound">Inbound</SelectItem>
                          <SelectItem value="Event">Event</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Status</label>
                      <Select
                        value={formData.status}
                        onValueChange={(val) => setFormData({ ...formData, status: val as any })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="New">New</SelectItem>
                          <SelectItem value="Contacted">Contacted</SelectItem>
                          <SelectItem value="Qualified">Qualified</SelectItem>
                          <SelectItem value="Lost">Lost</SelectItem>
                          <SelectItem value="Converted">Converted</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Priority</label>
                      <Select
                        value={formData.priority}
                        onValueChange={(val) => setFormData({ ...formData, priority: val as any })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Low">Low</SelectItem>
                          <SelectItem value="Medium">Medium</SelectItem>
                          <SelectItem value="High">High</SelectItem>
                          <SelectItem value="Urgent">Urgent</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-[#E7EAF0] bg-slate-50 flex items-center justify-end space-x-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-3.5 py-2 text-[13px] font-medium text-[#697386] hover:text-[#171B26] hover:bg-[#F1F3F7] rounded-md transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-[13px] font-medium text-white bg-[#0A0D14] hover:bg-[#1E2433] rounded-md shadow-xs transition-colors"
                  >
                    {editingLead ? 'Update Lead' : 'Save Lead'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* Quick Task for Lead Modal */}
        {taskLead && (
          <div className="fixed inset-0 bg-[#171B26]/40 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-[0_12px_36px_rgba(0,0,0,0.15)] border border-[#E7EAF0] max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150">
              <div className="px-6 py-4 border-b border-[#E7EAF0] flex items-center justify-between flex-shrink-0 bg-[#F8FAFC]">
                <div>
                  <h3 className="font-semibold text-[#171B26] text-sm">Add Task for Lead</h3>
                  <p className="text-[12px] text-[#3659C9] font-medium mt-0.5 truncate max-w-[280px]">
                    {taskLead.title} {taskLead.company ? `(${taskLead.company})` : ''}
                  </p>
                </div>
                <button
                  onClick={() => setTaskLead(null)}
                  className="text-[#697386] hover:text-[#171B26] p-1 rounded-md hover:bg-[#F1F3F7] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateLeadTask} className="flex-1 flex flex-col overflow-hidden">
                <div className="p-6 space-y-4 overflow-y-auto flex-1 no-scrollbar">
                  <div>
                    <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Task Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Call lead back to discuss pricing"
                      value={leadTaskTitle}
                      onChange={(e) => setLeadTaskTitle(e.target.value)}
                      className="w-full text-[13px] rounded-md border border-[#E7EAF0] bg-white px-3 py-2 text-[#171B26] focus:outline-none focus:border-[#3659C9]"
                      autoFocus
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Due Date</label>
                      <input
                        type="date"
                        value={leadTaskDueDate}
                        onChange={(e) => setLeadTaskDueDate(e.target.value)}
                        className="w-full text-[13px] rounded-md border border-[#E7EAF0] bg-white px-3 py-2 text-[#171B26] tabular-nums focus:outline-none focus:border-[#3659C9]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#171B26] mb-1.5">Priority</label>
                      <Select
                        value={leadTaskPriority}
                        onValueChange={(val) => setLeadTaskPriority(val as any)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="urgent">Urgent</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-[#E7EAF0] bg-slate-50 flex items-center justify-end space-x-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setTaskLead(null)}
                    className="px-3.5 py-2 text-[13px] font-medium text-[#697386] hover:text-[#171B26] hover:bg-[#F1F3F7] rounded-md transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingLeadTask || !leadTaskTitle.trim()}
                    className="px-4 py-2 text-[13px] font-medium text-white bg-[#0A0D14] hover:bg-[#1E2433] rounded-md shadow-xs transition-colors disabled:opacity-50"
                  >
                    {isSavingLeadTask ? 'Adding...' : 'Connect & Add Task'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Lead Details Slide-Over Drawer */}
        <SlideOverDrawer
          open={Boolean(viewingLead)}
          onClose={() => setViewingLead(null)}
          title={viewingLead?.title ?? ''}
          subtitle={
            viewingLead
              ? [
                  viewingLead.organization?.name,
                  `Captured ${new Date(viewingLead.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}`,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : undefined
          }
          footer={
            viewingLead ? (
              <div className="w-full flex items-center justify-between gap-2">
                <div className="flex items-center space-x-1.5">
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = viewingLead;
                        setViewingLead(null);
                        handleDelete(target);
                      }}
                      className="px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors flex items-center space-x-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                  {viewingLead.status !== 'Converted' && canUpdate && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = viewingLead;
                        setViewingLead(null);
                        handleConvert(target);
                      }}
                      className="px-2.5 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-md transition-colors flex items-center space-x-1"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      <span>Convert</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center space-x-2">
                  {canUpdate && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = viewingLead;
                        setViewingLead(null);
                        handleOpenTaskForLead(target);
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-[#171B26] bg-white border border-[#E7EAF0] hover:bg-[#F1F3F7] rounded-md transition-colors flex items-center space-x-1.5"
                    >
                      <CheckSquare className="w-3.5 h-3.5 text-[#3659C9]" />
                      <span>Add Task</span>
                    </button>
                  )}
                  {canUpdate && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = viewingLead;
                        setViewingLead(null);
                        handleOpenEdit(target);
                      }}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0A0D14] hover:bg-[#1E2433] rounded-md transition-colors flex items-center space-x-1.5"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
              </div>
            ) : null
          }
        >
          {viewingLead && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 p-3.5 bg-[#F7F8FA] rounded-lg border border-[#E7EAF0]">
                <div>
                  <span className="text-[11px] font-medium text-[#697386]">Estimated Value</span>
                  <div className="text-lg font-semibold text-[#171B26] tabular-nums mt-0.5">
                    ₹{parseNumericValue(viewingLead.value).toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-[#697386]">Status &amp; Priority</span>
                  <div className="flex items-center gap-1.5 mt-1">
                    <StatusBadge
                      variant={
                        viewingLead.status === 'Converted'
                          ? 'success'
                          : viewingLead.status === 'Qualified'
                          ? 'info'
                          : viewingLead.status === 'Contacted'
                          ? 'warning'
                          : viewingLead.status === 'Lost'
                          ? 'danger'
                          : 'neutral'
                      }
                    >
                      {viewingLead.status}
                    </StatusBadge>
                    <StatusBadge
                      variant={
                        viewingLead.priority === 'Urgent'
                          ? 'danger'
                          : viewingLead.priority === 'High'
                          ? 'warning'
                          : 'neutral'
                      }
                    >
                      {viewingLead.priority}
                    </StatusBadge>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between py-2 border-b border-[#E7EAF0]">
                  <span className="text-xs text-[#697386]">Lead Owner</span>
                  <span className="text-xs font-medium text-[#171B26]">
                    {getOwnerLabel(viewingLead.assigned_to)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#E7EAF0]">
                  <span className="text-xs text-[#697386]">Company</span>
                  <span className="text-xs font-medium text-[#171B26]">
                    {viewingLead.company || 'Private Entity'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#E7EAF0]">
                  <span className="text-xs text-[#697386]">Email</span>
                  {viewingLead.email ? (
                    <a
                      href={`mailto:${viewingLead.email}`}
                      className="text-xs font-medium text-[#3659C9] hover:underline flex items-center space-x-1"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{viewingLead.email}</span>
                    </a>
                  ) : (
                    <span className="text-xs text-[#9AA2B1]">Not provided</span>
                  )}
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#E7EAF0]">
                  <span className="text-xs text-[#697386]">Phone</span>
                  {viewingLead.phone ? (
                    <a
                      href={`tel:${viewingLead.phone}`}
                      className="text-xs font-medium text-[#3659C9] hover:underline flex items-center space-x-1"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{viewingLead.phone}</span>
                    </a>
                  ) : (
                    <span className="text-xs text-[#9AA2B1]">Not provided</span>
                  )}
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-xs text-[#697386]">Source</span>
                  <span className="text-xs font-medium text-[#171B26]">{viewingLead.source}</span>
                </div>
              </div>
            </div>
          )}
        </SlideOverDrawer>

        {/* In-UI Confirmation Dialog */}
        <ConfirmDialog
          isOpen={confirmState.isOpen}
          title={confirmState.title}
          message={confirmState.message}
          confirmText={confirmState.confirmText}
          variant={confirmState.variant}
          onConfirm={() => confirmState.action?.()}
          onCancel={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
        />
      </div>
    </AppShell>
  );
}

