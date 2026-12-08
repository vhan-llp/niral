'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from './button';

interface UseUnsavedGuardOptions {
  open: boolean;
  onClose: () => void;
  isDirty?: boolean;
  onSave?: () => void | Promise<void>;
}

/**
 * Shared dirty-state and close-interception guard for SlideOverDrawer and Modal.
 * Tracks input/change events inside the container plus portaled Radix Select selections.
 */
export function useUnsavedGuard({
  open,
  onClose,
  isDirty,
  onSave,
}: UseUnsavedGuardOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hasEdited, setHasEdited] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [attention, setAttention] = useState(false);
  const [hasForm, setHasForm] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setHasEdited(false);
      setShowPrompt(false);
      setAttention(false);
      setHasForm(false);
      setSaving(false);
      return;
    }

    const timer = setTimeout(() => {
      setHasForm(Boolean(containerRef.current?.querySelector('form')));
    }, 0);

    // Catch Radix Select / portaled listbox option clicks while this overlay is open
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[role="option"], [data-radix-select-viewport]')) {
        setHasEdited(true);
      }
    };

    document.addEventListener('click', handleDocumentClick, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', handleDocumentClick, true);
    };
  }, [open]);

  const effectiveDirty = isDirty !== undefined ? isDirty : hasEdited;

  const attemptClose = useCallback(() => {
    if (effectiveDirty) {
      if (showPrompt) {
        setAttention(true);
        setTimeout(() => setAttention(false), 350);
      } else {
        setShowPrompt(true);
      }
      return;
    }
    setShowPrompt(false);
    setHasEdited(false);
    onClose();
  }, [effectiveDirty, showPrompt, onClose]);

  const discardAndLeave = useCallback(() => {
    setShowPrompt(false);
    setHasEdited(false);
    onClose();
  }, [onClose]);

  const stay = useCallback(() => {
    setShowPrompt(false);
  }, []);

  const saveAndLeave = useCallback(async () => {
    if (onSave) {
      setSaving(true);
      try {
        await onSave();
        setShowPrompt(false);
        setHasEdited(false);
        onClose();
      } finally {
        setSaving(false);
      }
      return;
    }

    const form = containerRef.current?.querySelector('form');
    if (form) {
      if (!form.checkValidity()) {
        setShowPrompt(false);
        form.reportValidity();
        return;
      }
      setShowPrompt(false);
      setHasEdited(false);
      form.requestSubmit();
    }
  }, [onSave, onClose]);

  const markDirty = useCallback(() => {
    setHasEdited(true);
  }, []);

  const canSaveAndLeave = Boolean(onSave || hasForm);

  return {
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
  };
}

export function UnsavedChangesBanner({
  show,
  attention,
  saving,
  canSaveAndLeave,
  onStay,
  onDiscard,
  onSave,
}: {
  show: boolean;
  attention: boolean;
  saving: boolean;
  canSaveAndLeave: boolean;
  onStay: () => void;
  onDiscard: () => void;
  onSave: () => void;
}) {
  if (!show) return null;

  return (
    <div
      className={`px-5 py-3 bg-[#FFFBEB] border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 shrink-0 transition-all ${
        attention ? 'ring-2 ring-inset ring-amber-400 bg-amber-100/90' : ''
      }`}
    >
      <span className="text-xs font-semibold text-amber-900">
        Unsaved changes — save before leaving?
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2.5 text-[11px]"
          onClick={onStay}
        >
          Stay
        </Button>
        <Button
          size="sm"
          variant="destructive"
          className="h-7 px-2.5 text-[11px]"
          onClick={onDiscard}
        >
          Discard &amp; Leave
        </Button>
        {canSaveAndLeave && (
          <Button
            size="sm"
            loading={saving}
            className="h-7 px-2.5 text-[11px]"
            onClick={onSave}
          >
            Save &amp; Leave
          </Button>
        )}
      </div>
    </div>
  );
}
