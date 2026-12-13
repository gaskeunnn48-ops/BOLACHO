import { describe, expect, it } from 'vitest';
import { normalizeTimeHhMm } from '../dates';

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
