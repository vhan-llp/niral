'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { getAppDotClass } from '../ui/app-icon';
import {
  LayoutDashboard,
  Users2,
  Target,
  Ticket,
  Package,
  BarChart3,
  CheckSquare,
  Activity,
  PieChart,
  Settings,
  UserCheck,
  X,
  Pin,
} from 'lucide-react';
import { useWorkspace } from '../providers/workspace-provider';
import { hasPermission, isBharatPlay } from '../../lib/permissions';

export interface SidebarNavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  navItems?: SidebarNavItem[];
  secondaryLabel?: string;
  secondaryItems?: SidebarNavItem[];
  brandLabel?: string;
  brandHref?: string;
}

export function Sidebar({
  mobileOpen = false,
  onMobileClose,
  navItems,
  secondaryLabel,
  secondaryItems,
  brandLabel,
  brandHref = '/',
}: SidebarProps) {
  const pathname = usePathname();
  const { currentOrg, currentRole, effectiveOrgIds, memberships, isSuperAdmin } = useWorkspace();

  // Desktop Pinned vs Collapsed hover state
  const [isPinned, setIsPinned] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem('niral_active_app', brandLabel ? 'hrm' : 'crm');
      const saved = localStorage.getItem('niral_sidebar_pinned');
      if (saved !== null) {
        setIsPinned(saved === 'true');
      }
    } catch {
      // ignore
    }
  }, [brandLabel]);

  const handleSetPinned = (pinned: boolean) => {
    setIsPinned(pinned);
    try {
      localStorage.setItem('niral_sidebar_pinned', String(pinned));
    } catch {
      // ignore
    }
  };

  const canViewTeam = currentRole === 'Owner' || currentRole === 'Admin' || currentRole === 'Manager';
  const isBharatPlayOrg = isSuperAdmin
    ? effectiveOrgIds.some((id) =>
        isBharatPlay(memberships.find((m) => m.organization.id === id)?.organization)
      )
    : isBharatPlay(currentOrg);

  const defaultCrmNavigation: SidebarNavItem[] = [
    { name: 'Dashboard', href: '/crm/dashboard', icon: LayoutDashboard },
    { name: 'Contacts', href: '/crm/contacts', icon: Users2 },
    { name: 'Leads', href: '/crm/leads', icon: Target },
    ...(isBharatPlayOrg
      ? [
          { name: 'Registrations', href: '/crm/registrations', icon: Ticket },
          { name: 'Orders', href: '/crm/orders', icon: Package },
        ]
      : []),
    { name: 'Deals', href: '/crm/deals', icon: BarChart3 },
    { name: 'Tasks', href: '/crm/tasks', icon: CheckSquare },
    { name: 'Activities', href: '/crm/activities', icon: Activity },
    { name: 'Reports', href: '/crm/reports', icon: PieChart },
    ...(canViewTeam ? [{ name: 'Team', href: '/team', icon: UserCheck }] : []),
  ];

  const navigation = navItems ?? defaultCrmNavigation;

  const renderContent = (collapsed: boolean) => {
    if (collapsed) {
      return (
        <>
          {/* Niral Brand Header (Collapsed: Icon only) */}
          <div className="flex items-center justify-center h-14 border-b border-[#E7EAF0] px-2 relative group flex-shrink-0">
            <Link
              href="/"
              className="hover:opacity-85 transition-opacity"
              title="Niral"
            >
              <img
                src="/niral-icon.png"
                alt="Niral"
                className="w-7 h-7 object-contain flex-shrink-0"
              />
            </Link>
          </div>

          {/* Navigation Items (Icons only with tooltips) */}
          <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-1">
            {[...navigation, ...(secondaryItems ?? [])].map((item) => {
              const itemPath = item.href.split('?')[0];
              const isRoot = itemPath === '/crm/dashboard' || itemPath === '/hrm';
              const isActive = pathname === itemPath || (!isRoot && pathname.startsWith(itemPath));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-center w-10 h-10 mx-auto rounded-md transition-colors relative group ${
                    isActive
                      ? 'bg-white text-[#0A0D14] font-medium shadow-[0_1px_2px_rgba(10,13,20,0.06)] border border-[#E6E8EC]'
                      : 'text-[#646B7A] hover:text-[#0A0D14] hover:bg-white/60'
                  }`}
                  aria-label={item.name}
                >
                  <item.icon className={`w-4 h-4 transition-colors flex-shrink-0 ${isActive ? 'text-[#0A0D14]' : 'text-[#646B7A]'}`} />
                  
                  {/* Floating Tooltip */}
                  <span className="pointer-events-none absolute left-full ml-2 px-2 py-1 rounded bg-[#0A0D14] text-white text-[11px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-50 shadow-md">
                    {item.name}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Pin button docked at bottom (Collapsed) */}
          <div className="p-2 border-t border-[#E7EAF0] bg-white mt-auto flex flex-col items-center flex-shrink-0">
            <button
              onClick={() => handleSetPinned(true)}
              className="w-8 h-8 flex items-center justify-center text-[#697386] hover:text-[#3659C9] hover:bg-[#F0F4FE] rounded-md transition-colors relative group border border-[#E7EAF0]"
              aria-label="Pin sidebar to stay open"
              title="Click to stay open (Pin)"
            >
              <Pin className="w-4 h-4" />
              <span className="pointer-events-none absolute left-full ml-2 px-2 py-1 rounded bg-[#171B26] text-white text-[11px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-50 shadow-md">
                Click to stay open (Pin)
              </span>
            </button>
          </div>
        </>
      );
    }

    return (
      <>
        {/* Niral Brand Header */}
        <div className="flex items-center justify-between px-4 h-14 border-b border-[#E7EAF0] flex-shrink-0">
          <Link
            href={brandHref}
            onClick={() => onMobileClose?.()}
            className="flex items-center space-x-2.5 hover:opacity-85 transition-opacity cursor-pointer group"
            title="Niral"
          >
            <img
              src="/niral-icon.png"
              alt="Niral"
              className="w-7 h-7 object-contain flex-shrink-0 group-hover:scale-105 transition-transform"
            />
            <img
              src="/niral-wordmark.png"
              alt="NIRAL"
              className="h-3.5 w-auto object-contain"
            />
            {brandLabel ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#646B7A]">
                <span className={`w-1.5 h-1.5 rounded-full ${getAppDotClass('hrm')}`} />
                {brandLabel}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#646B7A]">
                <span className={`w-1.5 h-1.5 rounded-full ${getAppDotClass('crm')}`} />
                CRM
              </span>
            )}
          </Link>
          <div className="flex items-center space-x-1">
            {/* Desktop Pin / Unpin Button */}
            <button
              onClick={() => handleSetPinned(!isPinned)}
              className={`hidden lg:flex p-1.5 rounded-md transition-colors ${
                isPinned
                  ? 'text-[#3659C9] bg-[#F0F4FE] hover:bg-[#E2EAFA]'
                  : 'text-[#697386] hover:text-[#3659C9] hover:bg-[#F0F4FE]'
              }`}
              title={isPinned ? 'Unpin sidebar (hover to expand)' : 'Pin sidebar to stay open'}
              aria-label={isPinned ? 'Unpin sidebar' : 'Pin sidebar'}
            >
              <Pin className={`w-4 h-4 ${isPinned ? 'fill-[#3659C9] rotate-45' : ''} transition-transform`} />
            </button>

            {onMobileClose && (
              <button
                onClick={onMobileClose}
                className="lg:hidden p-1.5 rounded-md text-[#697386] hover:text-[#171B26] hover:bg-[#F1F3F7] transition-colors"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-0.5">
          {navigation.map((item) => {
            const itemPath = item.href.split('?')[0];
            const isRoot = itemPath === '/crm/dashboard' || itemPath === '/hrm';
            const isActive = pathname === itemPath || (!isRoot && pathname.startsWith(itemPath));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => onMobileClose?.()}
                className={`relative flex items-center space-x-2.5 px-2.5 py-2 rounded-md text-[13px] transition-colors ${
                  isActive
                    ? 'text-[#0A0D14] font-medium'
                    : 'text-[#646B7A] hover:text-[#0A0D14] hover:bg-white/60 font-normal'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-md bg-white border border-[#E6E8EC] shadow-[0_1px_2px_rgba(10,13,20,0.05)]"
                  />
                )}
                <item.icon className={`relative z-10 w-4 h-4 transition-colors flex-shrink-0 ${isActive ? 'text-[#0A0D14]' : 'text-[#646B7A]'}`} />
                <span className="relative z-10">{item.name}</span>
              </Link>
            );
          })}

          {secondaryItems && secondaryItems.length > 0 && (
            <div className="pt-4 mt-4 border-t border-[#E7EAF0] space-y-0.5">
              {secondaryLabel && (
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8792A2]">
                  {secondaryLabel}
                </div>
              )}
              {secondaryItems.map((item) => {
                const itemPath = item.href.split('?')[0];
                const isActive = pathname === itemPath;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => onMobileClose?.()}
                    className={`relative flex items-center space-x-2.5 px-2.5 py-2 rounded-md text-[13px] transition-colors ${
                      isActive
                        ? 'text-[#0A0D14] font-medium'
                        : 'text-[#646B7A] hover:text-[#0A0D14] hover:bg-white/60 font-normal'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 rounded-md bg-white border border-[#E6E8EC] shadow-[0_1px_2px_rgba(10,13,20,0.05)]"
                      />
                    )}
                    <item.icon className={`relative z-10 w-4 h-4 transition-colors flex-shrink-0 ${isActive ? 'text-[#0A0D14]' : 'text-[#646B7A]'}`} />
                    <span className="relative z-10">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

      </>
    );
  };

  const isCollapsed = !isPinned && !isHovered;

  return (
    <>
      {/* Desktop Persistent Sidebar (in flex flow so it never overlaps content or Header) */}
      <aside
        onMouseEnter={() => !isPinned && setIsHovered(true)}
        onMouseLeave={() => !isPinned && setIsHovered(false)}
        className={`hidden lg:flex flex-col border-r border-[#E6E8EC] bg-[#F4F5F7] h-[100dvh] flex-shrink-0 transition-[width] duration-200 ease-in-out select-none ${
          isCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        {renderContent(isCollapsed)}
      </aside>

      {/* Mobile & Tablet Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden animate-in fade-in duration-150"
          onClick={onMobileClose}
        />
      )}

      {/* Mobile & Tablet Slide-over Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#F4F5F7] flex flex-col h-[100dvh] select-none shadow-2xl transition-transform duration-200 ease-in-out lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderContent(false)}
      </aside>
    </>
  );
}
