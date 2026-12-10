import { describe, expect, it } from 'vitest';
import { parseGoogleSheetRows } from '../csvParser';

describe('parseGoogleSheetRows', () => {
  it('parses Case A (explicit type in column 0)', () => {
    const rows: string[][] = [
      ['Tipe', 'Tanggal', 'Col2', 'Col3', 'Col4', 'Col5', 'Col6', 'Col7', 'ID'],
      [
        'overtime',
        '2026-12-07',
        'HENDRA WIJAYA',
        'FAG',
        '16:00 - 18:30',
        '2.5',
        'Perbantuan Online',
        'Backlog chat',
        'ot-101',
      ],
      [
        'briefing',
        '2026-12-08',
        'Update Produk',
        'Paket baru Desember',
        'REZA',
        '',
        '',
        '',
        'https://example.com/photo.jpg',
      ],
      [
        'issue',
        '2026-12-09',
        'SIMBA',
        '14:15',
        '35',
        '',
        '',
        'Timeout submit form',
        'is-99',
      ],
    ];

    const parsed = parseGoogleSheetRows(rows);
    expect(parsed.overtime).toHaveLength(1);
    expect(parsed.overtime[0].id).toBe('ot-101');
    expect(parsed.overtime[0].durasi).toBe(2.5);
    expect(parsed.overtime[0].shiftCode).toBe('FAG');

    expect(parsed.briefing).toHaveLength(1);
    expect(parsed.briefing[0].fotoUrl).toBe('https://example.com/photo.jpg');
    expect(parsed.briefing[0].pic).toBe('REZA');

    expect(parsed.issues).toHaveLength(1);
    expect(parsed.issues[0].aplikasi).toBe('SIMBA');
    expect(parsed.issues[0].downtime).toBe(35);
  });

  it('parses Case B (horizontal multi-section sheet)', () => {
    const rows: string[][] = [
      [
        '2026-12-01',
        'DIMAS ANGGARA',
        'FBE',
        '3',
        'Eskalasi Tiket',
        'Node Timur',
        '2026-12-01',
        'SIMBA',
        '10:30',
        '25',
        'Gateway timeout',
      ],
      [
        '2026-12-02',
        'SITI RAHMAWATI',
        'FAK',
        '2',
        'Perbantuan Online',
        'Antrean sore',
        '2026-12-02',
        'Sosialisasi Tools',
        'Update shortcut DSC',
        'ANITA',
      ],
    ];

    const parsed = parseGoogleSheetRows(rows);
    expect(parsed.overtime).toHaveLength(2);
    expect(parsed.overtime[0].shiftTime).toBe('22:00 - 01:00');
    expect(parsed.issues).toHaveLength(1);
    expect(parsed.issues[0].aplikasi).toBe('SIMBA');
    expect(parsed.issues[0].downtime).toBe(25);
    expect(parsed.briefing).toHaveLength(1);
    expect(parsed.briefing[0].kategori).toBe('Sosialisasi Tools');
  });

  it('parses real live log-monitoring-cho CSV header and normalizes 0:00 time', () => {
    const rows: string[][] = [
      ['Kategori', 'Tanggal', 'NAMA', 'SHIF', 'Input', 'DURASI', 'REASON', 'DETAIL'],
      [
        'briefing',
        '2026-12-08',
        'Proses Eskalasi',
        'Briefing 08 Desember 2026\n\n1. Mekanisme Reopen by System',
        'SPV MOCH FAJAR SAHURI',
        '',
        '',
        '',
      ],
      [
        'overtime',
        '2026-12-04',
        'FALIN',
        'FAK',
        '17:00 - 18:00',
        '1',
        'Perbantuan Online',
        'Perbantuan online 471384 | 471385',
      ],
      [
        'issue',
        '2026-12-08',
        'DSC',
        '0:00',
        '1080',
        '',
        '',
        'Gangguan DSC https://prnt.sc/6nK4BI0BioN6\ndari interval 00:00 sampai jam 18:00 dsc fixed',
      ],
    ];

    const parsed = parseGoogleSheetRows(rows);
    expect(parsed.briefing).toHaveLength(1);
    expect(parsed.briefing[0].pic).toBe('SPV MOCH FAJAR SAHURI');
    expect(parsed.overtime).toHaveLength(1);
    expect(parsed.overtime[0].nama).toBe('FALIN');
    expect(parsed.overtime[0].durasi).toBe(1);
    expect(parsed.issues).toHaveLength(1);
    expect(parsed.issues[0].aplikasi).toBe('DSC');
    expect(parsed.issues[0].jamMulai).toBe('00:00');
    expect(parsed.issues[0].downtime).toBe(1080);
  });
});
