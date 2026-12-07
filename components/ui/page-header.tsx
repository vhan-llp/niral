import React from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="min-w-0">
        <h1
          className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#0A0D14] truncate"
          style={{ fontFamily: 'var(--font-jakarta), var(--font-inter), sans-serif' }}
        >
          {title}
        </h1>
        {description && (
          <p className="text-[13px] text-[#646B7A] mt-0.5">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
