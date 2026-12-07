'use client';

import React, { useEffect } from 'react';
import Lenis from 'lenis';

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.09,
      smoothWheel: true,
      anchors: true,
      prevent: (node) => {
        // Keep native scrolling inside app shells, data tables, modals, and custom scroll containers
        return Boolean(
          node.closest('.inner-table-container, .table-container, .overflow-y-auto, .overflow-auto, [data-lenis-prevent]')
        );
      },
    });

    return () => {
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
