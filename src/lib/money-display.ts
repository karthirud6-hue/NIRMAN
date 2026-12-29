/** Compact Indian amounts for charts and estimates: ₹1.2Cr, ₹45L, ₹12K (display only). */
export function compactINR(n: number): string {
  const sign = n < 0 ? '-' : '';
  const v = Math.abs(n);
  const short = (x: number) => x.toFixed(1).replace(/\.0$/, '');
  if (v >= 99.95e5) return `${sign}₹${short(v / 1e7)}Cr`;
  if (v >= 99.95e3) return `${sign}₹${short(v / 1e5)}L`;
  if (v >= 1e3) return `${sign}₹${short(v / 1e3)}K`;
  return `${sign}₹${Math.round(v)}`;
}

/** "2026-04" or "2026-04-01" as "Apr 26". */
export function shortMonth(iso: string): string {
  return new Date(`${iso.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}
