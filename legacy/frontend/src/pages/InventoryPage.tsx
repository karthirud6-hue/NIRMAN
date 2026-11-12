import React, { useState, useEffect } from 'react';
import { Warehouse, Plus, AlertTriangle, ArrowDownRight, ArrowUpRight, ArrowLeftRight, CheckCircle2, History, X } from 'lucide-react';
import { api, formatDate } from '../api';
import { useProject } from '../context/ProjectContext';
import { InventoryItem, StockMovement, MaterialItem } from '../types';

export const InventoryPage: React.FC = () => {
  const { selectedProject } = useProject();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    material_id: 1,
    movement_type: 'Site_Issue',
    quantity: 50,
    unit: 'Bags',
    from_location: 'Main Site Yard',
    to_location: 'First Floor Slab Casting',
    notes: 'Issued for M25 concrete casting',
  });

  const loadData = async () => {
    if (!selectedProject) return;
    setIsLoading(true);
    try {
      const [inv, mov, mats] = await Promise.all([
        api.getInventory(selectedProject.id),
        api.getStockMovements(selectedProject.id),
        api.getMaterials(),
      ]);
      setInventory(inv);
      setMovements(mov);
      setMaterials(mats);
      if (mats.length > 0) {
        setFormData(prev => ({ ...prev, material_id: mats[0].id, unit: mats[0].unit }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedProject]);

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      await api.recordStockMovement({
        project_id: selectedProject.id,
        ...formData,
        quantity: Number(formData.quantity),
      });
      setIsModalOpen(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to record stock movement');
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
            <Warehouse className="w-6 h-6 text-brand-600" />
            Project Inventory & Material Consumption
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time stock ledger for <strong>{selectedProject.name}</strong> • Closing Stock = Opening + Receipts − Issues − Losses
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Record Material Issue / Movement</span>
        </button>
      </div>

      {/* Stock Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {inventory.length === 0 ? (
          <div className="col-span-full p-8 text-center bg-white rounded-2xl border border-dashed border-slate-300">
            <Warehouse className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-500 font-semibold">No materials currently stocked on this project site.</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Stock will automatically update when Goods Receipt Notes (GRN) are recorded or click above to issue stock.</p>
          </div>
        ) : (
          inventory.map((item) => {
            const isLowStock = item.current_stock <= item.reorder_level;
            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border bg-white shadow-sm transition ${
                  isLowStock ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 uppercase">
                    {item.category}
                  </span>
                  {isLowStock && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Low Stock
                    </span>
                  )}
                </div>

                <h3 className="font-heading font-bold text-sm text-slate-900 mt-2 truncate">
                  {item.material_name}
                </h3>

                <div className="mt-3 flex items-baseline justify-between">
                  <div>
                    <span className="font-heading font-extrabold text-2xl text-slate-900">
                      {item.current_stock}
                    </span>
                    <span className="text-xs text-slate-500 ml-1 font-semibold">{item.unit}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Min alert: {item.reorder_level} {item.unit}
                  </span>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-100 text-[10px] text-slate-500 flex items-center justify-between">
                  <span>Location: {item.storage_location}</span>
                  <span>Updated: {formatDate(item.last_updated)}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Movement Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500" />
            <h3 className="font-heading font-bold text-sm text-slate-900">Audited Stock Movement History</h3>
          </div>
          <span className="text-xs text-slate-400">{movements.length} transactions</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">Date & Time</th>
                <th className="py-2.5 px-4">Material</th>
                <th className="py-2.5 px-4">Movement Type</th>
                <th className="py-2.5 px-4 text-right">Quantity</th>
                <th className="py-2.5 px-4">From / To Location</th>
                <th className="py-2.5 px-4">Ref / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No stock movements recorded yet for this project.
                  </td>
                </tr>
              ) : (
                movements.map((m) => {
                  const isIncoming = ['Purchase_GRN', 'Site_Transfer_In', 'Return_From_Site'].includes(m.movement_type);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 text-slate-500">{formatDate(m.created_at)}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{m.material_name}</td>
                      <td className="py-2.5 px-4">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                          isIncoming ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-800'
                        }`}>
                          {isIncoming ? <ArrowDownRight className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                          {m.movement_type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className={`py-2.5 px-4 text-right font-extrabold ${isIncoming ? 'text-emerald-600' : 'text-slate-800'}`}>
                        {isIncoming ? '+' : '-'}{m.quantity} {m.unit}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {m.from_location || '-'} → {m.to_location || '-'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 truncate max-w-xs">{m.notes || m.reference_id || '-'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Movement Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Record Material Movement / Consumption</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordMovement} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Select Material</label>
                <select
                  value={formData.material_id}
                  onChange={(e) => {
                    const mid = parseInt(e.target.value);
                    const mat = materials.find(m => m.id === mid);
                    setFormData({ ...formData, material_id: mid, unit: mat?.unit || 'Nos' });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  {materials.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.category})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Movement Type</label>
                  <select
                    value={formData.movement_type}
                    onChange={(e) => setFormData({ ...formData, movement_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Site_Issue">Site Issue (Consumption)</option>
                    <option value="Purchase_GRN">Purchase GRN Receipt</option>
                    <option value="Site_Transfer_In">Transfer In from other site</option>
                    <option value="Site_Transfer_Out">Transfer Out to other site</option>
                    <option value="Loss_Damage">Damaged / Wasted Material</option>
                    <option value="Return_Supplier">Return to Supplier</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Quantity ({formData.unit})</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Target Location / Purpose</label>
                <input
                  type="text"
                  placeholder="e.g. Ground Floor Column Casting Grid 1-4"
                  value={formData.to_location}
                  onChange={(e) => setFormData({ ...formData, to_location: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Remarks & Details</label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  Confirm Movement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
