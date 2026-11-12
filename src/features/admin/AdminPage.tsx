import { useState, type FormEvent } from 'react';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, SelectField, Spinner, TextField } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { formatDate } from '../../lib/format';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useWorkspace } from '../workspace/WorkspaceProvider';

/**
 * Creator / platform admin console. Shows businesses and user accounts only;
 * it has no access to projects or financial data (enforced by RLS).
 */
export function AdminPage() {
  const { reload: reloadWorkspace } = useWorkspace();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const data = useAsync(async () => {
    const client = db();
    const [businesses, users] = await Promise.all([
      client.from('businesses').select('id, name, is_demo, archived_at, created_at').order('created_at'),
      client.from('profiles').select('id, email, full_name, created_at').order('email'),
    ]);
    return { businesses: must(businesses), users: must(users) };
  }, []);

  const [busy, setBusy] = useState<string | null>(null);

  /** Demo flag and archive/restore. Both need a reason, which goes into the audit log. */
  async function change(
    b: { id: string; name: string },
    action: 'demo' | 'real' | 'archive' | 'restore',
  ) {
    const question = {
      demo: `Mark "${b.name}" as a DEMO workspace (sample data, shown with a banner)? Reason:`,
      real: `Mark "${b.name}" as a REAL business (removes the demo banner)? Reason:`,
      archive: `Archive "${b.name}"? Everyone loses access to it and it disappears from their app. Nothing is deleted and you can restore it. Reason:`,
      restore: `Restore "${b.name}"? Its members get access again. Reason:`,
    }[action];
    const reason = window.prompt(question)?.trim();
    if (!reason) return;
    if (reason.length < 3) {
      setMessage({ tone: 'error', text: 'Please give a reason of at least 3 characters.' });
      return;
    }
    setBusy(b.id);
    setMessage(null);
    const { error } =
      action === 'demo' || action === 'real'
        ? await db().rpc('set_business_demo', { p_business_id: b.id, p_is_demo: action === 'demo', p_reason: reason })
        : await db().rpc('set_business_archived', { p_business_id: b.id, p_archived: action === 'archive', p_reason: reason });
    setBusy(null);
    if (error) setMessage({ tone: 'error', text: friendlyError(error) });
    else {
      setMessage({ tone: 'success', text: `"${b.name}" updated.` });
      data.reload();
      reloadWorkspace();
    }
  }

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    const name = String(f.get('name') ?? '').trim();
    const ceo = String(f.get('ceo') ?? '');
    const next: Record<string, string> = {};
    if (name.length < 2) next.name = 'Enter the business name';
    if (!ceo) next.ceo = 'Choose the CEO account';
    setErrors(next);
    setMessage(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    const { error } = await db().rpc('create_business', {
      p_name: name,
      p_ceo_user_id: ceo,
      p_is_demo: f.get('is_demo') === 'on',
    });
    setSaving(false);
    if (error) setMessage({ tone: 'error', text: friendlyError(error) });
    else {
      setMessage({
        tone: 'success',
        text: `Business "${name}" created. The CEO gets access the next time they sign in.`,
      });
      formEl.reset();
      data.reload();
      reloadWorkspace();
    }
  }

  return (
    <>
      <PageHeader
        title="Platform administration"
        description="Creator console. You can create business workspaces and see user accounts, but not business records."
      />
      {data.status === 'loading' && <Spinner />}
      {data.status === 'error' && <Alert tone="error">{data.error}</Alert>}
      {data.status === 'ready' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 font-semibold">Businesses</h2>
            {message && (
              <div className="mb-3">
                <Alert tone={message.tone}>{message.text}</Alert>
              </div>
            )}
            {data.data.businesses.length === 0 ? (
              <EmptyState title="No businesses yet">Create the first business workspace below.</EmptyState>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.data.businesses.map((b) => (
                  <li key={b.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={b.archived_at ? 'font-medium text-slate-400 line-through' : 'font-medium'}>{b.name}</span>
                      <span className="flex items-center gap-2 text-xs text-slate-500">
                        {b.archived_at && <Badge tone="slate">Archived</Badge>}
                        {b.is_demo && <Badge tone="amber">Demo</Badge>}
                        {formatDate(b.created_at)}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        disabled={busy === b.id}
                        onClick={() => void change(b, b.is_demo ? 'real' : 'demo')}
                      >
                        {b.is_demo ? 'Mark as real business' : 'Mark as demo'}
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy === b.id}
                        onClick={() => void change(b, b.archived_at ? 'restore' : 'archive')}
                      >
                        {b.archived_at ? 'Restore' : 'Archive'}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold">Create business</h2>
            <form onSubmit={onCreate} noValidate className="space-y-4">
              <TextField label="Business name" name="name" error={errors.name} />
              <SelectField label="CEO account" name="ceo" defaultValue="" error={errors.ceo}>
                <option value="" disabled>
                  Choose a user
                </option>
                {data.data.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name ? `${u.full_name} (${u.email})` : u.email}
                  </option>
                ))}
              </SelectField>
              <p className="text-xs text-slate-500">
                The CEO must already have an account. Create it first in the Supabase dashboard (Authentication →
                Users → Add user → Create new user, tick "Auto confirm").
              </p>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" name="is_demo" className="size-5 accent-amber-600" />
                Demo workspace (sample data only; shown with a banner)
              </label>
              <Button type="submit" loading={saving}>
                Create business
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-2">
            <h2 className="mb-3 font-semibold">User accounts ({data.data.users.length})</h2>
            <ul className="divide-y divide-slate-100">
              {data.data.users.map((u) => (
                <li key={u.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                  <span>{u.full_name || '-'}</span>
                  <span className="text-slate-500">{u.email}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
