'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Building2,
  ArrowLeft,
  Search,
  Power,
  AlertTriangle,
  UserPlus,
  Copy,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  X,
  Check,
} from 'lucide-react';
import { useWorkspace } from '../../../components/providers/workspace-provider';
import { toast } from '../../../lib/stores/toast-store';
import { ToastContainer } from '../../../components/ui/toast-container';
import { Skeleton } from '../../../components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select';

interface OrgOverviewRow {
  id: string;
  name: string;
  slug: string;
  is_disabled?: boolean;
  enabledApps: string[];
}

interface AppRequestRow {
  id: string;
  requester_name: string | null;
  requester_email: string;
  organization_name: string;
  organization_id: string | null;
  requested_apps: string[];
  note: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

interface CreationInviteRow {
  id: string;
  email: string;
  token: string;
  note: string | null;
  allowed_apps?: string[];
  status: 'pending' | 'used' | 'revoked' | 'expired';
  created_at: string;
}

type MainTab = 'orgs' | 'requests' | 'invites';
type OrgFilter = 'all' | 'crm' | 'hrm' | 'active' | 'disabled';

interface PendingConfirm {
  type: 'app' | 'org' | 'delete_org';
  orgId: string;
  orgName: string;
  appSlug?: string;
  nextValue?: boolean;
}

export default function SuperAdminOverviewPage() {
  const { currentUser, isLoading } = useWorkspace();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [organizations, setOrganizations] = useState<OrgOverviewRow[]>([]);
  const [requests, setRequests] = useState<AppRequestRow[]>([]);
  const [invites, setInvites] = useState<CreationInviteRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<MainTab>('orgs');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<OrgFilter>('all');
  const [confirmAction, setConfirmAction] = useState<PendingConfirm | null>(null);
  const [processing, setProcessing] = useState(false);

  // Per-request editable app grants before approval
  const [grantMap, setGrantMap] = useState<Record<string, { crm: boolean; hrm: boolean }>>({});

  // Creation Invite form + edit modal
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteNote, setInviteNote] = useState('');
  const [inviteApps, setInviteApps] = useState<{ crm: boolean; hrm: boolean }>({
    crm: true,
    hrm: true,
  });
  const [sendingInvite, setSendingInvite] = useState(false);
  const [lastCreatedLink, setLastCreatedLink] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editingInvite, setEditingInvite] = useState<CreationInviteRow | null>(null);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/admin/app-requests');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load');
      setAuthorized(Boolean(json.isSuperAdmin));
      setOrganizations(json.organizations ?? []);
      const reqs: AppRequestRow[] = json.requests ?? [];
      setRequests(reqs);
      setInvites(json.creationInvites ?? []);

      const nextGrants: Record<string, { crm: boolean; hrm: boolean }> = {};
      reqs.forEach((r) => {
        nextGrants[r.id] = {
          crm: r.requested_apps.includes('crm'),
          hrm: r.requested_apps.includes('hrm'),
        };
      });
      setGrantMap(nextGrants);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load Super Admin console');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoading) {
      if (currentUser) {
        loadData();
      } else {
        setAuthorized(false);
        setLoading(false);
      }
    }
  }, [isLoading, currentUser, loadData]);

  async function executeConfirmedAction() {
    if (!confirmAction) return;
    setProcessing(true);
    try {
      const payload =
        confirmAction.type === 'app'
          ? {
              action: 'toggle_org_app',
              organizationId: confirmAction.orgId,
              appSlug: confirmAction.appSlug,
              enabled: confirmAction.nextValue,
            }
          : confirmAction.type === 'delete_org'
            ? {
                action: 'delete_org',
                organizationId: confirmAction.orgId,
              }
            : {
                action: 'toggle_org_disabled',
                organizationId: confirmAction.orgId,
                is_disabled: confirmAction.nextValue,
              };

      const res = await fetch('/api/admin/app-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update');

      toast.success(
        confirmAction.type === 'app'
          ? `${confirmAction.appSlug?.toUpperCase()} ${confirmAction.nextValue ? 'enabled' : 'disabled'} for ${confirmAction.orgName}`
          : confirmAction.type === 'delete_org'
            ? `Organization "${confirmAction.orgName}" deleted`
            : `${confirmAction.orgName} ${confirmAction.nextValue ? 'disabled' : 'enabled'}`
      );
      setConfirmAction(null);
      loadData(true);
    } catch (err: any) {
      toast.error(err?.message || 'Action failed');
    } finally {
      setProcessing(false);
    }
  }

  async function handleReviewRequest(requestId: string, status: 'approved' | 'rejected') {
    const grant = grantMap[requestId] ?? { crm: true, hrm: false };
    const approved_apps: string[] = [];
    if (grant.crm) approved_apps.push('crm');
    if (grant.hrm) approved_apps.push('hrm');

    if (status === 'approved' && approved_apps.length === 0) {
      toast.error('Select at least one app (CRM or HRM) to grant.');
      return;
    }

    try {
      const res = await fetch('/api/admin/app-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, status, approved_apps }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to review request');
      toast.success(`Access request ${status}`);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to review request');
    }
  }

  function buildInviteUrl(email: string, allowedApps?: string[]) {
    const appQuery =
      allowedApps?.length === 1 ? `&app=${encodeURIComponent(allowedApps[0])}` : '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/onboarding?mode=signup&email=${encodeURIComponent(email)}${appQuery}`;
  }

  function buildInviteMessage(email: string, allowedApps?: string[]) {
    const url = buildInviteUrl(email, allowedApps);
    const list = allowedApps?.length ? allowedApps : ['crm', 'hrm'];
    const appLabel =
      list.length === 1
        ? list[0] === 'hrm'
          ? 'LMS'
          : 'CRM'
        : 'CRM & LMS';
    return `Hey! You're invited to create your ${appLabel} workspace on Niral. Use this link to sign up and get started:\n${url}`;
  }

  async function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    const allowed_apps: string[] = [];
    if (inviteApps.crm) allowed_apps.push('crm');
    if (inviteApps.hrm) allowed_apps.push('hrm');
    if (allowed_apps.length === 0) {
      toast.error('Select at least one app (CRM or HRM).');
      return;
    }

    setSendingInvite(true);
    try {
      const res = await fetch('/api/admin/app-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_invite',
          email: inviteEmail.trim(),
          allowed_apps,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create invite');
      const emailTrimmed = inviteEmail.trim();
      toast.success(`Creation invite generated for ${emailTrimmed}`);
      setLastCreatedLink(buildInviteMessage(emailTrimmed, allowed_apps));
      setInviteEmail('');
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create invite');
    } finally {
      setSendingInvite(false);
    }
  }

  async function handleSaveInviteEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingInvite) return;
    const allowed_apps = editingInvite.allowed_apps ?? ['crm', 'hrm'];
    if (allowed_apps.length === 0) {
      toast.error('Select at least one app (CRM or HRM).');
      return;
    }
    try {
      const res = await fetch('/api/admin/app-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_invite',
          inviteId: editingInvite.id,
          status: editingInvite.status,
          allowed_apps,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update invite');
      toast.success('Invite updated');
      setEditingInvite(null);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update invite');
    }
  }

  async function handleDeleteInvite(inviteId: string) {
    try {
      const res = await fetch('/api/admin/app-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_invite', inviteId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete invite');
      toast.success('Invite deleted');
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete invite');
    }
  }

  async function handleCopy(text: string, key: string) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const el = document.createElement('textarea');
        el.value = text;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedKey(key);
      toast.success('Invite link copied to clipboard');
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      toast.error('Failed to copy link');
    }
  }

  function copyInviteLink(email: string, id: string, allowedApps?: string[]) {
    handleCopy(buildInviteMessage(email, allowedApps), id);
  }

  const filteredOrgs = organizations.filter((org) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || org.name.toLowerCase().includes(q) || org.slug.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filter === 'crm') return org.enabledApps.includes('crm');
    if (filter === 'hrm') return org.enabledApps.includes('hrm');
    if (filter === 'active') return !org.is_disabled;
    if (filter === 'disabled') return Boolean(org.is_disabled);
    return true;
  });

  const pendingReqCount = requests.filter((r) => r.status === 'pending').length;

  return (
    <div className="min-h-screen bg-slate-50 text-foreground">
      <header className="bg-white border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/apps"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            App Launcher
          </Link>
          <span className="text-border">|</span>
          <div className="flex items-center gap-2 font-semibold text-sm">
            <ShieldCheck className="w-4 h-4 text-primary" />
            Super Admin Console
          </div>
        </div>
        <span className="text-xs text-muted-foreground">{currentUser?.email}</span>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {loading ? (
          <div className="space-y-6">
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="rounded-xl border border-border bg-white p-4 space-y-2">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-7 w-14" />
                </div>
              ))}
            </section>
            <div className="flex flex-wrap gap-2 border-b border-border pb-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-8 w-36 rounded-lg" />
              ))}
            </div>
            <section className="rounded-xl border border-border bg-white overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
                <Skeleton className="h-4 w-36" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-44 rounded-lg" />
                  <Skeleton className="h-8 w-52 rounded-lg" />
                </div>
              </div>
              <div className="divide-y divide-border">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-44" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-7 w-24 rounded-lg" />
                      <Skeleton className="h-7 w-24 rounded-lg" />
                      <Skeleton className="h-7 w-24 rounded-lg" />
                      <Skeleton className="h-7 w-20 rounded-lg" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : authorized === false ? (
          <div className="rounded-xl border border-border bg-white p-8 text-center">
            <p className="font-medium">Super Admin access required</p>
            <p className="text-sm text-muted-foreground mt-1">
              Only Niral Super Admins can view and manage organizations, access requests, and invites.
            </p>
          </div>
        ) : (
          <>
            {/* Platform Overview Stats */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-xl border border-border bg-white p-4">
                <div className="text-xs text-muted-foreground">Total Organizations</div>
                <div className="text-2xl font-semibold mt-1">{organizations.length}</div>
              </div>
              <div className="rounded-xl border border-border bg-white p-4">
                <div className="text-xs text-muted-foreground">Using CRM / HRM</div>
                <div className="text-2xl font-semibold mt-1">
                  {organizations.filter((o) => o.enabledApps.includes('crm')).length} /{' '}
                  {organizations.filter((o) => o.enabledApps.includes('hrm')).length}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-white p-4">
                <div className="text-xs text-muted-foreground">Pending Access Requests</div>
                <div className="text-2xl font-semibold mt-1 text-primary">{pendingReqCount}</div>
              </div>
              <div className="rounded-xl border border-border bg-white p-4">
                <div className="text-xs text-muted-foreground">Creation Invites</div>
                <div className="text-2xl font-semibold mt-1">{invites.length}</div>
              </div>
            </section>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-border pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('orgs')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeTab === 'orgs'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-white border border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                Organizations & Apps ({organizations.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeTab === 'requests'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-white border border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                Access Requests ({pendingReqCount} pending)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('invites')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeTab === 'invites'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-white border border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                Creation Invites ({invites.length})
              </button>
            </div>

            {/* TAB 1: Organizations & Apps */}
            {activeTab === 'orgs' && (
              <section className="rounded-xl border border-border bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Building2 className="w-4 h-4 text-primary" />
                    Organizations ({filteredOrgs.length})
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search organizations..."
                        className="pl-8 pr-3 py-1.5 rounded-lg border border-border bg-background text-xs w-52"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'crm', label: 'CRM' },
                          { id: 'hrm', label: 'HRM' },
                          { id: 'active', label: 'Active' },
                          { id: 'disabled', label: 'Disabled' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setFilter(tab.id)}
                          className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                            filter === tab.id
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {filteredOrgs.length === 0 ? (
                  <div className="p-8 text-center text-sm text-muted-foreground">
                    No organizations match your filter.
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {filteredOrgs.map((org) => {
                      const hasCrm = org.enabledApps.includes('crm');
                      const hasHrm = org.enabledApps.includes('hrm');
                      return (
                        <div
                          key={org.id}
                          className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-sm"
                        >
                          <div>
                            <div className="font-medium flex items-center gap-2">
                              <span>{org.name}</span>
                              <span
                                className={`text-[11px] font-medium ${
                                  org.is_disabled ? 'text-red-600' : 'text-emerald-600'
                                }`}
                              >
                                · {org.is_disabled ? 'Currently Disabled' : 'Active'}
                              </span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5">/{org.slug}</div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  type: 'app',
                                  orgId: org.id,
                                  orgName: org.name,
                                  appSlug: 'crm',
                                  nextValue: !hasCrm,
                                })
                              }
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
                                hasCrm
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'bg-secondary hover:bg-secondary/80 text-secondary-foreground border border-border'
                              }`}
                            >
                              {hasCrm ? 'Disable CRM' : 'Enable CRM'}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  type: 'app',
                                  orgId: org.id,
                                  orgName: org.name,
                                  appSlug: 'hrm',
                                  nextValue: !hasHrm,
                                })
                              }
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
                                hasHrm
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'bg-secondary hover:bg-secondary/80 text-secondary-foreground border border-border'
                              }`}
                            >
                              {hasHrm ? 'Disable HRM' : 'Enable HRM'}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  type: 'org',
                                  orgId: org.id,
                                  orgName: org.name,
                                  nextValue: !org.is_disabled,
                                })
                              }
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
                                org.is_disabled
                                  ? 'bg-primary hover:opacity-90 text-primary-foreground'
                                  : 'bg-red-600 hover:bg-red-700 text-white'
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                              {org.is_disabled ? 'Enable Org' : 'Disable Org'}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  type: 'delete_org',
                                  orgId: org.id,
                                  orgName: org.name,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-200 bg-white text-red-600 hover:bg-red-50 shadow-xs transition-colors cursor-pointer"
                              title={`Delete ${org.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: User Account & App Access Requests */}
            {activeTab === 'requests' && (
              <section className="rounded-xl border border-border bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-border font-semibold text-sm">
                  User Workspace & App Requests ({requests.length})
                </div>
                {requests.length === 0 ? (
                  <div className="p-8 text-center text-sm text-muted-foreground">
                    No account/workspace requests submitted yet.
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {requests.map((req) => {
                      const grant = grantMap[req.id] ?? { crm: true, hrm: false };
                      return (
                        <div
                          key={req.id}
                          className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-sm"
                        >
                          <div>
                            <div className="font-medium flex flex-wrap items-center gap-2">
                              <span>{req.organization_name}</span>
                              <span className="text-xs text-muted-foreground">
                                ({req.organization_id ? 'Existing org' : 'New organization'})
                              </span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              Requested by {req.requester_name || req.requester_email} ({req.requester_email})
                              {req.note ? ` · "${req.note}"` : ''}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            {req.status === 'pending' ? (
                              <>
                                <div className="flex items-center gap-3 text-xs border border-border rounded-lg px-3 py-1.5 bg-slate-50">
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                                    <input
                                      type="checkbox"
                                      checked={grant.crm}
                                      onChange={(e) =>
                                        setGrantMap((m) => ({
                                          ...m,
                                          [req.id]: { ...grant, crm: e.target.checked },
                                        }))
                                      }
                                    />
                                    CRM
                                  </label>
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                                    <input
                                      type="checkbox"
                                      checked={grant.hrm}
                                      onChange={(e) =>
                                        setGrantMap((m) => ({
                                          ...m,
                                          [req.id]: { ...grant, hrm: e.target.checked },
                                        }))
                                      }
                                    />
                                    HRM
                                  </label>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleReviewRequest(req.id, 'approved')}
                                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Grant Access
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReviewRequest(req.id, 'rejected')}
                                  className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-muted capitalize">
                                {req.status === 'approved' ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <XCircle className="w-3.5 h-3.5 text-red-600" />
                                )}
                                {req.status} ({req.requested_apps.join(', ').toUpperCase()})
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB 3: Organization Creation Invites */}
            {activeTab === 'invites' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleCreateInvite}
                  className="rounded-xl border border-border bg-white p-5 space-y-4"
                >
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <UserPlus className="w-4 h-4 text-primary" />
                    Invite User to Create Organization
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="email"
                      required
                      placeholder="Invitee Email (e.g. partner@company.com)"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-xs sm:col-span-2"
                    />
                    <button
                      type="submit"
                      disabled={sendingInvite}
                      className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {sendingInvite ? 'Generating...' : 'Authorize & Generate Invite'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="font-medium text-muted-foreground">Allowed Apps:</span>
                    <label className="inline-flex items-center gap-1.5 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inviteApps.crm}
                        onChange={(e) => setInviteApps((a) => ({ ...a, crm: e.target.checked }))}
                      />
                      CRM
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inviteApps.hrm}
                        onChange={(e) => setInviteApps((a) => ({ ...a, hrm: e.target.checked }))}
                      />
                      LMS
                    </label>
                  </div>

                  {lastCreatedLink && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-emerald-800">Invitation Link Ready</div>
                        <code className="block truncate text-emerald-700 mt-0.5 select-all">
                          {lastCreatedLink}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(lastCreatedLink, 'latest')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-600 text-white font-medium cursor-pointer shrink-0"
                      >
                        {copiedKey === 'latest' ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </form>

                <section className="rounded-xl border border-border bg-white overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-border font-semibold text-sm">
                    All Creation Invites ({invites.length})
                  </div>
                  {invites.length === 0 ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">
                      No creation invitations sent yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {invites.map((inv) => {
                        const inviteUrl = buildInviteUrl(inv.email, inv.allowed_apps);
                        const allowedList = inv.allowed_apps?.length ? inv.allowed_apps : ['crm', 'hrm'];
                        return (
                        <div
                          key={inv.id}
                          className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-medium flex flex-wrap items-center gap-2">
                              <span>{inv.email}</span>
                              {allowedList.map((a) => (
                                <span
                                  key={a}
                                  className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold uppercase"
                                >
                                  {a}
                                </span>
                              ))}
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                                  inv.status === 'pending'
                                    ? 'bg-amber-50 text-amber-700'
                                    : inv.status === 'used'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-red-50 text-red-700'
                                }`}
                              >
                                {inv.status === 'pending' && <Clock className="w-3 h-3" />}
                                {inv.status}
                              </span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {inv.note ? `${inv.note} · ` : ''}
                              Created {new Date(inv.created_at).toLocaleDateString()}
                            </div>
                            <code className="block truncate text-[11px] text-[#3659C9] bg-slate-50 border border-border rounded px-2 py-1 mt-1.5 select-all max-w-xl">
                              {inviteUrl}
                            </code>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => copyInviteLink(inv.email, inv.id, inv.allowed_apps)}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                                copiedKey === inv.id
                                  ? 'border-emerald-500/40 bg-emerald-50 text-emerald-700'
                                  : 'border-border hover:bg-muted'
                              }`}
                            >
                              {copiedKey === inv.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  Copied!
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy Link
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingInvite(inv)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteInvite(inv.id)}
                              className="p-1.5 rounded-lg border border-border text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Delete invite"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>

      {/* Edit Invite Modal */}
      {editingInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-semibold">Edit Invite: {editingInvite.email}</h3>
              <button
                type="button"
                onClick={() => setEditingInvite(null)}
                className="p-1 rounded-lg text-muted-foreground hover:bg-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveInviteEdit} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium mb-1">Status</label>
                <Select
                  value={editingInvite.status}
                  onValueChange={(val) =>
                    setEditingInvite({
                      ...editingInvite,
                      status: val as CreationInviteRow['status'],
                    })
                  }
                  disabled={editingInvite.status === 'used'}
                >
                  <SelectTrigger className="h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending (Active)</SelectItem>
                    <SelectItem value="revoked">Revoked</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                    {editingInvite.status === 'used' && <SelectItem value="used">Used</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Allowed Apps</label>
                <div className="flex items-center gap-4 text-xs pt-1">
                  {(['crm', 'hrm'] as const).map((slug) => {
                    const currentApps = editingInvite.allowed_apps ?? ['crm', 'hrm'];
                    const checked = currentApps.includes(slug);
                    return (
                      <label key={slug} className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? Array.from(new Set([...currentApps, slug]))
                              : currentApps.filter((a) => a !== slug);
                            setEditingInvite({ ...editingInvite, allowed_apps: next });
                          }}
                        />
                        {slug.toUpperCase()}
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setEditingInvite(null)}
                  className="px-4 py-2 rounded-lg border border-border text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Popup Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold">
                  {confirmAction.type === 'app'
                    ? `${confirmAction.nextValue ? 'Enable' : 'Disable'} ${confirmAction.appSlug?.toUpperCase()}?`
                    : confirmAction.type === 'delete_org'
                      ? 'Delete Organization?'
                      : `${confirmAction.nextValue ? 'Disable' : 'Enable'} Organization?`}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {confirmAction.type === 'app'
                    ? `Do you want to ${confirmAction.nextValue ? 'enable' : 'disable'} ${confirmAction.appSlug?.toUpperCase()} for "${confirmAction.orgName}"?`
                    : confirmAction.type === 'delete_org'
                      ? `Are you sure you want to permanently delete "${confirmAction.orgName}"? This will remove the organization, its members, and all associated workspace data. This action cannot be undone.`
                      : confirmAction.nextValue
                        ? `Do you want to disable "${confirmAction.orgName}"? Users will see that the organization is currently disabled, and no data will be deleted.`
                        : `Do you want to re-enable "${confirmAction.orgName}" so members can access their workspace again?`}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={processing}
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-lg border border-border text-xs font-medium hover:bg-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={executeConfirmedAction}
                className={`px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${
                  confirmAction.type === 'delete_org' ||
                  (confirmAction.type === 'org' && confirmAction.nextValue) ||
                  (confirmAction.type === 'app' && !confirmAction.nextValue)
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-primary hover:opacity-90 text-primary-foreground'
                }`}
              >
                {processing
                  ? confirmAction.type === 'delete_org'
                    ? 'Deleting...'
                    : 'Updating...'
                  : confirmAction.type === 'delete_org'
                    ? 'Yes, Delete'
                    : 'Yes, Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
      <ToastContainer />
    </div>
  );
}
