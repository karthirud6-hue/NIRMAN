import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const signInWithPassword = vi.fn();

vi.mock('./lib/supabase', () => ({
  configError: null,
  functionsUrl: '',
  db: () => ({
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithPassword,
    },
  }),
}));

const { default: App } = await import('./App');

beforeEach(() => {
  signInWithPassword.mockReset();
});
afterEach(cleanup);

function renderAt(path: string) {
  window.history.pushState({}, '', path);
  return render(<App />);
}

describe('protected routes', () => {
  it.each(['/', '/settings/members', '/settings/roles', '/admin', '/profile'])(
    'redirects signed-out users from %s to the login page',
    async (path) => {
      renderAt(path);
      expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
      expect(window.location.pathname).toBe('/login');
    },
  );
});

describe('login form', () => {
  it('validates input before calling the server', async () => {
    renderAt('/login');
    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'not-an-email' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter a valid email address')).toBeTruthy();
    expect(screen.getByText('Enter your password')).toBeTruthy();
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it('sends a normalised email and shows a safe error on failure', async () => {
    signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } });
    renderAt('/login');
    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: '  CEO@Example.com ' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret-password-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Incorrect email or password.');
    await waitFor(() =>
      expect(signInWithPassword).toHaveBeenCalledWith({ email: 'ceo@example.com', password: 'secret-password-1' }),
    );
  });

  it('does not offer public sign-up', async () => {
    renderAt('/login');
    await screen.findByRole('heading', { name: 'Sign in' });
    expect(screen.queryByText(/sign up|register|create account/i)).toBeNull();
  });
});

describe('credits page', () => {
  it('opens without signing in and names the developer and company', async () => {
    renderAt('/credits');
    expect(await screen.findByRole('heading', { name: 'RUDHRA KARTHIKEYAN' })).toBeTruthy();
    expect(screen.getByText(/built for Vethha Constructions/)).toBeTruthy();
  });
});
