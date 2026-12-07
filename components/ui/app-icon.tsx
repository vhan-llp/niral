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

export function AppIcon({
  slugOrIcon,
  className,
}: {
  slugOrIcon?: string | null;
  className?: string;
}) {
  switch (slugOrIcon?.toLowerCase()) {
    case 'hrm':
    case 'people':
    case 'users':
    case 'usercheck':
      return <UserCheck className={className} />;
    case 'crm':
    case 'handshake':
    case 'target':
    case 'briefcase':
    default:
      return <Handshake className={className} />;
  }
}

export function getAppTileClass(slug?: string | null): string {
  switch (slug?.toLowerCase()) {
    case 'hrm':
    case 'people':
      return 'bg-[#0D9488] text-white';
    case 'crm':
    default:
      return 'bg-[#D97706] text-white';
  }
}

export function getAppDotClass(slug?: string | null): string {
  switch (slug?.toLowerCase()) {
    case 'hrm':
    case 'people':
      return 'bg-[#0D9488]';
    case 'crm':
    default:
      return 'bg-[#D97706]';
  }
}
