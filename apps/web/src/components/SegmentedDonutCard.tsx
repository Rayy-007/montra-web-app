'use client';

import React, { useState, useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { formatMMK } from '../lib/utils';
import { normalizeLegacyColor } from '../lib/colorPalette';

export interface DonutSliceItem {
  id: string;
  name: string;
  value: number;
  color?: string | null;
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
}

function formatCompactMMK(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (abs >= 100_000) return `${Math.round(val / 1_000)}k`;
  return new Intl.NumberFormat('en-US').format(Math.round(val));
}

const DonutTooltip = ({
  active,
  payload,
  total,
}: {
  active?: boolean;
  payload?: any[];
  total: number;
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0]?.payload as DonutSliceItem & { normalizedColor: string };
  if (!entry || entry.id === '__empty__') return null;
  const pct = total > 0 ? Math.round((entry.value / total) * 100) : 0;

  return (
    <div className="bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl shadow-lg px-3 py-2 text-xs space-y-0.5 pointer-events-none">
      <div className="flex items-center space-x-1.5 font-bold text-[#080E49] dark:text-slate-100">
        <span
          className="w-2 h-2 rounded-full flex-shrink-0"
          style={{ backgroundColor: entry.normalizedColor }}
        />
        <span className="truncate max-w-[160px]">{entry.name}</span>
      </div>
      <div className="text-slate-600 dark:text-slate-300 font-semibold tabular-nums">
        {formatMMK(entry.value)}{' '}
        <span className="text-slate-400 dark:text-slate-500">({pct}%)</span>
      </div>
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
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const positiveItems = useMemo(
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
  const activeItem = positiveItems.find((item) => item.id === hoveredId) || null;
  const activePct =
    activeItem && computedTotal > 0
      ? Math.round((activeItem.value / computedTotal) * 100)
      : null;

  const legendItems = positiveItems.slice(0, maxLegendItems);
  const overflowCount = Math.max(0, positiveItems.length - maxLegendItems);

  const chartData =
    positiveItems.length > 0
      ? positiveItems
      : [{ id: '__empty__', name: emptyText, value: 1, normalizedColor: '#ECEEF6' }];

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

      {/* Legend + Segmented Donut Ring */}
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-4 items-center flex-1">
        {/* Left Legend */}
        <div className="space-y-2 order-2 sm:order-1 min-w-0">
          {positiveItems.length > 0 ? (
            <>
              {legendItems.map((item) => {
                const isActive = hoveredId === item.id;
                const pct = computedTotal > 0 ? Math.round((item.value / computedTotal) * 100) : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setHoveredId(item.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setHoveredId(item.id)}
                    onBlur={() => setHoveredId(null)}
                    className={`w-full flex items-center justify-between gap-2 text-left rounded-lg px-1.5 py-0.5 -mx-1.5 transition-colors ${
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
              {overflowCount > 0 && (
                <div className="text-[11px] text-slate-400 dark:text-slate-500 pl-4 font-medium">
                  +{overflowCount} more
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400 dark:text-slate-500 py-2">
              {emptyText}
            </p>
          )}
        </div>

        {/* Right Ring */}
        <div className={`relative ${heightClass} aspect-square mx-auto order-1 sm:order-2`}>
          {/* Center Readout (z-0 so hovered tooltip cleanly covers it) */}
          <div className="absolute inset-0 z-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-tight max-w-[100px] truncate">
              {activeItem ? activeItem.name : centerLabel}
            </span>
            <span className="text-base sm:text-lg font-black text-[#080E49] dark:text-white tracking-tight tabular-nums mt-0.5 leading-none">
              {formatCompactMMK(activeItem ? activeItem.value : displayTotal)}
            </span>
            <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
              {activePct !== null ? `${activePct}%` : 'MMK'}
            </span>
          </div>

          <ResponsiveContainer width="100%" height="100%" className="relative z-10">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius="69%"
                outerRadius="92%"
                paddingAngle={positiveItems.length > 1 ? 4 : 0}
                cornerRadius={positiveItems.length > 0 ? 8 : 0}
                stroke="none"
                startAngle={90}
                endAngle={-270}
                onMouseEnter={(_, idx) => {
                  const target = chartData[idx];
                  if (target && target.id !== '__empty__') setHoveredId(target.id);
                }}
                onMouseLeave={() => setHoveredId(null)}
              >
                {chartData.map((entry) => {
                  const isEmpty = entry.id === '__empty__';
                  const dimmed = hoveredId !== null && hoveredId !== entry.id;
                  return (
                    <Cell
                      key={entry.id}
                      fill={isEmpty ? 'currentColor' : entry.normalizedColor}
                      className={isEmpty ? 'text-[#ECEEF6] dark:text-[#1C2242]' : 'transition-opacity duration-150 cursor-pointer'}
                      fillOpacity={dimmed ? 0.35 : 1}
                    />
                  );
                })}
              </Pie>
              {positiveItems.length > 0 && (
                <Tooltip
                  wrapperStyle={{ zIndex: 40, pointerEvents: 'none' }}
                  content={<DonutTooltip total={computedTotal} />}
                />
              )}
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
