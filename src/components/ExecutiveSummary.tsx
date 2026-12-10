import { useDashboard } from '../context/DashboardContext';
import { computeKpis, filterDatasetByPeriod } from '../utils/analytics';
import {
  formatDateKey,
  formatHoursId,
  formatPeriodLabel,
  parseFlexibleDate,
} from '../utils/dates';

export function ExecutiveSummary() {
  const { dataset, selectedPeriod, selectedDate } = useDashboard();

  const scopedDataset = selectedDate
    ? {
        overtime: dataset.overtime.filter((r) => r.isoDate === selectedDate),
        briefing: dataset.briefing.filter((r) => r.isoDate === selectedDate),
        issues: dataset.issues.filter((r) => r.isoDate === selectedDate),
        pansol: (dataset.pansol || []).filter((r) => r.isoDate === selectedDate),
      }
    : filterDatasetByPeriod(dataset, selectedPeriod);

  const kpi = selectedDate
    ? computeKpis(scopedDataset, 'ALL')
    : computeKpis(dataset, selectedPeriod);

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
        <strong className="font-extrabold text-[#0F1F3D]">
          {kpi.totalBriefings} sesi briefing
        </strong>
        ,{' '}
        <strong className="font-extrabold text-[#0F1F3D]">
          {formatHoursId(kpi.totalHours)} jam overtime
        </strong>
        , dan{' '}
        <strong className="font-extrabold text-[#0F1F3D]">
          {kpi.totalIssues} log gangguan aplikasi
        </strong>
        , dan{' '}
        <strong className="font-extrabold text-[#0F1F3D]">
          {kpi.totalPansol} dokumen pansol
        </strong>{' '}
        {dateObj ? 'pada ' : ''}
        <span className="font-semibold text-[#0F1F3D]">{periodLabel}</span>.
      </p>
    </section>
  );
}
