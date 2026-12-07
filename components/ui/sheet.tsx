'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: 'left' | 'right';
  children: React.ReactNode;
}

export function Sheet({ open, onOpenChange, side = 'right', children }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className={cn(
            'fixed inset-0 z-50 flex bg-slate-900/35 backdrop-blur-xs',
            side === 'left' ? 'justify-start' : 'justify-end'
          )}
          onClick={(e) => {
            if (e.target === e.currentTarget) onOpenChange(false);
          }}
          role="dialog"
          aria-modal="true"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SheetContent({
  className,
  side = 'right',
  children,
  onClose,
}: {
  className?: string;
  side?: 'left' | 'right';
  children: React.ReactNode;
  onClose?: () => void;
}) {
  const xOffset = side === 'left' ? '-100%' : '100%';
  return (
    <motion.div
      initial={{ x: xOffset }}
      animate={{ x: 0 }}
      exit={{ x: xOffset }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'relative w-full max-w-sm bg-white h-[100dvh] shadow-2xl flex flex-col',
        side === 'left' ? 'border-r border-[#E7EAF0]' : 'border-l border-[#E7EAF0]',
        className
      )}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-md text-[#697386] hover:text-[#171B26] hover:bg-[#F1F3F7] transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      )}
      {children}
    </motion.div>
  );
}

export function SheetHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 py-4 border-b border-[#E7EAF0] shrink-0', className)} {...props} />;
}

export function SheetTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn('text-sm font-semibold text-[#171B26]', className)} {...props} />;
}

export function SheetDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-xs text-[#697386] mt-0.5', className)} {...props} />;
}

export function SheetFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('px-5 py-3.5 border-t border-[#E7EAF0] bg-[#FAFBFD] shrink-0', className)}
      {...props}
    />
  );
}
