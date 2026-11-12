import React, { useState, useEffect } from 'react';
import {
  Building2,
  Calendar,
  MapPin,
  CheckCircle2,
  Clock,
  TrendingUp,
  ReceiptIndianRupee,
  Boxes,
  Users2,
  FileText,
  Warehouse,
  Truck,
  ClipboardList,
  BarChart3,
  ArrowLeft,
  Check
} from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import { api, formatINR, formatDate } from '../api';
import { Project, Milestone } from '../types';

interface ProjectWorkspacePageProps {
  onBackToProjects: () => void;
  onNavigateTab: (tab: string) => void;
}

export const ProjectWorkspacePage: React.FC<ProjectWorkspacePageProps> = ({ onBackToProjects, onNavigateTab }) => {
  const { selectedProject, refreshProjects } = useProject();
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'milestones'>('overview');
  const [summary, setSummary] = useState<any>(null);

  useEffect(() => {
    async function loadSummary() {
      if (!selectedProject) return;
      try {
        const s = await api.getFinancialSummary(selectedProject.id);
        setSummary(s);
      } catch (e) {
        console.error(e);
      }
    }
    loadSummary();
  }, [selectedProject]);

  if (!selectedProject) {
    return (
      <div className="p-8 text-center text-slate-500">
        Please select a project to open its workspace.
      </div>
    );
  }

  const p = selectedProject;

  const handleUpdateMilestone = async (mId: number, currentComp: number) => {
    const newComp = currentComp >= 100 ? 0 : Math.min(100, currentComp + 25);
    const newStatus = newComp >= 100 ? 'Completed' : newComp > 0 ? 'In Progress' : 'Pending';
    try {
      await api.updateMilestone(p.id, mId, { completion_percent: newComp, status: newStatus });
      await refreshProjects();
    } catch (e: any) {
      alert(e.message || 'Failed to update milestone');
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Top Header with Back Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center space-x-3">
          <button
            onClick={onBackToProjects}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-brand-100 text-brand-700 border border-brand-200">
                {p.project_code}
              </span>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                p.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-700'
              }`}>
                {p.status}
              </span>
            </div>
            <h1 className="font-heading font-extrabold text-xl text-slate-900 mt-1">
              {p.name}
            </h1>
            <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>{p.site_address}, {p.city}</span>
              <span>•</span>
              <span>Client: <strong>{p.client_name} ({p.client_phone || 'N/A'})</strong></span>
            </p>
          </div>
        </div>

        {/* Quick Module Jump Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onNavigateTab('estimates')}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition"
          >
            Estimates & BOQ
          </button>
          <button
            onClick={() => onNavigateTab('labour')}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition"
          >
            Labour
          </button>
          <button
            onClick={() => onNavigateTab('expenses')}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition"
          >
            Finances
          </button>
          <button
            onClick={() => onNavigateTab('site_reports')}
            className="px-3 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-xs font-bold text-white transition shadow-sm"
          >
            Daily Site Log
          </button>
        </div>
      </div>

      {/* Financial Health Strip for this project */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Approved Budget</span>
          <h3 className="font-heading font-extrabold text-xl text-slate-900 mt-1">{formatINR(p.approved_budget)}</h3>
          <span className="text-[11px] text-slate-500">Estimated: {formatINR(p.estimated_budget)}</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Actual Recorded Cost</span>
          <h3 className="font-heading font-extrabold text-xl text-brand-600 mt-1">{formatINR(p.actual_expenditure)}</h3>
          <span className="text-[11px] text-slate-500">
            {p.approved_budget > 0 ? `${Math.round((p.actual_expenditure / p.approved_budget) * 100)}% of budget` : '0%'}
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Remaining Unspent</span>
          <h3 className={`font-heading font-extrabold text-xl mt-1 ${p.remaining_budget >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            {formatINR(p.remaining_budget)}
          </h3>
          <span className="text-[11px] text-slate-500">{p.remaining_budget >= 0 ? 'Within budget' : 'Budget overrun'}</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Milestones Completed</span>
          <h3 className="font-heading font-extrabold text-xl text-blue-600 mt-1">{p.progress_percent}%</h3>
          <span className="text-[11px] text-slate-500">Stage: {p.current_stage}</span>
        </div>
      </div>

      {/* Main Workspace Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Project Milestones & Stages Checklist */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-heading font-bold text-base text-slate-900">Construction Stages & Milestones</h3>
              <p className="text-xs text-slate-500">Click progress indicator to update completion % (+25% step)</p>
            </div>
            <span className="text-xs font-bold text-brand-600 bg-brand-50 px-2.5 py-1 rounded-lg">
              {p.milestones?.filter(m => m.completion_percent >= 100).length} of {p.milestones?.length} Done
            </span>
          </div>

          <div className="space-y-2">
            {p.milestones?.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-xl border border-slate-200/80 hover:border-slate-300 transition flex items-center justify-between gap-3 bg-slate-50/50"
              >
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => handleUpdateMilestone(m.id, m.completion_percent)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs transition ${
                      m.completion_percent >= 100
                        ? 'bg-emerald-500 text-white shadow-sm'
                        : m.completion_percent > 0
                        ? 'bg-brand-500 text-white'
                        : 'bg-slate-200 text-slate-500 hover:bg-slate-300'
                    }`}
                  >
                    {m.completion_percent >= 100 ? <Check className="w-4 h-4 stroke-[3]" /> : `${m.sequence}`}
                  </button>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">{m.stage_name}</h4>
                    <span className="text-[11px] text-slate-400">
                      Status: <strong className={m.completion_percent >= 100 ? 'text-emerald-600' : 'text-slate-600'}>{m.status}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-24 text-right">
                    <span className="text-xs font-bold text-slate-800">{m.completion_percent}%</span>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full mt-1 overflow-hidden">
                      <div
                        className={`h-full ${m.completion_percent >= 100 ? 'bg-emerald-500' : 'bg-brand-500'}`}
                        style={{ width: `${m.completion_percent}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Engineering Specs & Breakdown */}
        <div className="space-y-6">
          {/* Engineering Specifications Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="font-heading font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
              Engineering Specifications
            </h3>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Plot Area:</span>
                <strong className="text-slate-800">{p.plot_area_sqft} Sq.Ft</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Built-up Area:</span>
                <strong className="text-slate-800">{p.builtup_area_sqft} Sq.Ft</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Number of Floors:</span>
                <strong className="text-slate-800">G + {p.floors_count}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Commencement Date:</span>
                <strong className="text-slate-800">{formatDate(p.start_date)}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Completion Target:</span>
                <strong className="text-slate-800">{formatDate(p.expected_completion_date)}</strong>
              </div>
            </div>

            {p.description && (
              <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <span className="font-bold text-slate-700 block mb-0.5">Project Notes:</span>
                <p className="text-slate-600">{p.description}</p>
              </div>
            )}
          </div>

          {/* Cashflow & Financial Summary Card */}
          {summary && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <h3 className="font-heading font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
                Project Cash Flow & Balances
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Materials Spent:</span>
                  <strong className="text-orange-600">{formatINR(summary.material_spent)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Labour Wages Paid:</span>
                  <strong className="text-blue-600">{formatINR(summary.labour_spent)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Site Utilities & Hire:</span>
                  <strong className="text-emerald-600">{formatINR(summary.other_expenses)}</strong>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between">
                  <span className="text-slate-600 font-semibold">Client Receivables Due:</span>
                  <strong className="text-purple-600">{formatINR(summary.client_receivables_pending)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 font-semibold">Supplier Payables Due:</span>
                  <strong className="text-amber-600">{formatINR(summary.supplier_payables_pending)}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
