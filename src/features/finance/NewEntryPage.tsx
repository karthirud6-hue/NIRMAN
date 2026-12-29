import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { z } from 'zod';
import { Alert, Button, Card, PageHeader, SelectField, Spinner, TextField } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { todayIST } from '../../lib/format';
import { suggestCategory, trainCategoryModel } from '../../lib/ml/categoryModel';
import { decimalArg, parseMoneyInput } from '../../lib/money';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { uploadDocument, validateFile } from '../../lib/upload';
import { useOnlineStatus } from '../../lib/useOnlineStatus';
import { fieldErrors } from '../auth/schemas';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { formField } from '../projects/shared';
import { categoryLabel, EXPENSE_CATEGORIES, INCOME_CATEGORIES, type EntryType } from './constants';

const entrySchema = z.object({
  project_id: z.uuid('Choose a project'),
  category: z.string().min(1, 'Choose a category'),
  transaction_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date')
    .refine((d) => d <= todayIST(), 'Date cannot be in the future'),
  description: z.string().trim().min(2, 'Describe what this is for').max(500),
  vendor_id: z.string().transform((v) => (v === '' ? null : v)),
  reference_no: z
    .string()
    .trim()
    .max(60)
    .transform((v) => (v === '' ? null : v)),
});

export function NewEntryPage() {
  const [params] = useSearchParams();
  const type: EntryType = params.get('type') === 'income' ? 'income' : 'expense';
  const { current, can } = useWorkspace();
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const businessId = current?.businessId ?? '';
  // One id per form instance: a double tap or retry can never create two entries.
  const [requestId] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');

  const allowed = type === 'income' ? can('finance.create_income') : can('finance.create_expense');

  const options = useAsync(async () => {
    const client = db();
    const [projects, vendors] = await Promise.all([
      client.from('projects').select('id, name, status').eq('business_id', businessId).neq('status', 'archived').order('name'),
      type === 'expense' && (can('vendors.view') || can('vendors.manage') || can('finance.view_all'))
        ? client.from('vendors').select('id, name').eq('business_id', businessId).eq('is_active', true).order('name')
        : Promise.resolve({ data: [] as Array<{ id: string; name: string }>, error: null }),
    ]);
    return { projects: must(projects), vendors: must(vendors) };
  }, [businessId, type]);

  // Past entries only sharpen the suggestions, so a failed load is ignored: the starter words still work.
  const history = useAsync(async () => {
    if (type !== 'expense') return [];
    return must(
      await db()
        .from('financial_entries')
        .select('description, category')
        .eq('business_id', businessId)
        .eq('entry_type', 'expense')
        .eq('status', 'approved')
        .order('transaction_date', { ascending: false })
        .limit(500),
    );
  }, [businessId, type]);
  const model = useMemo(() => (type === 'expense' ? trainCategoryModel(history.data ?? []) : null), [type, history.data]);
  const suggestion = model && suggestCategory(model, description);

  if (!allowed) {
    return <Alert tone="error">You do not have permission to record {type === 'income' ? 'income' : 'expenses'}.</Alert>;
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = entrySchema.safeParse({
      project_id: formField(f, 'project_id'),
      category: formField(f, 'category'),
      transaction_date: formField(f, 'transaction_date'),
      description: formField(f, 'description'),
      vendor_id: formField(f, 'vendor_id'),
      reference_no: formField(f, 'reference_no'),
    });
    const amount = parseMoneyInput(formField(f, 'amount'));
    const next = parsed.success ? {} : fieldErrors(parsed.error);
    if (!amount.ok) next.amount = amount.error;
    const billFile = f.get('bill');
    const bill = billFile instanceof File && billFile.size > 0 ? billFile : null;
    const billProblem = bill ? validateFile(bill) : null;
    if (billProblem) next.bill = billProblem;
    setErrors(next);
    setFormError(null);
    if (!parsed.success || !amount.ok || billProblem) return;
    if (!navigator.onLine) {
      setFormError('You are offline. This entry has NOT been saved. Try again when you are back online.');
      return;
    }

    setSaving(true);
    const v = parsed.data;
    const result =
      type === 'expense'
        ? await db().rpc('create_expense', {
            p_project_id: v.project_id,
            p_category: v.category,
            p_amount: decimalArg(amount.value),
            p_transaction_date: v.transaction_date,
            p_description: v.description,
            p_client_request_id: requestId,
            ...(v.vendor_id && { p_vendor_id: v.vendor_id }),
            ...(v.reference_no && { p_reference_no: v.reference_no }),
          })
        : await db().rpc('record_income', {
            p_project_id: v.project_id,
            p_category: v.category,
            p_amount: decimalArg(amount.value),
            p_transaction_date: v.transaction_date,
            p_description: v.description,
            p_client_request_id: requestId,
            ...(v.reference_no && { p_reference_no: v.reference_no }),
          });
    if (result.error) {
      setSaving(false);
      setFormError(
        /financial_entries_vendor_invoice_uniq/.test(result.error.message)
          ? 'An expense with this invoice number already exists for this vendor.'
          : /archived/.test(result.error.message)
            ? 'This project is archived. Restore it before adding entries.'
            : friendlyError(result.error),
      );
      return;
    }
    let attachError: string | undefined;
    if (bill && result.data) {
      try {
        await uploadDocument(bill, { businessId, documentType: 'bill', financialEntryId: result.data });
      } catch (err) {
        attachError = friendlyError(err);
      }
    }
    setSaving(false);
    navigate(`/finance/${result.data}`, { replace: true, state: { created: true, attachError } });
  }

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  return (
    <>
      <Link to="/finance" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> Finance
      </Link>
      <PageHeader
        title={type === 'expense' ? 'New expense' : 'Record income'}
        description={type === 'expense' ? 'Expenses are saved as "awaiting approval" until approved.' : 'Money received for a project.'}
      />
      <Card className="max-w-2xl">
        {options.status === 'loading' && <Spinner />}
        {options.status === 'error' && <Alert tone="error">{options.error}</Alert>}
        {options.status === 'ready' && options.data.projects.length === 0 && (
          <Alert tone="warning">No open projects are available to you. Ask the CEO to assign you to a project.</Alert>
        )}
        {options.status === 'ready' && options.data.projects.length > 0 && (
          <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            {!online && (
              <div className="sm:col-span-2">
                <Alert tone="warning">You are offline. Entries cannot be saved until your connection returns.</Alert>
              </div>
            )}
            {formError && (
              <div className="sm:col-span-2">
                <Alert tone="error">{formError}</Alert>
              </div>
            )}
            <SelectField
              label="Project"
              name="project_id"
              defaultValue={params.get('project') ?? (options.data.projects.length === 1 ? options.data.projects[0]!.id : '')}
              error={errors.project_id}
              className="sm:col-span-2"
            >
              <option value="" disabled>
                Choose a project
              </option>
              {options.data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
            <TextField
              label="Amount (₹)"
              name="amount"
              inputMode="decimal"
              placeholder="e.g. 12,500"
              autoComplete="off"
              error={errors.amount}
            />
            <TextField
              label="Date"
              name="transaction_date"
              type="date"
              defaultValue={todayIST()}
              max={todayIST()}
              error={errors.transaction_date}
            />
            <div className="sm:col-span-2">
              <TextField
                label="Description"
                name="description"
                placeholder={type === 'expense' ? 'e.g. 50 bags OPC cement' : 'e.g. RA bill 2 from client'}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                error={errors.description}
              />
              {suggestion && suggestion.label !== category && (
                <div role="status" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                  <button
                    type="button"
                    onClick={() => setCategory(suggestion.label)}
                    className="inline-flex min-h-10 items-center gap-2 rounded-full bg-brand-50 px-4 font-medium text-link ring-1 ring-brand-100 hover:bg-brand-100"
                  >
                    <Sparkles className="size-4" aria-hidden /> Use category: {categoryLabel(suggestion.label)}
                  </button>
                  <span className="text-xs">
                    {Math.min(99, Math.round(suggestion.confidence * 100))}% sure, from “{suggestion.evidence.slice(0, 3).join(', ')}”
                  </span>
                </div>
              )}
            </div>
            <SelectField label="Category" name="category" value={category} onChange={(e) => setCategory(e.target.value)} error={errors.category}>
              <option value="" disabled>
                Choose a category
              </option>
              {Object.entries(categories).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </SelectField>
            {type === 'expense' && (
              <SelectField label="Vendor (optional)" name="vendor_id" defaultValue="" error={errors.vendor_id}>
                <option value="">No vendor / petty cash</option>
                {options.data.vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </SelectField>
            )}
            <TextField
              label={type === 'expense' ? 'Bill / invoice no. (optional)' : 'Reference (optional)'}
              name="reference_no"
              autoComplete="off"
              error={errors.reference_no}
            />
            {type === 'expense' && can('documents.upload') && (
              <div className="sm:col-span-2">
                <label htmlFor="bill-file" className="block text-sm font-medium text-slate-700">
                  Bill photo or PDF (optional)
                </label>
                <input
                  id="bill-file"
                  name="bill"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="mt-1 block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:font-semibold"
                />
                {errors.bill && <p className="mt-1 text-sm text-red-700">{errors.bill}</p>}
              </div>
            )}
            <div className="sm:col-span-2">
              <Button type="submit" loading={saving} disabled={!online} className="w-full sm:w-auto">
                {type === 'expense' ? 'Submit expense' : 'Save income'}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </>
  );
}
