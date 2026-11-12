import React, { useState, useEffect } from 'react';
import { ReceiptIndianRupee, Plus, Calendar, CheckCircle2, TrendingDown, Clock, X, DollarSign } from 'lucide-react';
import { api, formatINR, formatDate } from '../api';
import { useProject } from '../context/ProjectContext';
import { Expense, ClientInvoice, ClientPayment, FinancialSummary } from '../types';

export const ExpensesPage: React.FC = () => {
  const { selectedProject } = useProject();
  const [activeTab, setActiveTab] = useState<'expenses' | 'invoices' | 'payments'>('expenses');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [invoices, setInvoices] = useState<ClientInvoice[]>([]);
  const [payments, setPayments] = useState<ClientPayment[]>([]);
  const [summary, setSummary] = useState<FinancialSummary | null>(null);

  // Modals
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [targetInvoice, setTargetInvoice] = useState<ClientInvoice | null>(null);

  // Expense Form
  const [expForm, setExpForm] = useState({
    category: 'Equipment Rental',
    amount: 15000,
    tax_amount: 2700,
    total_amount: 17700,
    date: new Date().toISOString().split('T')[0],
    description: 'Concrete pump and boom placer rental charges',
    paid_to: 'Apex Pumps Panvel',
    payment_method: 'Bank Transfer',
    reference_no: 'NEFT-88912',
  });

  // Invoice Form
  const [invForm, setInvForm] = useState({
    issue_date: new Date().toISOString().split('T')[0],
    due_date: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    description: 'Milestone 4: Completion of Ground Floor Slab & Columns',
    subtotal: 600000,
    gst_rate: 18.0,
    gst_amount: 108000,
    total_amount: 708000,
  });

  // Client Payment Form
  const [payAmount, setPayAmount] = useState(500000);
  const [payMethod, setPayMethod] = useState('Bank Transfer');
  const [payRef, setPayRef] = useState('RTGS-HDFC-99120');

  const loadData = async () => {
    if (!selectedProject) return;
    try {
      const [exps, invs, pays, sum] = await Promise.all([
        api.getExpenses(selectedProject.id),
        api.getClientInvoices(selectedProject.id),
        api.getClientPayments(selectedProject.id),
        api.getFinancialSummary(selectedProject.id),
      ]);
      setExpenses(exps);
      setInvoices(invs);
      setPayments(pays);
      setSummary(sum);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedProject]);

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      await api.recordExpense({
        project_id: selectedProject.id,
        ...expForm,
        amount: Number(expForm.amount),
        tax_amount: Number(expForm.tax_amount),
        total_amount: Number(expForm.amount) + Number(expForm.tax_amount),
      });
      setIsExpenseModalOpen(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to record expense');
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      const gst = (Number(invForm.subtotal) * Number(invForm.gst_rate)) / 100;
      await api.createClientInvoice({
        project_id: selectedProject.id,
        ...invForm,
        subtotal: Number(invForm.subtotal),
        gst_amount: gst,
        total_amount: Number(invForm.subtotal) + gst,
      });
      setIsInvoiceModalOpen(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to create invoice');
    }
  };

  const handleRecordClientPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !targetInvoice) return;
    try {
      await api.recordClientPayment({
        project_id: selectedProject.id,
        invoice_id: targetInvoice.id,
        amount: Number(payAmount),
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: payMethod,
        reference_no: payRef,
        notes: `Payment for Tax Invoice #${targetInvoice.invoice_number}`,
      });
      setIsPaymentModalOpen(false);
      setTargetInvoice(null);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to record client receipt');
    }
  };

  if (!selectedProject) {
    return <div className="p-8 text-center text-slate-500">Please select an active project.</div>;
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-extrabold text-2xl text-slate-900 flex items-center gap-2">
            <ReceiptIndianRupee className="w-6 h-6 text-brand-600" />
            Financial Ledger, Expenses & Client Billing
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Zero duplicate counting: Expenses, Client Invoices, and Payments for <strong>{selectedProject.name}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setIsExpenseModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md transition"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>+ Record Direct Expense</span>
          </button>
          <button
            onClick={() => setIsInvoiceModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold shadow-md transition"
          >
            <Plus className="w-4 h-4" />
            <span>+ Raise Client Invoice</span>
          </button>
        </div>
      </div>

      {/* Financial Health Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Approved Budget</span>
            <h3 className="font-heading font-extrabold text-xl text-slate-900 mt-1">{formatINR(summary.approved_budget)}</h3>
            <span className="text-[11px] text-slate-500">Spent: {formatINR(summary.actual_expenditure)}</span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Remaining Budget</span>
            <h3 className={`font-heading font-extrabold text-xl mt-1 ${summary.remaining_budget >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {formatINR(summary.remaining_budget)}
            </h3>
            <span className="text-[11px] text-slate-500">{summary.remaining_budget >= 0 ? 'Surplus' : 'Variance Overrun'}</span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Client Invoiced</span>
            <h3 className="font-heading font-extrabold text-xl text-purple-600 mt-1">{formatINR(summary.total_invoiced_to_client)}</h3>
            <span className="text-[11px] text-slate-500">Received: <strong className="text-emerald-600">{formatINR(summary.client_payments_received)}</strong></span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Pending Receivables</span>
            <h3 className="font-heading font-extrabold text-xl text-amber-600 mt-1">{formatINR(summary.client_receivables_pending)}</h3>
            <span className="text-[11px] text-slate-500">Due from client</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        {[
          { id: 'expenses', label: '1. Direct Site Expenses' },
          { id: 'invoices', label: '2. Client Tax Invoices' },
          { id: 'payments', label: '3. Client Payment Receipts' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as any)}
            className={`pb-3 px-4 text-xs font-bold transition border-b-2 ${
              activeTab === t.id
                ? 'border-brand-500 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Expenses Tab */}
      {activeTab === 'expenses' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Voucher No</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Paid To</th>
                  <th className="py-3 px-4 text-right">Tax (GST)</th>
                  <th className="py-3 px-4 text-right">Total Amount</th>
                  <th className="py-3 px-4 text-center">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No direct site expenses recorded yet for this project.
                    </td>
                  </tr>
                ) : (
                  expenses.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-mono font-bold text-brand-600">{e.expense_number}</td>
                      <td className="py-2.5 px-4 text-slate-500">{formatDate(e.date)}</td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                          {e.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-800 font-medium">{e.description}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-700">{e.paid_to}</td>
                      <td className="py-2.5 px-4 text-right text-slate-400">{formatINR(e.tax_amount)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-slate-900">{formatINR(e.total_amount)}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium">
                          {e.payment_method}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invoices Tab */}
      {activeTab === 'invoices' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Invoice No</th>
                  <th className="py-3 px-4">Issue Date</th>
                  <th className="py-3 px-4">Milestone Description</th>
                  <th className="py-3 px-4 text-right">Subtotal</th>
                  <th className="py-3 px-4 text-right">GST (18%)</th>
                  <th className="py-3 px-4 text-right">Total Bill</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Balance Due</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400">
                      No client invoices raised yet for this project.
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-mono font-bold text-brand-600">{inv.invoice_number}</td>
                      <td className="py-2.5 px-4 text-slate-500">{formatDate(inv.issue_date)}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-800">{inv.description}</td>
                      <td className="py-2.5 px-4 text-right">{formatINR(inv.subtotal)}</td>
                      <td className="py-2.5 px-4 text-right text-slate-500">{formatINR(inv.gst_amount)}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-900">{formatINR(inv.total_amount)}</td>
                      <td className="py-2.5 px-4 text-right text-emerald-600 font-semibold">{formatINR(inv.paid_amount)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-amber-600">{formatINR(inv.balance_amount)}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          inv.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {inv.balance_amount > 0 && (
                          <button
                            onClick={() => {
                              setTargetInvoice(inv);
                              setPayAmount(inv.balance_amount);
                              setIsPaymentModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded bg-brand-600 hover:bg-brand-700 text-white font-bold text-[11px] transition shadow-sm"
                          >
                            Receive Payment
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payments Tab */}
      {activeTab === 'payments' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Receipt Number</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Amount Received</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4">Bank Ref No</th>
                  <th className="py-3 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No client payments recorded yet for this project.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-mono font-bold text-emerald-600">{p.receipt_number}</td>
                      <td className="py-2.5 px-4 text-slate-500">{formatDate(p.payment_date)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-emerald-600 text-sm">{formatINR(p.amount)}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-700">{p.payment_method}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-500">{p.reference_no || '-'}</td>
                      <td className="py-2.5 px-4 text-slate-500">{p.notes || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Expense Modal */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Record Direct Site Expense</h3>
              <button onClick={() => setIsExpenseModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordExpense} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Expense Category</label>
                  <select
                    value={expForm.category}
                    onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Equipment Rental">Equipment Rental (JCB/Pumps)</option>
                    <option value="Transportation & Diesel">Transportation & Diesel</option>
                    <option value="Site Utilities">Site Utilities (Water/Power)</option>
                    <option value="Permits & Fees">Permits & Government Fees</option>
                    <option value="Safety & PPE">Safety & PPE Supplies</option>
                    <option value="Tea & Site Snacks">Tea & Site Snacks</option>
                    <option value="Contractor Charges">Sub-Contractor Charges</option>
                    <option value="Miscellaneous">Miscellaneous</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={expForm.date}
                    onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description / Purpose *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tipper hire for debris carting"
                  value={expForm.description}
                  onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Net Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    value={expForm.amount}
                    onChange={(e) => setExpForm({ ...expForm, amount: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">GST Tax Amount (₹)</label>
                  <input
                    type="number"
                    value={expForm.tax_amount}
                    onChange={(e) => setExpForm({ ...expForm, tax_amount: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Paid To (Vendor/Person)</label>
                  <input
                    type="text"
                    required
                    value={expForm.paid_to}
                    onChange={(e) => setExpForm({ ...expForm, paid_to: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Payment Method</label>
                  <select
                    value={expForm.payment_method}
                    onChange={(e) => setExpForm({ ...expForm, payment_method: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="UPI">UPI (GPay / PhonePe)</option>
                    <option value="Cash">Cash Voucher</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT)</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  Record Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Raise Client Invoice Modal */}
      {isInvoiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Raise Client Tax Invoice</h3>
              <button onClick={() => setIsInvoiceModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateInvoice} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Milestone Description *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Stage 3: Plinth Beam & Foundation Casting"
                  value={invForm.description}
                  onChange={(e) => setInvForm({ ...invForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Subtotal Amount (₹)</label>
                  <input
                    type="number"
                    required
                    value={invForm.subtotal}
                    onChange={(e) => setInvForm({ ...invForm, subtotal: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">GST Rate %</label>
                  <select
                    value={invForm.gst_rate}
                    onChange={(e) => setInvForm({ ...invForm, gst_rate: parseFloat(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value={18}>18% (Composite Works Contract)</option>
                    <option value={12}>12% (Affordable Housing)</option>
                    <option value={0}>0% (Exempt)</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-purple-50 rounded-xl border border-purple-200 text-xs flex justify-between items-center">
                <span className="font-bold text-purple-900">Total Tax Invoice Value:</span>
                <span className="font-heading font-extrabold text-sm text-purple-700">
                  {formatINR(Number(invForm.subtotal) * (1 + invForm.gst_rate / 100))}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsInvoiceModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-navy-950 hover:bg-navy-900 text-white font-bold"
                >
                  Issue Tax Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receive Client Payment Modal */}
      {isPaymentModalOpen && targetInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Record Client Payment Receipt</h3>
              <button onClick={() => setIsPaymentModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordClientPayment} className="p-5 space-y-3 text-xs">
              <div>
                <span className="text-slate-500">Invoice:</span> <strong>{targetInvoice.invoice_number}</strong>
                <p className="text-slate-500">Pending Due: <strong className="text-amber-600">{formatINR(targetInvoice.balance_amount)}</strong></p>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Amount Received (₹)</label>
                <input
                  type="number"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-extrabold text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="Bank Transfer">Bank Transfer (RTGS / NEFT)</option>
                  <option value="Cheque">Cheque</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Bank Reference / UTR No</label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 uppercase"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  Generate Receipt & Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
