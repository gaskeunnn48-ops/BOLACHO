import { describe, expect, it } from 'vitest';
import { extractBriefingPreview } from '../briefingFormat';

describe('extractBriefingPreview', () => {
  it('strips blank lines and builds clean headline + highlight snippet', () => {
    const raw = `Briefing 08 Desember 2026

1. Mekanisme terkait status tiket Reopen by System
2. Jika mendapati case tagihan pilih flag E-Care.`;

    const res = extractBriefingPreview(raw);
    expect(res.headline).toBe('Briefing 08 Desember 2026');
    expect(res.snippet).toBe(
      '1. Mekanisme terkait status tiket Reopen by System · 2. Jika mendapati case tagihan pilih flag E-Care.'
    );
  });

  it('handles single-line and empty materi cleanly', () => {
    expect(extractBriefingPreview('Update paket Desember')).toEqual({
      headline: 'Update paket Desember',
      snippet: '',
    });
    expect(extractBriefingPreview('   \n  ')).toEqual({
      headline: '-',
      snippet: '',
    });
  });
});
