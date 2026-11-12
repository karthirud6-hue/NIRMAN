import { describe, expect, it } from 'vitest';
import { canStillEdit, earliestReportDate } from './shared';

describe('site report date rules (mirror the database)', () => {
  it('editable on the report day and the day after only', () => {
    expect(canStillEdit('2026-11-10', '2026-11-10')).toBe(true);
    expect(canStillEdit('2026-11-10', '2026-11-11')).toBe(true);
    expect(canStillEdit('2026-11-10', '2026-11-12')).toBe(false);
    expect(canStillEdit('2026-11-30', '2026-12-01')).toBe(true);
  });

  it('allows filing up to 7 days late', () => {
    expect(earliestReportDate('2026-11-12')).toBe('2026-11-05');
    expect(earliestReportDate('2026-03-03')).toBe('2026-02-24');
  });
});
