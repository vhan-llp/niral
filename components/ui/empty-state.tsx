import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="py-12 px-4 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div className="w-10 h-10 rounded-lg bg-[#F1F3F7] text-[#697386] flex items-center justify-center mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <p className="text-sm font-medium text-[#171B26]">{title}</p>
      {description && (
        <p className="text-xs text-[#697386] mt-1 max-w-sm">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
