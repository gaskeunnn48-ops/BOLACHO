import { describe, expect, it } from 'vitest';
import {
  sanitizeEmbedPdfUrl,
  sanitizeSafeUrl,
  sanitizeSpreadsheetFormulaCell,
} from '../security';

describe('security helpers', () => {
  it('blocks dangerous URL schemes and unencrypted http links', () => {
    expect(sanitizeSafeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeSafeUrl('JAVASCRIPT:confirm(1)')).toBe('');
    expect(sanitizeSafeUrl('vbscript:msgbox(1)')).toBe('');
    expect(sanitizeSafeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeSafeUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe('');
    expect(sanitizeSafeUrl('http://drive.google.com/file/d/123/view')).toBe('');
  });

  it('allows trusted https, blob, and safe media data URLs', () => {
    expect(sanitizeSafeUrl('https://drive.google.com/file/d/123/view')).toBe(
      'https://drive.google.com/file/d/123/view'
    );
    expect(sanitizeSafeUrl('blob:https://bolacho.vercel.app/uuid-1')).toBe(
      'blob:https://bolacho.vercel.app/uuid-1'
    );
    expect(
      sanitizeSafeUrl('data:application/pdf;base64,JVBERi0xLjQK')
    ).toBe('data:application/pdf;base64,JVBERi0xLjQK');
    expect(
      sanitizeSafeUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==')
    ).toBe('data:image/jpeg;base64,/9j/4AAQSkZJRg==');
    expect(
      sanitizeSafeUrl('blob:https://bolacho.vercel.app/uuid-1', {
        allowBlob: false,
      })
    ).toBe('');
  });

  it('restricts embed PDF iframe URLs to Google Drive/Docs and blob', () => {
    expect(sanitizeEmbedPdfUrl('https://drive.google.com/file/d/abc/preview')).toBe(
      'https://drive.google.com/file/d/abc/preview'
    );
    expect(sanitizeEmbedPdfUrl('https://docs.google.com/spreadsheets/d/1/preview')).toBe(
      'https://docs.google.com/spreadsheets/d/1/preview'
    );
    expect(sanitizeEmbedPdfUrl('blob:https://bolacho.vercel.app/abc')).toBe(
      'blob:https://bolacho.vercel.app/abc'
    );
    expect(sanitizeEmbedPdfUrl('https://evil.example/payload.pdf')).toBe('');
    expect(sanitizeEmbedPdfUrl('javascript:alert(1)')).toBe('');
  });

  it('neutralizes spreadsheet formula injection while keeping pure numbers', () => {
    expect(sanitizeSpreadsheetFormulaCell('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(sanitizeSpreadsheetFormulaCell('+cmd|"/C calc"!A0')).toBe(
      "'+cmd|\"/C calc\"!A0"
    );
    expect(sanitizeSpreadsheetFormulaCell('@SUM(1+1)')).toBe("'@SUM(1+1)");
    expect(sanitizeSpreadsheetFormulaCell('-1+1')).toBe("'-1+1");
    expect(sanitizeSpreadsheetFormulaCell('-5.5')).toBe('-5.5');
    expect(sanitizeSpreadsheetFormulaCell('Eskalasi sistem normal')).toBe(
      'Eskalasi sistem normal'
    );
  });
});
