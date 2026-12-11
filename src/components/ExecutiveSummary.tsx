import { useDashboard } from '../context/DashboardContext';
import { computeKpis, filterDatasetByPeriod } from '../utils/analytics';
import {
  formatDateKey,
  formatHoursId,
  formatPeriodLabel,
  parseFlexibleDate,
} from '../utils/dates';

export function ExecutiveSummary() {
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

  const customSummaries = customMenus.map((menu) => {
    const rawList = (periodDataset.customRecords || {})[menu.id] || [];
    const count = selectedDate
      ? rawList.filter((r) => r.isoDate === selectedDate).length
      : rawList.length;
    return { id: menu.id, name: menu.name, unit: menu.unitLabel || 'data', count };
  });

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
        </strong>
        {customSummaries.map((cs) => (
          <span key={cs.id}>
            , serta{' '}
            <strong className="font-extrabold text-[#0F1F3D]">
              {cs.count} {cs.unit} {cs.name}
            </strong>
          </span>
        ))}{' '}
        {dateObj ? 'pada ' : ''}
        <span className="font-semibold text-[#0F1F3D]">{periodLabel}</span>.
      </p>
    </section>
  );
}
