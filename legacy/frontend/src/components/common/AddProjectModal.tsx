import React, { useState } from 'react';
import { X, Building2, User, Phone, MapPin, IndianRupee, Calendar, FileText, Check } from 'lucide-react';
import { api } from '../../api';
import { useProject } from '../../context/ProjectContext';

interface AddProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddProjectModal: React.FC<AddProjectModalProps> = ({ isOpen, onClose }) => {
  const { refreshProjects, selectProject } = useProject();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    project_code: '',
    client_name: '',
    client_phone: '',
    client_email: '',
    site_address: '',
    city: 'Navi Mumbai',
    state: 'Maharashtra',
    plot_area_sqft: 2500,
    builtup_area_sqft: 3600,
    floors_count: 2,
    project_type: 'Residential Villa',
    start_date: new Date().toISOString().split('T')[0],
    expected_completion_date: new Date(Date.now() + 270 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    estimated_budget: 5000000,
    approved_budget: 4800000,
    description: '',
  });

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!formData.name.trim() || !formData.client_name.trim() || !formData.site_address.trim()) {
      setError('Please provide Project Name, Client Name, and Site Address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await api.createProject({
        ...formData,
        plot_area_sqft: Number(formData.plot_area_sqft),
        builtup_area_sqft: Number(formData.builtup_area_sqft),
        floors_count: Number(formData.floors_count),
        estimated_budget: Number(formData.estimated_budget),
        approved_budget: Number(formData.approved_budget),
      });

      await refreshProjects();
      selectProject(created.id);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create project');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-navy-950 text-white flex items-center justify-between border-b border-navy-800">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-brand-500/20 text-brand-400 border border-brand-500/30 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-lg text-white">Create New Construction Project</h2>
              <p className="text-xs text-slate-400">Independent budget, materials, labour, documents & daily site tracking</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              ⚠️ {error}
            </div>
          )}

          {/* Project Basics */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Project Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Building C — Sunrise Heritage"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Project Code (Leave empty for auto-generation)
              </label>
              <input
                type="text"
                placeholder="e.g. NIR-2026-003"
                value={formData.project_code}
                onChange={(e) => setFormData({ ...formData, project_code: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500 uppercase"
              />
            </div>
          </div>

          {/* Client Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Client Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Anil Ambani / R. K. Builders"
                value={formData.client_name}
                onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Client Phone</label>
              <input
                type="text"
                placeholder="+91 98200 XXXXX"
                value={formData.client_phone}
                onChange={(e) => setFormData({ ...formData, client_phone: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Project Type</label>
              <select
                value={formData.project_type}
                onChange={(e) => setFormData({ ...formData, project_type: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500 bg-white"
              >
                <option value="Residential Villa">Residential Villa</option>
                <option value="Residential House">Residential House</option>
                <option value="Commercial Complex">Commercial Complex</option>
                <option value="Apartment Tower">Apartment Tower</option>
                <option value="Renovation & Remodel">Renovation & Remodel</option>
              </select>
            </div>
          </div>

          {/* Location Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Construction Site Address <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Plot No, Sector, Landmark, Street"
                value={formData.site_address}
                onChange={(e) => setFormData({ ...formData, site_address: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">City / Region</label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          {/* Engineering Dimensions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Plot Area (Sq.Ft)</label>
              <input
                type="number"
                value={formData.plot_area_sqft}
                onChange={(e) => setFormData({ ...formData, plot_area_sqft: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500 bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Built-up Area (Sq.Ft)</label>
              <input
                type="number"
                value={formData.builtup_area_sqft}
                onChange={(e) => setFormData({ ...formData, builtup_area_sqft: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500 bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Floors (G + N)</label>
              <input
                type="number"
                value={formData.floors_count}
                onChange={(e) => setFormData({ ...formData, floors_count: parseInt(e.target.value) || 1 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500 bg-white"
              />
            </div>
          </div>

          {/* Budgets & Timeline */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Approved Budget (INR ₹) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">₹</span>
                <input
                  type="number"
                  required
                  value={formData.approved_budget}
                  onChange={(e) => setFormData({ ...formData, approved_budget: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs pl-7 pr-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500 font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Estimated Preliminary Budget (INR ₹)</label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">₹</span>
                <input
                  type="number"
                  value={formData.estimated_budget}
                  onChange={(e) => setFormData({ ...formData, estimated_budget: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs pl-7 pr-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500 font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Project Start Date</label>
              <input
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Expected Handover Date</label>
              <input
                type="date"
                value={formData.expected_completion_date}
                onChange={(e) => setFormData({ ...formData, expected_completion_date: e.target.value })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Scope of Work & Notes</label>
            <textarea
              rows={2}
              placeholder="e.g. Complete civil framing, brickwork, finishing, high-end facade treatments."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-brand-500"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md shadow-brand-500/20 transition flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSubmitting ? 'Creating Project...' : 'Save & Open Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
