import React, { useState, useEffect } from 'react';
import {
  Calculator,
  Save,
  Layers,
  Sparkles,
  Download,
  CheckCircle2,
  Boxes,
  Plus,
  RefreshCw,
  FileSpreadsheet
} from 'lucide-react';
import { api, formatINR, formatDate } from '../api';
import { useProject } from '../context/ProjectContext';
import { MaterialEstimate } from '../types';

export const EstimatesPage: React.FC = () => {
  const { selectedProject } = useProject();
  const [activeTab, setActiveTab] = useState<'concrete' | 'brickwork' | 'plastering' | 'bbs'>('concrete');
  const [savedEstimates, setSavedEstimates] = useState<MaterialEstimate[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Concrete Inputs
  const [concreteParams, setConcreteParams] = useState({
    title: 'RCC First Floor Slab & Beams Casting',
    length_m: 12.0,
    width_m: 8.0,
    depth_m: 0.15,
    mix_grade: 'M20',
    include_steel: true,
    steel_percentage: 1.2,
  });
  const [concreteResult, setConcreteResult] = useState<any>(null);

  // Brickwork Inputs
  const [brickParams, setBrickParams] = useState({
    title: 'External 9-inch Perimeter Brickwork Masonry',
    wall_length_m: 15.0,
    wall_height_m: 3.0,
    wall_thickness_m: 0.23,
    openings_deduction_sqm: 4.5,
    mortar_ratio: '1:6',
  });
  const [brickResult, setBrickResult] = useState<any>(null);

  // Plastering Inputs
  const [plasterParams, setPlasterParams] = useState({
    title: 'Internal Wall & Ceiling 12mm Cement Plastering',
    area_sqm: 180.0,
    thickness_mm: 12.0,
    mortar_ratio: '1:4',
  });
  const [plasterResult, setPlasterResult] = useState<any>(null);

  // BBS Inputs
  const [bbsParams, setBbsParams] = useState({
    diameter_mm: 12.0,
    length_meters: 150.0,
  });
  const [bbsResult, setBbsResult] = useState<any>(null);

  // Trigger calculations on param changes
  useEffect(() => {
    async function calcConcrete() {
      try {
        const res = await api.calcConcrete(concreteParams);
        setConcreteResult(res);
      } catch (e) {
        console.error(e);
      }
    }
    calcConcrete();
  }, [concreteParams]);

  useEffect(() => {
    async function calcBrick() {
      try {
        const res = await api.calcBrickwork(brickParams);
        setBrickResult(res);
      } catch (e) {
        console.error(e);
      }
    }
    calcBrick();
  }, [brickParams]);

  useEffect(() => {
    async function calcPlaster() {
      try {
        const res = await api.calcPlastering(plasterParams);
        setPlasterResult(res);
      } catch (e) {
        console.error(e);
      }
    }
    calcPlaster();
  }, [plasterParams]);

  useEffect(() => {
    async function calcBBS() {
      try {
        const res = await api.calcBBS(bbsParams);
        setBbsResult(res);
      } catch (e) {
        console.error(e);
      }
    }
    calcBBS();
  }, [bbsParams]);

  // Load project estimates
  const loadEstimates = async () => {
    if (!selectedProject) return;
    setIsLoading(true);
    try {
      const list = await api.getProjectEstimates(selectedProject.id);
      setSavedEstimates(list);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadEstimates();
  }, [selectedProject]);

  // Save active calculation to project
  const handleSaveActiveEstimate = async () => {
    if (!selectedProject) {
      alert('Please select an active project from the top switcher before saving.');
      return;
    }

    let payload: any = null;
    if (activeTab === 'concrete' && concreteResult) {
      payload = {
        project_id: selectedProject.id,
        title: concreteParams.title,
        work_item_type: 'Concrete',
        calculation_method: `RCC ${concreteParams.mix_grade} (IS 456)`,
        input_dimensions_json: concreteResult.dimensions,
        item_breakdown_json: concreteResult.items,
        base_cost: concreteResult.base_cost,
        wastage_cost: 0,
        transport_cost: concreteResult.transport_cost,
        contingency_cost: concreteResult.contingency_cost,
        tax_amount: concreteResult.tax_amount,
        grand_total: concreteResult.grand_total,
      };
    } else if (activeTab === 'brickwork' && brickResult) {
      payload = {
        project_id: selectedProject.id,
        title: brickParams.title,
        work_item_type: 'Masonry',
        calculation_method: `Brickwork ${brickParams.wall_thickness_m === 0.23 ? '9-inch' : '4.5-inch'} (${brickParams.mortar_ratio})`,
        input_dimensions_json: brickResult.dimensions,
        item_breakdown_json: brickResult.items,
        base_cost: brickResult.base_cost,
        wastage_cost: 0,
        transport_cost: brickResult.transport_cost,
        contingency_cost: brickResult.contingency_cost,
        tax_amount: brickResult.tax_amount,
        grand_total: brickResult.grand_total,
      };
    } else if (activeTab === 'plastering' && plasterResult) {
      payload = {
        project_id: selectedProject.id,
        title: plasterParams.title,
        work_item_type: 'Plastering',
        calculation_method: `${plasterParams.thickness_mm}mm Plaster (${plasterParams.mortar_ratio})`,
        input_dimensions_json: plasterResult.dimensions,
        item_breakdown_json: plasterResult.items,
        base_cost: plasterResult.base_cost,
        wastage_cost: 0,
        transport_cost: plasterResult.transport_cost,
        contingency_cost: plasterResult.contingency_cost,
        tax_amount: plasterResult.tax_amount,
        grand_total: plasterResult.grand_total,
      };
    }

    if (!payload) return;

    setIsSaving(true);
    setSaveSuccess(null);
    try {
      await api.saveEstimate(payload);
      setSaveSuccess(`Estimate saved successfully to ${selectedProject.name}!`);
      await loadEstimates();
      setTimeout(() => setSaveSuccess(null), 4000);
    } catch (e: any) {
      alert(e.message || 'Failed to save estimate');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-extrabold text-2xl text-slate-900 flex items-center gap-2">
            <Calculator className="w-6 h-6 text-brand-600" />
            Material Quantity & Cost Estimator
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Deterministic civil engineering formulas complying with Indian Standards (IS 456, IS 1200, CPWD).
          </p>
        </div>

        {selectedProject && (
          <div className="flex items-center gap-2 bg-brand-50 border border-brand-200 px-3 py-1.5 rounded-xl text-xs">
            <span className="text-slate-500">Estimating for:</span>
            <strong className="text-brand-700 font-bold">{selectedProject.project_code} - {selectedProject.name.split('—')[0]}</strong>
          </div>
        )}
      </div>

      {saveSuccess && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          {saveSuccess}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        {[
          { id: 'concrete', label: '1. RCC Concrete Mix' },
          { id: 'brickwork', label: '2. Brickwork Masonry' },
          { id: 'plastering', label: '3. Plastering' },
          { id: 'bbs', label: '4. Steel BBS Weight' },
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

      {/* Calculator Body */}
      {activeTab === 'concrete' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Inputs Panel */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-heading font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
              RCC Concrete Dimensions & Grade
            </h3>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Estimate Title</label>
              <input
                type="text"
                value={concreteParams.title}
                onChange={(e) => setConcreteParams({ ...concreteParams, title: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Length (m)</label>
                <input
                  type="number"
                  step="0.1"
                  value={concreteParams.length_m}
                  onChange={(e) => setConcreteParams({ ...concreteParams, length_m: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Width (m)</label>
                <input
                  type="number"
                  step="0.1"
                  value={concreteParams.width_m}
                  onChange={(e) => setConcreteParams({ ...concreteParams, width_m: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Depth/Thick (m)</label>
                <input
                  type="number"
                  step="0.01"
                  value={concreteParams.depth_m}
                  onChange={(e) => setConcreteParams({ ...concreteParams, depth_m: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Mix Grade</label>
                <select
                  value={concreteParams.mix_grade}
                  onChange={(e) => setConcreteParams({ ...concreteParams, mix_grade: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="M15">M15 (1:2:4 PCC)</option>
                  <option value="M20">M20 (1:1.5:3 RCC Standard)</option>
                  <option value="M25">M25 (1:1:2 Heavy Columns/Slabs)</option>
                  <option value="M30">M30 (High Strength)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Steel % (by vol)</label>
                <input
                  type="number"
                  step="0.1"
                  value={concreteParams.steel_percentage}
                  onChange={(e) => setConcreteParams({ ...concreteParams, steel_percentage: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-200/60 text-xs space-y-1">
              <span className="font-bold text-blue-900 block">Civil Engineering Constants (IS 456):</span>
              <p className="text-blue-700 text-[11px]">• Dry Volume Factor: 1.54 × Wet Volume</p>
              <p className="text-blue-700 text-[11px]">• Cement Density: 1440 kg/cum (50 kg/bag)</p>
              <p className="text-blue-700 text-[11px]">• 1 Brass = 100 Cu.Ft (Indian Sand / Aggregate)</p>
            </div>

            <button
              onClick={handleSaveActiveEstimate}
              disabled={isSaving}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSaving ? 'Saving...' : 'Save Estimate to Project'}
            </button>
          </div>

          {/* Results Bill of Quantities */}
          <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h3 className="font-heading font-bold text-sm text-slate-900">Computed Bill of Quantities (BOQ)</h3>
                <p className="text-xs text-slate-500">
                  Volume: <strong>{concreteResult?.dimensions?.wet_volume_cum} Cum</strong> ({concreteResult?.dimensions?.wet_volume_cft} Cft) • Dry Vol: {concreteResult?.dimensions?.dry_volume_cum} Cum
                </p>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Grand Total</span>
                <span className="font-heading font-extrabold text-lg text-brand-600">
                  {formatINR(concreteResult?.grand_total)}
                </span>
              </div>
            </div>

            {/* Itemized Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold border-y border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Item / Material</th>
                    <th className="py-2 px-3 text-right">Required Qty</th>
                    <th className="py-2 px-3 text-right">Wastage</th>
                    <th className="py-2 px-3 text-right">Unit Rate (₹)</th>
                    <th className="py-2 px-3 text-right">GST</th>
                    <th className="py-2 px-3 text-right">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {concreteResult?.items?.map((it: any, i: number) => (
                    <tr key={i} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3">
                        <strong className="text-slate-800">{it.material_name}</strong>
                        <span className="text-[10px] text-slate-400 block">{it.category}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold">
                        {it.required_qty} {it.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500">
                        +{it.wastage_pct}% ({it.adjusted_qty})
                      </td>
                      <td className="py-2.5 px-3 text-right">₹{it.unit_rate}</td>
                      <td className="py-2.5 px-3 text-right text-slate-500">{it.gst_pct}%</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">{formatINR(it.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Subtotal Summary Box */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Material Base Cost:</span>
                <span className="font-semibold">{formatINR(concreteResult?.base_cost)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>GST Taxes (Composite):</span>
                <span className="font-semibold">{formatINR(concreteResult?.tax_amount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Transportation & Loading (3%):</span>
                <span className="font-semibold">{formatINR(concreteResult?.transport_cost)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Site Contingency (3%):</span>
                <span className="font-semibold">{formatINR(concreteResult?.contingency_cost)}</span>
              </div>
              <div className="flex justify-between text-slate-900 font-extrabold pt-2 border-t border-slate-200 text-sm">
                <span>Total Estimated Cost:</span>
                <span className="text-brand-600">{formatINR(concreteResult?.grand_total)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Brickwork Tab */}
      {activeTab === 'brickwork' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-heading font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
              Masonry Wall Dimensions
            </h3>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Estimate Title</label>
              <input
                type="text"
                value={brickParams.title}
                onChange={(e) => setBrickParams({ ...brickParams, title: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Wall Length (m)</label>
                <input
                  type="number"
                  value={brickParams.wall_length_m}
                  onChange={(e) => setBrickParams({ ...brickParams, wall_length_m: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Wall Height (m)</label>
                <input
                  type="number"
                  value={brickParams.wall_height_m}
                  onChange={(e) => setBrickParams({ ...brickParams, wall_height_m: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Wall Thickness</label>
                <select
                  value={brickParams.wall_thickness_m}
                  onChange={(e) => setBrickParams({ ...brickParams, wall_thickness_m: parseFloat(e.target.value) })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value={0.23}>9-inch (0.23m Load-bearing)</option>
                  <option value={0.115}>4.5-inch (0.115m Partition)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Deductions (Sqm)</label>
                <input
                  type="number"
                  step="0.5"
                  value={brickParams.openings_deduction_sqm}
                  onChange={(e) => setBrickParams({ ...brickParams, openings_deduction_sqm: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <button
              onClick={handleSaveActiveEstimate}
              disabled={isSaving}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> Save Masonry Estimate
            </button>
          </div>

          <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h3 className="font-heading font-bold text-sm text-slate-900">Computed Masonry Quantities</h3>
                <p className="text-xs text-slate-500">
                  Net Masonry Volume: <strong>{brickResult?.dimensions?.net_volume_cum} Cum</strong> (Standard 500 bricks/Cum)
                </p>
              </div>
              <span className="font-heading font-extrabold text-lg text-brand-600">
                {formatINR(brickResult?.grand_total)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold border-y border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Material</th>
                    <th className="py-2 px-3 text-right">Quantity</th>
                    <th className="py-2 px-3 text-right">Unit Rate</th>
                    <th className="py-2 px-3 text-right">GST</th>
                    <th className="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {brickResult?.items?.map((it: any, i: number) => (
                    <tr key={i}>
                      <td className="py-2.5 px-3 font-bold text-slate-800">{it.material_name}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">{it.adjusted_qty} {it.unit}</td>
                      <td className="py-2.5 px-3 text-right">₹{it.unit_rate}</td>
                      <td className="py-2.5 px-3 text-right">{it.gst_pct}%</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">{formatINR(it.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Plastering Tab */}
      {activeTab === 'plastering' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-heading font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
              Plastering Parameters
            </h3>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Area (Sq.M)</label>
              <input
                type="number"
                value={plasterParams.area_sqm}
                onChange={(e) => setPlasterParams({ ...plasterParams, area_sqm: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300"
              />
              <p className="text-[10px] text-slate-400 mt-1">Approx {(plasterParams.area_sqm * 10.76).toFixed(0)} Sq.Ft</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Thickness (mm)</label>
                <select
                  value={plasterParams.thickness_mm}
                  onChange={(e) => setPlasterParams({ ...plasterParams, thickness_mm: parseFloat(e.target.value) })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value={12}>12mm (Internal)</option>
                  <option value={15}>15mm (Ceiling)</option>
                  <option value={20}>20mm (External 2-coat)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Mortar Ratio</label>
                <select
                  value={plasterParams.mortar_ratio}
                  onChange={(e) => setPlasterParams({ ...plasterParams, mortar_ratio: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="1:4">1:4 (Rich Mix)</option>
                  <option value="1:6">1:6 (Standard)</option>
                </select>
              </div>
            </div>

            <button
              onClick={handleSaveActiveEstimate}
              disabled={isSaving}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md transition"
            >
              <Save className="w-4 h-4" /> Save Plaster Estimate
            </button>
          </div>

          <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-heading font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
              Plaster Materials Breakdown
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold border-y border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Material</th>
                    <th className="py-2 px-3 text-right">Quantity</th>
                    <th className="py-2 px-3 text-right">Rate</th>
                    <th className="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {plasterResult?.items?.map((it: any, i: number) => (
                    <tr key={i}>
                      <td className="py-2.5 px-3 font-bold text-slate-800">{it.material_name}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">{it.adjusted_qty} {it.unit}</td>
                      <td className="py-2.5 px-3 text-right">₹{it.unit_rate}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">{formatINR(it.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* BBS Calculator Tab */}
      {activeTab === 'bbs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="space-y-4">
            <h3 className="font-heading font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
              Rebar Steel Weight Calculator (IS 1786)
            </h3>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Bar Diameter (D in mm)</label>
              <div className="grid grid-cols-6 gap-2">
                {[8, 10, 12, 16, 20, 25].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setBbsParams({ ...bbsParams, diameter_mm: d })}
                    className={`py-2 rounded-lg text-xs font-bold border transition ${
                      bbsParams.diameter_mm === d
                        ? 'bg-brand-500 text-white border-brand-500'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    {d}mm
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Total Cut Length (Meters)</label>
              <input
                type="number"
                value={bbsParams.length_meters}
                onChange={(e) => setBbsParams({ ...bbsParams, length_meters: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <span className="font-bold text-slate-700 block">Standard Formula:</span>
              <p className="text-slate-600 font-mono mt-0.5">Weight (kg) = (D² / 162.2) × Length (m)</p>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-gradient-to-br from-navy-950 to-navy-900 text-white flex flex-col justify-center items-center text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-400">Calculated Steel Weight</span>
            <h2 className="font-heading font-extrabold text-4xl text-white mt-2">
              {bbsResult?.weight_kg} <span className="text-lg font-medium text-slate-300">Kg</span>
            </h2>
            <p className="text-sm font-semibold text-slate-300 mt-1">
              = <strong>{bbsResult?.weight_tonnes} Metric Tonnes</strong>
            </p>
            <div className="mt-4 pt-4 border-t border-navy-800 text-xs text-slate-400">
              Assumed unit weight for {bbsParams.diameter_mm}mm rebar: {( (bbsParams.diameter_mm**2) / 162.2 ).toFixed(3)} kg/meter
            </div>
          </div>
        </div>
      )}

      {/* Saved Project Estimates Section */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="font-heading font-bold text-sm text-slate-900">
            Saved Estimates for {selectedProject ? selectedProject.name : 'Current Project'}
          </h3>
          <span className="text-xs text-slate-400">{savedEstimates.length} items on record</span>
        </div>

        {savedEstimates.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            No estimates saved yet for this project. Run any calculation above and click "Save Estimate to Project".
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {savedEstimates.map((est) => (
              <div key={est.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold border border-blue-200 text-[10px]">
                      {est.work_item_type}
                    </span>
                    <strong className="text-slate-900 text-xs">{est.title}</strong>
                    <span className="text-slate-400 text-[11px] font-medium">Rev #{est.revision_number}</span>
                  </div>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    Method: {est.calculation_method} • Created: {formatDate(est.created_at)}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block font-semibold">Grand Total</span>
                    <span className="font-heading font-extrabold text-sm text-brand-600">
                      {formatINR(est.grand_total)}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {est.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
