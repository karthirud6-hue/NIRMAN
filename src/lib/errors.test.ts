import { describe, expect, it } from 'vitest';
import { friendlyError } from './errors';

describe('friendlyError', () => {
  it('maps known database errors to plain language', () => {
    expect(friendlyError({ message: 'permission denied: members.manage' })).toBe('You do not have permission to do this.');
    expect(friendlyError({ message: 'cannot remove the last active CEO' })).toMatch(/at least one active CEO/);
    expect(friendlyError(new Error('Invalid login credentials'))).toBe('Incorrect email or password.');
  });

  it('never leaks unknown internal messages', () => {
    const msg = friendlyError({ message: 'relation "private.secret_table" does not exist at character 42' });
    expect(msg).toBe('Something went wrong. Please try again.');
  });

  it('handles non-error values', () => {
    expect(friendlyError(undefined)).toBe('Something went wrong. Please try again.');
    expect(friendlyError(42)).toBe('Something went wrong. Please try again.');
  });
});
