const dateFormatter = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Kolkata' });

/** DD/MM/YYYY in Indian time. Accepts ISO strings or Date. */
export function formatDate(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  return Number.isNaN(d.getTime()) ? '-' : dateFormatter.format(d);
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

/**
 * Formats an exact decimal amount string from Postgres NUMERIC (e.g. "1250000.50")
 * as ₹12,50,000.50. Formatting only; arithmetic happens in the database.
 */
export function formatINR(amount: string): string {
  if (!/^-?\d+(\.\d{1,2})?$/.test(amount)) return '-';
  const [whole = '0', frac = ''] = amount.replace('-', '').split('.');
  const formatted = inr.format(Number(whole)).replace(/\.00$/, '');
  return `${amount.startsWith('-') ? '-' : ''}${formatted}.${frac.padEnd(2, '0')}`;
}

/** Today's date in India as YYYY-MM-DD (for date inputs and defaults). */
export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
}

/** Indian financial year (1 April to 31 March) containing the given date. */
export function financialYear(now: Date = new Date()): { from: string; to: string; label: string } {
  const [y, m] = todayIST(now).split('-').map(Number) as [number, number];
  const start = m >= 4 ? y : y - 1;
  return { from: `${start}-04-01`, to: `${start + 1}-03-31`, label: `FY ${start}-${String((start + 1) % 100).padStart(2, '0')}` };
}
