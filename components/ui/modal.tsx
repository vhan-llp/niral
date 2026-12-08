'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { UnsavedChangesBanner, useUnsavedGuard } from './unsaved-guard';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
  isDirty?: boolean;
  onSave?: () => void | Promise<void>;
}

const MAX_WIDTH_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'md',
  isDirty,
  onSave,
}: ModalProps) {
  const [mounted, setMounted] = useState(false);

  const {
    containerRef,
    showPrompt,
    attention,
    saving,
    canSaveAndLeave,
    attemptClose,
    discardAndLeave,
    stay,
    saveAndLeave,
    markDirty,
  } = useUnsavedGuard({ open, onClose, isDirty, onSave });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') attemptClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, attemptClose]);

  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="fixed inset-0 !m-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div
            onClick={attemptClose}
            className="fixed inset-0 bg-[#0A0D14]/35 backdrop-blur-xs cursor-pointer"
            aria-hidden="true"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={`relative z-10 w-full ${MAX_WIDTH_CLASSES[maxWidth]} bg-white rounded-lg border border-[#E6E8EC] shadow-xl flex flex-col max-h-[90dvh] overflow-hidden`}
          >
            <div className="px-5 py-4 border-b border-[#E6E8EC] flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-[#0A0D14] truncate">{title}</h2>
                {description && (
                  <p className="text-xs text-[#646B7A] mt-0.5">{description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={attemptClose}
                className="p-1 rounded-md text-[#646B7A] hover:text-[#0A0D14] hover:bg-[#F4F5F7] transition-colors shrink-0 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <UnsavedChangesBanner
              show={showPrompt}
              attention={attention}
              saving={saving}
              canSaveAndLeave={canSaveAndLeave}
              onStay={stay}
              onDiscard={discardAndLeave}
              onSave={saveAndLeave}
            />

            <div
              ref={containerRef}
              onInputCapture={markDirty}
              onChangeCapture={markDirty}
              className="p-5 overflow-y-auto flex-1"
            >
              {children}
            </div>

            {footer && (
              <div className="px-5 py-3.5 border-t border-[#E6E8EC] bg-[#FAFAFA] flex items-center justify-end gap-2 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (!mounted) return null;
  return createPortal(content, document.body);
}
