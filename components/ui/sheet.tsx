'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className={cn(
            'fixed inset-0 !m-0 z-50 flex',
            side === 'left' ? 'justify-start' : 'justify-end'
          )}
          role="dialog"
          aria-modal="true"
        >
          {/* Dedicated Backdrop Overlay for 100% reliable click-outside handling */}
          <div
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 bg-[#0A0D14]/35 backdrop-blur-xs cursor-pointer"
            aria-hidden="true"
          />
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (!mounted) return null;
  return createPortal(content, document.body);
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
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'relative z-10 w-full max-w-sm bg-white h-[100dvh] shadow-2xl flex flex-col overflow-hidden',
        side === 'left' ? 'border-r border-[#E6E8EC]' : 'border-l border-[#E6E8EC]',
        className
      )}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-md text-[#646B7A] hover:text-[#0A0D14] hover:bg-[#F4F5F7] transition-colors cursor-pointer z-10"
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
  return <div className={cn('px-5 py-4 border-b border-[#E6E8EC] shrink-0', className)} {...props} />;
}

export function SheetTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn('text-sm font-semibold text-[#0A0D14]', className)} {...props} />;
}

export function SheetDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-xs text-[#646B7A] mt-0.5', className)} {...props} />;
}

export function SheetFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('px-5 py-3.5 border-t border-[#E6E8EC] bg-[#FAFAFA] shrink-0', className)}
      {...props}
    />
  );
}
