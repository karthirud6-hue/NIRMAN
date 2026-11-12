/**
 * Money is handled as exact decimal strings ("6500000.00") end to end.
 * PostgREST passes a JSON string straight to a Postgres NUMERIC parameter, so no
 * floating-point conversion ever happens. Totals are always computed in SQL.
 */

const MONEY_RE = /^\d{1,12}(\.\d{1,2})?$/;

export type MoneyParse = { ok: true; value: string } | { ok: false; error: string };

/** Parses user input like "65,00,000", "₹ 1,250.5" or "4200" into "6500000.00". */
export function parseMoneyInput(raw: string): MoneyParse {
  const cleaned = raw.replace(/[₹,\s]/g, '').replace(/^Rs\.?/i, '');
  if (cleaned === '') return { ok: false, error: 'Enter an amount' };
  if (cleaned.startsWith('-')) return { ok: false, error: 'Amount cannot be negative' };
  if (!MONEY_RE.test(cleaned)) {
    return /\.\d{3,}$/.test(cleaned)
      ? { ok: false, error: 'Use at most 2 decimal places (paise)' }
      : { ok: false, error: 'Enter a valid amount, e.g. 65,00,000 or 1250.50' };
  }
  const [whole = '0', frac = ''] = cleaned.split('.');
  return { ok: true, value: `${whole.replace(/^0+(?=\d)/, '')}.${frac.padEnd(2, '0')}` };
}

/**
 * Typed bridge for RPC arguments declared as NUMERIC. The generated types say
 * `number`, but we deliberately send the exact decimal string.
 */
export function decimalArg(value: string): number {
  return value as unknown as number;
}
