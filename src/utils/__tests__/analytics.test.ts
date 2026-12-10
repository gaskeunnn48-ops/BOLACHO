import { describe, expect, it } from 'vitest';
import { createInitialDemoDataset } from '../../data/demoData';
import {
  computeDailyOtSeries,
  computeExecutiveSummary,
  computeKpis,
  computeSelectedPersonSummary,
  computeTopOtDates,
} from '../analytics';

describe('analytics computations', () => {
  const dataset = createInitialDemoDataset();

  it('computes KPI totals and MoM percentage delta for 2026-12', () => {
    const kpi = computeKpis(dataset, '2026-12');
    expect(kpi.totalHours).toBeGreaterThan(30);
    expect(kpi.hoursMomPct).not.toBeNull();
    expect(kpi.uniquePersonnel).toBeGreaterThanOrEqual(6);
    expect(kpi.totalBriefings).toBe(5);
    expect(kpi.totalIssues).toBe(4);
  });

  it('detects SLA breaches (> 8h) and top OT dates', () => {
    const decOt = dataset.overtime.filter((r) => r.periodKey === '2026-12');
    const { points, peak } = computeDailyOtSeries(decOt);
    const breaches = points.filter((p) => p.isSlaBreach);
    expect(breaches.length).toBeGreaterThanOrEqual(2);
    expect(peak?.isoDate).toBe('2026-12-07');
    expect(peak?.hours).toBe(11);

    const top3 = computeTopOtDates(decOt, 3);
    expect(top3).toHaveLength(3);
    expect(top3[0].hours).toBeGreaterThanOrEqual(top3[1].hours);
  });

  it('builds executive summary narratives and single-person breakdown', () => {
    const summary = computeExecutiveSummary(dataset, '2026-12');
    expect(summary.topOtHours).toBe(11);
    expect(summary.topIssueApp).toBe('ACS');

    const hendraOnly = dataset.overtime.filter(
      (r) => r.periodKey === '2026-12' && r.nama === 'HENDRA WIJAYA'
    );
    const personSummary = computeSelectedPersonSummary(hendraOnly);
    expect(personSummary).not.toBeNull();
    expect(personSummary?.nama).toBe('HENDRA WIJAYA');
    expect(personSummary?.totalHours).toBe(9);
    expect(personSummary?.uniqueDays).toBe(3);

    // Multiple unique people returns null
    expect(computeSelectedPersonSummary(dataset.overtime)).toBeNull();
  });
});
