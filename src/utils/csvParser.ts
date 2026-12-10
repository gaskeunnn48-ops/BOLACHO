import type {
  BriefingRecord,
  DashboardDataset,
  IssueRecord,
  OvertimeRecord,
} from '../types/dashboard';
import {
  formatDateKey,
  formatFullDate,
  formatIsoDate,
  formatPeriodKey,
  parseFlexibleDate,
} from './dates';
import { calculateOtSchedule, normalizeShiftCode } from './shifts';

const ISSUE_APP_KEYWORDS = [
  'crm',
  'order',
  'core',
  'billing',
  'payment',
  'jaringan',
  'vpn',
  'ticketing',
  'sistem',
  'dsc',
  'tlp',
  'simba',
  'acs',
  'internet',
  'lain - lain',
];

function buildOvertimeRecord(
  id: string,
  dateObj: Date,
  nama: string,
  shiftRaw: string,
  shiftTimeRaw: string,
  durasiRaw: string | number,
  reasonCategory: string,
  reasonDetail: string
): OvertimeRecord {
  const shiftCode = normalizeShiftCode(shiftRaw);
  const durasiNum = parseFloat(String(durasiRaw).replace(',', '.'));
  const durasi = Number.isFinite(durasiNum) && durasiNum > 0 ? durasiNum : 0;
  const shiftTime = shiftTimeRaw.trim() || calculateOtSchedule(shiftCode, durasi);

  return {
    id,
    isoDate: formatIsoDate(dateObj),
    dateObj,
    dateKey: formatDateKey(dateObj),
    fullDate: formatFullDate(dateObj),
    periodKey: formatPeriodKey(dateObj),
    nama: nama.trim().toUpperCase(),
    shiftCode,
    shiftTime,
    durasi,
    reasonCategory: reasonCategory.trim() || 'Lain Lain',
    reasonDetail: reasonDetail.trim(),
  };
}

function buildBriefingRecord(
  id: string,
  dateObj: Date,
  kategori: string,
  materi: string,
  pic: string,
  fotoUrl?: string
): BriefingRecord {
  return {
    id,
    isoDate: formatIsoDate(dateObj),
    dateObj,
    dateKey: formatDateKey(dateObj),
    fullDate: formatFullDate(dateObj),
    periodKey: formatPeriodKey(dateObj),
    kategori: kategori.trim() || 'Lain Lain',
    materi: materi.trim(),
    pic: pic.trim().toUpperCase() || 'CHO TEAM',
    fotoUrl: fotoUrl && (fotoUrl.startsWith('http') || fotoUrl.startsWith('data:')) ? fotoUrl : undefined,
  };
}

function normalizeJamMulai(raw: string): string {
  const cleaned = raw.trim().replace('.', ':');
  if (!cleaned) return '00:00';
  const m = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (m) {
    return `${m[1].padStart(2, '0')}:${m[2]}`;
  }
  return cleaned;
}

function buildIssueRecord(
  id: string,
  dateObj: Date,
  aplikasi: string,
  jamMulai: string,
  downtimeRaw: string | number,
  rootCause: string
): IssueRecord {
  const dt = parseInt(String(downtimeRaw || '0'), 10);
  return {
    id,
    isoDate: formatIsoDate(dateObj),
    dateObj,
    dateKey: formatDateKey(dateObj),
    fullDate: formatFullDate(dateObj),
    periodKey: formatPeriodKey(dateObj),
    aplikasi: aplikasi.trim().toUpperCase() || 'LAIN - LAIN',
    jamMulai: normalizeJamMulai(jamMulai),
    downtime: Number.isFinite(dt) && dt >= 0 ? dt : 0,
    rootCause: rootCause.trim(),
  };
}

export function parseGoogleSheetRows(rows: string[][]): DashboardDataset {
  const overtime: OvertimeRecord[] = [];
  const briefing: BriefingRecord[] = [];
  const issues: IssueRecord[] = [];

  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const row = rows[rowIdx];
    if (!Array.isArray(row) || row.every((c) => !String(c || '').trim())) continue;

    const col0 = String(row[0] || '').trim().toLowerCase();

    // Skip likely header rows
    if (
      col0 === 'tipe' ||
      col0 === 'tanggal' ||
      col0 === 'id' ||
      col0 === 'kategori'
    )
      continue;

    // Case A: Explicit type marker in column 0
    if (col0 === 'overtime' || col0 === 'ot' || col0 === 'lembur') {
      const dateObj = parseFlexibleDate(row[1] ?? '');
      const nama = String(row[2] || '').trim();
      if (!dateObj || !nama) continue;

      const shiftRaw = String(row[3] || 'REG');
      const shiftTimeRaw = String(row[4] || '');
      const durasiRaw = row[5] ?? '0';
      const reasonCat = String(row[6] || 'Lain Lain');
      const reasonDetail = String(row[7] || '');
      const explicitId = String(row[8] || '').trim() || `csv-ot-${rowIdx}`;

      overtime.push(
        buildOvertimeRecord(
          explicitId,
          dateObj,
          nama,
          shiftRaw,
          shiftTimeRaw,
          durasiRaw,
          reasonCat,
          reasonDetail
        )
      );
      continue;
    }

    if (col0 === 'briefing' || col0 === 'brief') {
      const dateObj = parseFlexibleDate(row[1] ?? '');
      if (!dateObj) continue;

      const kategori = String(row[2] || 'Lain Lain');
      const materi = String(row[3] || '');
      const pic = String(row[4] || 'CHO TEAM');
      const col8 = String(row[8] || '').trim();
      const id = col8 && !col8.startsWith('http') && !col8.startsWith('data:') ? col8 : `csv-br-${rowIdx}`;
      const fotoUrl = col8.startsWith('http') || col8.startsWith('data:') ? col8 : undefined;

      briefing.push(buildBriefingRecord(id, dateObj, kategori, materi, pic, fotoUrl));
      continue;
    }

    if (
      col0 === 'gangguan' ||
      col0 === 'issue' ||
      col0 === 'downtime' ||
      col0 === 'log gangguan'
    ) {
      const dateObj = parseFlexibleDate(row[1] ?? '');
      if (!dateObj) continue;

      const aplikasi = String(row[2] || 'LAIN - LAIN');
      const jamMulai = String(row[3] || '00:00');
      const downtime = row[4] ?? '0';
      const rootCause = String(row[7] || row[5] || '');
      const id = String(row[8] || '').trim() || `csv-is-${rowIdx}`;

      issues.push(buildIssueRecord(id, dateObj, aplikasi, jamMulai, downtime, rootCause));
      continue;
    }

    // Case B: Horizontal multi-section sheet
    // Left block (cols 0..5): Overtime
    const leftDate = parseFlexibleDate(row[0] ?? '') || parseFlexibleDate(row[1] ?? '');
    const leftNameOffset = parseFlexibleDate(row[0] ?? '') ? 1 : 2;
    const leftName = String(row[leftNameOffset] || '').trim();
    if (leftDate && leftName) {
      const shiftRaw = String(row[leftNameOffset + 1] || 'REG');
      const durasiRaw = row[leftNameOffset + 2] ?? '0';
      const reasonCat = String(row[leftNameOffset + 3] || 'Lain Lain');
      const reasonDetail = String(row[leftNameOffset + 4] || '');
      overtime.push(
        buildOvertimeRecord(
          `csv-h-ot-${rowIdx}`,
          leftDate,
          leftName,
          shiftRaw,
          '',
          durasiRaw,
          reasonCat,
          reasonDetail
        )
      );
    }

    // Right block (cols >= 6): scan for dates separating Issues vs Briefing
    for (let c = 6; c < row.length - 1; c++) {
      const rightDate = parseFlexibleDate(row[c] ?? '');
      if (!rightDate) continue;

      const cell1 = String(row[c + 1] || '').trim();
      const cell2 = String(row[c + 2] || '').trim();
      const cell3 = String(row[c + 3] || '').trim();
      const cell4 = String(row[c + 4] || '').trim();
      if (!cell1 && !cell2) continue;

      const lower1 = cell1.toLowerCase();
      const isIssue = ISSUE_APP_KEYWORDS.some((kw) => lower1.includes(kw));

      if (isIssue) {
        const looksLikeTime = /^\d{1,2}[:.]\d{2}$/.test(cell2);
        const jamMulai = looksLikeTime ? cell2.replace('.', ':') : '00:00';
        const downtimeRaw = looksLikeTime ? cell3 : cell2;
        const rootCause = looksLikeTime ? cell4 : cell3;
        issues.push(
          buildIssueRecord(
            `csv-h-is-${rowIdx}-${c}`,
            rightDate,
            cell1,
            jamMulai,
            downtimeRaw,
            rootCause
          )
        );
      } else {
        briefing.push(
          buildBriefingRecord(
            `csv-h-br-${rowIdx}-${c}`,
            rightDate,
            cell1,
            cell2,
            cell3 || 'CHO TEAM'
          )
        );
      }
      break;
    }
  }

  return { overtime, briefing, issues, pansol: [] };
}
