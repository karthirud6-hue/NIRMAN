import { describe, expect, it } from 'vitest';
import { fromPaise, paymentState, percent, toPaise } from './constants';

describe('paise helpers', () => {
  it('converts exactly, without floats', () => {
    expect(toPaise('0.1')).toBe(10n);
    expect(toPaise('999999999999.99')).toBe(99999999999999n);
    expect(toPaise('-12.05')).toBe(-1205n);
    expect(fromPaise(toPaise('0.1') + toPaise('0.2'))).toBe('0.30');
    expect(fromPaise(-5n)).toBe('-0.05');
  });

  it('derives payment state', () => {
    expect(paymentState('1000.00', '0.00')).toBe('unpaid');
    expect(paymentState('1000.00', '999.99')).toBe('partial');
    expect(paymentState('1000.00', '1000.00')).toBe('paid');
  });

  it('computes budget utilisation percentages', () => {
    expect(percent('250000.00', '1000000.00')).toBe(25);
    expect(percent('1', '3')).toBe(33.3);
    expect(percent('1200', '1000')).toBe(120);
    expect(percent('1', '0')).toBeNull();
  });
});
