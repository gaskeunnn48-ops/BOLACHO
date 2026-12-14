import { describe, expect, it } from 'vitest';
import type { DashboardDataset } from '../../types/dashboard';
import {
  detectNewRecordNotifications,
  detectPansolStatusChangeNotifications,
  extractAllRecordIds,
  extractPansolStatusMap,
  formatRelativeTimeId,
} from '../notifications';

function makeSampleDataset(): DashboardDataset {
  const dt = new Date('2026-12-13T00:00:00');
  return {
    briefing: [
      {
        id: 'br-1',
        isoDate: '2026-12-13',
        dateObj: dt,
        dateKey: '13 Des',
        fullDate: '13 Des 2026',
        periodKey: '2026-12',
        kategori: 'Proses Eskalasi',
        materi: 'Update SOP eskalasi malam',
        pic: 'SPV FAJAR',
      },
    ],
    overtime: [
      {
        id: 'ot-1',
        isoDate: '2026-12-12',
        dateObj: new Date('2026-12-12T00:00:00'),
        dateKey: '12 Des',
        fullDate: '12 Des 2026',
        periodKey: '2026-12',
        nama: 'BUDI',
        shiftCode: 'FAG',
        shiftTime: '16:00 - 18:00',
        durasi: 2,
        reasonCategory: 'Tiket Antrean',
        reasonDetail: 'Handling antrean VIP',
      },
    ],
    issues: [],
    pansol: [
      {
        id: 'pa-1',
        isoDate: '2026-12-13',
        dateObj: dt,
        dateKey: '13 Des',
        fullDate: '13 Des 2026',
        periodKey: '2026-12',
        jamUpload: '10:15',
        creator: 'BELLA',
        judul: 'Panduan Reset ONT',
        pdfFileName: 'panduan.pdf',
        pdfUrl: 'https://drive.google.com/file/d/abc/view',
      },
    ],
    customMenus: [
      {
        id: 'handover',
        name: 'Handover Shift',
        sheetName: 'Handover Shift',
        unitLabel: 'laporan',
        icon: 'clipboard',
        color: 'royal',
        fields: [{ key: 'pic', label: 'PIC', type: 'text', required: true }],
      },
    ],
    customRecords: {
      handover: [
        {
          id: 'cm-1',
          menuId: 'handover',
          isoDate: '2026-12-13',
          dateObj: dt,
          dateKey: '13 Des',
          fullDate: '13 Des 2026',
          periodKey: '2026-12',
          values: { pic: 'ANDI' },
          createdBy: 'inputer1',
        },
      ],
    },
  };
}

describe('notifications helpers', () => {
  it('extracts scoped IDs across all built-in and custom modules', () => {
    const dataset = makeSampleDataset();
    const ids = extractAllRecordIds(dataset);
    expect(ids.has('briefing:br-1')).toBe(true);
    expect(ids.has('overtime:ot-1')).toBe(true);
    expect(ids.has('pansol:pa-1')).toBe(true);
    expect(ids.has('custom:handover:cm-1')).toBe(true);
    expect(ids.size).toBe(4);
  });

  it('detects only unseen records and builds clickable notification entries', () => {
    const dataset = makeSampleDataset();
    const seen = new Set<string>(['overtime:ot-1', 'briefing:br-1']);

    const incoming = detectNewRecordNotifications(dataset, seen, 1700000000000);
    expect(incoming).toHaveLength(2);
    expect(incoming.map((n) => n.recordId).sort()).toEqual([
      'custom:handover:cm-1',
      'pansol:pa-1',
    ]);

    const pansolNotif = incoming.find((n) => n.tab === 'pansol');
    expect(pansolNotif?.moduleLabel).toBe('Pansol');
    expect(pansolNotif?.title).toBe('Panduan Reset ONT');

    const empty = detectNewRecordNotifications(
      dataset,
      extractAllRecordIds(dataset)
    );
    expect(empty).toHaveLength(0);
  });

  it('formats relative Indonesian timestamps cleanly', () => {
    const base = 1_700_000_000_000;
    expect(formatRelativeTimeId(base - 20_000, base)).toBe('Baru saja');
    expect(formatRelativeTimeId(base - 5 * 60_000, base)).toBe('5 mnt lalu');
    expect(formatRelativeTimeId(base - 3 * 3_600_000, base)).toBe('3 jam lalu');
    expect(formatRelativeTimeId(base - 2 * 86_400_000, base)).toBe('2 hari lalu');
  });

  it('detects Pansol expired and replacement updates (Konten A -> Konten B)', () => {
    const dataset = makeSampleDataset();
    const prevMap = extractPansolStatusMap(dataset);

    dataset.pansol = [
      {
        ...dataset.pansol[0],
        status: 'expired',
        replacedById: 'pa-2',
        replacedByJudul: 'Panduan Reset ONT v2',
      },
      {
        ...dataset.pansol[0],
        id: 'pa-2',
        judul: 'Panduan Reset ONT v2',
        status: 'active',
      },
    ];

    const updates = detectPansolStatusChangeNotifications(
      dataset,
      prevMap,
      1700000000000
    );
    expect(updates).toHaveLength(1);
    expect(updates[0].moduleLabel).toBe('Pansol Terupdate');
    expect(updates[0].title).toBe('Panduan Reset ONT → Panduan Reset ONT v2');
    expect(updates[0].subtitle).toContain('digantikan menjadi');

    const secondPass = detectPansolStatusChangeNotifications(
      dataset,
      extractPansolStatusMap(dataset)
    );
    expect(secondPass).toHaveLength(0);
  });
});
