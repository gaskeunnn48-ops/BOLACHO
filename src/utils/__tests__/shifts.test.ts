import { describe, expect, it } from 'vitest';
import {
  calculateOtSchedule,
  normalizeShiftCode,
  SELECTABLE_SHIFTS,
} from '../shifts';

describe('shifts utilities', () => {
  it('normalizes known and unknown shift codes', () => {
    expect(normalizeShiftCode('fag')).toBe('FAG');
    expect(normalizeShiftCode(' FBE ')).toBe('FBE');
    expect(normalizeShiftCode('UNKNOWN')).toBe('REG');
  });

  it('computes OT schedule across all 7 shifts including fractional and midnight wrap', () => {
    expect(SELECTABLE_SHIFTS).toHaveLength(7);
    expect(calculateOtSchedule('FAG', 2)).toBe('16:00 - 18:00');
    expect(calculateOtSchedule('FAG', 2.5)).toBe('16:00 - 18:30');
    expect(calculateOtSchedule('FAK', 3)).toBe('17:00 - 20:00');
    expect(calculateOtSchedule('FAS', 1.5)).toBe('19:00 - 20:30');
    expect(calculateOtSchedule('FBE', 2.5)).toBe('22:00 - 00:30');
    expect(calculateOtSchedule('FBM', 2)).toBe('00:00 - 02:00');
    expect(calculateOtSchedule('FCK', 2.5)).toBe('06:00 - 08:30');
    expect(calculateOtSchedule('FCO', 1.5)).toBe('07:00 - 08:30');
  });
});
