'use client';

import React from 'react';

interface SegmentedBarcodeBarProps {
  /** Percentage from 0 to 100. */
  percent: number;
  /** Fill color for active ticks (hex or CSS color). */
  color?: string;
  /** Total number of vertical tick bars. */
  segments?: number;
  /** Tailwind height class (e.g. 'h-2.5' or 'h-3'). */
  heightClass?: string;
  /** Accessible label describing the bar progress. */
  ariaLabel?: string;
}

/**
 * Reference-inspired segmented vertical-tick progress bar.
 * Renders crisp discrete ticks instead of a generic flat progress track.
 */
export const SegmentedBarcodeBar: React.FC<SegmentedBarcodeBarProps> = ({
  percent,
  color = '#0ea5e9',
  segments = 28,
  heightClass = 'h-2.5',
  ariaLabel,
}) => {
  const clampedPct = Math.max(0, Math.min(Math.round(percent), 100));
  const filledSegments =
    clampedPct > 0 ? Math.max(1, Math.round((clampedPct / 100) * segments)) : 0;

  return (
    <div
      className={`grid gap-[2px] ${heightClass} items-stretch w-full`}
      style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }}
      role="progressbar"
      aria-valuenow={clampedPct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel}
    >
      {Array.from({ length: segments }).map((_, idx) => {
        const isFilled = idx < filledSegments;
        return (
          <span
            key={idx}
            className={`rounded-[2px] transition-opacity duration-300 ${
              isFilled ? '' : 'bg-slate-200/80 dark:bg-slate-700/60'
            }`}
            style={isFilled ? { backgroundColor: color } : undefined}
          />
        );
      })}
    </div>
  );
};
