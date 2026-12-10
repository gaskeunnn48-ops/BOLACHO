import { describe, expect, it } from 'vitest';
import { parseBulkOvertimeText } from '../bulkPaste';

describe('parseBulkOvertimeText', () => {
  it('parses spaces, commas, decimal commas, and numbering prefixes', () => {
    const raw = `
      1. HENDRA WIJAYA FAG 2
      2. DIMAS ANGGARA, FBE, 2,5
      - SITI RAHMAWATI FAK 3jam
      BUDI SANTOSO
    `;
    const result = parseBulkOvertimeText(raw, 'FAG', 2);

    expect(result.warnings).toHaveLength(0);
    expect(result.entries).toHaveLength(4);

    expect(result.entries[0]).toEqual({
      nama: 'HENDRA WIJAYA',
      shiftCode: 'FAG',
      durasi: 2,
      shiftTime: '16:00 - 18:00',
    });
    expect(result.entries[1]).toEqual({
      nama: 'DIMAS ANGGARA',
      shiftCode: 'FBE',
      durasi: 2.5,
      shiftTime: '22:00 - 00:30',
    });
    expect(result.entries[2]).toEqual({
      nama: 'SITI RAHMAWATI',
      shiftCode: 'FAK',
      durasi: 3,
      shiftTime: '17:00 - 20:00',
    });
    // Missing shift/duration falls back to defaults
    expect(result.entries[3]).toEqual({
      nama: 'BUDI SANTOSO',
      shiftCode: 'FAG',
      durasi: 2,
      shiftTime: '16:00 - 18:00',
    });
  });

  it('emits warnings for invalid short lines', () => {
    const result = parseBulkOvertimeText('A\nHENDRA WIJAYA FAG 2', 'FAG', 2);
    expect(result.entries).toHaveLength(1);
    expect(result.warnings).toHaveLength(1);
  });
});
