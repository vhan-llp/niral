'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  BarChart3,
  PieChart,
  Building2,
  Calendar,
  CalendarDays,
  CheckSquare,
  Clock,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Target,
  UserCheck,
  Users,
  Users2,
} from 'lucide-react';
import { Modal } from '../ui/modal';
import { useWorkspace } from '../providers/workspace-provider';
import { getAvailableAppsForMember, NiralApp } from '../../lib/services/app-service';

interface CommandItem {
  id: string;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandMenu({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { currentUser, currentOrg, memberships, switchOrganization, isSuperAdmin } = useWorkspace();
  const [query, setQuery] = useState('');
  const [apps, setApps] = useState<NiralApp[]>([]);

  useEffect(() => {
    if (!open || !currentOrg?.id || !currentUser?.id) return;
    let active = true;
    getAvailableAppsForMember(currentOrg.id, currentUser.id, isSuperAdmin).then((list) => {
      if (active) setApps(list);
    });
    return () => {
      active = false;
    };
  }, [open, currentOrg?.id, currentUser?.id, isSuperAdmin]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const go = (path: string, appSlug?: string) => {
    if (appSlug) {
      try {
        sessionStorage.setItem('niral_active_app', appSlug);
      } catch {}
    }
    onOpenChange(false);
    router.push(path);
  };

  const hasCrm = apps.some((a) => a.slug === 'crm');
  const hasHrm = apps.some((a) => a.slug === 'hrm');

  const items: CommandItem[] = [
    ...(hasCrm
      ? [
          { id: 'act-new-deal', label: 'New Deal', group: 'Quick Actions', icon: Plus, onSelect: () => go('/crm/deals?new=true', 'crm') },
          { id: 'act-new-contact', label: 'New Contact', group: 'Quick Actions', icon: Plus, onSelect: () => go('/crm/contacts?new=true', 'crm') },
          { id: 'act-new-activity', label: 'Log Activity Note', group: 'Quick Actions', icon: Activity, onSelect: () => go('/crm/activities', 'crm') },
        ]
      : []),
    ...(hasHrm
      ? [
          { id: 'act-new-leave', label: 'Request Leave or WFH', group: 'Quick Actions', icon: Plus, onSelect: () => go('/hrm?apply=true', 'hrm') },
        ]
      : []),
    ...(hasCrm
      ? [
          { id: 'crm-dash', label: 'CRM Dashboard', group: 'Niral CRM', icon: LayoutDashboard, onSelect: () => go('/crm/dashboard', 'crm') },
          { id: 'crm-contacts', label: 'Contacts & Companies', group: 'Niral CRM', icon: Users2, onSelect: () => go('/crm/contacts', 'crm') },
          { id: 'crm-leads', label: 'Leads', group: 'Niral CRM', icon: Target, onSelect: () => go('/crm/leads', 'crm') },
          { id: 'crm-deals', label: 'Deals Pipeline', group: 'Niral CRM', icon: BarChart3, onSelect: () => go('/crm/deals', 'crm') },
          { id: 'crm-tasks', label: 'Tasks', group: 'Niral CRM', icon: CheckSquare, onSelect: () => go('/crm/tasks', 'crm') },
          { id: 'crm-activities', label: 'Activity Timeline', group: 'Niral CRM', icon: Activity, onSelect: () => go('/crm/activities', 'crm') },
          { id: 'crm-reports', label: 'CRM Reports', group: 'Niral CRM', icon: PieChart, onSelect: () => go('/crm/reports', 'crm') },
        ]
      : []),
    ...(hasHrm
      ? [
          { id: 'hrm-leave', label: 'Leave & WFH', group: 'Niral People', icon: Calendar, onSelect: () => go('/hrm', 'hrm') },
          { id: 'hrm-calendar', label: 'Team Calendar', group: 'Niral People', icon: CalendarDays, onSelect: () => go('/hrm/calendar', 'hrm') },
          { id: 'hrm-requests', label: 'Team Requests', group: 'Niral People', icon: UserCheck, onSelect: () => go('/hrm/team-requests', 'hrm') },
          { id: 'hrm-attendance', label: 'Attendance', group: 'Niral People', icon: Clock, onSelect: () => go('/hrm/attendance', 'hrm') },
          { id: 'hrm-employees', label: 'People Directory', group: 'Niral People', icon: Users, onSelect: () => go('/hrm/employees', 'hrm') },
          { id: 'hrm-holidays', label: 'Public Holidays', group: 'Niral People', icon: CalendarDays, onSelect: () => go('/hrm/holidays', 'hrm') },
          { id: 'hrm-reports', label: 'People Reports', group: 'Niral People', icon: PieChart, onSelect: () => go('/hrm/reports', 'hrm') },
        ]
      : []),
    { id: 'nav-team', label: 'Team & Invites', group: 'General', icon: UserCheck, onSelect: () => go('/team') },
    { id: 'nav-settings', label: 'Settings', group: 'General', icon: Settings, onSelect: () => go('/settings') },
    ...memberships
      .filter((m) => m.status === 'approved' && m.organization.id !== currentOrg?.id)
      .map((m) => ({
        id: `org-${m.organization.id}`,
        label: `Switch to ${m.organization.name}`,
        group: 'Workspaces',
        icon: Building2,
        onSelect: () => {
          onOpenChange(false);
          switchOrganization(m.organization.id);
        },
      })),
  ];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter(
        (i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
      )
    : items;

  return (
    <Modal open={open} onClose={() => onOpenChange(false)} title="Command Menu" maxWidth="md">
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#9AA2B1] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, page, or workspace..."
            className="w-full h-9 pl-9 pr-3 text-xs rounded-md border border-[#E6E8EC] bg-[#FAFAFA] text-[#0A0D14] placeholder:text-[#9AA2B1] focus:outline-none focus:bg-white focus:border-[#0A0D14]"
          />
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-[#F4F5F7]">
          {filtered.length === 0 ? (
            <p className="text-xs text-[#646B7A] py-6 text-center">No matching commands.</p>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onSelect}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-md hover:bg-[#F4F5F7] text-left transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-xs font-medium text-[#0A0D14]">
                    <Icon className="w-3.5 h-3.5 text-[#646B7A]" />
                    <span>{item.label}</span>
                  </span>
                  <span className="text-[11px] text-[#646B7A]">{item.group}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
