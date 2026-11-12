export const WEATHER: Record<string, string> = {
  clear: 'Clear',
  cloudy: 'Cloudy',
  rain: 'Rain',
  heavy_rain: 'Heavy rain',
  hot: 'Very hot',
};

/** Reports can be edited by their author until the end of the day after the report date (IST). */
export function canStillEdit(reportDate: string, todayIst: string): boolean {
  const d = new Date(`${reportDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return todayIst <= d.toISOString().slice(0, 10);
}

/** Earliest date a report may be filed for (7 days back), as YYYY-MM-DD. */
export function earliestReportDate(todayIst: string): string {
  const d = new Date(`${todayIst}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7);
  return d.toISOString().slice(0, 10);
}
