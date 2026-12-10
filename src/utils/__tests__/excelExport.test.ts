import { describe, expect, it } from 'vitest';
import { buildXlsxUint8Array, sanitizeSheetName } from '../excelExport';

describe('excelExport', () => {
  it('sanitizes sheet names to <= 31 chars without illegal characters', () => {
    expect(sanitizeSheetName('Overtime: CHO/Fixed?*[2026]')).toBe(
      'Overtime CHO Fixed 2026'
    );
    expect(sanitizeSheetName('A'.repeat(40)).length).toBe(31);
  });

  it('builds a valid ZIP-packaged OOXML .xlsx buffer with escaped XML and numeric cells', () => {
    const bytes = buildXlsxUint8Array(
      'Data OT',
      ['Nama', 'Durasi', 'Catatan'],
      [
        ['HENDRA & CO', 2.5, 'Baris 1\nBaris 2 <urgent>'],
        ['SITI', 1, '"OK"'],
      ]
    );

    // Local file header PK\x03\x04
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    // End of central directory signature PK\x05\x06 near end
    const tail = bytes.slice(bytes.length - 22);
    expect(tail[0]).toBe(0x50);
    expect(tail[1]).toBe(0x4b);
    expect(tail[2]).toBe(0x05);
    expect(tail[3]).toBe(0x06);

    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('xl/worksheets/sheet1.xml');
    expect(text).toContain('HENDRA &amp; CO');
    expect(text).toContain('&lt;urgent&gt;');
    expect(text).toContain('<v>2.5</v>');
    expect(text).toContain('Baris 1\nBaris 2');
  });
});
