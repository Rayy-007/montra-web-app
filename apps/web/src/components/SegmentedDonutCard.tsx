'use client';

import React, { useState, useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { formatMMK } from '../lib/utils';
import { normalizeLegacyColor } from '../lib/colorPalette';

export interface DonutSliceItem {
  id: string;
  name: string;
  value: number;
  color?: string | null;
}

export interface NormalizedDonutSlice extends DonutSliceItem {
  normalizedColor: string;
}

interface SegmentedDonutRingProps {
  items: DonutSliceItem[];
  centerLabel?: string;
  totalOverride?: number;
  sizeClass?: string;
  activeId?: string | null;
  onActiveChange?: (id: string | null) => void;
  onSliceClick?: (item: NormalizedDonutSlice) => void;
  /** Optional custom format for the compact center value */
  compactCenter?: boolean;
  /** Show a floating tooltip on desktop pointer hover */
  showHoverTooltip?: boolean;
}

interface SegmentedDonutCardProps {
  title: string;
  subtitle?: string;
  items: DonutSliceItem[];
  centerLabel?: string;
  totalOverride?: number;
  onActionClick?: () => void;
  actionLabel?: string;
  emptyText?: string;
  maxLegendItems?: number;
  className?: string;
  heightClass?: string;
  selectedId?: string | null;
  onSelectItem?: (id: string | null) => void;
  topStrip?: React.ReactNode;
  headerExtra?: React.ReactNode;
}

export function formatCompactMMK(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (abs >= 100_000) return `${Math.round(val / 1_000)}k`;
  return new Intl.NumberFormat('en-US').format(Math.round(val));
}

const VIEW_SIZE = 200;
const CX = VIEW_SIZE / 2;
const CY = VIEW_SIZE / 2;
const RADIUS = 77;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Custom SVG segmented ring rendered with stroke-linecap="round" so EVERY slice—
 * even tiny 1%–3% portions—always has identical smooth pill-rounded caps.
 * Never shows browser SVG focus rectangles on mobile tap.
 */
export const SegmentedDonutRing: React.FC<SegmentedDonutRingProps> = ({
  items,
  centerLabel = 'Total',
  totalOverride,
  sizeClass = 'h-44 w-44',
  activeId: controlledActiveId,
  onActiveChange,
  onSliceClick,
  compactCenter = true,
  showHoverTooltip = true,
}) => {
  const [internalActiveId, setInternalActiveId] = useState<string | null>(null);
  const [hoveredItem, setHoveredItem] = useState<NormalizedDonutSlice | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  const positiveItems = useMemo<NormalizedDonutSlice[]>(
    () =>
      items
        .filter((item) => item.value > 0)
        .map((item) => ({
          ...item,
          normalizedColor: normalizeLegacyColor(item.color, '#3B49DF'),
        }))
        .sort((a, b) => b.value - a.value),
    [items]
  );

  const computedTotal = useMemo(
    () => positiveItems.reduce((sum, item) => sum + item.value, 0),
    [positiveItems]
  );

  const displayTotal = totalOverride !== undefined ? totalOverride : computedTotal;

  // Priority: hovered item (desktop pointer) > controlled activeId > internal tapped activeId
  const selectedId =
    controlledActiveId !== undefined ? controlledActiveId : internalActiveId;
  const effectiveActiveId = hoveredItem?.id ?? selectedId ?? null;
  const activeItem =
    positiveItems.find((item) => item.id === effectiveActiveId) || null;
  const activePct =
    activeItem && computedTotal > 0
      ? Math.round((activeItem.value / computedTotal) * 100)
      : null;

  // Compute mathematically exact non-overlapping rounded-cap arc lengths
  const arcSegments = useMemo(() => {
    const count = positiveItems.length;
    if (count === 0 || computedTotal <= 0) {
      return { strokeWidth: 20, segments: [] as Array<{ item: NormalizedDonutSlice; dashLength: number; dashOffset: number }> };
    }

    if (count === 1) {
      return {
        strokeWidth: 22,
        segments: [
          {
            item: positiveItems[0],
            dashLength: CIRCUMFERENCE,
            dashOffset: 0,
          },
        ],
      };
    }

    let strokeWidth = 22;
    let gap = 7;
    const maxOverheadBudget = CIRCUMFERENCE * 0.72;
    if (count * (strokeWidth + gap) > maxOverheadBudget) {
      const scale = maxOverheadBudget / (count * (strokeWidth + gap));
      strokeWidth = Math.max(9, strokeWidth * scale);
      gap = Math.max(3.5, gap * scale);
    }

    const overhead = strokeWidth + gap;
    const distributable = Math.max(0, CIRCUMFERENCE - count * overhead);

    let cursor = 0;
    const segments = positiveItems.map((item) => {
      const ratio = item.value / computedTotal;
      const slotLen = overhead + distributable * ratio;
      // Minimum tiny dash ensures even 0.1% slices render as crisp round dots (never square!)
      const dashLength = Math.max(0.1, slotLen - overhead);
      const dashOffset = -(cursor + overhead / 2);
      cursor += slotLen;
      return { item, dashLength, dashOffset };
    });

    return { strokeWidth, segments };
  }, [positiveItems, computedTotal]);

  const handleTapSlice = (item: NormalizedDonutSlice) => {
    const nextId = selectedId === item.id ? null : item.id;
    if (controlledActiveId === undefined) {
      setInternalActiveId(nextId);
    }
    onActiveChange?.(nextId);
    onSliceClick?.(item);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!showHoverTooltip || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltipPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const centerValueText = compactCenter
    ? formatCompactMMK(activeItem ? activeItem.value : displayTotal)
    : new Intl.NumberFormat('en-US').format(
        Math.round(activeItem ? activeItem.value : displayTotal)
      );

  return (
    <div
      className={`relative isolate aspect-square mx-auto select-none ${sizeClass}`}
      style={{ WebkitTapHighlightColor: 'transparent', outline: 'none' }}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        setHoveredItem(null);
        setTooltipPos(null);
      }}
    >
      {/* Center Readout */}
      <div className="absolute inset-0 z-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
        <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-tight max-w-[100px] truncate">
          {activeItem ? activeItem.name : centerLabel}
        </span>
        <span className="text-base sm:text-lg font-black text-[#080E49] dark:text-white tracking-tight tabular-nums mt-0.5 leading-none">
          {centerValueText}
        </span>
        <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
          {activePct !== null ? `${activePct}%` : 'MMK'}
        </span>
      </div>

      {/* Pure SVG Ring — rounded pill caps guaranteed at EVERY size */}
      <svg
        viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
        className="relative z-10 w-full h-full overflow-visible"
        style={{ outline: 'none', WebkitTapHighlightColor: 'transparent' }}
      >
        <g transform={`rotate(-90 ${CX} ${CY})`}>
          {arcSegments.segments.length === 0 ? (
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS}
              fill="none"
              strokeWidth={arcSegments.strokeWidth}
              className="stroke-[#ECEEF6] dark:stroke-[#1C2242]"
            />
          ) : (
            arcSegments.segments.map(({ item, dashLength, dashOffset }) => {
              const isDimmed =
                effectiveActiveId !== null && effectiveActiveId !== item.id;
              const isSelected = effectiveActiveId === item.id;
              const isFullCircle = arcSegments.segments.length === 1;
              return (
                <g key={item.id}>
                  {/* Visual Pill-Rounded Segment */}
                  <circle
                    cx={CX}
                    cy={CY}
                    r={RADIUS}
                    fill="none"
                    stroke={item.normalizedColor}
                    strokeWidth={
                      isSelected ? arcSegments.strokeWidth + 2 : arcSegments.strokeWidth
                    }
                    strokeLinecap="round"
                    strokeDasharray={
                      isFullCircle ? undefined : `${dashLength} ${CIRCUMFERENCE}`
                    }
                    strokeDashoffset={isFullCircle ? undefined : dashOffset}
                    strokeOpacity={isDimmed ? 0.3 : 1}
                    style={{
                      outline: 'none',
                      transition: 'stroke-opacity 160ms ease, stroke-width 160ms ease',
                      pointerEvents: 'none',
                    }}
                  />
                  {/* Generous Invisible Hit Target for Easy Mobile Thumb Tapping */}
                  <circle
                    cx={CX}
                    cy={CY}
                    r={RADIUS}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={Math.max(arcSegments.strokeWidth + 14, 34)}
                    strokeLinecap="round"
                    strokeDasharray={
                      isFullCircle ? undefined : `${dashLength} ${CIRCUMFERENCE}`
                    }
                    strokeDashoffset={isFullCircle ? undefined : dashOffset}
                    className="cursor-pointer"
                    style={{ outline: 'none', WebkitTapHighlightColor: 'transparent' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTapSlice(item);
                    }}
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'touch') {
                        setHoveredItem(item);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType !== 'touch') {
                        setHoveredItem((curr) => (curr?.id === item.id ? null : curr));
                      }
                    }}
                  />
                </g>
              );
            })
          )}
        </g>
      </svg>

      {/* Desktop Pointer Hover Tooltip */}
      {showHoverTooltip && hoveredItem && tooltipPos && (
        <div
          className="hidden md:block absolute z-40 pointer-events-none bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl shadow-lg px-3 py-2 text-xs space-y-0.5 whitespace-nowrap"
          style={{
            left: Math.min(Math.max(tooltipPos.x, 40), 150),
            top: Math.max(tooltipPos.y - 52, -16),
            transform: 'translateX(-50%)',
          }}
        >
          <div className="flex items-center space-x-1.5 font-bold text-[#080E49] dark:text-slate-100">
            <span
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ backgroundColor: hoveredItem.normalizedColor }}
            />
            <span className="truncate max-w-[160px]">{hoveredItem.name}</span>
          </div>
          <div className="text-slate-600 dark:text-slate-300 font-semibold tabular-nums">
            {formatMMK(hoveredItem.value)}{' '}
            <span className="text-slate-400 dark:text-slate-500">
              ({computedTotal > 0 ? Math.round((hoveredItem.value / computedTotal) * 100) : 0}%)
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export const SegmentedDonutCard: React.FC<SegmentedDonutCardProps> = ({
  title,
  subtitle,
  items,
  centerLabel = 'Total for month',
  totalOverride,
  onActionClick,
  actionLabel = 'View details',
  emptyText = 'No data yet',
  maxLegendItems = 6,
  className = '',
  heightClass = 'h-48',
  selectedId: controlledSelectedId,
  onSelectItem,
  topStrip,
  headerExtra,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const [showAllLegend, setShowAllLegend] = useState(false);

  const positiveItems = useMemo<NormalizedDonutSlice[]>(
    () =>
      items
        .filter((item) => item.value > 0)
        .map((item) => ({
          ...item,
          normalizedColor: normalizeLegacyColor(item.color, '#3B49DF'),
        }))
        .sort((a, b) => b.value - a.value),
    [items]
  );

  const computedTotal = useMemo(
    () => positiveItems.reduce((sum, item) => sum + item.value, 0),
    [positiveItems]
  );

  const selectedId =
    controlledSelectedId !== undefined ? controlledSelectedId : internalSelectedId;
  const activeId = hoveredId ?? selectedId ?? null;
  const activeItem = positiveItems.find((item) => item.id === activeId) || null;
  const activePct =
    activeItem && computedTotal > 0
      ? Math.round((activeItem.value / computedTotal) * 100)
      : null;

  const legendItems = showAllLegend
    ? positiveItems
    : positiveItems.slice(0, maxLegendItems);
  const overflowCount = Math.max(0, positiveItems.length - maxLegendItems);

  const handleToggleSelect = (id: string | null) => {
    if (controlledSelectedId === undefined) {
      setInternalSelectedId(id);
    }
    onSelectItem?.(id);
  };

  return (
    <div
      className={`bg-white dark:bg-[#0B0F26] rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 flex flex-col justify-between transition-colors ${className}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100 tracking-tight truncate">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>
        {(headerExtra || onActionClick) && (
          <div className="flex items-center gap-2 flex-shrink-0">
            {headerExtra}
            {onActionClick && (
              <button
                type="button"
                onClick={onActionClick}
                title={actionLabel}
                aria-label={actionLabel}
                className="w-8 h-8 flex-shrink-0 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] bg-white dark:bg-[#0B0F26] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-300 flex items-center justify-center transition-colors"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Optional Top Strip (e.g., Top Category on Expense breakdown) */}
      {topStrip && <div className="mb-3">{topStrip}</div>}

      {/* Legend + Pill-Rounded Segmented Donut Ring */}
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-4 items-center flex-1">
        {/* Left Legend */}
        <div className="space-y-1.5 order-2 sm:order-1 min-w-0">
          {positiveItems.length > 0 ? (
            <>
              <div
                className={`space-y-1.5 ${
                  showAllLegend ? 'max-h-[176px] overflow-y-auto pr-1' : ''
                }`}
              >
                {legendItems.map((item) => {
                  const isActive = activeId === item.id;
                  const pct =
                    computedTotal > 0 ? Math.round((item.value / computedTotal) * 100) : 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        handleToggleSelect(selectedId === item.id ? null : item.id)
                      }
                      onMouseEnter={() => setHoveredId(item.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      style={{ WebkitTapHighlightColor: 'transparent' }}
                      className={`w-full flex items-center justify-between gap-2 text-left rounded-xl px-2 py-1 touch-manipulation transition-colors ${
                        isActive
                          ? 'bg-[#F3F4FF] dark:bg-[#141936]'
                          : 'hover:bg-[#F6F7FB] dark:hover:bg-[#141936]/60'
                      }`}
                    >
                      <span className="flex items-center space-x-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: item.normalizedColor }}
                        />
                        <span
                          className={`text-xs truncate ${
                            isActive
                              ? 'font-bold text-[#080E49] dark:text-white'
                              : 'font-medium text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {item.name}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums flex-shrink-0">
                        {pct}%
                      </span>
                    </button>
                  );
                })}
              </div>

              {overflowCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllLegend((prev) => !prev)}
                  className="text-[11px] font-semibold text-[#3B49DF] dark:text-[#8D9AFA] pl-2 pt-0.5 hover:underline touch-manipulation"
                >
                  {showAllLegend ? 'Show less' : `+${overflowCount} more`}
                </button>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400 dark:text-slate-500 py-2">
              {emptyText}
            </p>
          )}
        </div>

        {/* Right Ring + Mobile Tap Exact MMK Readout */}
        <div className="order-1 sm:order-2 flex flex-col items-center gap-2">
          <SegmentedDonutRing
            items={positiveItems}
            centerLabel={centerLabel}
            totalOverride={totalOverride}
            sizeClass={heightClass}
            activeId={activeId}
            onActiveChange={(nextId) => handleToggleSelect(nextId)}
          />

          {/* Mobile Tap-to-Reveal Exact MMK Pill */}
          {activeItem && (
            <button
              type="button"
              onClick={() => handleToggleSelect(null)}
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3F4FF] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-[11px] font-bold text-[#080E49] dark:text-white tabular-nums max-w-full"
            >
              <span
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: activeItem.normalizedColor }}
              />
              <span className="truncate">{activeItem.name}</span>
              <span className="text-slate-400">·</span>
              <span className="whitespace-nowrap">{formatMMK(activeItem.value)}</span>
              {activePct !== null && (
                <span className="text-slate-400 font-semibold">({activePct}%)</span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
