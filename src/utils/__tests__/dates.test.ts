import { describe, expect, it } from 'vitest';
import { compareRecordsNewestFirst, normalizeTimeHhMm } from '../dates';

describe('normalizeTimeHhMm', () => {
  it('extracts HH:mm from Google Sheets 1899 GMT+0642 Indochina Date strings', () => {
    expect(
      normalizeTimeHhMm('Sat Dec 30 1899 15:00:00 GMT+0642 (Waktu Indochina)')
    ).toBe('15:00');
    expect(
      normalizeTimeHhMm('Sat Dec 30 1899 09:05:00 GMT+0700 (Western Indonesia Time)')
    ).toBe('09:05');
  });

  it('normalizes plain, dot-separated, and ISO time strings', () => {
    expect(normalizeTimeHhMm('09:30')).toBe('09:30');
    expect(normalizeTimeHhMm('9.05')).toBe('09:05');
    expect(normalizeTimeHhMm('15:00 WIB')).toBe('15:00');
    expect(normalizeTimeHhMm('1899-12-30T08:15:00.000Z')).toBe('08:15');
  });

  it('returns fallback on empty or invalid input', () => {
    expect(normalizeTimeHhMm('')).toBe('00:00');
    expect(normalizeTimeHhMm(null, '')).toBe('');
    expect(normalizeTimeHhMm('not-a-time', '00:00')).toBe('00:00');
  });
});

describe('compareRecordsNewestFirst', () => {
  it('places latest createdAt on top when isoDate is the same', () => {
    const items = [
      { id: 'first', isoDate: '2026-12-15', createdAt: '2026-12-15T08:00:00.000Z', rowOrder: 0 },
      { id: 'second', isoDate: '2026-12-15', createdAt: '2026-12-15T12:30:00.000Z', rowOrder: 1 },
    ];
    const sorted = [...items].sort(compareRecordsNewestFirst);
    expect(sorted.map((i) => i.id)).toEqual(['second', 'first']);
  });

  it('falls back to higher rowOrder on the same date when createdAt is missing', () => {
    const items = [
      { id: 'older-row', isoDate: '2026-12-15', rowOrder: 3 },
      { id: 'newer-row', isoDate: '2026-12-15', rowOrder: 8 },
    ];
    const sorted = [...items].sort(compareRecordsNewestFirst);
    expect(sorted.map((i) => i.id)).toEqual(['newer-row', 'older-row']);
  });
});
