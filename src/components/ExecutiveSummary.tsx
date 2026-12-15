import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import { computeKpis, filterDatasetByPeriod } from '../utils/analytics';
import {
  formatDateKey,
  formatHoursId,
  formatPeriodLabel,
  parseFlexibleDate,
} from '../utils/dates';

export function ExecutiveSummary() {
  const { canAccessMenu } = useAuth();
  const { dataset, customMenus, selectedPeriod, selectedDate } = useDashboard();

  const scopedDataset = selectedDate
    ? {
        overtime: dataset.overtime.filter((r) => r.isoDate === selectedDate),
        briefing: dataset.briefing.filter((r) => r.isoDate === selectedDate),
        issues: dataset.issues.filter((r) => r.isoDate === selectedDate),
        pansol: (dataset.pansol || []).filter((r) => r.isoDate === selectedDate),
      }
    : filterDatasetByPeriod(dataset, selectedPeriod);

  const periodDataset = filterDatasetByPeriod(
    dataset,
    selectedDate ? 'ALL' : selectedPeriod
  );

  const kpi = selectedDate
    ? computeKpis(scopedDataset, 'ALL')
    : computeKpis(dataset, selectedPeriod);

  const customSummaries = customMenus
    .filter((menu) => canAccessMenu(`custom:${menu.id}`))
    .map((menu) => {
      const rawList = (periodDataset.customRecords || {})[menu.id] || [];
      const count = selectedDate
        ? rawList.filter((r) => r.isoDate === selectedDate).length
        : rawList.length;
      return { id: menu.id, name: menu.name, unit: menu.unitLabel || 'data', count };
    });

  const parts: Array<{ key: string; node: ReactNode }> = [];
  if (canAccessMenu('briefing')) {
    parts.push({
      key: 'briefing',
      node: (
        <strong className="font-extrabold text-[#0F1F3D]">
          {kpi.totalBriefings} sesi briefing
        </strong>
      ),
    });
  }
  if (canAccessMenu('overtime')) {
    parts.push({
      key: 'overtime',
      node: (
        <strong className="font-extrabold text-[#0F1F3D]">
          {formatHoursId(kpi.totalHours)} jam overtime
        </strong>
      ),
    });
  }
  if (canAccessMenu('issue')) {
    parts.push({
      key: 'issue',
      node: (
        <strong className="font-extrabold text-[#0F1F3D]">
          {kpi.totalIssues} log gangguan aplikasi
        </strong>
      ),
    });
  }
  if (canAccessMenu('pansol')) {
    parts.push({
      key: 'pansol',
      node: (
        <strong className="font-extrabold text-[#0F1F3D]">
          {kpi.totalPansol} dokumen pansol
        </strong>
      ),
    });
  }
  customSummaries.forEach((cs) => {
    parts.push({
      key: `custom-${cs.id}`,
      node: (
        <strong className="font-extrabold text-[#0F1F3D]">
          {cs.count} {cs.unit} {cs.name}
        </strong>
      ),
    });
  });

  if (parts.length === 0) return null;

  const dateObj = selectedDate ? parseFlexibleDate(selectedDate) : null;
  const periodLabel = dateObj
    ? `tanggal ${formatDateKey(dateObj)} ${dateObj.getFullYear()}`
    : selectedPeriod === 'ALL'
    ? 'seluruh periode'
    : `sepanjang ${formatPeriodLabel(selectedPeriod)}`;

  return (
    <section className="bola-card px-4 py-2 -mt-4 relative z-10 print-shadow-none page-break-inside-avoid">
      <p className="text-[11.5px] sm:text-xs text-slate-700 leading-relaxed">
        Tim mencatat{' '}
        {parts.map((part, idx) => (
          <span key={part.key}>
            {idx > 0 && idx === parts.length - 1
              ? parts.length === 2
                ? ' dan '
                : ', dan '
              : idx > 0
              ? ', '
              : ''}
            {part.node}
          </span>
        ))}{' '}
        {dateObj ? 'pada ' : ''}
        <span className="font-semibold text-[#0F1F3D]">{periodLabel}</span>.
      </p>
    </section>
  );
}
