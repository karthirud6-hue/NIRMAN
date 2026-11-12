import { useState, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Attachments } from '../../components/Attachments';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, SelectField, Spinner, TextField } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { formatDate, formatINR, todayIST } from '../../lib/format';
import { decimalArg, parseMoneyInput } from '../../lib/money';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useAuth } from '../auth/AuthProvider';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { formField } from '../projects/shared';
import { categoryLabel, ENTRY_STATUS, EXPENSE_CATEGORIES, fromPaise, PAYMENT_METHODS, paymentState, toPaise } from './constants';

type Message = { tone: 'success' | 'error'; text: string } | null;

export function EntryDetailPage() {
  const { entryId = '' } = useParams();
  const location = useLocation();
  const { current, can } = useWorkspace();
  const { session } = useAuth();
  const businessId = current?.businessId ?? '';
  const navState = location.state as { created?: boolean; attachError?: string } | null;
  const [message, setMessage] = useState<Message>(
    navState?.attachError
      ? { tone: 'error', text: `Saved, but the bill could not be attached: ${navState.attachError} You can attach it below.` }
      : navState?.created
        ? { tone: 'success', text: 'Saved.' }
        : null,
  );

  const entry = useAsync(async () => {
    const { data, error } = await db()
      .from('financial_entries')
      .select(
        'id, entry_type, category, amount::text, paid_amount::text, transaction_date, description, reference_no, status, created_by, created_at, approved_at, rejection_reason, void_reason, voided_at, corrects_entry_id, project_id, vendor_id, project:projects(name), vendor:vendors(name), author:profiles!financial_entries_created_by_fkey(full_name, email), approver:profiles!financial_entries_approved_by_fkey(full_name, email), voider:profiles!financial_entries_voided_by_fkey(full_name, email)',
      )
      .eq('id', entryId)
      .eq('business_id', businessId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }, [entryId, businessId]);

  if (entry.status === 'loading') return <Spinner />;
  if (entry.status === 'error') return <Alert tone="error">{entry.error}</Alert>;
  if (!entry.data) {
    return (
      <EmptyState title="Entry not found">
        It may not exist, or you may not have access to it.{' '}
        <Link to="/finance" className="text-amber-700 hover:underline">
          Back to finance
        </Link>
      </EmptyState>
    );
  }

  const e = entry.data;
  const st = ENTRY_STATUS[e.status] ?? { label: e.status, tone: 'slate' as const };
  const isOwn = e.created_by === session?.user.id;
  const isExpense = e.entry_type === 'expense';
  const canDecide = isExpense && e.status === 'submitted' && can('finance.approve') && (!isOwn || can('finance.approve_own'));
  const canEdit = isExpense && e.status === 'submitted' && isOwn && can('finance.create_expense');
  const canVoid = e.status !== 'void' && can('finance.void') && toPaise(e.paid_amount) === 0n;
  const showPayments = isExpense && e.status === 'approved' && (can('finance.view_all') || can('finance.record_payment'));

  const done = (text: string) => {
    setMessage({ tone: 'success', text });
    entry.reload();
  };
  const fail = (err: unknown) => setMessage({ tone: 'error', text: friendlyError(err) });

  return (
    <>
      <Link to="/finance" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> Finance
      </Link>
      <PageHeader
        title={`${isExpense ? 'Expense' : 'Income'} · ${formatINR(e.amount)}`}
        description={e.description}
        actions={<Badge tone={st.tone}>{st.label}</Badge>}
      />
      {message && (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}
      {e.status === 'rejected' && (
        <div className="mb-4">
          <Alert tone="error">Rejected: {e.rejection_reason}</Alert>
        </div>
      )}
      {e.status === 'void' && (
        <div className="mb-4">
          <Alert tone="warning">
            Voided {e.voided_at ? formatDate(e.voided_at) : ''} by {e.voider?.full_name || e.voider?.email}: {e.void_reason}. This entry is
            kept for history and excluded from all totals.
          </Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <Item label="Project">
                <Link to={`/projects/${e.project_id}`} className="text-amber-700 hover:underline">
                  {e.project?.name}
                </Link>
              </Item>
              <Item label="Date">{formatDate(e.transaction_date)}</Item>
              <Item label="Category">{categoryLabel(e.category)}</Item>
              <Item label="Amount">{formatINR(e.amount)}</Item>
              {isExpense && (
                <Item label="Vendor">
                  {e.vendor_id ? (
                    <Link to={`/vendors/${e.vendor_id}`} className="text-amber-700 hover:underline">
                      {e.vendor?.name}
                    </Link>
                  ) : (
                    'No vendor / petty cash'
                  )}
                </Item>
              )}
              <Item label={isExpense ? 'Bill / invoice no.' : 'Reference'}>{e.reference_no ?? '-'}</Item>
              <Item label="Entered by">
                {e.author?.full_name || e.author?.email} on {formatDate(e.created_at)}
              </Item>
              {e.approved_at && (
                <Item label="Approved by">
                  {e.approver?.full_name || e.approver?.email} on {formatDate(e.approved_at)}
                </Item>
              )}
              {e.corrects_entry_id && (
                <Item label="Corrects">
                  <Link to={`/finance/${e.corrects_entry_id}`} className="text-amber-700 hover:underline">
                    Voided entry
                  </Link>
                </Item>
              )}
            </dl>
            {isExpense && e.status === 'submitted' && (
              <p className="mt-4 text-xs text-slate-500">
                Awaiting approval. This expense is not counted against the budget, and cannot be paid, until it is approved.
              </p>
            )}
          </Card>

          <Card>
            <Attachments
              title={isExpense ? 'Bill / supporting documents' : 'Supporting documents'}
              filter={{ column: 'financial_entry_id', value: e.id }}
              target={{ documentType: isExpense ? 'bill' : 'other', financialEntryId: e.id }}
              canUpload={can('documents.upload') && e.status !== 'void' && (isOwn || can('finance.view_all'))}
              emptyText={isExpense ? 'No bill attached yet.' : 'No documents attached.'}
            />
          </Card>
          {canEdit && <EditExpense entry={e} businessId={businessId} onSaved={() => done('Expense updated.')} />}
          {showPayments && (
            <Payments entryId={e.id} amount={e.amount} paid={e.paid_amount} canRecord={can('finance.record_payment')} canVoid={can('finance.void')} onChange={done} />
          )}
        </div>

        <div className="space-y-6">
          {canDecide && <Decision entryId={e.id} isOwn={isOwn} onDone={done} onError={fail} />}
          {canVoid && <VoidEntry entryId={e.id} onDone={done} onError={fail} />}
          {e.status === 'void' && can('finance.create_expense') && isExpense && (
            <Card>
              <h2 className="font-semibold">Correct this entry</h2>
              <p className="mt-1 text-sm text-slate-600">Enter the correct expense as a new entry. Both are kept in history.</p>
              <Link
                to={`/finance/new?type=expense&project=${e.project_id}`}
                className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-white px-4 text-sm font-semibold ring-1 ring-slate-300 hover:bg-slate-50"
              >
                New expense
              </Link>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-slate-900">{children}</dd>
    </div>
  );
}

function Decision({ entryId, isOwn, onDone, onError }: { entryId: string; isOwn: boolean; onDone: (t: string) => void; onError: (e: unknown) => void }) {
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reasonError, setReasonError] = useState<string | undefined>();

  async function approve() {
    setBusy(true);
    const { error } = await db().rpc('approve_expense', { p_entry_id: entryId });
    setBusy(false);
    if (error) onError(error);
    else onDone('Expense approved.');
  }

  async function reject(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const reason = formField(new FormData(ev.currentTarget), 'reason').trim();
    if (reason.length < 3) {
      setReasonError('Give a short reason (it is shown to the person who submitted it)');
      return;
    }
    setBusy(true);
    const { error } = await db().rpc('reject_expense', { p_entry_id: entryId, p_reason: reason });
    setBusy(false);
    if (error) onError(error);
    else onDone('Expense rejected.');
  }

  return (
    <Card>
      <h2 className="font-semibold">Approval</h2>
      {isOwn && <p className="mt-1 text-xs text-slate-500">You submitted this expense. Self-approval is recorded in the audit log.</p>}
      {rejecting ? (
        <form onSubmit={reject} noValidate className="mt-3 space-y-3">
          <TextField label="Reason for rejection" name="reason" error={reasonError} />
          <div className="flex gap-2">
            <Button type="submit" variant="danger" loading={busy}>
              Reject
            </Button>
            <Button variant="ghost" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex gap-2">
          <Button onClick={() => void approve()} loading={busy} className="flex-1">
            Approve
          </Button>
          <Button variant="secondary" onClick={() => setRejecting(true)} className="flex-1">
            Reject
          </Button>
        </div>
      )}
    </Card>
  );
}

function VoidEntry({ entryId, onDone, onError }: { entryId: string; onDone: (t: string) => void; onError: (e: unknown) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reasonError, setReasonError] = useState<string | undefined>();

  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const reason = formField(new FormData(ev.currentTarget), 'reason').trim();
    if (reason.length < 3) {
      setReasonError('A reason is required');
      return;
    }
    setBusy(true);
    const { error } = await db().rpc('void_entry', { p_entry_id: entryId, p_reason: reason });
    setBusy(false);
    if (error) onError(error);
    else onDone('Entry voided. It is kept for history and excluded from totals.');
  }

  return (
    <Card>
      <h2 className="font-semibold">Void entry</h2>
      <p className="mt-1 text-sm text-slate-600">Use this for mistakes or duplicates. The entry is never deleted.</p>
      {open ? (
        <form onSubmit={submit} noValidate className="mt-3 space-y-3">
          <TextField label="Reason" name="reason" error={reasonError} />
          <div className="flex gap-2">
            <Button type="submit" variant="danger" loading={busy}>
              Confirm void
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="secondary" className="mt-3" onClick={() => setOpen(true)}>
          Void…
        </Button>
      )}
    </Card>
  );
}

type EditableEntry = {
  id: string;
  category: string;
  amount: string;
  transaction_date: string;
  description: string;
  vendor_id: string | null;
  reference_no: string | null;
};

function EditExpense({ entry, businessId, onSaved }: { entry: EditableEntry; businessId: string; onSaved: () => void }) {
  const { can } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const vendors = useAsync(
    async () =>
      can('vendors.view') || can('vendors.manage') || can('finance.view_all')
        ? must(await db().from('vendors').select('id, name').eq('business_id', businessId).eq('is_active', true).order('name'))
        : [],
    [businessId],
  );

  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const amount = parseMoneyInput(formField(f, 'amount'));
    const date = formField(f, 'transaction_date');
    const description = formField(f, 'description').trim();
    const next: Record<string, string> = {};
    if (!amount.ok) next.amount = amount.error;
    if (!date || date > todayIST()) next.transaction_date = 'Choose a date that is not in the future';
    if (description.length < 2) next.description = 'Describe what this is for';
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length || !amount.ok) return;
    setSaving(true);
    const { error } = await db().rpc('update_submitted_expense', {
      p_entry_id: entry.id,
      p_category: formField(f, 'category'),
      p_amount: decimalArg(amount.value),
      p_transaction_date: date,
      p_description: description,
      p_vendor_id: (formField(f, 'vendor_id') || null) as string,
      p_reference_no: (formField(f, 'reference_no').trim() || null) as string,
    });
    setSaving(false);
    if (error) setFormError(friendlyError(error));
    else {
      setOpen(false);
      onSaved();
    }
  }

  if (!open) {
    return (
      <Card>
        <h2 className="font-semibold">Edit</h2>
        <p className="mt-1 text-sm text-slate-600">You can edit this expense until it is approved or rejected.</p>
        <Button variant="secondary" className="mt-3" onClick={() => setOpen(true)}>
          Edit expense
        </Button>
      </Card>
    );
  }
  return (
    <Card>
      <h2 className="mb-3 font-semibold">Edit expense</h2>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {formError && (
          <div className="sm:col-span-2">
            <Alert tone="error">{formError}</Alert>
          </div>
        )}
        <TextField label="Amount (₹)" name="amount" inputMode="decimal" defaultValue={entry.amount} error={errors.amount} />
        <TextField label="Date" name="transaction_date" type="date" max={todayIST()} defaultValue={entry.transaction_date} error={errors.transaction_date} />
        <SelectField label="Category" name="category" defaultValue={entry.category}>
          {Object.entries(EXPENSE_CATEGORIES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </SelectField>
        <SelectField label="Vendor" name="vendor_id" defaultValue={entry.vendor_id ?? ''}>
          <option value="">No vendor / petty cash</option>
          {vendors.status === 'ready' &&
            vendors.data.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
        </SelectField>
        <TextField label="Bill / invoice no." name="reference_no" defaultValue={entry.reference_no ?? ''} />
        <TextField label="Description" name="description" defaultValue={entry.description} error={errors.description} />
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Payments({
  entryId,
  amount,
  paid,
  canRecord,
  canVoid,
  onChange,
}: {
  entryId: string;
  amount: string;
  paid: string;
  canRecord: boolean;
  canVoid: boolean;
  onChange: (t: string) => void;
}) {
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [voiding, setVoiding] = useState<string | null>(null);
  const outstanding = fromPaise(toPaise(amount) - toPaise(paid));
  const state = paymentState(amount, paid);

  const payments = useAsync(
    async () =>
      must(
        await db()
          .from('payments')
          .select('id, amount::text, paid_on, method, reference, status, void_reason')
          .eq('financial_entry_id', entryId)
          .order('paid_on', { ascending: false }),
      ),
    [entryId, paid],
  );

  async function record(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const formEl = ev.currentTarget;
    const f = new FormData(formEl);
    const amt = parseMoneyInput(formField(f, 'amount'));
    const date = formField(f, 'paid_on');
    const next: Record<string, string> = {};
    if (!amt.ok) next.amount = amt.error;
    else if (toPaise(amt.value) > toPaise(outstanding)) next.amount = `Cannot exceed the outstanding ${formatINR(outstanding)}`;
    if (!date || date > todayIST()) next.paid_on = 'Choose a date that is not in the future';
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length || !amt.ok) return;
    setSaving(true);
    const { error } = await db().rpc('record_payment', {
      p_amount: decimalArg(amt.value),
      p_paid_on: date,
      p_method: formField(f, 'method'),
      p_client_request_id: requestId,
      p_entry_id: entryId,
      p_reference: (formField(f, 'reference').trim() || null) as string,
    });
    setSaving(false);
    if (error) {
      setFormError(friendlyError(error));
      return;
    }
    formEl.reset();
    setRequestId(crypto.randomUUID());
    onChange('Payment recorded.');
  }

  async function voidPayment(id: string, reason: string) {
    const { error } = await db().rpc('void_payment', { p_payment_id: id, p_reason: reason });
    setVoiding(null);
    if (error) setFormError(friendlyError(error));
    else onChange('Payment voided.');
  }

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Payments</h2>
        <p className="text-sm text-slate-600">
          Paid {formatINR(paid)} of {formatINR(amount)} ·{' '}
          <span className={state === 'paid' ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-700'}>
            {state === 'paid' ? 'Fully paid' : `${formatINR(outstanding)} outstanding`}
          </span>
        </p>
      </div>
      {formError && (
        <div className="mt-3">
          <Alert tone="error">{formError}</Alert>
        </div>
      )}
      {payments.status === 'ready' && payments.data.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 text-sm">
          {payments.data.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className={p.status === 'void' ? 'text-slate-400 line-through' : 'font-medium'}>{formatINR(p.amount)}</span>
              <span className="text-slate-500">
                {formatDate(p.paid_on)} · {PAYMENT_METHODS[p.method as keyof typeof PAYMENT_METHODS] ?? p.method}
                {p.reference && ` · ${p.reference}`}
                {p.status === 'void' && ` · void: ${p.void_reason}`}
              </span>
              {canVoid && p.status === 'recorded' && (
                <span className="ml-auto">
                  {voiding === p.id ? (
                    <VoidPaymentForm onConfirm={(r) => void voidPayment(p.id, r)} onCancel={() => setVoiding(null)} />
                  ) : (
                    <Button variant="ghost" onClick={() => setVoiding(p.id)}>
                      Void
                    </Button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {canRecord && state !== 'paid' && (
        <form onSubmit={record} noValidate className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <TextField label="Amount paid (₹)" name="amount" inputMode="decimal" defaultValue={outstanding} error={errors.amount} />
          <TextField label="Paid on" name="paid_on" type="date" max={todayIST()} defaultValue={todayIST()} error={errors.paid_on} />
          <SelectField label="Method" name="method" defaultValue="upi">
            {Object.entries(PAYMENT_METHODS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </SelectField>
          <TextField label="Reference (UTR / cheque no.)" name="reference" />
          <div className="sm:col-span-2">
            <Button type="submit" loading={saving}>
              Record payment
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

function VoidPaymentForm({ onConfirm, onCancel }: { onConfirm: (reason: string) => void; onCancel: () => void }) {
  const [reason, setReason] = useState('');
  return (
    <span className="flex flex-wrap items-center gap-2">
      <input
        aria-label="Reason for voiding payment"
        placeholder="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="min-h-10 rounded-lg border border-slate-300 px-2 text-sm"
      />
      <Button variant="danger" disabled={reason.trim().length < 3} onClick={() => onConfirm(reason.trim())}>
        Confirm
      </Button>
      <Button variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
    </span>
  );
}
