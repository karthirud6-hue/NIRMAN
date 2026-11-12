import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  it('accepts a valid configuration', () => {
    const r = parseEnv({ VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'x'.repeat(40) });
    expect(r.ok).toBe(true);
  });

  it('reports missing or invalid variables by name', () => {
    const r = parseEnv({ VITE_SUPABASE_URL: 'not a url' });
    expect(r).toEqual({ ok: false, missing: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'] });
  });
});
