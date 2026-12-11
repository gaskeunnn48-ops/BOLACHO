import type {
  BriefingRecord,
  DashboardDataset,
  ExecutiveSummaryData,
  IssueRecord,
  KpiMetrics,
  OvertimeRecord,
} from '../types/dashboard';
import { getPreviousPeriodKey } from './dates';

export function getAvailablePeriods(dataset: DashboardDataset): string[] {
  const set = new Set<string>();
  dataset.overtime.forEach((r) => set.add(r.periodKey));
  dataset.briefing.forEach((r) => set.add(r.periodKey));
  dataset.issues.forEach((r) => set.add(r.periodKey));
  (dataset.pansol || []).forEach((r) => set.add(r.periodKey));
  Object.values(dataset.customRecords || {}).forEach((list) => {
    list.forEach((r) => set.add(r.periodKey));
  });
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function filterDatasetByPeriod(
  dataset: DashboardDataset,
  period: string
): DashboardDataset {
  if (!period || period === 'ALL') return dataset;
  const rawCustomRecords = dataset.customRecords || {};
  const filteredCustomRecords: NonNullable<DashboardDataset['customRecords']> = {};
  Object.keys(rawCustomRecords).forEach((menuId) => {
    filteredCustomRecords[menuId] = (rawCustomRecords[menuId] || []).filter(
      (r) => r.periodKey === period
    );
  });

  return {
    overtime: dataset.overtime.filter((r) => r.periodKey === period),
    briefing: dataset.briefing.filter((r) => r.periodKey === period),
    issues: dataset.issues.filter((r) => r.periodKey === period),
    pansol: (dataset.pansol || []).filter((r) => r.periodKey === period),
    customMenus: dataset.customMenus || [],
    customRecords: filteredCustomRecords,
  };
}

export function computeKpis(
  dataset: DashboardDataset,
  period: string
): KpiMetrics {
  const filtered = filterDatasetByPeriod(dataset, period);

  const totalHours = filtered.overtime.reduce((sum, r) => sum + r.durasi, 0);
  const uniquePersonnel = new Set(filtered.overtime.map((r) => r.nama)).size;
  const totalSessions = filtered.overtime.length;

  let hoursMomPct: number | null = null;
  let prevPeriodKey: string | null = null;
  if (period && period !== 'ALL') {
    prevPeriodKey = getPreviousPeriodKey(period);
    if (prevPeriodKey) {
      const prevHours = dataset.overtime
        .filter((r) => r.periodKey === prevPeriodKey)
        .reduce((sum, r) => sum + r.durasi, 0);
      if (prevHours > 0) {
        hoursMomPct = ((totalHours - prevHours) / prevHours) * 100;
      }
    }
  }

  const briefCounts = new Map<string, number>();
  filtered.briefing.forEach((b) => {
    briefCounts.set(b.kategori, (briefCounts.get(b.kategori) ?? 0) + 1);
  });
  let dominantBriefingCategory = '-';
  let maxBrief = 0;
  briefCounts.forEach((cnt, cat) => {
    if (cnt > maxBrief) {
      maxBrief = cnt;
      dominantBriefingCategory = cat;
    }
  });

  const issueDates = Array.from(new Set(filtered.issues.map((i) => i.dateKey)));
  const issueDatesSummary =
    issueDates.length > 0 ? issueDates.slice(0, 4).join(', ') + (issueDates.length > 4 ? '…' : '') : 'Nihil';

  const sortedIssues = [...filtered.issues].sort((a, b) =>
    b.isoDate.localeCompare(a.isoDate)
  );
  const latestIssue = sortedIssues[0] ?? null;

  const sortedPansol = [...(filtered.pansol || [])].sort((a, b) =>
    `${b.isoDate} ${b.jamUpload}`.localeCompare(`${a.isoDate} ${a.jamUpload}`)
  );
  const latestPansol = sortedPansol[0] ?? null;

  return {
    totalHours,
    hoursMomPct,
    prevPeriodKey,
    uniquePersonnel,
    totalSessions,
    totalBriefings: filtered.briefing.length,
    dominantBriefingCategory,
    totalIssues: filtered.issues.length,
    issueDatesSummary,
    latestIssueDateKey: latestIssue ? latestIssue.dateKey : null,
    latestIssueApp: latestIssue ? latestIssue.aplikasi : null,
    totalPansol: sortedPansol.length,
    latestPansolDateKey: latestPansol ? latestPansol.dateKey : null,
    latestPansolCreator: latestPansol ? latestPansol.creator : null,
  };
}

export function computeExecutiveSummary(
  dataset: DashboardDataset,
  period: string
): ExecutiveSummaryData {
  const filtered = filterDatasetByPeriod(dataset, period);

  // OT daily map
  const dailyMap = new Map<string, { label: string; hours: number }>();
  const reasonMap = new Map<string, number>();
  filtered.overtime.forEach((r) => {
    const prev = dailyMap.get(r.isoDate) ?? { label: r.dateKey, hours: 0 };
    dailyMap.set(r.isoDate, { label: prev.label, hours: prev.hours + r.durasi });
    reasonMap.set(r.reasonCategory, (reasonMap.get(r.reasonCategory) ?? 0) + r.durasi);
  });

  let topOtDateLabel = '-';
  let topOtHours = 0;
  dailyMap.forEach((v) => {
    if (v.hours > topOtHours) {
      topOtHours = v.hours;
      topOtDateLabel = v.label;
    }
  });

  let dominantReason = '-';
  let dominantReasonHours = 0;
  reasonMap.forEach((hrs, cat) => {
    if (hrs > dominantReasonHours) {
      dominantReasonHours = hrs;
      dominantReason = cat;
    }
  });

  const allReasonMap = new Map<string, number>();
  dataset.overtime.forEach((r) => {
    allReasonMap.set(r.reasonCategory, (allReasonMap.get(r.reasonCategory) ?? 0) + r.durasi);
  });
  let allTimeTopReason = '-';
  let allTimeMax = 0;
  allReasonMap.forEach((hrs, cat) => {
    if (hrs > allTimeMax) {
      allTimeMax = hrs;
      allTimeTopReason = cat;
    }
  });

  // Issues map
  const appMap = new Map<string, { minutes: number; count: number }>();
  filtered.issues.forEach((i) => {
    const cur = appMap.get(i.aplikasi) ?? { minutes: 0, count: 0 };
    appMap.set(i.aplikasi, { minutes: cur.minutes + i.downtime, count: cur.count + 1 });
  });
  let topIssueApp = '-';
  let topIssueMinutes = 0;
  let topIssueCount = 0;
  appMap.forEach((v, app) => {
    if (v.minutes > topIssueMinutes || (v.minutes === topIssueMinutes && v.count > topIssueCount)) {
      topIssueApp = app;
      topIssueMinutes = v.minutes;
      topIssueCount = v.count;
    }
  });

  // Briefing map
  const briefMap = new Map<string, number>();
  filtered.briefing.forEach((b) => {
    briefMap.set(b.kategori, (briefMap.get(b.kategori) ?? 0) + 1);
  });
  let dominantBriefing = '-';
  let dominantBriefingCount = 0;
  briefMap.forEach((cnt, cat) => {
    if (cnt > dominantBriefingCount) {
      dominantBriefingCount = cnt;
      dominantBriefing = cat;
    }
  });

  return {
    topOtDateLabel,
    topOtHours,
    otDatesCount: dailyMap.size,
    dominantReason,
    dominantReasonHours,
    allTimeTopReason,
    topIssueApp,
    topIssueMinutes,
    topIssueCount,
    dominantBriefing,
    dominantBriefingCount,
  };
}

export interface DailyOtPoint {
  isoDate: string;
  dateKey: string;
  hours: number;
  sessions: number;
  uniqueCho: number;
  isSlaBreach: boolean;
  dominantReason: string;
}

export function computeDailyOtSeries(records: OvertimeRecord[]): {
  points: DailyOtPoint[];
  peak: DailyOtPoint | null;
} {
  const byDate = new Map<
    string,
    {
      dateKey: string;
      hours: number;
      sessions: number;
      names: Set<string>;
      reasons: Map<string, number>;
    }
  >();

  records.forEach((r) => {
    let entry = byDate.get(r.isoDate);
    if (!entry) {
      entry = {
        dateKey: r.dateKey,
        hours: 0,
        sessions: 0,
        names: new Set(),
        reasons: new Map(),
      };
      byDate.set(r.isoDate, entry);
    }
    entry.hours += r.durasi;
    entry.sessions += 1;
    entry.names.add(r.nama);
    entry.reasons.set(r.reasonCategory, (entry.reasons.get(r.reasonCategory) ?? 0) + r.durasi);
  });

  const points: DailyOtPoint[] = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([isoDate, entry]) => {
      let dominantReason = '-';
      let maxReason = 0;
      entry.reasons.forEach((hrs, cat) => {
        if (hrs > maxReason) {
          maxReason = hrs;
          dominantReason = cat;
        }
      });

      return {
        isoDate,
        dateKey: entry.dateKey,
        hours: Number(entry.hours.toFixed(2)),
        sessions: entry.sessions,
        uniqueCho: entry.names.size,
        isSlaBreach: entry.hours > 8,
        dominantReason,
      };
    });

  let peak: DailyOtPoint | null = null;
  points.forEach((p) => {
    if (!peak || p.hours > peak.hours) {
      peak = p;
    }
  });

  return { points, peak };
}

export interface ReasonBreakdownItem {
  category: string;
  hours: number;
  percentage: number;
  color: string;
}

const REASON_COLORS = ['#2563EB', '#E11D48', '#10B981', '#F59E0B', '#6366F1'];

export function computeReasonBreakdown(records: OvertimeRecord[]): ReasonBreakdownItem[] {
  const map = new Map<string, number>();
  let total = 0;
  records.forEach((r) => {
    map.set(r.reasonCategory, (map.get(r.reasonCategory) ?? 0) + r.durasi);
    total += r.durasi;
  });

  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, hours], idx) => ({
      category,
      hours: Number(hours.toFixed(2)),
      percentage: total > 0 ? Math.round((hours / total) * 100) : 0,
      color: REASON_COLORS[idx % REASON_COLORS.length],
    }));
}

export function computeTopOtDates(records: OvertimeRecord[], limit = 3): DailyOtPoint[] {
  const { points } = computeDailyOtSeries(records);
  return [...points].sort((a, b) => b.hours - a.hours).slice(0, limit);
}

export interface TopPersonSummary {
  nama: string;
  totalHours: number;
  sessions: number;
}

export function computeTopPersonInList(records: OvertimeRecord[]): TopPersonSummary | null {
  if (records.length === 0) return null;
  const map = new Map<string, { hours: number; sessions: number }>();
  records.forEach((r) => {
    const cur = map.get(r.nama) ?? { hours: 0, sessions: 0 };
    map.set(r.nama, { hours: cur.hours + r.durasi, sessions: cur.sessions + 1 });
  });
  let top: TopPersonSummary | null = null;
  map.forEach((v, nama) => {
    if (!top || v.hours > top.totalHours) {
      top = { nama, totalHours: Number(v.hours.toFixed(2)), sessions: v.sessions };
    }
  });
  return top;
}

export interface SelectedPersonSummary {
  nama: string;
  totalHours: number;
  uniqueDays: number;
  totalSessions: number;
  records: OvertimeRecord[];
}

export function computeSelectedPersonSummary(
  filteredRecords: OvertimeRecord[]
): SelectedPersonSummary | null {
  if (filteredRecords.length === 0) return null;
  const uniqueNames = Array.from(new Set(filteredRecords.map((r) => r.nama)));
  if (uniqueNames.length !== 1) return null;

  const nama = uniqueNames[0];
  const sorted = [...filteredRecords].sort((a, b) => b.isoDate.localeCompare(a.isoDate));
  const totalHours = sorted.reduce((sum, r) => sum + r.durasi, 0);
  const uniqueDays = new Set(sorted.map((r) => r.isoDate)).size;

  return {
    nama,
    totalHours: Number(totalHours.toFixed(2)),
    uniqueDays,
    totalSessions: sorted.length,
    records: sorted,
  };
}

export interface CategoryCountItem {
  category: string;
  count: number;
  color: string;
}

const BRIEFING_CATEGORY_COLORS: Record<string, string> = {
  'Update Produk': '#10B981',
  'Sosialisasi Tools': '#0EA5E9',
  'Proses Eskalasi': '#6366F1',
  'Lain Lain': '#F59E0B',
};

export function computeBriefingCounts(records: BriefingRecord[]): CategoryCountItem[] {
  const map = new Map<string, number>();
  records.forEach((r) => {
    map.set(r.kategori, (map.get(r.kategori) ?? 0) + 1);
  });

  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({
      category,
      count,
      color: BRIEFING_CATEGORY_COLORS[category] ?? '#64748B',
    }));
}

export interface AppDowntimeItem {
  aplikasi: string;
  totalMinutes: number;
  incidents: number;
}

export function computeDowntimeByApp(records: IssueRecord[]): AppDowntimeItem[] {
  const map = new Map<string, { totalMinutes: number; incidents: number }>();
  records.forEach((r) => {
    const cur = map.get(r.aplikasi) ?? { totalMinutes: 0, incidents: 0 };
    map.set(r.aplikasi, {
      totalMinutes: cur.totalMinutes + r.downtime,
      incidents: cur.incidents + 1,
    });
  });

  return Array.from(map.entries())
    .sort((a, b) => b[1].totalMinutes - a[1].totalMinutes)
    .map(([aplikasi, v]) => ({
      aplikasi,
      totalMinutes: v.totalMinutes,
      incidents: v.incidents,
    }));
}
