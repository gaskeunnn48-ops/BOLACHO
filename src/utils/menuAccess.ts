import type { CustomMenuDef, DashboardTab, UserRole } from '../types/dashboard';

export interface BuiltInMenuOption {
  id: DashboardTab;
  label: string;
  shortLabel: string;
}

export const BUILT_IN_MENU_OPTIONS: BuiltInMenuOption[] = [
  { id: 'briefing', label: 'Briefing', shortLabel: 'Briefing' },
  { id: 'overtime', label: 'Overtime', shortLabel: 'Overtime' },
  {
    id: 'issue',
    label: 'Log Gangguan Aplikasi',
    shortLabel: 'Log Gangguan',
  },
  { id: 'pansol', label: 'Pansol', shortLabel: 'Pansol' },
];

const BUILT_IN_KEYS = new Set<string>(['briefing', 'overtime', 'issue', 'pansol']);

export function normalizeAllowedMenus(raw?: string[] | null): string[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    const key = String(item || '').trim();
    if (!key || seen.has(key)) continue;
    if (BUILT_IN_KEYS.has(key) || (key.startsWith('custom:') && key.length > 7)) {
      seen.add(key);
      cleaned.push(key);
    }
  }
  return cleaned.length > 0 ? cleaned : null;
}

export function canRoleAccessMenu(
  role: UserRole | undefined,
  allowedMenus: string[] | null | undefined,
  tab: DashboardTab
): boolean {
  if (role === 'admin') return true;
  const normalized = normalizeAllowedMenus(allowedMenus);
  if (normalized === null) return true;
  return normalized.includes(tab);
}

export function formatAllowedMenusLabel(
  role: UserRole,
  allowedMenus?: string[] | null,
  customMenus: CustomMenuDef[] = []
): string {
  if (role === 'admin') return 'Semua Menu';
  const normalized = normalizeAllowedMenus(allowedMenus);
  if (normalized === null) return 'Semua Menu';
  if (normalized.length <= 2) {
    const names = normalized.map((key) => {
      const builtIn = BUILT_IN_MENU_OPTIONS.find((opt) => opt.id === key);
      if (builtIn) return builtIn.shortLabel;
      if (key.startsWith('custom:')) {
        const cmId = key.slice(7);
        const found = customMenus.find((m) => m.id === cmId);
        return found?.name || cmId;
      }
      return key;
    });
    return names.join(', ');
  }
  return `${normalized.length} Menu`;
}
