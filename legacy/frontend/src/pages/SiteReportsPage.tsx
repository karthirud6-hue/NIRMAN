import React, { useState, useEffect } from 'react';
import {
  ClipboardList,
  Plus,
  Calendar,
  CloudSun,
  HardHat,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Check,
  X,
  FileCheck2,
  AlertTriangle,
  Camera
} from 'lucide-react';
import { api, formatDate } from '../api';
import { useProject } from '../context/ProjectContext';
import { useAuth } from '../context/AuthContext';
import { DailySiteReport } from '../types';

export const SiteReportsPage: React.FC = () => {
  const { selectedProject } = useProject();
  const { role } = useAuth();
  const [reports, setReports] = useState<DailySiteReport[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Mobile Supervisor Entry Form
  const [form, setForm] = useState({
    report_date: new Date().toISOString().split('T')[0],
    weather_condition: 'Clear / Sunny (32°C)',
    total_workers_present: 12,
    work_completed: 'Casting of ground floor plinth beams grid 1-5 using M20 concrete mix. De-shuttering of pit 2.',
    materials_received: '100 bags PPC cement delivered via MH-04-1234 challan #9921.',
    materials_consumed: '85 bags cement, 3 brass M-sand, 5.5 brass 20mm aggregate.',
    equipment_used: '1 concrete mixer (6.5 hrs), 2 needle vibrators (5 hrs).',
    site_measurements: 'Plinth level verified at +0.60m from road crown level.',
    delays_and_issues: 'Nil. Weather favorable and uninterrupted water supply.',
    safety_observations: 'All 12 workers equipped with ISI marked helmets and safety footwear. First aid box inspected.',
    next_day_plan: 'Water curing of fresh plinth concrete and column rebar starter marking.',
  });

  const loadReports = async () => {
    if (!selectedProject) return;
    setIsLoading(true);
    try {
      const data = await api.getSiteReports(selectedProject.id);
      setReports(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [selectedProject]);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !form.work_completed.trim()) return;
    try {
      await api.submitSiteReport({
        project_id: selectedProject.id,
        ...form,
        total_workers_present: Number(form.total_workers_present),
        status: 'Submitted',
      });
      setIsModalOpen(false);
      await loadReports();
    } catch (err: any) {
      alert(err.message || 'Failed to submit site report');
    }
  };

  const handleApproveReport = async (reportId: number) => {
    try {
      await api.approveSiteReport(reportId);
      await loadReports();
    } catch (err: any) {
      alert(err.message || 'Approval failed (Only Project Manager or Owner can approve)');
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
            <ClipboardList className="w-6 h-6 text-brand-600" />
            Daily Site Supervisor Reports (DSR)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Mobile-optimized daily progress logs, machinery hours, safety observations & supervisor approvals for <strong>{selectedProject.name}</strong>
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md shadow-brand-500/20 transition self-start sm:self-auto"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
          <span>New Daily Site Entry</span>
        </button>
      </div>

      {/* Reports Feed */}
      <div className="space-y-4">
        {reports.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
            <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="font-heading font-bold text-slate-700 text-base">No Site Reports on Record</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Site supervisors can record daily attendance, completed work, and materials consumed using large mobile controls.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="mt-4 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Record Today's Site Log
            </button>
          </div>
        ) : (
          reports.map((r) => (
            <div
              key={r.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 hover:border-slate-300 transition"
            >
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-brand-50 text-brand-700 border border-brand-200">
                    {r.report_number}
                  </span>
                  <div className="flex items-center gap-2 text-xs text-slate-600 font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{formatDate(r.report_date)}</span>
                  </div>
                  <span className="text-slate-400">•</span>
                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <CloudSun className="w-3.5 h-3.5 text-amber-500" />
                    <span>{r.weather_condition}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 font-bold text-slate-700 flex items-center gap-1">
                    <HardHat className="w-3.5 h-3.5 text-slate-500" />
                    {r.total_workers_present} Workers Present
                  </span>

                  <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                    r.status === 'Approved'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}>
                    {r.status}
                  </span>

                  {r.status !== 'Approved' && (role === 'owner' || role === 'engineer') && (
                    <button
                      onClick={() => handleApproveReport(r.id)}
                      className="px-3 py-1 rounded-lg bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold transition flex items-center gap-1 shadow-sm"
                    >
                      <Check className="w-3 h-3 text-brand-400" />
                      Approve Log
                    </button>
                  )}
                </div>
              </div>

              {/* Work Completed */}
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Civil Work Completed Today
                </span>
                <p className="text-xs font-medium text-slate-800 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                  {r.work_completed}
                </p>
              </div>

              {/* Quantities & Machinery Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-orange-50/50 border border-orange-200/60">
                  <strong className="text-orange-900 block mb-1">Materials Consumed:</strong>
                  <p className="text-orange-800 text-[11px]">{r.materials_consumed || 'None recorded'}</p>
                </div>
                <div className="p-3 rounded-xl bg-blue-50/50 border border-blue-200/60">
                  <strong className="text-blue-900 block mb-1">Machinery & Equipment:</strong>
                  <p className="text-blue-800 text-[11px]">{r.equipment_used || 'None recorded'}</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/60">
                  <strong className="text-emerald-900 block mb-1">Site Measurements:</strong>
                  <p className="text-emerald-800 text-[11px]">{r.site_measurements || 'Verified as per drawing'}</p>
                </div>
              </div>

              {/* Safety & Delays */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-800 block">Safety Observations:</strong>
                    <p className="text-slate-500 text-[11px]">{r.safety_observations || 'Safe working conditions maintained.'}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-800 block">Next-Day Target:</strong>
                    <p className="text-slate-500 text-[11px]">{r.next_day_plan || 'Continue work as per schedule.'}</p>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <span>Supervisor: <strong className="text-slate-600">{r.supervisor_name}</strong></span>
                <span>Logged at: {formatDate(r.created_at)}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Mobile-Friendly Site Entry Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-6">
            <div className="px-6 py-4 bg-navy-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-brand-500/20 text-brand-400 flex items-center justify-center font-bold">
                  <ClipboardList className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-base text-white">Daily Site Supervisor Log</h3>
                  <p className="text-[11px] text-slate-400">{selectedProject.name}</p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={form.report_date}
                    onChange={(e) => setForm({ ...form, report_date: e.target.value })}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Weather Condition</label>
                  <select
                    value={form.weather_condition}
                    onChange={(e) => setForm({ ...form, weather_condition: e.target.value })}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="Clear / Sunny (32°C)">Clear / Sunny (32°C)</option>
                    <option value="Cloudy (28°C)">Cloudy (28°C)</option>
                    <option value="Light Drizzle (26°C)">Light Drizzle (26°C)</option>
                    <option value="Heavy Monsoon Rain">Heavy Monsoon Rain</option>
                    <option value="Extreme Heatwave (40°C)">Extreme Heatwave (40°C)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Total Workers Present *</label>
                  <input
                    type="number"
                    required
                    value={form.total_workers_present}
                    onChange={(e) => setForm({ ...form, total_workers_present: parseInt(e.target.value) || 0 })}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Civil Work Completed Today *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Completed casting of first floor slab grid B-C. Column C1 to C4 concrete vibrated and finished."
                  value={form.work_completed}
                  onChange={(e) => setForm({ ...form, work_completed: e.target.value })}
                  className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Materials Received at Site</label>
                  <input
                    type="text"
                    placeholder="e.g. 200 bags ACC cement via MH-04-1234"
                    value={form.materials_received}
                    onChange={(e) => setForm({ ...form, materials_received: e.target.value })}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Materials Consumed</label>
                  <input
                    type="text"
                    placeholder="e.g. 140 bags cement, 4.5 brass sand"
                    value={form.materials_consumed}
                    onChange={(e) => setForm({ ...form, materials_consumed: e.target.value })}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Equipment / Machinery Hours</label>
                  <input
                    type="text"
                    placeholder="e.g. Concrete mixer (7 hrs), Vibrator (4 hrs)"
                    value={form.equipment_used}
                    onChange={(e) => setForm({ ...form, equipment_used: e.target.value })}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Site Measurements Verified</label>
                  <input
                    type="text"
                    placeholder="e.g. Column grid spacing verified at 3.65m"
                    value={form.site_measurements}
                    onChange={(e) => setForm({ ...form, site_measurements: e.target.value })}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Delays & Obstacles</label>
                  <input
                    type="text"
                    placeholder="e.g. None or 1 hr power outage"
                    value={form.delays_and_issues}
                    onChange={(e) => setForm({ ...form, delays_and_issues: e.target.value })}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Safety Observations</label>
                  <input
                    type="text"
                    placeholder="e.g. All workers wearing helmets and safety boots"
                    value={form.safety_observations}
                    onChange={(e) => setForm({ ...form, safety_observations: e.target.value })}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Instructions & Next Day Plan</label>
                <input
                  type="text"
                  placeholder="e.g. Shuttering removal for ground floor slab and water curing."
                  value={form.next_day_plan}
                  onChange={(e) => setForm({ ...form, next_day_plan: e.target.value })}
                  className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold shadow-md shadow-brand-500/20"
                >
                  Submit Daily Site Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
