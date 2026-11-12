export const EXPENSE_CATEGORIES = {
  material: 'Material',
  labour: 'Labour',
  equipment: 'Equipment / machinery',
  subcontract: 'Subcontract',
  transport: 'Transport',
  fuel: 'Fuel',
  site_overhead: 'Site overhead',
  professional_fees: 'Professional fees',
  permits_fees: 'Permits & fees',
  other_expense: 'Other expense',
} as const;

export const INCOME_CATEGORIES = {
  client_payment: 'Client payment',
  advance_received: 'Advance received',
  other_income: 'Other income',
} as const;

export const PAYMENT_METHODS = {
  upi: 'UPI',
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  cheque: 'Cheque',
  other: 'Other',
} as const;

export type EntryType = 'expense' | 'income';
export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;
export type IncomeCategory = keyof typeof INCOME_CATEGORIES;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;

export function categoryLabel(key: string): string {
  return (EXPENSE_CATEGORIES as Record<string, string>)[key] ?? (INCOME_CATEGORIES as Record<string, string>)[key] ?? key;
}

export const ENTRY_STATUS: Record<string, { label: string; tone: 'slate' | 'green' | 'amber' | 'red' }> = {
  submitted: { label: 'Awaiting approval', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
  recorded: { label: 'Recorded', tone: 'green' },
  void: { label: 'Void', tone: 'slate' },
};

/** Paid / partially paid / unpaid, derived from exact decimal strings. */
export function paymentState(amount: string, paid: string): 'unpaid' | 'partial' | 'paid' {
  const a = toPaise(amount);
  const p = toPaise(paid);
  if (p <= 0n) return 'unpaid';
  return p >= a ? 'paid' : 'partial';
}

/** Exact conversion of a decimal string to integer paise (for comparisons only). */
export function toPaise(amount: string): bigint {
  const m = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(amount);
  if (!m) return 0n;
  const v = BigInt(m[2]!) * 100n + BigInt((m[3] ?? '').padEnd(2, '0') || '0');
  return m[1] ? -v : v;
}

/** Formats integer paise back to a decimal string. */
export function fromPaise(p: bigint): string {
  const neg = p < 0n;
  const abs = neg ? -p : p;
  return `${neg ? '-' : ''}${abs / 100n}.${(abs % 100n).toString().padStart(2, '0')}`;
}

/** Percentage (one decimal) of part/whole for display, exact up to rounding. */
export function percent(part: string, whole: string): number | null {
  const w = toPaise(whole);
  if (w <= 0n) return null;
  return Number((toPaise(part) * 1000n) / w) / 10;
}
