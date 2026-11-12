import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, SelectField, Spinner, TextField } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { formatDate, formatINR, todayIST } from '../../lib/format';
import { decimalArg, parseMoneyInput } from '../../lib/money';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { formField } from '../projects/shared';
import { categoryLabel, ENTRY_STATUS, PAYMENT_METHODS } from '../finance/constants';
import { VendorForm } from './VendorForm';

export function VendorDetailPage() {
  const { vendorId = '' } = useParams();
  const { current, can } = useWorkspace();
  const businessId = current?.businessId ?? '';
  const canSeeMoney = can('reports.view') || can('finance.view_all');
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const data = useAsync(async () => {
    const client = db();
    const { data: vendor, error } = await client
      .from('vendors')
      .select('id, name, contact_person, phone, email, gstin, address, opening_balance::text, opening_balance_date, notes, is_active')
      .eq('id', vendorId)
      .eq('business_id', businessId)
      .maybeSingle();
    if (error) throw error;
    if (!vendor) return null;
    const [balance, entries, payments] = canSeeMoney
      ? await Promise.all([
          client.rpc('vendor_balances', { p_business_id: businessId }).then((r) => must(r).find((b) => b.vendor_id === vendorId) ?? null),
          client
            .from('financial_entries')
            .select('id, transaction_date, description, category, amount::text, status, reference_no')
            .eq('vendor_id', vendorId)
            .order('transaction_date', { ascending: false })
            .limit(100)
            .then(must),
          client
            .from('payments')
            .select('id, paid_on, amount::text, method, reference, status, financial_entry_id')
            .eq('vendor_id', vendorId)
            .order('paid_on', { ascending: false })
            .limit(100)
            .then(must),
        ])
      : [null, [], []];
    return { vendor, balance, entries, payments };
  }, [vendorId, businessId, canSeeMoney]);

  if (data.status === 'loading') return <Spinner />;
  if (data.status === 'error') return <Alert tone="error">{data.error}</Alert>;
  if (!data.data) {
    return (
      <EmptyState title="Vendor not found">
        <Link to="/vendors" className="text-amber-700 hover:underline">
          Back to vendors
        </Link>
      </EmptyState>
    );
  }
  const { vendor: v, balance, entries, payments } = data.data;

  return (
    <>
      <Link to="/vendors" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> Vendors
      </Link>
      <PageHeader
        title={v.name}
        description={[v.contact_person, v.phone, v.email].filter(Boolean).join(' · ') || undefined}
        actions={
          <>
            {!v.is_active && <Badge>Inactive</Badge>}
            {can('vendors.manage') && !editing && (
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Edit
              </Button>
            )}
          </>
        }
      />
      {message && (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}
      {editing && (
        <Card className="mb-6">
          <VendorForm
            initial={v}
            submitLabel="Save vendor"
            onCancel={() => setEditing(false)}
            onSubmit={async (f) => {
              const { error } = await db().rpc('update_vendor', {
                p_vendor_id: v.id,
                p_name: f.name,
                p_contact_person: f.contact_person as string,
                p_phone: f.phone as string,
                p_email: f.email as string,
                p_gstin: f.gstin as string,
                p_address: f.address as string,
                p_opening_balance: decimalArg(f.opening_balance),
                p_opening_balance_date: f.opening_balance_date as string,
                p_notes: f.notes as string,
                p_is_active: v.is_active,
              });
              if (error) return friendlyError(error);
              setEditing(false);
              setMessage({ tone: 'success', text: 'Vendor saved.' });
              data.reload();
              return null;
            }}
          />
          <ActiveToggle vendor={v} onDone={(t) => { setMessage({ tone: 'success', text: t }); data.reload(); }} />
        </Card>
      )}

      {canSeeMoney && balance && (
        <Card className="mb-6">
          <h2 className="font-semibold">Balance owed to this vendor</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <Stat label="Opening balance (entered manually)" value={formatINR(balance.opening_balance)} />
            <Stat label="+ Approved expenses" value={formatINR(balance.approved_expenses)} />
            <Stat label="− Payments" value={formatINR(balance.payments)} />
            <Stat label="= Balance (calculated)" value={formatINR(balance.balance)} strong />
          </dl>
          <p className="mt-2 text-xs text-slate-500">Expenses awaiting approval are not included until approved.</p>
          {can('finance.record_payment') && <OnAccountPayment vendorId={v.id} onDone={(t) => { setMessage({ tone: 'success', text: t }); data.reload(); }} />}
        </Card>
      )}

      {canSeeMoney && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 font-semibold">Expenses</h2>
            {entries.length === 0 ? (
              <p className="text-sm text-slate-500">No expenses recorded for this vendor.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {entries.map((e) => (
                  <li key={e.id}>
                    <Link to={`/finance/${e.id}`} className="flex items-center gap-2 py-2 hover:bg-slate-50">
                      <span className="min-w-0 flex-1 truncate">
                        {formatDate(e.transaction_date)} · {e.description}
                        <span className="block text-xs text-slate-500">
                          {categoryLabel(e.category)}
                          {e.reference_no && ` · ${e.reference_no}`}
                        </span>
                      </span>
                      <Badge tone={ENTRY_STATUS[e.status]?.tone ?? 'slate'}>{ENTRY_STATUS[e.status]?.label ?? e.status}</Badge>
                      <span className="w-28 text-right font-medium tabular-nums">{formatINR(e.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <h2 className="mb-3 font-semibold">Payments</h2>
            {payments.length === 0 ? (
              <p className="text-sm text-slate-500">No payments recorded.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 py-2">
                    <span className="min-w-0 flex-1 truncate">
                      {formatDate(p.paid_on)} · {PAYMENT_METHODS[p.method as keyof typeof PAYMENT_METHODS] ?? p.method}
                      {p.reference && ` · ${p.reference}`}
                      <span className="block text-xs text-slate-500">{p.financial_entry_id ? 'Against an expense' : 'On account'}</span>
                    </span>
                    {p.status === 'void' && <Badge>Void</Badge>}
                    <span className={`w-28 text-right font-medium tabular-nums ${p.status === 'void' ? 'text-slate-400 line-through' : ''}`}>
                      {formatINR(p.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
      {!canSeeMoney && (
        <Card>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Stat label="GSTIN" value={v.gstin ?? '-'} />
            <Stat label="Address" value={v.address ?? '-'} />
          </dl>
        </Card>
      )}
    </>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`mt-1 tabular-nums ${strong ? 'text-lg font-bold text-slate-900' : 'font-medium text-slate-800'}`}>{value}</dd>
    </div>
  );
}

function ActiveToggle({
  vendor,
  onDone,
}: {
  vendor: { id: string; name: string; contact_person: string | null; phone: string | null; email: string | null; gstin: string | null; address: string | null; opening_balance: string; opening_balance_date: string | null; notes: string | null; is_active: boolean };
  onDone: (t: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    const v = vendor;
    const { error: err } = await db().rpc('update_vendor', {
      p_vendor_id: v.id,
      p_name: v.name,
      p_contact_person: v.contact_person as string,
      p_phone: v.phone as string,
      p_email: v.email as string,
      p_gstin: v.gstin as string,
      p_address: v.address as string,
      p_opening_balance: decimalArg(v.opening_balance),
      p_opening_balance_date: v.opening_balance_date as string,
      p_notes: v.notes as string,
      p_is_active: !v.is_active,
    });
    setBusy(false);
    if (err) setError(friendlyError(err));
    else onDone(v.is_active ? 'Vendor marked inactive. It will not appear when entering new expenses.' : 'Vendor reactivated.');
  }
  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      {error && <Alert tone="error">{error}</Alert>}
      <Button variant="secondary" loading={busy} onClick={() => void toggle()}>
        {vendor.is_active ? 'Mark inactive' : 'Reactivate'}
      </Button>
    </div>
  );
}

function OnAccountPayment({ vendorId, onDone }: { vendorId: string; onDone: (t: string) => void }) {
  const [open, setOpen] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const amt = parseMoneyInput(formField(f, 'amount'));
    const date = formField(f, 'paid_on');
    const next: Record<string, string> = {};
    if (!amt.ok) next.amount = amt.error;
    if (!date || date > todayIST()) next.paid_on = 'Choose a date that is not in the future';
    setErrors(next);
    setFormError(null);
    if (!amt.ok || Object.keys(next).length) return;
    setSaving(true);
    const { error } = await db().rpc('record_payment', {
      p_amount: decimalArg(amt.value),
      p_paid_on: date,
      p_method: formField(f, 'method'),
      p_client_request_id: requestId,
      p_vendor_id: vendorId,
      p_reference: (formField(f, 'reference').trim() || null) as string,
      p_notes: (formField(f, 'notes').trim() || null) as string,
    });
    setSaving(false);
    if (error) {
      setFormError(friendlyError(error));
      return;
    }
    setRequestId(crypto.randomUUID());
    setOpen(false);
    onDone('On-account payment recorded.');
  }

  if (!open) {
    return (
      <Button variant="secondary" className="mt-4" onClick={() => setOpen(true)}>
        Record on-account payment
      </Button>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
      <p className="text-sm text-slate-600 sm:col-span-2">
        Use this for payments not tied to a single bill, e.g. settling the opening balance or an advance. To pay a specific bill, open
        the expense instead.
      </p>
      {formError && (
        <div className="sm:col-span-2">
          <Alert tone="error">{formError}</Alert>
        </div>
      )}
      <TextField label="Amount (₹)" name="amount" inputMode="decimal" error={errors.amount} />
      <TextField label="Paid on" name="paid_on" type="date" max={todayIST()} defaultValue={todayIST()} error={errors.paid_on} />
      <SelectField label="Method" name="method" defaultValue="bank_transfer">
        {Object.entries(PAYMENT_METHODS).map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </SelectField>
      <TextField label="Reference (UTR / cheque no.)" name="reference" />
      <TextField label="Notes" name="notes" className="sm:col-span-2" />
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" loading={saving}>
          Record payment
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
