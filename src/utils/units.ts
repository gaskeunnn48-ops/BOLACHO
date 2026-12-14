import type { ChoUnit, UnitAccess } from '../types/dashboard';

export interface ChoUnitMeta {
  id: ChoUnit;
  shortLabel: string;
  subtitle: string;
  description: string;
  filePrefix: string;
  accentGradient: string;
}

export const UNIT_META: Record<ChoUnit, ChoUnitMeta> = {
  fixed: {
    id: 'fixed',
    shortLabel: 'CHO Fixed',
    subtitle: 'Briefing, Overtime, Log Aplikasi CHO Fixed',
    description:
      'Monitoring operasional tim CHO Fixed: materi briefing, overtime personel, log gangguan aplikasi & dokumen Pansol.',
    filePrefix: 'CHO_Fixed',
    accentGradient: 'linear-gradient(135deg, #102B63 0%, #1D4ED8 55%, #2563EB 100%)',
  },
  mobile: {
    id: 'mobile',
    shortLabel: 'CHO Mobile',
    subtitle: 'Briefing, Overtime, Log Aplikasi CHO Mobile',
    description:
      'Monitoring operasional tim CHO Mobile: materi briefing, overtime personel, log gangguan aplikasi & dokumen Pansol.',
    filePrefix: 'CHO_Mobile',
    accentGradient: 'linear-gradient(135deg, #15457A 0%, #2464A8 55%, #3787CE 100%)',
  },
};

export const UNIT_ACCESS_LABELS: Record<UnitAccess, string> = {
  both: 'Fixed & Mobile',
  fixed: 'CHO Fixed',
  mobile: 'CHO Mobile',
};

export function normalizeUnitAccess(raw?: string): UnitAccess {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'fixed') return 'fixed';
  if (val === 'mobile') return 'mobile';
  return 'both';
}

export function canAccessUnit(
  access: UnitAccess | undefined,
  unit: ChoUnit
): boolean {
  const norm = normalizeUnitAccess(access);
  return norm === 'both' || norm === unit;
}

export function getAllowedUnits(access: UnitAccess | undefined): ChoUnit[] {
  const norm = normalizeUnitAccess(access);
  if (norm === 'fixed') return ['fixed'];
  if (norm === 'mobile') return ['mobile'];
  return ['fixed', 'mobile'];
}
