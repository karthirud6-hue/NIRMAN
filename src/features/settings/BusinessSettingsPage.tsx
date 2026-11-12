import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Alert, Button, Card, PageHeader, Spinner, TextField } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { fieldErrors } from '../auth/schemas';
import { useWorkspace } from '../workspace/WorkspaceProvider';

const optional = <T extends z.ZodType<string, string>>(schema: T) =>
  z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .pipe(schema.nullable());

const businessSchema = z.object({
  name: z.string().trim().min(2, 'Enter the business name').max(160),
  address: optional(z.string().max(500)),
  phone: optional(z.string().regex(/^\+?[0-9 -]{7,20}$/, 'Enter a valid phone number')),
  email: optional(z.email('Enter a valid email')),
  gstin: optional(
    z
      .string()
      .toUpperCase()
      .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'GSTIN must be 15 characters, e.g. 27ABCDE1234F1Z5'),
  ),
});

export function BusinessSettingsPage() {
  const { current, reload: reloadWorkspace } = useWorkspace();
  const businessId = current?.businessId ?? '';
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const data = useAsync(
    async () => must(await db().from('businesses').select('name, address, phone, email, gstin').eq('id', businessId).single()),
    [businessId],
  );

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = businessSchema.safeParse(Object.fromEntries(['name', 'address', 'phone', 'email', 'gstin'].map((k) => [k, f.get(k) ?? ''])));
    setMessage(null);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSaving(true);
    const v = parsed.data;
    const { error } = await db().rpc('update_business', {
      p_business_id: businessId,
      p_name: v.name,
      p_address: v.address as string,
      p_phone: v.phone as string,
      p_email: v.email as string,
      p_gstin: v.gstin as string,
    });
    setSaving(false);
    if (error) setMessage({ tone: 'error', text: friendlyError(error) });
    else {
      setMessage({ tone: 'success', text: 'Business details saved.' });
      reloadWorkspace();
    }
  }

  return (
    <>
      <PageHeader title="Business details" />
      <Card className="max-w-2xl">
        {data.status === 'loading' && <Spinner />}
        {data.status === 'error' && <Alert tone="error">{data.error}</Alert>}
        {data.status === 'ready' && (
          <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            {message && (
              <div className="sm:col-span-2">
                <Alert tone={message.tone}>{message.text}</Alert>
              </div>
            )}
            <TextField label="Business name" name="name" defaultValue={data.data.name} error={errors.name} className="sm:col-span-2" />
            <TextField label="Address" name="address" defaultValue={data.data.address ?? ''} error={errors.address} className="sm:col-span-2" />
            <TextField label="Phone" name="phone" type="tel" defaultValue={data.data.phone ?? ''} error={errors.phone} />
            <TextField label="Email" name="email" type="email" defaultValue={data.data.email ?? ''} error={errors.email} />
            <TextField label="GSTIN (optional)" name="gstin" defaultValue={data.data.gstin ?? ''} error={errors.gstin} />
            <div className="flex items-end sm:col-span-2">
              <Button type="submit" loading={saving}>
                Save
              </Button>
            </div>
          </form>
        )}
      </Card>
    </>
  );
}
