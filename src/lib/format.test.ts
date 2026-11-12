import { describe, expect, it } from 'vitest';
import { financialYear, formatDate, formatINR, todayIST } from './format';

describe('formatINR', () => {
  it('uses Indian digit grouping without float rounding', () => {
    expect(formatINR('1250000.5')).toBe('₹12,50,000.50');
    expect(formatINR('99999999999.99')).toBe('₹99,99,99,99,999.99');
    expect(formatINR('0')).toBe('₹0.00');
    expect(formatINR('-4200.75')).toBe('-₹4,200.75');
  });

  it('refuses non-decimal input instead of guessing', () => {
    expect(formatINR('1e5')).toBe('-');
    expect(formatINR('12.345')).toBe('-');
    expect(formatINR('abc')).toBe('-');
  });
});

describe('formatDate', () => {
  it('formats as DD/MM/YYYY in IST', () => {
    expect(formatDate('2026-11-06T20:00:00Z')).toBe('07/11/2026');
    expect(formatDate('nonsense')).toBe('-');
  });
});

describe('Indian dates', () => {
  it('todayIST uses Asia/Kolkata', () => {
    expect(todayIST(new Date('2026-11-12T20:00:00Z'))).toBe('2026-11-13');
  });

  it('financial year runs April to March', () => {
    expect(financialYear(new Date('2026-11-12T06:00:00Z'))).toEqual({ from: '2026-04-01', to: '2027-03-31', label: 'FY 2026-27' });
    expect(financialYear(new Date('2027-02-01T06:00:00Z')).label).toBe('FY 2026-27');
    expect(financialYear(new Date('2027-04-01T06:00:00Z')).label).toBe('FY 2027-28');
  });
});
