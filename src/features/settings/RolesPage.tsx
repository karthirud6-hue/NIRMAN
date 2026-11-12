import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { Alert, Badge, Button, Card, PageHeader, Spinner, TextField } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useWorkspace } from '../workspace/WorkspaceProvider';

type Permission = { key: string; description: string; is_protected: boolean };
type Role = {
  id: string;
  name: string;
  description: string | null;
  is_system: boolean;
  role_permissions: Array<{ permission_key: string }>;
};

export function RolesPage() {
  const { current } = useWorkspace();
  const businessId = current?.businessId ?? '';
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const data = useAsync(async () => {
    const client = db();
    const [roles, permissions] = await Promise.all([
      client
        .from('roles')
        .select('id, name, description, is_system, role_permissions(permission_key)')
        .eq('business_id', businessId)
        .order('is_system', { ascending: false })
        .order('name'),
      client.from('permissions').select('key, description, is_protected').order('key'),
    ]);
    return { roles: must(roles) as Role[], permissions: must(permissions) as Permission[] };
  }, [businessId]);

  async function createRole(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const name = String(new FormData(formEl).get('name') ?? '').trim();
    if (name.length < 2) {
      setCreateError('Enter a role name (at least 2 characters).');
      return;
    }
    setCreating(true);
    setCreateError(null);
    const { error } = await db().rpc('create_custom_role', { p_business_id: businessId, p_name: name });
    setCreating(false);
    if (error) setCreateError(friendlyError(error));
    else {
      formEl.reset();
      data.reload();
    }
  }

  return (
    <>
      <PageHeader
        title="Roles & permissions"
        description="CEO and Engineer are built-in. Custom roles can be configured, except for CEO-only permissions."
      />
      {data.status === 'loading' && <Spinner />}
      {data.status === 'error' && <Alert tone="error">{data.error}</Alert>}
      {data.status === 'ready' && (
        <div className="space-y-6">
          {data.data.roles.map((r) => (
            <RoleCard key={r.id} role={r} permissions={data.data.permissions} onSaved={data.reload} />
          ))}
          <Card>
            <h2 className="mb-3 font-semibold">Add a custom role</h2>
            <form onSubmit={createRole} noValidate className="flex flex-wrap items-end gap-3">
              <TextField label="Role name" name="name" className="min-w-0 flex-1" error={createError ?? undefined} />
              <Button type="submit" loading={creating}>
                Create role
              </Button>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}

function RoleCard({ role, permissions, onSaved }: { role: Role; permissions: Permission[]; onSaved: () => void }) {
  const initial = new Set(role.role_permissions.map((p) => p.permission_key));
  const [selected, setSelected] = useState<Set<string>>(initial);
  const [name, setName] = useState(role.name);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const dirty =
    name.trim() !== role.name || selected.size !== initial.size || [...selected].some((k) => !initial.has(k));

  function toggle(key: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    const client = db();
    if (name.trim() !== role.name) {
      const r = await client.rpc('update_custom_role', {
        p_role_id: role.id,
        p_name: name.trim(),
        p_description: role.description ?? '',
      });
      if (r.error) {
        setSaving(false);
        setMessage({ tone: 'error', text: friendlyError(r.error) });
        return;
      }
    }
    const { error } = await client.rpc('set_role_permissions', { p_role_id: role.id, p_permission_keys: [...selected] });
    setSaving(false);
    if (error) setMessage({ tone: 'error', text: friendlyError(error) });
    else {
      setMessage({ tone: 'success', text: 'Role saved. Changes apply immediately.' });
      onSaved();
    }
  }

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {role.is_system ? (
          <h2 className="font-semibold">{role.name}</h2>
        ) : (
          <TextField label="Role name" value={name} onChange={(e) => setName(e.target.value)} className="min-w-0 flex-1" />
        )}
        {role.is_system && (
          <Badge>
            <Lock className="mr-1 size-3" aria-hidden /> Built-in
          </Badge>
        )}
      </div>
      {message && (
        <div className="mb-3">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}
      <fieldset disabled={role.is_system || saving}>
        <legend className="sr-only">Permissions for {role.name}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {permissions.map((p) => {
            const locked = role.is_system || p.is_protected;
            return (
              <label
                key={p.key}
                className={`flex min-h-11 items-start gap-3 rounded-lg p-2 ${locked ? 'opacity-70' : 'hover:bg-slate-50'}`}
              >
                <input
                  type="checkbox"
                  className="mt-1 size-5 accent-amber-600"
                  checked={selected.has(p.key)}
                  disabled={locked}
                  onChange={() => toggle(p.key)}
                />
                <span className="text-sm">
                  <span className="block text-slate-800">{p.description}</span>
                  <span className="font-mono text-xs text-slate-500">
                    {p.key}
                    {p.is_protected && ' · CEO only'}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {!role.is_system && (
        <div className="mt-4 flex gap-2">
          <Button onClick={() => void save()} loading={saving} disabled={!dirty}>
            Save changes
          </Button>
          {dirty && (
            <Button
              variant="ghost"
              onClick={() => {
                setSelected(initial);
                setName(role.name);
              }}
            >
              Discard
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
