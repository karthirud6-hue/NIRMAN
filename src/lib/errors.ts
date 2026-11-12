/**
 * Converts errors from Supabase/Postgres/network into messages that are safe
 * and useful to show users. Never surfaces SQL, stack traces or internals.
 */
const KNOWN: Array<[RegExp, string]> = [
  [/Invalid login credentials/i, 'Incorrect email or password.'],
  [/Email not confirmed/i, 'Please confirm your email address first, using the link we sent you.'],
  [/cannot change your own role/i, 'You cannot change your own role.'],
  [/cannot change your own membership status/i, 'You cannot deactivate your own account.'],
  [/last active CEO/i, 'The business must always have at least one active CEO.'],
  [/protected permission/i, 'That permission is reserved for the CEO and cannot be given to this role.'],
  [/system role/i, 'Built-in roles (CEO, Engineer) cannot be changed.'],
  [/role does not belong/i, 'That role belongs to a different business.'],
  [/duplicate key|already a member|already exists/i, 'This record already exists.'],
  [/check constraint/i, 'Some values are not valid. Please check the form and try again.'],
  [/permission denied|42501|not authorized|forbidden/i, 'You do not have permission to do this.'],
  [/not authenticated|JWT expired|invalid JWT/i, 'Your session has expired. Please sign in again.'],
  [/rate limit|too many/i, 'Too many attempts. Please wait a few minutes and try again.'],
  [/Failed to fetch|NetworkError|network/i, 'Cannot reach the server. Check your internet connection and try again.'],
  [/Password should be|weak password/i, 'Password is too weak. Use at least 10 characters.'],
];

export function friendlyError(error: unknown): string {
  const message =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
        ? error.message
        : '';
  for (const [pattern, friendly] of KNOWN) {
    if (pattern.test(message)) return friendly;
  }
  return 'Something went wrong. Please try again.';
}
