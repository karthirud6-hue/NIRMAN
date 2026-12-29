import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Spinner } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { formatINR } from '../../lib/format';
import { decimalArg } from '../../lib/money';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { toPaise } from '../finance/constants';
import { VendorForm } from './VendorForm';

export function VendorsPage() {
  const { current, can } = useWorkspace();
  const navigate = useNavigate();
  const businessId = current?.businessId ?? '';
  const canSeeBalances = can('reports.view') || can('finance.view_all');
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [showInactive, setShowInactive] = useState(false);

  const data = useAsync(async () => {
    const client = db();
    const vendors = must(
      await client.from('vendors').select('id, name, contact_person, phone, is_active').eq('business_id', businessId).order('name'),
    );
    const balances = canSeeBalances ? must(await client.rpc('vendor_balances', { p_business_id: businessId })) : [];
    return { vendors, balances: new Map(balances.map((b) => [b.vendor_id, b.balance])) };
  }, [businessId, canSeeBalances]);

  const visible = useMemo(() => {
    if (data.status !== 'ready') return [];
    const q = query.trim().toLowerCase();
    return data.data.vendors.filter(
      (v) => (showInactive || v.is_active) && (!q || `${v.name} ${v.contact_person ?? ''} ${v.phone ?? ''}`.toLowerCase().includes(q)),
    );
  }, [data, query, showInactive]);

  return (
    <>
      <PageHeader
        title="Vendors"
        description="Suppliers and subcontractors."
        actions={
          can('vendors.manage') &&
          !creating && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden /> New vendor
            </Button>
          )
        }
      />
      {creating && (
        <Card className="mb-6">
          <h2 className="mb-4 font-semibold">New vendor</h2>
          <VendorForm
            submitLabel="Create vendor"
            onCancel={() => setCreating(false)}
            onSubmit={async (v) => {
              const { data: id, error } = await db().rpc('create_vendor', {
                p_business_id: businessId,
                p_name: v.name,
                p_contact_person: v.contact_person as string,
                p_phone: v.phone as string,
                p_email: v.email as string,
                p_gstin: v.gstin as string,
                p_address: v.address as string,
                p_opening_balance: decimalArg(v.opening_balance),
                p_opening_balance_date: v.opening_balance_date as string,
                p_notes: v.notes as string,
              });
              if (error) return /vendors_business_name_uniq/.test(error.message) ? 'A vendor with this name already exists.' : friendlyError(error);
              navigate(`/vendors/${id}`);
              return null;
            }}
          />
        </Card>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            aria-label="Search vendors"
            placeholder="Search name, contact or phone"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-surface pl-9 pr-3 text-base"
          />
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5 accent-brand-600" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Show inactive
        </label>
      </div>

      {data.status === 'loading' && <Spinner />}
      {data.status === 'error' && <Alert tone="error">{data.error}</Alert>}
      {data.status === 'ready' && visible.length === 0 && (
        <EmptyState title={data.data.vendors.length === 0 ? 'No vendors yet' : 'No vendors match'} />
      )}
      {visible.length > 0 && (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl bg-surface shadow-sm ring-1 ring-slate-200">
          {visible.map((v) => {
            const balance = data.status === 'ready' ? data.data.balances.get(v.id) : undefined;
            return (
              <li key={v.id}>
                <Link to={`/vendors/${v.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900">{v.name}</p>
                    <p className="truncate text-xs text-slate-500">{[v.contact_person, v.phone].filter(Boolean).join(' · ') || '-'}</p>
                  </div>
                  {!v.is_active && <Badge>Inactive</Badge>}
                  {canSeeBalances && balance !== undefined && (
                    <span className="text-right">
                      <span className="block text-xs text-slate-500">Balance owed</span>
                      <span className={`font-semibold tabular-nums ${toPaise(balance) > 0n ? 'text-amber-700' : 'text-slate-700'}`}>
                        {formatINR(balance)}
                      </span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
