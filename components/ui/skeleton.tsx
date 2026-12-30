'use client';

import React from 'react';

export function Skeleton({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`niral-shimmer rounded-md ${className}`}
      {...props}
    />
  );
}

/**
 * Minimal Shimmer Row List Skeleton (reusable across Activity, Directory, Attendance, Team Requests)
 */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#E6E8EC]">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="px-5 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
            <div className="space-y-1.5 flex-1 max-w-sm">
              <Skeleton className="h-3.5 w-3/5" />
              <Skeleton className="h-2.5 w-2/5" />
            </div>
          </div>
          <Skeleton className="h-5 w-16 rounded-full shrink-0" />
        </div>
      ))}
    </div>
  );
}

/**
 * Realistic Table Skeleton Loader with shimmering rows and custom column count.
 */
export function TableSkeleton({
  columns = 5,
  rows = 6,
  showAvatar = true,
}: {
  columns?: number;
  rows?: number;
  showAvatar?: boolean;
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={rIdx} className="border-b border-slate-100/90">
          {Array.from({ length: columns }).map((_, cIdx) => (
            <td key={cIdx} className="py-4 px-4 whitespace-nowrap">
              {cIdx === 0 && showAvatar ? (
                <div className="flex items-center space-x-3">
                  <Skeleton className="w-8 h-8 rounded-lg flex-shrink-0" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-3.5 w-28 sm:w-36" />
                    <Skeleton className="h-2.5 w-20" />
                  </div>
                </div>
              ) : cIdx === 1 ? (
                <div className="space-y-1.5">
                  <Skeleton className="h-3 w-24 sm:w-32" />
                  <Skeleton className="h-2.5 w-16" />
                </div>
              ) : cIdx === columns - 1 ? (
                <div className="flex items-center justify-end space-x-2">
                  <Skeleton className="h-7 w-14 rounded-md" />
                </div>
              ) : cIdx === columns - 2 ? (
                <Skeleton className="h-5 w-20" />
              ) : (
                <Skeleton className="h-3.5 w-20 sm:w-24" />
              )}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

const STATS_GRID_COLS: Record<number, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
  6: 'lg:grid-cols-6',
};

/**
 * KPI Stat Cards Skeleton Loader
 */
export function StatsSkeleton({ count = 4 }: { count?: number }) {
  const lgCols = STATS_GRID_COLS[count] || 'lg:grid-cols-4';
  return (
    <div className={`grid grid-cols-2 ${lgCols} gap-3`}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center space-x-3.5"
        >
          <Skeleton className="w-10 h-10 rounded-lg flex-shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="h-6 w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Kanban Board Skeleton Loader (for Deals & Pipelines)
 */
export function KanbanSkeleton({ columns = 4 }: { columns?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 items-start select-none">
      {Array.from({ length: columns }).map((_, cIdx) => (
        <div key={cIdx} className="bg-[#F7F8FA] rounded-xl border border-[#E7EAF0] p-3 space-y-3">
          {/* Column Header */}
          <div className="flex items-center justify-between pb-2 border-b border-[#E7EAF0]">
            <div className="flex items-center space-x-2">
              <Skeleton className="w-2.5 h-2.5 rounded-full" />
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-4 w-6" />
            </div>
            <Skeleton className="h-3 w-12" />
          </div>

          {/* Card Skeletons */}
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, cardIdx) => (
              <div
                key={cardIdx}
                className="bg-white p-3.5 rounded-lg border border-[#E7EAF0] shadow-xs space-y-2.5"
              >
                <div className="flex items-start justify-between">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-4" />
                </div>
                <Skeleton className="h-3 w-20" />
                <div className="flex items-center justify-between pt-1">
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Task Row Skeletons
 */
export function TaskSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="p-3.5 bg-white rounded-lg border border-[#E7EAF0] flex items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-center space-x-3 min-w-0 flex-1">
            <Skeleton className="w-5 h-5 rounded-full flex-shrink-0" />
            <div className="space-y-1.5 flex-1 min-w-0">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-2.5 w-32" />
            </div>
          </div>
          <div className="flex items-center space-x-2 flex-shrink-0">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-4 w-14" />
          </div>
        </div>
      ))}
    </div>
  );
}
