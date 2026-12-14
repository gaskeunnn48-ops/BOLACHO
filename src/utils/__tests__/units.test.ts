import { describe, expect, it } from 'vitest';
import {
  canAccessUnit,
  getAllowedUnits,
  normalizeUnitAccess,
  UNIT_META,
} from '../units';

describe('CHO unit helpers', () => {
  it('exposes separate metadata for CHO Fixed and CHO Mobile', () => {
    expect(UNIT_META.fixed.shortLabel).toBe('CHO Fixed');
    expect(UNIT_META.fixed.subtitle).toContain('CHO Fixed');
    expect(UNIT_META.mobile.shortLabel).toBe('CHO Mobile');
    expect(UNIT_META.mobile.subtitle).toContain('CHO Mobile');
  });

  it('defaults undefined access to both units and enforces unit boundaries', () => {
    expect(normalizeUnitAccess(undefined)).toBe('both');
    expect(canAccessUnit(undefined, 'fixed')).toBe(true);
    expect(canAccessUnit(undefined, 'mobile')).toBe(true);
    expect(getAllowedUnits('both')).toEqual(['fixed', 'mobile']);

    expect(canAccessUnit('fixed', 'fixed')).toBe(true);
    expect(canAccessUnit('fixed', 'mobile')).toBe(false);
    expect(getAllowedUnits('fixed')).toEqual(['fixed']);

    expect(canAccessUnit('mobile', 'mobile')).toBe(true);
    expect(canAccessUnit('mobile', 'fixed')).toBe(false);
    expect(getAllowedUnits('mobile')).toEqual(['mobile']);
  });
});
