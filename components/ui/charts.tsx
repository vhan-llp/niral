'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';

export interface BarDatum {
  label: string;
  value: number;
  formattedValue?: string;
  subLabel?: string;
  color?: string;
}

export function HorizontalBarChart({
  data,
  defaultColor = '#0A0D14',
  emptyText = 'No data available for this period.',
}: {
  data: BarDatum[];
  defaultColor?: string;
  emptyText?: string;
}) {
  if (data.length === 0) {
    return <p className="text-xs text-[#646B7A] py-6 text-center">{emptyText}</p>;
  }

  const maxVal = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="space-y-3.5">
      {data.map((item, idx) => {
        const pct = Math.max(3, Math.round((item.value / maxVal) * 100));
        return (
          <div key={`${item.label}-${idx}`} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0 flex items-center gap-2">
                <span className="font-medium text-[#0A0D14] truncate">{item.label}</span>
                {item.subLabel && (
                  <span className="text-[11px] text-[#646B7A] shrink-0">{item.subLabel}</span>
                )}
              </div>
              <span className="font-semibold text-[#0A0D14] tabular-nums shrink-0">
                {item.formattedValue ?? item.value.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#F4F5F7] overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${item.value <= 0 ? 0 : pct}%` }}
                transition={{ duration: 0.45, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full"
                style={{ backgroundColor: item.color || defaultColor }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export interface StackedSegment {
  label: string;
  value: number;
  color: string;
}

export function StackedSegmentedBar({
  segments,
  emptyText = 'No activity recorded for this period.',
}: {
  segments: StackedSegment[];
  emptyText?: string;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  if (total === 0) {
    return <p className="text-xs text-[#646B7A] py-4 text-center">{emptyText}</p>;
  }

  return (
    <div className="space-y-3">
      <div className="h-3 w-full rounded-full bg-[#F4F5F7] overflow-hidden flex">
        {segments
          .filter((s) => s.value > 0)
          .map((seg) => (
            <div
              key={seg.label}
              title={`${seg.label}: ${seg.value}`}
              className="h-full transition-all duration-300"
              style={{
                width: `${(seg.value / total) * 100}%`,
                backgroundColor: seg.color,
              }}
            />
          ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        {segments.map((seg) => {
          const pct = Math.round((seg.value / total) * 100);
          return (
            <div key={seg.label} className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="text-[#646B7A]">{seg.label}:</span>
              <span className="font-semibold text-[#0A0D14] tabular-nums">
                {seg.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface ColumnSeriesPoint {
  label: string;
  primary: number;
  secondary?: number;
  primaryFormatted?: string;
  secondaryFormatted?: string;
}

export function GroupedColumnChart({
  data,
  primaryLabel,
  secondaryLabel,
  primaryColor = '#0A0D14',
  secondaryColor = '#D97706',
}: {
  data: ColumnSeriesPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.primary, d.secondary ?? 0])
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-4 text-xs text-[#646B7A]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: primaryColor }} />
            <span>{primaryLabel}</span>
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: secondaryColor }} />
              <span>{secondaryLabel}</span>
            </span>
          )}
        </div>
        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="text-xs font-medium text-[#0A0D14] bg-[#F4F5F7] px-2.5 py-1 rounded border border-[#E6E8EC] tabular-nums">
            {data[hoveredIdx].label}:{' '}
            {data[hoveredIdx].primaryFormatted ?? data[hoveredIdx].primary}
            {secondaryLabel
              ? ` · ${secondaryLabel}: ${
                  data[hoveredIdx].secondaryFormatted ?? data[hoveredIdx].secondary ?? 0
                }`
              : ''}
          </div>
        )}
      </div>

      <div className="h-44 flex items-end gap-2 sm:gap-3 pt-4 border-b border-[#E6E8EC] pb-2">
        {data.map((col, idx) => {
          const h1 = col.primary > 0 ? Math.max(6, Math.round((col.primary / maxVal) * 100)) : 2;
          const h2 =
            col.secondary && col.secondary > 0
              ? Math.max(6, Math.round((col.secondary / maxVal) * 100))
              : 2;
          return (
            <div
              key={col.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="flex-1 h-full flex flex-col justify-end items-center gap-1.5 group cursor-default"
            >
              <div className="w-full flex-1 flex items-end justify-center gap-1">
                <div
                  className="w-3 sm:w-4 rounded-t transition-opacity group-hover:opacity-85"
                  style={{
                    height: `${h1}%`,
                    backgroundColor: col.primary > 0 ? primaryColor : '#E6E8EC',
                  }}
                />
                {secondaryLabel && (
                  <div
                    className="w-3 sm:w-4 rounded-t transition-opacity group-hover:opacity-85"
                    style={{
                      height: `${h2}%`,
                      backgroundColor:
                        col.secondary && col.secondary > 0 ? secondaryColor : '#E6E8EC',
                    }}
                  />
                )}
              </div>
              <span className="text-[10px] font-medium text-[#646B7A] truncate max-w-full">
                {col.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
