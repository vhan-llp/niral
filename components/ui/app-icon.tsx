import { Handshake, UserCheck, LucideIcon } from 'lucide-react';

export function getAppIcon(slugOrIcon?: string | null): LucideIcon {
  switch (slugOrIcon?.toLowerCase()) {
    case 'hrm':
    case 'people':
    case 'users':
    case 'usercheck':
      return UserCheck;
    case 'crm':
    case 'handshake':
    case 'target':
    case 'briefcase':
    default:
      return Handshake;
  }
}

export function getAppTileClass(slug?: string | null): string {
  switch (slug?.toLowerCase()) {
    case 'hrm':
    case 'people':
      return 'bg-indigo-600 text-white shadow-indigo-600/25';
    case 'crm':
    default:
      return 'bg-[#3659C9] text-white shadow-[#3659C9]/25';
  }
}
