import { useState, type FormEvent } from 'react';
import { Alert, Button, SelectField, TextField } from '../../components/ui';
import { formField } from '../projects/shared';
import { WEATHER } from './shared';

export type SiteReportValues = {
  work_completed: string;
  work_planned: string | null;
  blockers: string | null;
  observations: string | null;
  weather: string | null;
  workers_count: number | null;
};

type Props = {
  initial?: Partial<SiteReportValues>;
  submitLabel: string;
  children?: React.ReactNode; // extra fields (project/date) for the "new" form
  validateExtra?: (f: FormData) => Record<string, string>;
  onSubmit: (v: SiteReportValues, f: FormData) => Promise<string | null>;
  onCancel?: () => void;
  extraErrors?: Record<string, string>;
};

function Area({ label, name, defaultValue, error, hint, rows = 3 }: { label: string; name: string; defaultValue?: string | null; error?: string | undefined; hint?: string; rows?: number }) {
  return (
    <div className="sm:col-span-2">
      <label htmlFor={`sr-${name}`} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <textarea
        id={`sr-${name}`}
        name={name}
        rows={rows}
        defaultValue={defaultValue ?? ''}
        aria-invalid={error ? true : undefined}
        className={`mt-1 block w-full rounded-lg border px-3 py-2 text-base shadow-sm focus:outline-2 focus:outline-amber-500 ${error ? 'border-red-500' : 'border-slate-300'}`}
      />
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}

export function SiteReportForm({ initial, submitLabel, children, validateExtra, onSubmit, onCancel }: Props) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next: Record<string, string> = validateExtra ? validateExtra(f) : {};
    const done = formField(f, 'work_completed').trim();
    if (done.length < 3) next.work_completed = 'Describe the work done today';
    const workersRaw = formField(f, 'workers_count').trim();
    const workers = workersRaw === '' ? null : Number(workersRaw);
    if (workers !== null && (!Number.isInteger(workers) || workers < 0 || workers > 10000)) next.workers_count = 'Enter a whole number';
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;
    const clean = (k: string) => formField(f, k).trim() || null;
    setSaving(true);
    const err = await onSubmit(
      {
        work_completed: done,
        work_planned: clean('work_planned'),
        blockers: clean('blockers'),
        observations: clean('observations'),
        weather: clean('weather'),
        workers_count: workers,
      },
      f,
    );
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
      {children}
      <Area label="Work completed today" name="work_completed" defaultValue={initial?.work_completed} error={errors.work_completed} rows={4} />
      <Area label="Work planned for tomorrow (optional)" name="work_planned" defaultValue={initial?.work_planned} />
      <Area
        label="Blockers (optional)"
        name="blockers"
        defaultValue={initial?.blockers}
        hint="Anything stopping work: material shortage, rain, drawings awaited, labour issues…"
      />
      <Area label="Observations / safety notes (optional)" name="observations" defaultValue={initial?.observations} rows={2} />
      <TextField
        label="Workers on site"
        name="workers_count"
        type="number"
        inputMode="numeric"
        min={0}
        defaultValue={initial?.workers_count ?? ''}
        error={errors.workers_count}
      />
      <SelectField label="Weather" name="weather" defaultValue={initial?.weather ?? ''}>
        <option value="">Not recorded</option>
        {Object.entries(WEATHER).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </SelectField>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" loading={saving} className="w-full sm:w-auto">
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
