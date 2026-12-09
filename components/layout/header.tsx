'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, LayoutGrid, Menu, Search, Settings } from 'lucide-react';
import { useWorkspace } from '../providers/workspace-provider';
import { ProfileDrawer } from './profile-drawer';
import { AppsDrawer } from './apps-drawer';
import { CommandMenu } from './command-menu';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { getAppDotClass } from '../ui/app-icon';

interface HeaderProps {
  onOpenMobileSidebar?: () => void;
}

export function Header({ onOpenMobileSidebar }: HeaderProps) {
  const pathname = usePathname();
  const {
    currentUser,
    currentOrg,
    isSuperAdmin,
    isMultiOrgActive,
    isAllOrgsSelected,
    effectiveOrgIds,
  } = useWorkspace();
  const [profileOpen, setProfileOpen] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const isHrmContext =
    pathname.startsWith('/hrm') ||
    ((pathname === '/team' || pathname === '/settings') &&
      typeof window !== 'undefined' &&
      sessionStorage.getItem('niral_active_app') === 'hrm');

  const activeAppTitle = isHrmContext ? 'Niral People' : 'Niral CRM';
  const settingsHref = isHrmContext ? '/settings?app=hrm' : '/settings';
  const isSettingsActive = pathname === '/settings';

  return (
    <header className="h-14 border-b border-[#E6E8EC] bg-white px-3.5 sm:px-6 flex items-center justify-between gap-3 z-30 flex-shrink-0">
      {/* Left: Mobile/Tablet Sidebar Toggle + All Apps Drawer Trigger */}
      <div className="flex items-center gap-2 min-w-0 md:flex-1">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-1.5 -ml-1 rounded-md text-[#646B7A] hover:text-[#0A0D14] hover:bg-[#F4F5F7] transition-colors flex-shrink-0"
          aria-label="Open sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setAppsOpen(true)}
          className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-[#E6E8EC] bg-[#FAFAFA] hover:bg-[#F4F5F7] text-[#0A0D14] text-xs font-medium transition-colors cursor-pointer"
          aria-label="Open All Apps drawer"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-[#0A0D14]" />
          <span>All Apps</span>
          <span className="hidden sm:inline text-[#D0D5DD]">|</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[#646B7A] font-normal">
            <span className={`w-1.5 h-1.5 rounded-full ${getAppDotClass(isHrmContext ? 'hrm' : 'crm')}`} />
            {activeAppTitle}
          </span>
        </button>
      </div>

      {/* Center: Quick Jump (Cmd+K) */}
      <div className="hidden md:flex flex-1 justify-center max-w-sm">
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md border border-[#E7EAF0] bg-[#F7F8FA] hover:bg-[#F1F3F7] text-[#697386] hover:text-[#171B26] text-xs transition-colors cursor-pointer"
          aria-label="Quick jump"
          title="Quick jump (Ctrl+K)"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#9AA2B1]" />
            <span>Search or jump to...</span>
          </span>
          <kbd className="text-[10px] font-medium text-[#9AA2B1] bg-white border border-[#E7EAF0] px-1.5 py-0.5 rounded">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right: Mobile Jump, Settings & Profile */}
      <div className="flex items-center justify-end space-x-1.5 sm:space-x-2 shrink-0 md:flex-1">
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="md:hidden p-1.5 rounded-md border border-[#E7EAF0] bg-[#F7F8FA] hover:bg-[#F1F3F7] text-[#697386] hover:text-[#171B26] transition-colors cursor-pointer"
          aria-label="Quick jump"
        >
          <Search className="w-3.5 h-3.5" />
        </button>

        <Link
          href={settingsHref}
          className={`inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
            isSettingsActive
              ? 'bg-[#F4F5F7] text-[#0A0D14]'
              : 'text-[#646B7A] hover:text-[#0A0D14] hover:bg-[#F4F5F7]'
          }`}
          aria-label="Settings"
        >
          <Settings className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Settings</span>
        </Link>

        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="flex items-center space-x-2 p-1 pl-1.5 pr-2 rounded-md hover:bg-[#F1F3F7] transition-colors cursor-pointer"
          aria-label="Open profile and workspace switcher"
        >
          <Avatar className="h-7 w-7">
            <AvatarImage src={currentUser?.avatar_url} alt={currentUser?.full_name || 'User'} />
            <AvatarFallback>
              {currentUser?.full_name?.charAt(0) || currentUser?.email?.[0]?.toUpperCase() || 'U'}
            </AvatarFallback>
          </Avatar>
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-medium text-[#171B26] leading-tight">
              {currentUser?.full_name || 'Account'}
            </span>
            {isSuperAdmin && isMultiOrgActive ? (
              <span className="text-[10px] text-[#3659C9] font-medium leading-tight">
                {isAllOrgsSelected ? `All ${effectiveOrgIds.length} Orgs` : `${effectiveOrgIds.length} Orgs`}
              </span>
            ) : (
              <span className="text-[10px] text-[#697386] leading-tight">
                {currentOrg?.name || currentUser?.email}
              </span>
            )}
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-[#9AA2B1] hidden sm:block" />
        </button>
      </div>

      <AppsDrawer open={appsOpen} onOpenChange={setAppsOpen} />
      <ProfileDrawer open={profileOpen} onOpenChange={setProfileOpen} />
      <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} />
    </header>
  );
}
