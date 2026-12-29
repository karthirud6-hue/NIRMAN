import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, SelectField, Spinner, TextField } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { db, functionsUrl } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useAuth } from '../auth/AuthProvider';
import { fieldErrors } from '../auth/schemas';
import { useWorkspace } from '../workspace/WorkspaceProvider';

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  full_name: z.string().trim().min(2, 'Enter their name').max(120),
  role_id: z.uuid('Choose a role'),
});

const statusTone = { active: 'green', invited: 'amber', deactivated: 'red' } as const;

export function MembersPage() {
  const { current, can } = useWorkspace();
  const { session } = useAuth();
  const businessId = current?.businessId ?? '';
  const canManage = can('members.manage');
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const data = useAsync(async () => {
    const client = db();
    const [members, roles] = await Promise.all([
      client
        .from('business_members')
        .select('id, user_id, status, role_id, created_at, profile:profiles!business_members_user_id_fkey(full_name, email, phone)')
        .eq('business_id', businessId)
        .order('created_at'),
      client.from('roles').select('id, key, name, is_system').eq('business_id', businessId).order('name'),
    ]);
    return { members: must(members), roles: must(roles) };
  }, [businessId]);

  async function run(id: string, action: () => PromiseLike<{ error: unknown }>, success: string) {
    setBusy(id);
    setMessage(null);
    const { error } = await action();
    setBusy(null);
    setConfirming(null);
    setMessage(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: success });
    if (!error) data.reload();
  }

  return (
    <>
      <PageHeader title="Members" description="People who can sign in to this business, and their roles." />
      {message && (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}
      {canManage && data.status === 'ready' && (
        <InviteForm businessId={businessId} roles={data.data.roles} onInvited={data.reload} />
      )}
      <Card className="mt-6">
        {data.status === 'loading' && <Spinner />}
        {data.status === 'error' && <Alert tone="error">{data.error}</Alert>}
        {data.status === 'ready' && data.data.members.length === 0 && <EmptyState title="No members yet" />}
        {data.status === 'ready' && data.data.members.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {data.data.members.map((m) => {
              const isSelf = m.user_id === session?.user.id;
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900">
                      {m.profile?.full_name || m.profile?.email} {isSelf && <span className="text-slate-500">(you)</span>}
                    </p>
                    <p className="truncate text-sm text-slate-500">{m.profile?.email}</p>
                  </div>
                  <Badge tone={statusTone[m.status as keyof typeof statusTone] ?? 'slate'}>{m.status}</Badge>
                  {canManage && !isSelf ? (
                    <>
                      <select
                        aria-label={`Role for ${m.profile?.email}`}
                        value={m.role_id}
                        disabled={busy === m.id}
                        onChange={(e) =>
                          void run(
                            m.id,
                            () => db().rpc('change_member_role', { p_member_id: m.id, p_role_id: e.target.value }),
                            'Role updated.',
                          )
                        }
                        className="min-h-11 rounded-lg border border-slate-300 bg-surface px-2 text-sm"
                      >
                        {data.data.roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                      {m.status === 'active' &&
                        (confirming === m.id ? (
                          <span className="flex gap-2">
                            <Button
                              variant="danger"
                              loading={busy === m.id}
                              onClick={() =>
                                void run(
                                  m.id,
                                  () => db().rpc('set_member_status', { p_member_id: m.id, p_status: 'deactivated' }),
                                  'Member deactivated. They can no longer access this business.',
                                )
                              }
                            >
                              Confirm deactivate
                            </Button>
                            <Button variant="ghost" onClick={() => setConfirming(null)}>
                              Cancel
                            </Button>
                          </span>
                        ) : (
                          <Button variant="secondary" onClick={() => setConfirming(m.id)}>
                            Deactivate
                          </Button>
                        ))}
                      {m.status === 'deactivated' && (
                        <Button
                          variant="secondary"
                          loading={busy === m.id}
                          onClick={() =>
                            void run(
                              m.id,
                              () => db().rpc('set_member_status', { p_member_id: m.id, p_status: 'active' }),
                              'Member reactivated.',
                            )
                          }
                        >
                          Reactivate
                        </Button>
                      )}
                    </>
                  ) : (
                    <span className="text-sm text-slate-600">{data.data.roles.find((r) => r.id === m.role_id)?.name}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

function InviteForm({
  businessId,
  roles,
  onInvited,
}: {
  businessId: string;
  roles: Array<{ id: string; name: string }>;
  onInvited: () => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const parsed = inviteSchema.safeParse({
      email: form.get('email'),
      full_name: form.get('full_name'),
      role_id: form.get('role_id'),
    });
    setMessage(null);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSending(true);
    try {
      const { data: s } = await db().auth.getSession();
      const res = await fetch(`${functionsUrl}/invite-member`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token ?? ''}` },
        body: JSON.stringify({
          ...parsed.data,
          business_id: businessId,
          redirect_to: `${window.location.origin}/set-password`,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 404) {
        setMessage({ tone: 'error', text: 'Invitations are not set up on the server yet (invite function not deployed).' });
      } else if (!res.ok) {
        setMessage({ tone: 'error', text: body.error ?? friendlyError(body) });
      } else {
        setMessage({ tone: 'success', text: `Invitation sent to ${parsed.data.email}.` });
        formEl.reset();
        onInvited();
      }
    } catch (err) {
      setMessage({ tone: 'error', text: friendlyError(err) });
    } finally {
      setSending(false);
    }
  }

  return (
    <Card>
      <h2 className="mb-3 font-semibold">Invite a member</h2>
      <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        {message && (
          <div className="sm:col-span-2">
            <Alert tone={message.tone}>{message.text}</Alert>
          </div>
        )}
        <TextField label="Email" name="email" type="email" autoComplete="off" error={errors.email} />
        <TextField label="Full name" name="full_name" autoComplete="off" error={errors.full_name} />
        <SelectField label="Role" name="role_id" defaultValue="" error={errors.role_id}>
          <option value="" disabled>
            Choose a role
          </option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </SelectField>
        <div className="flex items-end">
          <Button type="submit" loading={sending} className="w-full sm:w-auto">
            Send invitation
          </Button>
        </div>
      </form>
    </Card>
  );
}
