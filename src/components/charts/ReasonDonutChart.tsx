import { useMemo } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { ReasonBreakdownItem } from '../../utils/analytics';
import { ChartCanvas } from './ChartCanvas';

interface ReasonDonutChartProps {
  items: ReasonBreakdownItem[];
}

export function ReasonDonutChart({ items }: ReasonDonutChartProps) {
  const config = useMemo<ChartConfiguration<'doughnut'>>(
    () => ({
      type: 'doughnut',
      data: {
        labels: items.map((i) => i.category),
        datasets: [
          {
            data: items.map((i) => i.hours),
            backgroundColor: items.map((i) => i.color),
            borderWidth: 2,
            borderColor: '#FFFFFF',
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0F172A',
            callbacks: {
              label: (ctx) => {
                const item = items[ctx.dataIndex];
                if (!item) return '';
                return `${item.category}: ${item.hours.toFixed(1)} jam (${item.percentage}%)`;
              },
            },
          },
        },
      },
    }),
    [items]
  );

  if (items.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-400">
        Belum ada data alasan OT.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="h-44 w-full">
        <ChartCanvas config={config} />
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.category}
            className="flex items-center justify-between text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span className="font-semibold text-slate-700 truncate">
                {item.category}
              </span>
            </div>
            <div className="shrink-0 font-bold text-navy-900">
              {item.hours.toFixed(1)}j{' '}
              <span className="text-slate-400 font-semibold">({item.percentage}%)</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
