import { describe, expect, it } from 'vitest';
import type { CustomMenuDef } from '../../types/dashboard';
import {
  canRoleAccessMenu,
  formatAllowedMenusLabel,
  normalizeAllowedMenus,
} from '../menuAccess';

describe('menuAccess helpers', () => {
  it('normalizes allowed menu arrays and returns null for empty/null/invalid lists', () => {
    expect(normalizeAllowedMenus(null)).toBeNull();
    expect(normalizeAllowedMenus(undefined)).toBeNull();
    expect(normalizeAllowedMenus([])).toBeNull();
    expect(normalizeAllowedMenus(['unknown', 'custom:'])).toBeNull();
    expect(
      normalizeAllowedMenus(['briefing', 'briefing', 'pansol', 'custom:audit_harian', 'invalid'])
    ).toEqual(['briefing', 'pansol', 'custom:audit_harian']);
  });

  it('enforces menu access for non-admin roles while keeping admin unrestricted', () => {
    expect(canRoleAccessMenu('admin', ['briefing'], 'overtime')).toBe(true);
    expect(canRoleAccessMenu('admin', ['briefing'], 'pansol')).toBe(true);

    expect(canRoleAccessMenu('view', null, 'overtime')).toBe(true);
    expect(canRoleAccessMenu('view', ['briefing'], 'briefing')).toBe(true);
    expect(canRoleAccessMenu('view', ['briefing'], 'overtime')).toBe(false);
    expect(canRoleAccessMenu('input', ['briefing', 'custom:menu_1'], 'custom:menu_1')).toBe(
      true
    );
    expect(canRoleAccessMenu('input', ['briefing', 'custom:menu_1'], 'issue')).toBe(false);
  });

  it('formats human-readable allowed menus badges', () => {
    const customMenus: CustomMenuDef[] = [
      {
        id: 'cek_shift',
        name: 'Cek Shift',
        sheetName: 'Cek Shift',
        unitLabel: 'data',
        icon: 'clipboard',
        color: 'royal',
        fields: [{ key: 'nama', label: 'Nama', type: 'text' }],
      },
    ];

    expect(formatAllowedMenusLabel('admin', ['briefing'], customMenus)).toBe('Semua Menu');
    expect(formatAllowedMenusLabel('view', null, customMenus)).toBe('Semua Menu');
    expect(formatAllowedMenusLabel('view', ['briefing'], customMenus)).toBe('Briefing');
    expect(
      formatAllowedMenusLabel('input', ['briefing', 'custom:cek_shift'], customMenus)
    ).toBe('Briefing, Cek Shift');
    expect(
      formatAllowedMenusLabel('view', ['briefing', 'overtime', 'issue'], customMenus)
    ).toBe('3 Menu');
  });
});
