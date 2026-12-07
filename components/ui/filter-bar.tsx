'use client';

import React, { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
  children?: React.ReactNode;
  rightContent?: React.ReactNode;
}

export function FilterBar({
  search,
  onSearchChange,
  placeholder = 'Search...',
  children,
  rightContent,
}: FilterBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="bg-white px-3 py-2.5 rounded-lg border border-[#E7EAF0] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 min-w-0">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-[#9AA2B1] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            placeholder={placeholder}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full h-8 pl-8 pr-8 text-xs rounded-md border border-[#E7EAF0] bg-white text-[#171B26] placeholder:text-[#9AA2B1] focus:outline-none focus:border-[#3659C9] transition-colors"
          />
          {search ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#9AA2B1] hover:text-[#171B26] rounded"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-medium text-[#9AA2B1] bg-[#F7F8FA] border border-[#E7EAF0] rounded pointer-events-none">
              /
            </kbd>
          )}
        </div>
        {children}
      </div>
      {rightContent && (
        <div className="flex items-center gap-2 w-full md:w-auto max-w-full overflow-x-auto no-scrollbar shrink-0">
          {rightContent}
        </div>
      )}
    </div>
  );
}
