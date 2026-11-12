import { useState, type FormEvent } from 'react';
import { Alert, Button, SelectField, TextField } from '../../components/ui';
import { fieldErrors } from '../auth/schemas';
import { formField, parseOptionalBudget, projectSchema, STATUS_LABEL } from './shared';

export type ProjectFormValues = {
  name: string;
  code: string | null;
  site_address: string | null;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  status: 'planning' | 'active' | 'on_hold' | 'completed';
};

type Props = {
  initial?: Partial<ProjectFormValues>;
  showBudget: boolean;
  submitLabel: string;
  onSubmit: (values: ProjectFormValues, budget: string | null) => Promise<string | null>;
  onCancel?: () => void;
};

/** Create/edit form. `onSubmit` returns an error message, or null on success. */
export function ProjectForm({ initial, showBudget, submitLabel, onSubmit, onCancel }: Props) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = projectSchema.safeParse({
      name: formField(f, 'name'),
      code: formField(f, 'code'),
      site_address: formField(f, 'site_address'),
      description: formField(f, 'description'),
      start_date: formField(f, 'start_date'),
      end_date: formField(f, 'end_date'),
      status: formField(f, 'status'),
    });
    const budget = showBudget ? parseOptionalBudget(formField(f, 'budget')) : ({ ok: true, value: null } as const);
    const next = parsed.success ? {} : fieldErrors(parsed.error);
    if (!budget.ok) next.budget = budget.error;
    setErrors(next);
    setFormError(null);
    if (!parsed.success || !budget.ok) return;

    setSaving(true);
    const err = await onSubmit(parsed.data, budget.value);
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
      <TextField label="Project name" name="name" defaultValue={initial?.name ?? ''} error={errors.name} className="sm:col-span-2" />
      <TextField label="Project code (optional)" name="code" defaultValue={initial?.code ?? ''} error={errors.code} hint="e.g. SH-01" />
      <SelectField label="Status" name="status" defaultValue={initial?.status ?? 'planning'} error={errors.status}>
        {(['planning', 'active', 'on_hold', 'completed'] as const).map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Site address"
        name="site_address"
        defaultValue={initial?.site_address ?? ''}
        error={errors.site_address}
        className="sm:col-span-2"
      />
      <TextField label="Start date" name="start_date" type="date" defaultValue={initial?.start_date ?? ''} error={errors.start_date} />
      <TextField label="Expected end date" name="end_date" type="date" defaultValue={initial?.end_date ?? ''} error={errors.end_date} />
      {showBudget && (
        <TextField
          label="Budget (₹, optional)"
          name="budget"
          inputMode="decimal"
          placeholder="e.g. 65,00,000"
          error={errors.budget}
          hint="Can be set or changed later"
        />
      )}
      <div className="sm:col-span-2">
        <label htmlFor="project-description" className="block text-sm font-medium text-slate-700">
          Description (optional)
        </label>
        <textarea
          id="project-description"
          name="description"
          rows={3}
          defaultValue={initial?.description ?? ''}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-base shadow-sm focus:outline-2 focus:outline-amber-500"
        />
        {errors.description && <p className="mt-1 text-sm text-red-600">{errors.description}</p>}
      </div>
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
