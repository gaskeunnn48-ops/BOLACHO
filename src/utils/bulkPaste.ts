import type { ShiftCode } from '../types/dashboard';
import { calculateOtSchedule, normalizeShiftCode, SHIFT_CATALOG } from './shifts';

export interface ParsedBulkOvertimeEntry {
  nama: string;
  shiftCode: ShiftCode;
  durasi: number;
  shiftTime: string;
}

export interface BulkOvertimeParseResult {
  entries: ParsedBulkOvertimeEntry[];
  warnings: string[];
}

const KNOWN_SHIFT_CODES = Object.keys(SHIFT_CATALOG).filter((k) => k !== 'REG');

export function parseBulkOvertimeText(
  rawText: string,
  defaultShift: ShiftCode = 'FAG',
  defaultDurasi = 2
): BulkOvertimeParseResult {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const entries: ParsedBulkOvertimeEntry[] = [];
  const warnings: string[] = [];

  lines.forEach((rawLine, idx) => {
    // Strip bullet/numbering prefixes like "1. ", "- ", "* "
    const cleaned = rawLine.replace(/^(\d+[.)]\s*|[-*•]\s*)/, '').trim();
    if (!cleaned) return;

    // Normalize separators (tabs, commas, pipes, semicolons) into spaces,
    // while preserving decimal commas like "2,5" -> "2.5"
    const normalizedDecimals = cleaned.replace(/(\d+),(\d+)/g, '$1.$2');
    const tokens = normalizedDecimals
      .replace(/[|,;\t]+/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    if (tokens.length === 0) return;

    let shiftCode: ShiftCode = defaultShift;
    let durasi = defaultDurasi;
    const nameTokens: string[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const upperTok = tok.toUpperCase();

      if (KNOWN_SHIFT_CODES.includes(upperTok)) {
        shiftCode = normalizeShiftCode(upperTok);
        continue;
      }

      // Check duration token (e.g., "2", "2.5", "2j", "2jam", "2h")
      const durMatch = tok.match(/^(\d+(?:\.\d+)?)\s*(?:j|jam|h|hr|hrs)?$/i);
      if (durMatch && i >= tokens.length - 2) {
        const parsedDur = parseFloat(durMatch[1]);
        if (Number.isFinite(parsedDur) && parsedDur > 0 && parsedDur <= 24) {
          durasi = parsedDur;
          continue;
        }
      }

      nameTokens.push(upperTok);
    }

    const nama = nameTokens.join(' ').trim();
    if (!nama || nama.length < 2) {
      warnings.push(`Baris ${idx + 1}: nama tidak dikenali ("${rawLine}")`);
      return;
    }

    entries.push({
      nama,
      shiftCode,
      durasi,
      shiftTime: calculateOtSchedule(shiftCode, durasi),
    });
  });

  return { entries, warnings };
}
