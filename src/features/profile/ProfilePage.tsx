import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Alert, Button, Card, PageHeader, Spinner, TextField } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { db } from '../../lib/supabase';
import { useAuth } from '../auth/AuthProvider';
import { fieldErrors } from '../auth/schemas';

const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your name').max(120),
  phone: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .refine((v) => v === null || /^\+?[0-9 -]{7,20}$/.test(v), 'Enter a valid phone number'),
});

export function ProfilePage() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<{ full_name: string; phone: string | null } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    db()
      .from('profiles')
      .select('full_name, phone')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => (error ? setLoadError(friendlyError(error)) : setProfile(data)));
  }, [userId]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId) return;
    const form = new FormData(e.currentTarget);
    const parsed = profileSchema.safeParse({ full_name: form.get('full_name'), phone: form.get('phone') ?? '' });
    setMessage(null);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSaving(true);
    const { error } = await db().from('profiles').update(parsed.data).eq('id', userId);
    setSaving(false);
    setMessage(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: 'Profile saved.' });
  }

  return (
    <>
      <PageHeader title="My profile" />
      <Card className="max-w-lg">
        {loadError ? (
          <Alert tone="error">{loadError}</Alert>
        ) : !profile ? (
          <Spinner />
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {message && <Alert tone={message.tone}>{message.text}</Alert>}
            <TextField label="Email" value={session?.user.email ?? ''} disabled readOnly />
            <TextField label="Full name" name="full_name" defaultValue={profile.full_name} autoComplete="name" error={errors.full_name} />
            <TextField
              label="Phone"
              name="phone"
              type="tel"
              inputMode="tel"
              defaultValue={profile.phone ?? ''}
              autoComplete="tel"
              error={errors.phone}
            />
            <Button type="submit" loading={saving}>
              Save
            </Button>
          </form>
        )}
      </Card>
      <Card className="mt-4 max-w-lg">
        <h2 className="font-semibold">Password</h2>
        <p className="mt-1 text-sm text-slate-600">If you were given a temporary password, change it now.</p>
        <Link
          to="/set-password"
          className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-slate-100 px-4 font-semibold text-slate-900 hover:bg-slate-200"
        >
          Change password
        </Link>
      </Card>
    </>
  );
}
