import { useAuth } from '../context/AuthContext';
import { useDashboard } from '../context/DashboardContext';
import type { DashboardTab } from '../types/dashboard';
import { computeKpis, filterDatasetByPeriod } from '../utils/analytics';
import { CUSTOM_MENU_COLOR_STYLES } from '../utils/customMenus';
import { formatHoursId, formatMonthShortName } from '../utils/dates';

export type { DashboardTab };

interface KpiCardsProps {
  activeTab?: DashboardTab;
  onSelectTab?: (tab: DashboardTab) => void;
}

export function KpiCards({ activeTab, onSelectTab }: KpiCardsProps) {
  const { canAccessMenu } = useAuth();
  const { dataset, customMenus, selectedPeriod, selectedDate } = useDashboard();

  const scopedDataset = selectedDate
    ? {
        overtime: dataset.overtime.filter((r) => r.isoDate === selectedDate),
        briefing: dataset.briefing.filter((r) => r.isoDate === selectedDate),
        issues: dataset.issues.filter((r) => r.isoDate === selectedDate),
        pansol: (dataset.pansol || []).filter((r) => r.isoDate === selectedDate),
      }
    : dataset;

  const periodFilteredDataset = filterDatasetByPeriod(
    dataset,
    selectedDate ? 'ALL' : selectedPeriod
  );

  const kpi = computeKpis(scopedDataset, selectedDate ? 'ALL' : selectedPeriod);

  const prevMonthName = formatMonthShortName(kpi.prevPeriodKey);
  const overtimeSubtext =
    !selectedDate && kpi.hoursMomPct !== null && prevMonthName
      ? `${kpi.hoursMomPct > 0 ? '+' : ''}${Math.round(
          kpi.hoursMomPct
        )}% dari ${prevMonthName} · ${kpi.uniquePersonnel} CHO terlibat`
      : `${kpi.totalSessions} sesi · ${kpi.uniquePersonnel} CHO terlibat`;

  const issueSubtext =
    kpi.latestIssueDateKey && kpi.latestIssueApp
      ? `Terakhir ${kpi.latestIssueDateKey}, ${kpi.latestIssueApp}`
      : 'Belum ada kejadian tercatat';

  const pansolSubtext =
    kpi.latestPansolDateKey && kpi.latestPansolCreator
      ? `Terakhir ${kpi.latestPansolDateKey}, ${kpi.latestPansolCreator}`
      : 'Belum ada dokumen tercatat';

  const showBriefing = canAccessMenu('briefing');
  const showOvertime = canAccessMenu('overtime');
  const showIssue = canAccessMenu('issue');
  const showPansol = canAccessMenu('pansol');
  const visibleCustomMenus = customMenus.filter((menu) =>
    canAccessMenu(`custom:${menu.id}`)
  );
  const visibleCount =
    (showBriefing ? 1 : 0) +
    (showOvertime ? 1 : 0) +
    (showIssue ? 1 : 0) +
    (showPansol ? 1 : 0) +
    visibleCustomMenus.length;

  if (visibleCount === 0) return null;

  const gridColsClass =
    visibleCount === 1
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : visibleCount === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : visibleCount === 3
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <section className={`grid ${gridColsClass} gap-3 page-break-inside-avoid`}>
      {/* KPI 1: Sesi briefing */}
      {showBriefing && (
      <button
        type="button"
        onClick={() => onSelectTab?.('briefing')}
        className={`rounded-2xl p-3 sm:p-3.5 text-white text-left w-full shadow-md shadow-blue-950/15 hover:brightness-105 transition ${
          activeTab === 'briefing' ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-[#EBF1FA]' : ''
        }`}
        style={{
          background: 'linear-gradient(135deg, #102B63 0%, #1F51B5 55%, #2D6CE6 100%)',
        }}
      >
        <div className="text-[10.5px] font-medium text-blue-100/85">
          Sesi briefing
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className="text-xl sm:text-[22px] font-extrabold tracking-tight">
            {kpi.totalBriefings}
          </span>
          <span className="text-[11px] font-medium text-blue-100/85">sesi</span>
        </div>
        <div className="mt-1 text-[10.5px] text-blue-100/80">
          Terbanyak:{' '}
          <span className="font-semibold text-white">
            {kpi.dominantBriefingCategory}
          </span>
        </div>
      </button>
      )}

      {/* KPI 2: Total overtime */}
      {showOvertime && (
      <button
        type="button"
        onClick={() => onSelectTab?.('overtime')}
        className={`rounded-2xl p-3 sm:p-3.5 text-white text-left w-full shadow-md shadow-blue-950/20 hover:brightness-105 transition ${
          activeTab === 'overtime' ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-[#EBF1FA]' : ''
        }`}
        style={{
          background: 'linear-gradient(135deg, #091836 0%, #112A5C 55%, #1D3E82 100%)',
        }}
      >
        <div className="text-[10.5px] font-medium text-blue-100/85">
          Total overtime
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className="text-xl sm:text-[22px] font-extrabold tracking-tight">
            {formatHoursId(kpi.totalHours)}
          </span>
          <span className="text-[11px] font-medium text-blue-100/85">jam</span>
        </div>
        <div className="mt-1 text-[10.5px] text-blue-100/80">
          {overtimeSubtext}
        </div>
      </button>
      )}

      {/* KPI 3: Log gangguan aplikasi */}
      {showIssue && (
      <button
        type="button"
        onClick={() => onSelectTab?.('issue')}
        className={`rounded-2xl p-3 sm:p-3.5 text-white text-left w-full shadow-md shadow-blue-950/15 hover:brightness-105 transition ${
          activeTab === 'issue' ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-[#EBF1FA]' : ''
        }`}
        style={{
          background: 'linear-gradient(135deg, #15457A 0%, #2464A8 55%, #3787CE 100%)',
        }}
      >
        <div className="text-[10.5px] font-medium text-blue-100/85">
          Log gangguan aplikasi
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className="text-xl sm:text-[22px] font-extrabold tracking-tight">
            {kpi.totalIssues}
          </span>
          <span className="text-[11px] font-medium text-blue-100/85">kejadian</span>
        </div>
        <div className="mt-1 text-[10.5px] text-blue-100/80">{issueSubtext}</div>
      </button>
      )}

      {/* KPI 4: Pansol */}
      {showPansol && (
      <button
        type="button"
        onClick={() => onSelectTab?.('pansol')}
        className={`rounded-2xl p-3 sm:p-3.5 text-white text-left w-full shadow-md shadow-blue-950/15 hover:brightness-105 transition ${
          activeTab === 'pansol' ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-[#EBF1FA]' : ''
        }`}
        style={{
          background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 55%, #3B82F6 100%)',
        }}
      >
        <div className="text-[10.5px] font-medium text-blue-100/85">
          Dokumen Pansol
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className="text-xl sm:text-[22px] font-extrabold tracking-tight">
            {kpi.totalPansol}
          </span>
          <span className="text-[11px] font-medium text-blue-100/85">dokumen</span>
        </div>
        <div className="mt-1 text-[10.5px] text-blue-100/80 truncate">{pansolSubtext}</div>
      </button>
      )}

      {/* Dynamic Custom Menu KPI Cards */}
      {visibleCustomMenus.map((menu) => {
        const rawList = (periodFilteredDataset.customRecords || {})[menu.id] || [];
        const scopedList = selectedDate
          ? rawList.filter((r) => r.isoDate === selectedDate)
          : rawList;
        const latestRec = [...scopedList].sort((a, b) =>
          b.isoDate.localeCompare(a.isoDate)
        )[0];
        const firstField = menu.fields.find(
          (f) => f.type !== 'pdf' && f.type !== 'image' && f.type !== 'auto_time'
        );
        const latestPreview =
          latestRec && firstField ? latestRec.values[firstField.key] || '' : '';
        const customSubtext = latestRec
          ? `Terakhir ${latestRec.dateKey}${latestPreview ? `, ${latestPreview}` : ''}`
          : 'Belum ada data tercatat';
        const tabKey: DashboardTab = `custom:${menu.id}`;
        const gradient =
          CUSTOM_MENU_COLOR_STYLES[menu.color]?.gradient ??
          CUSTOM_MENU_COLOR_STYLES.royal.gradient;

        return (
          <button
            key={menu.id}
            type="button"
            onClick={() => onSelectTab?.(tabKey)}
            className={`rounded-2xl p-3 sm:p-3.5 text-white text-left w-full shadow-md shadow-blue-950/15 hover:brightness-105 transition ${
              activeTab === tabKey
                ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-[#EBF1FA]'
                : ''
            }`}
            style={{ background: gradient }}
          >
            <div className="text-[10.5px] font-medium text-blue-100/85 truncate">
              {menu.name}
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl sm:text-[22px] font-extrabold tracking-tight">
                {scopedList.length}
              </span>
              <span className="text-[11px] font-medium text-blue-100/85 truncate">
                {menu.unitLabel || 'data'}
              </span>
            </div>
            <div className="mt-1 text-[10.5px] text-blue-100/80 truncate">
              {customSubtext}
            </div>
          </button>
        );
      })}
    </section>
  );
}
