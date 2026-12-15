export const MONTHS_ID_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const MONTHS_ID_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 0,
  januari: 0,
  january: 0,
  feb: 1,
  februari: 1,
  february: 1,
  mar: 2,
  maret: 2,
  march: 2,
  apr: 3,
  april: 3,
  mei: 4,
  may: 4,
  jun: 5,
  juni: 5,
  june: 5,
  jul: 6,
  juli: 6,
  july: 6,
  agu: 7,
  agustus: 7,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  des: 11,
  desember: 11,
  dec: 11,
  december: 11,
};

export function parseFlexibleDate(raw: string | Date): Date | null {
  if (raw instanceof Date) {
    return isNaN(raw.getTime()) ? null : new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
  }

  const text = String(raw || '').trim();
  if (!text) return null;

  // YYYY-MM-DD (or ISO timestamp starting with YYYY-MM-DD)
  const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    const dt = new Date(y, m, d);
    if (dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) {
      return dt;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyNumMatch = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyNumMatch) {
    const d = Number(dmyNumMatch[1]);
    const m = Number(dmyNumMatch[2]) - 1;
    const y = Number(dmyNumMatch[3]);
    const dt = new Date(y, m, d);
    if (dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) {
      return dt;
    }
  }

  // DD Mon YYYY or DD Mon
  const dmyTextMatch = text.match(/^(\d{1,2})\s+([A-Za-z]+)(?:\s+(\d{4}))?$/);
  if (dmyTextMatch) {
    const d = Number(dmyTextMatch[1]);
    const mName = dmyTextMatch[2].toLowerCase();
    const m = MONTH_NAME_MAP[mName];
    const y = dmyTextMatch[3] ? Number(dmyTextMatch[3]) : new Date().getFullYear();
    if (m !== undefined) {
      const dt = new Date(y, m, d);
      if (dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) {
        return dt;
      }
    }
  }

  const parsed = new Date(text);
  if (!isNaN(parsed.getTime())) {
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  }
  return null;
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateKey(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = MONTHS_ID_SHORT[date.getMonth()] ?? '';
  return `${d} ${m}`;
}

export function formatFullDate(date: Date): string {
  return `${formatDateKey(date)} ${date.getFullYear()}`;
}

export function formatPeriodKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatPeriodLabel(periodKey: string): string {
  if (!periodKey || periodKey === 'ALL') return 'Semua Periode';
  const match = periodKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return periodKey;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const monthName = MONTHS_ID_FULL[monthIdx] ?? match[2];
  return `${monthName} ${year}`;
}

export function getPreviousPeriodKey(periodKey: string): string | null {
  const match = periodKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  if (m === 1) {
    return `${y - 1}-12`;
  }
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

const DAYS_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export function formatDayNameId(date: Date): string {
  return DAYS_ID[date.getDay()] ?? '';
}

export function formatHoursId(hours: number): string {
  const safe = Number.isFinite(hours) ? hours : 0;
  return safe.toFixed(1).replace('.', ',');
}

export function formatMonthShortName(periodKey: string | null): string {
  if (!periodKey) return '';
  const match = periodKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return periodKey;
  const monthIdx = Number(match[2]) - 1;
  return MONTHS_ID_FULL[monthIdx] ?? match[2];
}

export function normalizeTimeHhMm(raw: unknown, fallback = '00:00'): string {
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return `${String(raw.getHours()).padStart(2, '0')}:${String(
      raw.getMinutes()
    ).padStart(2, '0')}`;
  }

  const text = String(raw ?? '').trim();
  if (!text) return fallback;

  const timeMatch = text.match(
    /(?:^|[\sT])(\d{1,2})[:.](\d{2})(?::\d{2})?(?:\.\d+)?(?=$|[\s,]|GMT|UTC|WIB|WITA|WIT|Z)/i
  );
  if (timeMatch) {
    const hh = Number(timeMatch[1]);
    const mm = Number(timeMatch[2]);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
  }

  const parsed = new Date(text);
  if (!isNaN(parsed.getTime())) {
    return `${String(parsed.getHours()).padStart(2, '0')}:${String(
      parsed.getMinutes()
    ).padStart(2, '0')}`;
  }

  return fallback;
}

export interface SortableRecordLike {
  isoDate: string;
  createdAt?: string;
  rowOrder?: number;
  jamUpload?: string;
}

function parseTimestampMs(raw?: string): number | null {
  const txt = String(raw || '').trim();
  if (!txt) return null;
  const ms = Date.parse(txt);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Mengurutkan record dari tanggal terbaru ke terlama.
 * Pada tanggal yang sama, record dengan jamUpload / Waktu Input (createdAt) /
 * urutan baris (rowOrder) paling baru berada di posisi teratas.
 */
export function compareRecordsNewestFirst(
  a: SortableRecordLike,
  b: SortableRecordLike
): number {
  const dateCmp = b.isoDate.localeCompare(a.isoDate);
  if (dateCmp !== 0) return dateCmp;

  if (a.jamUpload || b.jamUpload) {
    const timeCmp = String(b.jamUpload || '').localeCompare(
      String(a.jamUpload || '')
    );
    if (timeCmp !== 0) return timeCmp;
  }

  const aTs = parseTimestampMs(a.createdAt);
  const bTs = parseTimestampMs(b.createdAt);
  if (aTs !== null && bTs !== null && aTs !== bTs) {
    return bTs - aTs;
  }
  if (a.createdAt || b.createdAt) {
    const strCmp = String(b.createdAt || '').localeCompare(
      String(a.createdAt || '')
    );
    if (strCmp !== 0) return strCmp;
  }

  return (b.rowOrder ?? -1) - (a.rowOrder ?? -1);
}

