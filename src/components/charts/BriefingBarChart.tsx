import { useMemo } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { CategoryCountItem } from '../../utils/analytics';
import { ChartCanvas } from './ChartCanvas';

interface BriefingBarChartProps {
  items: CategoryCountItem[];
}

export function BriefingBarChart({ items }: BriefingBarChartProps) {
  const config = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels: items.map((i) => i.category),
        datasets: [
          {
            label: 'Jumlah Sesi',
            data: items.map((i) => i.count),
            backgroundColor: items.map((i) => i.color),
            borderRadius: 6,
            maxBarThickness: 22,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0F172A',
            callbacks: {
              label: (ctx) => `${ctx.parsed.x} sesi`,
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { stepSize: 1, color: '#64748B', font: { size: 11 } },
            grid: { color: '#E2E8F0' },
          },
          y: {
            grid: { display: false },
            ticks: { color: '#334155', font: { size: 11, weight: 600 } },
          },
        },
      },
    }),
    [items]
  );

  if (items.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-400">
        Belum ada data briefing pada periode ini.
      </div>
    );
  }

  return (
    <div className="h-44 w-full">
      <ChartCanvas config={config} />
    </div>
  );
}
