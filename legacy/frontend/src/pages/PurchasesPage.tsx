import React, { useState, useEffect } from 'react';
import { ShoppingCart, Plus, CheckCircle2, Clock, FileText, Truck, ArrowRight, ShieldCheck, X } from 'lucide-react';
import { api, formatINR, formatDate } from '../api';
import { useProject } from '../context/ProjectContext';
import { useAuth } from '../context/AuthContext';
import { PurchaseOrder, GoodsReceiptNote, SupplierInvoice, Supplier } from '../types';

export const PurchasesPage: React.FC = () => {
  const { selectedProject } = useProject();
  const { role } = useAuth();
  const [activeTab, setActiveTab] = useState<'orders' | 'grn' | 'invoices'>('orders');
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [grns, setGrns] = useState<GoodsReceiptNote[]>([]);
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  // Modals
  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [isGrnModalOpen, setIsGrnModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<SupplierInvoice | null>(null);

  // New PO Form
  const [poForm, setPoForm] = useState({
    supplier_id: 1,
    material_name: 'OPC 53 Grade Cement',
    quantity: 200,
    unit: 'Bags',
    unit_rate: 380,
    gst_rate: 28,
    transport_charges: 2500,
  });

  // New GRN Form
  const [grnForm, setGrnForm] = useState({
    supplier_id: 1,
    material_id: 1,
    material_name: 'OPC 53 Grade Cement',
    accepted_qty: 200,
    unit: 'Bags',
    vehicle_no: 'MH-46-AB-1234',
    delivery_challan_no: 'CH-2026-991',
    remarks: 'Verified 200 bags unloaded in site shed.',
  });

  // Payment Form
  const [payAmount, setPayAmount] = useState(50000);
  const [payMethod, setPayMethod] = useState('Bank Transfer');

  const loadData = async () => {
    if (!selectedProject) return;
    try {
      const [pos, grnList, invs, sups] = await Promise.all([
        api.getPOs(selectedProject.id),
        api.getGRNs(selectedProject.id),
        api.getSupplierInvoices(selectedProject.id),
        api.getSuppliers(),
      ]);
      setOrders(pos);
      setGrns(grnList);
      setInvoices(invs);
      setSuppliers(sups);
      if (sups.length > 0) {
        setPoForm(prev => ({ ...prev, supplier_id: sups[0].id }));
        setGrnForm(prev => ({ ...prev, supplier_id: sups[0].id }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedProject]);

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      const sub = Number(poForm.quantity) * Number(poForm.unit_rate);
      const tax = (sub * Number(poForm.gst_rate)) / 100;
      const grand = sub + tax + Number(poForm.transport_charges);

      await api.createPO({
        project_id: selectedProject.id,
        supplier_id: poForm.supplier_id,
        items_json: [{
          material_name: poForm.material_name,
          quantity: Number(poForm.quantity),
          unit: poForm.unit,
          unit_rate: Number(poForm.unit_rate),
          total: grand,
        }],
        subtotal: sub,
        tax_amount: tax,
        transport_charges: Number(poForm.transport_charges),
        grand_total: grand,
      });

      setIsPoModalOpen(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to create PO');
    }
  };

  const handleApprovePO = async (poId: number) => {
    try {
      await api.approvePO(poId);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Approval failed (Only Business Owner can approve)');
    }
  };

  const handleRecordGRN = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      await api.recordGRN({
        project_id: selectedProject.id,
        supplier_id: grnForm.supplier_id,
        received_date: new Date().toISOString().split('T')[0],
        vehicle_no: grnForm.vehicle_no,
        delivery_challan_no: grnForm.delivery_challan_no,
        remarks: grnForm.remarks,
        received_items_json: [{
          material_id: grnForm.material_id,
          material_name: grnForm.material_name,
          accepted_qty: Number(grnForm.accepted_qty),
          unit: grnForm.unit,
        }],
      });
      setIsGrnModalOpen(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to record GRN');
    }
  };

  const handlePaySupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !selectedInvoice) return;
    try {
      await api.recordSupplierPayment({
        project_id: selectedProject.id,
        supplier_id: selectedInvoice.supplier_id,
        invoice_id: selectedInvoice.id,
        amount: Number(payAmount),
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: payMethod,
      });
      setIsPayModalOpen(false);
      setSelectedInvoice(null);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Payment recording failed');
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
            <ShoppingCart className="w-6 h-6 text-brand-600" />
            Purchasing & Procurement Workflow
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Requisition → Purchase Order (PO) → Goods Receipt Note (GRN) → Supplier Invoices for <strong>{selectedProject.name}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPoModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md transition"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>+ Create Purchase Order</span>
          </button>
          <button
            onClick={() => setIsGrnModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold shadow-md transition"
          >
            <Truck className="w-4 h-4 text-brand-400" />
            <span>Record GRN Receipt</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        {[
          { id: 'orders', label: '1. Purchase Orders (PO)' },
          { id: 'grn', label: '2. Goods Receipt Notes (GRN)' },
          { id: 'invoices', label: '3. Supplier Invoices & Payments' },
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

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">PO Number</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Items Summary</th>
                  <th className="py-3 px-4 text-right">Subtotal</th>
                  <th className="py-3 px-4 text-right">Tax (GST)</th>
                  <th className="py-3 px-4 text-right">Grand Total</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Approval Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No purchase orders issued yet for this project.
                    </td>
                  </tr>
                ) : (
                  orders.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-mono font-bold text-brand-600">{po.po_number}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{po.supplier_name}</td>
                      <td className="py-2.5 px-4 text-slate-600 truncate max-w-xs">
                        {po.items_json?.map((it: any) => `${it.quantity} ${it.unit} ${it.material_name}`).join(', ') || '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right">{formatINR(po.subtotal)}</td>
                      <td className="py-2.5 px-4 text-right text-slate-500">{formatINR(po.tax_amount)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-slate-900">{formatINR(po.grand_total)}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          po.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {po.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {po.status === 'Draft' ? (
                          <button
                            onClick={() => handleApprovePO(po.id)}
                            className="px-2.5 py-1 rounded bg-brand-600 hover:bg-brand-700 text-white font-bold text-[11px] transition shadow-sm"
                          >
                            Approve PO
                          </button>
                        ) : (
                          <span className="text-emerald-600 font-semibold text-[11px] flex items-center justify-end gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" /> Approved
                          </span>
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

      {/* GRN Tab */}
      {activeTab === 'grn' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex justify-between items-center">
            <h3 className="font-heading font-bold text-sm text-slate-900">Goods Receipt Notes (Stock Verified at Site)</h3>
            <span className="text-xs text-slate-400">{grns.length} GRNs verified</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">GRN Number</th>
                  <th className="py-3 px-4">Received Date</th>
                  <th className="py-3 px-4">Vehicle No</th>
                  <th className="py-3 px-4">Challan No</th>
                  <th className="py-3 px-4">Received Materials</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {grns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No GRNs recorded yet.
                    </td>
                  </tr>
                ) : (
                  grns.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-mono font-bold text-brand-600">{g.grn_number}</td>
                      <td className="py-2.5 px-4 text-slate-500">{formatDate(g.received_date)}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-800">{g.vehicle_no || '-'}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-600">{g.delivery_challan_no || '-'}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">
                        {g.received_items_json?.map((it: any) => `${it.accepted_qty} ${it.unit} ${it.material_name}`).join(', ') || '-'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500">{g.remarks || 'Stock accepted into site yard.'}</td>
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
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Invoice No</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Total Bill</th>
                  <th className="py-3 px-4 text-right">Paid Amount</th>
                  <th className="py-3 px-4 text-right">Outstanding Balance</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No supplier invoices on record.
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-bold text-slate-900">{inv.supplier_name}</td>
                      <td className="py-2.5 px-4 font-mono font-semibold">{inv.invoice_number}</td>
                      <td className="py-2.5 px-4 text-slate-500">{formatDate(inv.invoice_date)}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-800">{formatINR(inv.total_amount)}</td>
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
                              setSelectedInvoice(inv);
                              setPayAmount(inv.balance_amount);
                              setIsPayModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded bg-navy-950 hover:bg-navy-900 text-white font-bold text-[11px] transition shadow-sm"
                          >
                            Pay Bill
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

      {/* Create PO Modal */}
      {isPoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Create Purchase Order (PO)</h3>
              <button onClick={() => setIsPoModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePO} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Select Supplier *</label>
                <select
                  value={poForm.supplier_id}
                  onChange={(e) => setPoForm({ ...poForm, supplier_id: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.categories_supplied})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Material Item Name</label>
                <input
                  type="text"
                  required
                  value={poForm.material_name}
                  onChange={(e) => setPoForm({ ...poForm, material_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Quantity</label>
                  <input
                    type="number"
                    required
                    value={poForm.quantity}
                    onChange={(e) => setPoForm({ ...poForm, quantity: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Unit</label>
                  <input
                    type="text"
                    required
                    value={poForm.unit}
                    onChange={(e) => setPoForm({ ...poForm, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Unit Rate (₹)</label>
                  <input
                    type="number"
                    value={poForm.unit_rate}
                    onChange={(e) => setPoForm({ ...poForm, unit_rate: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">GST %</label>
                  <input
                    type="number"
                    value={poForm.gst_rate}
                    onChange={(e) => setPoForm({ ...poForm, gst_rate: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Freight (₹)</label>
                  <input
                    type="number"
                    value={poForm.transport_charges}
                    onChange={(e) => setPoForm({ ...poForm, transport_charges: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                <span className="font-bold text-slate-700">Estimated Total PO Value:</span>
                <span className="font-heading font-extrabold text-sm text-brand-600">
                  {formatINR(
                    (poForm.quantity * poForm.unit_rate) * (1 + poForm.gst_rate / 100) + Number(poForm.transport_charges)
                  )}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPoModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  Generate PO
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record GRN Modal */}
      {isGrnModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Record Goods Receipt Note (GRN)</h3>
              <button onClick={() => setIsGrnModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordGRN} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Delivering Supplier</label>
                <select
                  value={grnForm.supplier_id}
                  onChange={(e) => setGrnForm({ ...grnForm, supplier_id: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Material Name</label>
                <input
                  type="text"
                  required
                  value={grnForm.material_name}
                  onChange={(e) => setGrnForm({ ...grnForm, material_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Accepted Qty</label>
                  <input
                    type="number"
                    required
                    value={grnForm.accepted_qty}
                    onChange={(e) => setGrnForm({ ...grnForm, accepted_qty: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Unit</label>
                  <input
                    type="text"
                    value={grnForm.unit}
                    onChange={(e) => setGrnForm({ ...grnForm, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Vehicle No</label>
                  <input
                    type="text"
                    placeholder="e.g. MH-46-AB-1234"
                    value={grnForm.vehicle_no}
                    onChange={(e) => setGrnForm({ ...grnForm, vehicle_no: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Challan No</label>
                  <input
                    type="text"
                    placeholder="e.g. CH-9901"
                    value={grnForm.delivery_challan_no}
                    onChange={(e) => setGrnForm({ ...grnForm, delivery_challan_no: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Remarks</label>
                <input
                  type="text"
                  value={grnForm.remarks}
                  onChange={(e) => setGrnForm({ ...grnForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-800">
                ✨ <strong>Instant Stock Update:</strong> Recording this GRN will automatically increment live inventory for this project.
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsGrnModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-navy-950 hover:bg-navy-900 text-white font-bold"
                >
                  Verify & Add to Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Supplier Invoice Modal */}
      {isPayModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Record Supplier Payment</h3>
              <button onClick={() => setIsPayModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePaySupplier} className="p-5 space-y-3 text-xs">
              <div>
                <span className="text-slate-500">Invoice:</span> <strong>{selectedInvoice.invoice_number}</strong>
                <p className="text-slate-500">Outstanding: <strong className="text-amber-600">{formatINR(selectedInvoice.balance_amount)}</strong></p>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Payment Amount (₹)</label>
                <input
                  type="number"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-extrabold text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Payment Mode</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="Bank Transfer">Bank Transfer (RTGS / NEFT)</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPayModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
