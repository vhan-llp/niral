'use client';

import React from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from './sheet';
import { UnsavedChangesBanner, useUnsavedGuard } from './unsaved-guard';

interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: 'md' | 'lg' | 'xl';
  isDirty?: boolean;
  onSave?: () => void | Promise<void>;
}

const WIDTH_CLASSES = {
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
};

export function SlideOverDrawer({
  open,
  onClose,
  title,
  subtitle,
  headerActions,
  children,
  footer,
  width = 'lg',
  isDirty,
  onSave,
}: SlideOverDrawerProps) {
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

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) attemptClose();
      }}
    >
      <SheetContent className={WIDTH_CLASSES[width]} onClose={attemptClose}>
        <SheetHeader className="flex items-start justify-between gap-3 pr-11">
          <div className="min-w-0">
            <SheetTitle className="text-base truncate">{title}</SheetTitle>
            {subtitle && (
              <SheetDescription className="truncate">{subtitle}</SheetDescription>
            )}
          </div>
          {headerActions && (
            <div className="flex items-center gap-1.5 shrink-0">{headerActions}</div>
          )}
        </SheetHeader>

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
          className="flex-1 overflow-y-auto p-5"
        >
          {children}
        </div>

        {footer && (
          <SheetFooter className="flex items-center justify-end gap-2">
            {footer}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
