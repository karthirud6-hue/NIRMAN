import { describe, expect, it } from 'vitest';
import { parseOptionalBudget, projectSchema } from './shared';

const base = { name: 'Shivalik Heights', code: '', site_address: '', description: '', start_date: '', end_date: '', status: 'planning' };

describe('projectSchema', () => {
  it('turns blank optional fields into null', () => {
    expect(projectSchema.parse(base)).toMatchObject({ code: null, site_address: null, start_date: null });
  });

  it('rejects end date before start date', () => {
    const r = projectSchema.safeParse({ ...base, start_date: '2026-12-01', end_date: '2026-01-01' });
    expect(r.success).toBe(false);
  });

  it('does not allow creating or editing straight into archived', () => {
    expect(projectSchema.safeParse({ ...base, status: 'archived' }).success).toBe(false);
  });

  it('validates project codes', () => {
    expect(projectSchema.safeParse({ ...base, code: 'SH-01/A' }).success).toBe(true);
    expect(projectSchema.safeParse({ ...base, code: 'bad code!' }).success).toBe(false);
  });
});

describe('parseOptionalBudget', () => {
  it('allows blank', () => expect(parseOptionalBudget('  ')).toEqual({ ok: true, value: null }));
  it('parses Indian formatting', () => expect(parseOptionalBudget('65,00,000')).toEqual({ ok: true, value: '6500000.00' }));
});
