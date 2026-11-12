import { describe, expect, it } from 'vitest';
import { parseMoneyInput } from './money';

describe('parseMoneyInput', () => {
  it.each([
    ['65,00,000', '6500000.00'],
    ['₹ 1,250.5', '1250.50'],
    ['Rs. 4200', '4200.00'],
    ['0.10', '0.10'],
    ['007', '7.00'],
    ['999999999999.99', '999999999999.99'],
  ])('parses %s as %s', (input, expected) => {
    expect(parseMoneyInput(input)).toEqual({ ok: true, value: expected });
  });

  it.each([
    ['', 'Enter an amount'],
    ['-500', 'Amount cannot be negative'],
    ['12.345', 'Use at most 2 decimal places (paise)'],
    ['1e6', 'Enter a valid amount, e.g. 65,00,000 or 1250.50'],
    ['abc', 'Enter a valid amount, e.g. 65,00,000 or 1250.50'],
    ['1000000000000', 'Enter a valid amount, e.g. 65,00,000 or 1250.50'],
  ])('rejects %j', (input, error) => {
    expect(parseMoneyInput(input)).toEqual({ ok: false, error });
  });
});
