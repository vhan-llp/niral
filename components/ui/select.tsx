'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

interface SelectContextType {
  value: string;
  onValueChange: (val: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  disabled?: boolean;
  labels: Record<string, React.ReactNode>;
  registerLabel: (val: string, label: React.ReactNode) => void;
}

const SelectContext = createContext<SelectContextType | null>(null);

export function Select({
  value,
  onValueChange,
  disabled = false,
  children,
}: {
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [labels, setLabels] = useState<Record<string, React.ReactNode>>({});
  const containerRef = useRef<HTMLDivElement>(null);

  const registerLabel = React.useCallback((val: string, label: React.ReactNode) => {
    setLabels((prev) => (prev[val] === label ? prev : { ...prev, [val]: label }));
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <SelectContext.Provider
      value={{
        value,
        onValueChange,
        open,
        setOpen,
        disabled,
        labels,
        registerLabel,
      }}
    >
      <div ref={containerRef} className="relative w-full">
        {children}
      </div>
    </SelectContext.Provider>
  );
}

export function SelectTrigger({
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const ctx = useContext(SelectContext);
  if (!ctx) throw new Error('SelectTrigger must be used within Select');

  return (
    <button
      type="button"
      disabled={ctx.disabled || props.disabled}
      onClick={() => ctx.setOpen(!ctx.open)}
      aria-expanded={ctx.open}
      className={cn(
        'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-[#E7EAF0] bg-white px-3 py-1.5 text-xs font-medium text-[#171B26] transition-colors hover:bg-[#FAFBFD] focus:outline-none focus:border-[#3659C9] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
        className
      )}
      {...props}
    >
      <span className="truncate text-left flex-1">{children}</span>
      <ChevronDown
        className={cn(
          'w-3.5 h-3.5 text-[#697386] shrink-0 transition-transform duration-150',
          ctx.open && 'rotate-180'
        )}
      />
    </button>
  );
}

export function SelectValue({ placeholder = 'Select...' }: { placeholder?: string }) {
  const ctx = useContext(SelectContext);
  if (!ctx) throw new Error('SelectValue must be used within Select');

  const label = ctx.labels[ctx.value];
  if (label !== undefined) return <>{label}</>;
  if (ctx.value) return <>{ctx.value}</>;
  return <span className="text-[#9AA2B1]">{placeholder}</span>;
}

export function SelectContent({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ctx = useContext(SelectContext);
  if (!ctx) throw new Error('SelectContent must be used within Select');

  return (
    <>
      {/* Hidden mount so labels register even when closed */}
      {!ctx.open && <div className="hidden">{children}</div>}
      <AnimatePresence>
        {ctx.open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            className={cn(
              'absolute left-0 right-0 top-full mt-1 z-50 max-h-60 overflow-y-auto rounded-md border border-[#E7EAF0] bg-white p-1 shadow-lg',
              className
            )}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export function SelectItem({
  value,
  children,
  className,
}: {
  value: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ctx = useContext(SelectContext);
  if (!ctx) throw new Error('SelectItem must be used within Select');

  useEffect(() => {
    ctx.registerLabel(value, children);
  }, [ctx, value, children]);

  const isSelected = ctx.value === value;

  return (
    <button
      type="button"
      onClick={() => {
        ctx.onValueChange(value);
        ctx.setOpen(false);
      }}
      className={cn(
        'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-xs text-left transition-colors cursor-pointer',
        isSelected
          ? 'bg-[#F0F4FE] text-[#3659C9] font-medium'
          : 'text-[#171B26] hover:bg-[#F7F8FA]',
        className
      )}
    >
      <span className="truncate">{children}</span>
      {isSelected && <Check className="w-3.5 h-3.5 text-[#3659C9] shrink-0" />}
    </button>
  );
}
