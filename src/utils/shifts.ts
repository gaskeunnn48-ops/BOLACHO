import type { ShiftCode } from '../types/dashboard';

export interface ShiftDefinition {
  code: ShiftCode;
  label: string;
  startHour: number;
  endHour: number; // regular shift end hour (0..23)
  windowText: string;
  badgeClass: string;
}

export const SHIFT_CATALOG: Record<ShiftCode, ShiftDefinition> = {
  FAG: {
    code: 'FAG',
    label: 'FAG (07:00 - 16:00)',
    startHour: 7,
    endHour: 16,
    windowText: '07:00 - 16:00',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  FAK: {
    code: 'FAK',
    label: 'FAK (08:00 - 17:00)',
    startHour: 8,
    endHour: 17,
    windowText: '08:00 - 17:00',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  FAS: {
    code: 'FAS',
    label: 'FAS (10:00 - 19:00)',
    startHour: 10,
    endHour: 19,
    windowText: '10:00 - 19:00',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  FBE: {
    code: 'FBE',
    label: 'FBE (13:00 - 22:00)',
    startHour: 13,
    endHour: 22,
    windowText: '13:00 - 22:00',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  FBM: {
    code: 'FBM',
    label: 'FBM (15:00 - 00:00)',
    startHour: 15,
    endHour: 0,
    windowText: '15:00 - 00:00',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  FCK: {
    code: 'FCK',
    label: 'FCK (21:00 - 06:00)',
    startHour: 21,
    endHour: 6,
    windowText: '21:00 - 06:00',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  FCO: {
    code: 'FCO',
    label: 'FCO (22:00 - 07:00)',
    startHour: 22,
    endHour: 7,
    windowText: '22:00 - 07:00',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  REG: {
    code: 'REG',
    label: 'REG (08:00 - 17:00)',
    startHour: 8,
    endHour: 17,
    windowText: '08:00 - 17:00',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export const SELECTABLE_SHIFTS: ShiftCode[] = [
  'FAG',
  'FAK',
  'FAS',
  'FBE',
  'FBM',
  'FCK',
  'FCO',
];

export const REASON_CATEGORIES = [
  'Perbantuan Online',
  'Eskalasi Tiket',
  'Tugas SPV',
  'Lain Lain',
] as const;

export const BRIEFING_CATEGORIES = [
  'Update Produk',
  'Proses Eskalasi',
  'Sosialisasi Tools',
  'Lain Lain',
] as const;

export const ISSUE_APPS = [
  'DSC',
  'TLP',
  'SIMBA',
  'ACS',
  'INTERNET',
  'LAIN - LAIN',
] as const;

export function normalizeShiftCode(raw: string): ShiftCode {
  const upper = String(raw || '').trim().toUpperCase();
  if (upper in SHIFT_CATALOG) {
    return upper as ShiftCode;
  }
  return 'REG';
}

function formatMinutesAsHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hh = Math.floor(normalized / 60);
  const mm = normalized % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function calculateOtSchedule(shiftCode: ShiftCode, durasiHours: number): string {
  const def = SHIFT_CATALOG[shiftCode] ?? SHIFT_CATALOG.REG;
  const safeHours = Number.isFinite(durasiHours) && durasiHours > 0 ? durasiHours : 0;
  const startMinutes = def.endHour * 60;
  const endMinutes = startMinutes + Math.round(safeHours * 60);
  return `${formatMinutesAsHHMM(startMinutes)} - ${formatMinutesAsHHMM(endMinutes)}`;
}

export function getInitials(name: string): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const AVATAR_PALETTES = [
  'bg-blue-100 text-blue-700 border-blue-200',
  'bg-emerald-100 text-emerald-700 border-emerald-200',
  'bg-purple-100 text-purple-700 border-purple-200',
  'bg-amber-100 text-amber-700 border-amber-200',
  'bg-rose-100 text-rose-700 border-rose-200',
];

export function getAvatarColorClass(name: string): string {
  let hash = 0;
  const s = String(name || '').toUpperCase();
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}
