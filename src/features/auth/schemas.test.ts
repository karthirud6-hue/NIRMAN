import { describe, expect, it } from 'vitest';
import { fieldErrors, loginSchema, newPasswordSchema } from './schemas';

describe('auth schemas', () => {
  it('normalises the login email', () => {
    expect(loginSchema.parse({ email: '  CEO@Example.com ', password: 'x' }).email).toBe('ceo@example.com');
  });

  it('rejects invalid login input with field messages', () => {
    const r = loginSchema.safeParse({ email: 'nope', password: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error)).toEqual({ email: 'Enter a valid email address', password: 'Enter your password' });
  });

  it('enforces password strength and confirmation', () => {
    const weak = newPasswordSchema.safeParse({ password: 'short1', confirm: 'short1' });
    expect(weak.success).toBe(false);
    const noDigit = newPasswordSchema.safeParse({ password: 'abcdefghijk', confirm: 'abcdefghijk' });
    expect(noDigit.success).toBe(false);
    const mismatch = newPasswordSchema.safeParse({ password: 'abcdefghij1', confirm: 'abcdefghij2' });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) expect(fieldErrors(mismatch.error).confirm).toBe('Passwords do not match');
    expect(newPasswordSchema.safeParse({ password: 'Nirman2026site', confirm: 'Nirman2026site' }).success).toBe(true);
  });
});
