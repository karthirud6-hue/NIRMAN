import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Alert, Button, TextField } from '../../components/ui';
import { parseMoneyInput } from '../../lib/money';
import { fieldErrors } from '../auth/schemas';
import { formField } from '../projects/shared';

const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v));

export const vendorSchema = z.object({
  name: z.string().trim().min(2, 'Enter the vendor name').max(160),
  contact_person: opt(120),
  phone: opt(20).refine((v) => v === null || /^\+?[0-9 -]{7,20}$/.test(v), 'Enter a valid phone number'),
  email: opt(254).refine((v) => v === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Enter a valid email'),
  gstin: opt(15)
    .transform((v) => v?.toUpperCase() ?? null)
    .refine((v) => v === null || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v), 'GSTIN must be 15 characters, e.g. 27ABCDE1234F1Z5'),
  address: opt(500),
  opening_balance_date: opt(10),
  notes: opt(1000),
});

export type VendorValues = z.infer<typeof vendorSchema> & { opening_balance: string };

type Props = {
  initial?: Partial<Record<keyof VendorValues, string | null>>;
  submitLabel: string;
  onSubmit: (v: VendorValues) => Promise<string | null>;
  onCancel?: () => void;
};

export function VendorForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const keys = ['name', 'contact_person', 'phone', 'email', 'gstin', 'address', 'opening_balance_date', 'notes'] as const;
    const parsed = vendorSchema.safeParse(Object.fromEntries(keys.map((k) => [k, formField(f, k)])));
    const rawOpening = formField(f, 'opening_balance').trim();
    const opening = rawOpening === '' ? ({ ok: true, value: '0.00' } as const) : parseMoneyInput(rawOpening);
    const next = parsed.success ? {} : fieldErrors(parsed.error);
    if (!opening.ok) next.opening_balance = opening.error;
    setErrors(next);
    setFormError(null);
    if (!parsed.success || !opening.ok) return;
    setSaving(true);
    const err = await onSubmit({ ...parsed.data, opening_balance: opening.value });
    setSaving(false);
    if (err) setFormError(err);
  }

  return (
    <form onSubmit={handle} noValidate className="grid gap-4 sm:grid-cols-2">
      {formError && (
        <div className="sm:col-span-2">
          <Alert tone="error">{formError}</Alert>
        </div>
      )}
      <TextField label="Vendor name" name="name" defaultValue={initial?.name ?? ''} error={errors.name} className="sm:col-span-2" />
      <TextField label="Contact person" name="contact_person" defaultValue={initial?.contact_person ?? ''} error={errors.contact_person} />
      <TextField label="Phone" name="phone" type="tel" inputMode="tel" defaultValue={initial?.phone ?? ''} error={errors.phone} />
      <TextField label="Email" name="email" type="email" defaultValue={initial?.email ?? ''} error={errors.email} />
      <TextField label="GSTIN" name="gstin" defaultValue={initial?.gstin ?? ''} error={errors.gstin} />
      <TextField label="Address" name="address" defaultValue={initial?.address ?? ''} error={errors.address} className="sm:col-span-2" />
      <TextField
        label="Opening balance owed (₹)"
        name="opening_balance"
        inputMode="decimal"
        defaultValue={initial?.opening_balance ?? ''}
        error={errors.opening_balance}
        hint="Amount you already owed this vendor before using this app. Leave blank if none."
      />
      <TextField label="Opening balance as of" name="opening_balance_date" type="date" defaultValue={initial?.opening_balance_date ?? ''} />
      <TextField label="Notes" name="notes" defaultValue={initial?.notes ?? ''} className="sm:col-span-2" />
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
