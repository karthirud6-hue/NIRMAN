import React, { useState, useEffect } from 'react';
import { Boxes, Plus, Search, Filter, CheckCircle2, X } from 'lucide-react';
import { api, formatINR } from '../api';
import { MaterialItem } from '../types';

export const MaterialsPage: React.FC = () => {
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    category: 'Cement',
    unit: 'Bags',
    default_unit_price: 350,
    gst_rate: 18.0,
    default_wastage_percent: 5.0,
    hsn_code: '',
    min_stock_alert: 20,
    notes: '',
  });

  const loadMaterials = async () => {
    setIsLoading(true);
    try {
      const data = await api.getMaterials();
      setMaterials(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMaterials();
  }, []);

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    try {
      await api.createMaterial({
        ...formData,
        default_unit_price: Number(formData.default_unit_price),
        gst_rate: Number(formData.gst_rate),
        default_wastage_percent: Number(formData.default_wastage_percent),
        min_stock_alert: Number(formData.min_stock_alert),
      });
      setIsModalOpen(false);
      setFormData({
        name: '',
        category: 'Cement',
        unit: 'Bags',
        default_unit_price: 350,
        gst_rate: 18.0,
        default_wastage_percent: 5.0,
        hsn_code: '',
        min_stock_alert: 20,
        notes: '',
      });
      await loadMaterials();
    } catch (err: any) {
      alert(err.message || 'Failed to add material');
    }
  };

  const categories = ['All', 'Cement', 'Sand & Aggregate', 'Steel', 'Bricks & Blocks', 'Tiles', 'Paint', 'Waterproofing', 'Plumbing', 'Electrical'];

  const filtered = materials.filter((m) => {
    const matchSearch =
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.hsn_code && m.hsn_code.includes(searchTerm));
    const matchCat = categoryFilter === 'All' || m.category === categoryFilter;
    return matchSearch && matchCat;
  });

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-extrabold text-2xl text-slate-900 flex items-center gap-2">
            <Boxes className="w-6 h-6 text-brand-600" />
            Material Master Catalogue
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Standard unit rates, Indian GST slabs (5%, 12%, 18%, 28%), and wastage allowance benchmarks
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>+ Add Custom Material</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search material name or HSN code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <Filter className="w-3.5 h-3.5 text-slate-400 mr-1 hidden sm:block" />
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategoryFilter(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                categoryFilter === c
                  ? 'bg-navy-950 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Materials Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Material Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Unit</th>
                <th className="py-3 px-4 text-right">Benchmark Rate (₹)</th>
                <th className="py-3 px-4 text-right">GST Rate</th>
                <th className="py-3 px-4 text-right">Wastage %</th>
                <th className="py-3 px-4 text-center">HSN Code</th>
                <th className="py-3 px-4 text-right">Min Stock Buffer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/60 transition">
                  <td className="py-3 px-4 font-bold text-slate-900">{m.name}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium text-[11px]">
                      {m.category}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 font-semibold">{m.unit}</td>
                  <td className="py-3 px-4 text-right font-extrabold text-slate-900">
                    {formatINR(m.default_unit_price)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span className="font-semibold text-brand-600">{m.gst_rate}%</span>
                  </td>
                  <td className="py-3 px-4 text-right text-slate-500">{m.default_wastage_percent}%</td>
                  <td className="py-3 px-4 text-center font-mono text-slate-500 text-[11px]">{m.hsn_code || '-'}</td>
                  <td className="py-3 px-4 text-right text-slate-700 font-medium">
                    {m.min_stock_alert} {m.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Material Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Add Material to Master Catalogue</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateMaterial} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Material Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. UltraTech Super Cement"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    {categories.filter(c => c !== 'All').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Unit of Measurement</label>
                  <input
                    type="text"
                    required
                    placeholder="Bags, Cft, Tonnes, Sq.Ft, Nos"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Unit Price (₹)</label>
                  <input
                    type="number"
                    value={formData.default_unit_price}
                    onChange={(e) => setFormData({ ...formData, default_unit_price: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">GST Rate %</label>
                  <select
                    value={formData.gst_rate}
                    onChange={(e) => setFormData({ ...formData, gst_rate: parseFloat(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value={0}>0% (Exempt)</option>
                    <option value={5}>5% (Sand/Gravel)</option>
                    <option value={12}>12% (Bricks)</option>
                    <option value={18}>18% (Steel/Tiles/Paint)</option>
                    <option value={28}>28% (Cement)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Wastage %</label>
                  <input
                    type="number"
                    value={formData.default_wastage_percent}
                    onChange={(e) => setFormData({ ...formData, default_wastage_percent: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">HSN Code</label>
                  <input
                    type="text"
                    placeholder="e.g. 252329"
                    value={formData.hsn_code}
                    onChange={(e) => setFormData({ ...formData, hsn_code: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Min Buffer Alert</label>
                  <input
                    type="number"
                    value={formData.min_stock_alert}
                    onChange={(e) => setFormData({ ...formData, min_stock_alert: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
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
                  Save Material
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
