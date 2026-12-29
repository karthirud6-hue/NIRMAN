import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BrandLockup, Elevation, ThemeToggle } from '../../components/Brand';
import { Alert, Button, TextField } from '../../components/ui';
import { BRAND, DEVELOPER } from '../../lib/brand';
import { friendlyError } from '../../lib/errors';
import { db } from '../../lib/supabase';
import { useAuth } from './AuthProvider';
import { emailSchema, fieldErrors, loginSchema, newPasswordSchema } from './schemas';

function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] bg-page lg:grid-rows-1 lg:grid-cols-[1.15fr_1fr]">
      <div className="drafting-grid relative flex flex-col overflow-hidden bg-ink p-6 text-white lg:p-12">
        <BrandLockup />
        <Elevation className="mx-auto my-auto hidden w-full max-w-xl text-white/70 lg:block" />
        <div className="mt-6 max-w-md lg:mt-0">
          <p className="hidden font-bold text-balance [font-stretch:112%] lg:block lg:text-4xl">{BRAND}</p>
          <p className="mt-2 text-sm text-white/75 lg:text-base">Projects, daily site reports and accounts, in one place.</p>
        </div>
      </div>
      <div className="relative flex flex-col items-center justify-center px-4 py-10">
        <ThemeToggle className="absolute top-3 right-3 text-slate-600 hover:bg-slate-100" />
        <div className="my-auto w-full max-w-sm">
          <h1 className="mb-6 text-2xl font-bold">{title}</h1>
          {children}
        </div>
        <p className="mt-10 text-center text-xs text-slate-500">
          Designed and developed by{' '}
          <Link to="/credits" className="font-medium text-slate-700 hover:underline">
            {DEVELOPER}
          </Link>
        </p>
      </div>
    </main>
  );
}

export function LoginPage() {
  const { session, loading: authLoading, mustSetPassword } = useAuth();
  const location = useLocation();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!authLoading && session) {
    if (mustSetPassword) return <Navigate to="/set-password" replace />;
    const from = (location.state as { from?: string } | null)?.from ?? '/';
    return <Navigate to={from} replace />;
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = loginSchema.safeParse({ email: form.get('email'), password: form.get('password') });
    setFormError(null);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSubmitting(true);
    const { error } = await db().auth.signInWithPassword(parsed.data);
    setSubmitting(false);
    if (error) setFormError(friendlyError(error));
  }

  return (
    <AuthShell title="Sign in">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <Alert tone="error">{formError}</Alert>}
        <TextField label="Email" name="email" type="email" autoComplete="email" inputMode="email" error={errors.email} />
        <TextField label="Password" name="password" type="password" autoComplete="current-password" error={errors.password} />
        <Button type="submit" className="w-full" loading={submitting}>
          Sign in
        </Button>
        <p className="text-center text-sm">
          <Link to="/forgot-password" className="font-medium text-link hover:underline">
            Forgot password?
          </Link>
        </p>
        <p className="text-center text-xs text-slate-500">Accounts are created by invitation only.</p>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = emailSchema.safeParse({ email: new FormData(e.currentTarget).get('email') });
    setFormError(null);
    if (!parsed.success) {
      setError(fieldErrors(parsed.error).email);
      return;
    }
    setError(undefined);
    setSubmitting(true);
    const { error: err } = await db().auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${window.location.origin}/set-password`,
    });
    setSubmitting(false);
    // Same message whether or not the account exists (prevents account enumeration).
    if (err && /rate limit/i.test(err.message)) setFormError(friendlyError(err));
    else setSent(true);
  }

  return (
    <AuthShell title="Reset password">
      {sent ? (
        <Alert tone="success">If an account exists for that email, a reset link has been sent. Check your inbox.</Alert>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {formError && <Alert tone="error">{formError}</Alert>}
          <TextField label="Email" name="email" type="email" autoComplete="email" error={error} />
          <Button type="submit" className="w-full" loading={submitting}>
            Send reset link
          </Button>
        </form>
      )}
      <p className="mt-4 text-center text-sm">
        <Link to="/login" className="font-medium text-link hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function SetPasswordPage() {
  const { session, loading, clearMustSetPassword } = useAuth();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) return null;
  if (!session) {
    return (
      <AuthShell title="Link expired">
        <Alert tone="warning">This link is invalid or has expired. Ask for a new invitation or request a password reset.</Alert>
        <p className="mt-4 text-center text-sm">
          <Link to="/forgot-password" className="font-medium text-link hover:underline">
            Request a reset link
          </Link>
        </p>
      </AuthShell>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = newPasswordSchema.safeParse({ password: form.get('password'), confirm: form.get('confirm') });
    setFormError(null);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSubmitting(true);
    const { error } = await db().auth.updateUser({ password: parsed.data.password });
    setSubmitting(false);
    if (error) {
      setFormError(friendlyError(error));
      return;
    }
    clearMustSetPassword();
    navigate('/', { replace: true });
  }

  return (
    <AuthShell title="Set your password">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <p className="text-sm text-slate-600">Signed in as {session.user.email}</p>
        {formError && <Alert tone="error">{formError}</Alert>}
        <TextField
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters, with a letter and a number"
          error={errors.password}
        />
        <TextField label="Confirm password" name="confirm" type="password" autoComplete="new-password" error={errors.confirm} />
        <Button type="submit" className="w-full" loading={submitting}>
          Save password
        </Button>
      </form>
    </AuthShell>
  );
}
