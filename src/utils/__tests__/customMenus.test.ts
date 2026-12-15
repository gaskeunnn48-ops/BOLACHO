import { describe, expect, it } from 'vitest';
import type { CustomMenuDef, CustomRecord } from '../../types/dashboard';
import {
  buildCustomMenuExcelData,
  getDriveFileDownloadUrl,
  getDriveFilePreviewUrl,
  getDriveImageDisplayUrl,
  sanitizeCustomSheetName,
  slugifyMenuKey,
  validateCustomMenuDraft,
} from '../customMenus';

describe('customMenus helpers', () => {
  it('slugifies menu and field keys safely', () => {
    expect(slugifyMenuKey('Handover Shift Pagi!')).toBe('handover_shift_pagi');
    expect(slugifyMenuKey('  PIC  Utama #1 ')).toBe('pic_utama_1');
  });

  it('protects reserved Google Sheet tab names', () => {
    expect(sanitizeCustomSheetName('Overtime')).toBe('Overtime (Custom)');
    expect(sanitizeCustomSheetName('pansol')).toBe('pansol (Custom)');
    expect(sanitizeCustomSheetName('Checklist/Shift:CHO?')).toBe('Checklist Shift CHO');
  });

  it('validates custom menu drafts and prevents duplicate or empty select options', () => {
    const existing: CustomMenuDef[] = [
      {
        id: 'handover',
        name: 'Handover Shift',
        sheetName: 'Handover Shift',
        unitLabel: 'laporan',
        icon: 'clipboard',
        color: 'royal',
        fields: [{ key: 'pic', label: 'PIC', type: 'text', required: true }],
      },
    ];

    const dup = validateCustomMenuDraft(
      {
        id: 'handover_2',
        name: 'Handover Shift',
        sheetName: 'Tab Baru',
        unitLabel: 'data',
        icon: 'folder',
        color: 'sky',
        fields: [{ key: 'a', label: 'Kolom A', type: 'text' }],
      },
      existing
    );
    expect(dup.valid).toBe(false);

    const badSelect = validateCustomMenuDraft(
      {
        id: 'audit',
        name: 'Audit Harian',
        sheetName: 'Audit Harian',
        unitLabel: 'audit',
        icon: 'check',
        color: 'teal',
        fields: [{ key: 'status', label: 'Status', type: 'select', options: [] }],
      },
      existing
    );
    expect(badSelect.valid).toBe(false);

    const ok = validateCustomMenuDraft(
      {
        id: 'audit',
        name: 'Audit Harian',
        sheetName: 'Audit Harian',
        unitLabel: 'audit',
        icon: 'check',
        color: 'teal',
        fields: [
          {
            key: 'status',
            label: 'Status',
            type: 'select',
            required: true,
            options: ['OK', 'Temuan'],
          },
          { key: 'nilai', label: 'Skor', type: 'number' },
        ],
      },
      existing
    );
    expect(ok.valid).toBe(true);
    expect(ok.normalized?.sheetName).toBe('Audit Harian');
    expect(ok.normalized?.fields[0].options).toEqual(['OK', 'Temuan']);
  });

  it('converts Google Drive links for preview, thumbnail image, and download', () => {
    const viewUrl = 'https://drive.google.com/file/d/ABC123xyz/view';
    expect(getDriveFilePreviewUrl(viewUrl)).toBe(
      'https://drive.google.com/file/d/ABC123xyz/preview'
    );
    expect(getDriveImageDisplayUrl(viewUrl)).toBe(
      'https://drive.google.com/thumbnail?id=ABC123xyz&sz=w1600'
    );
    expect(getDriveFileDownloadUrl(viewUrl)).toBe(
      'https://drive.google.com/uc?export=download&id=ABC123xyz'
    );
  });

  it('builds structured Excel headers and numeric values for custom menus', () => {
    const menu: CustomMenuDef = {
      id: 'audit',
      name: 'Audit Harian',
      sheetName: 'Audit Harian',
      unitLabel: 'audit',
      icon: 'check',
      color: 'navy',
      fields: [
        { key: 'auditor', label: 'Auditor', type: 'text' },
        { key: 'skor', label: 'Skor', type: 'number' },
      ],
    };
    const records: CustomRecord[] = [
      {
        id: 'rec-1',
        menuId: 'audit',
        isoDate: '2026-12-11',
        dateObj: new Date('2026-12-11T00:00:00'),
        dateKey: '11 Des',
        fullDate: '11 Des 2026',
        periodKey: '2026-12',
        values: { auditor: 'BUDI', skor: '95' },
      },
    ];

    const excel = buildCustomMenuExcelData(menu, records);
    expect(excel.headers).toEqual(['Tanggal', 'Hari', 'Auditor', 'Skor']);
    expect(excel.rows[0][2]).toBe('BUDI');
    expect(excel.rows[0][3]).toBe(95);
  });
});
