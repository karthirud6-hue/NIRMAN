import React, { useState } from 'react';
import {
  Building2,
  Plus,
  Search,
  MapPin,
  Calendar,
  Layers,
  ArrowRight,
  TrendingUp,
  ReceiptIndianRupee,
  CheckCircle2,
  Clock,
  Filter
} from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import { formatINR, formatDate } from '../api';
import { Project } from '../types';

interface ProjectsPageProps {
  onOpenAddProject: () => void;
  onOpenProjectWorkspace: (project: Project) => void;
}

export const ProjectsPage: React.FC<ProjectsPageProps> = ({ onOpenAddProject, onOpenProjectWorkspace }) => {
  const { projects, isLoading } = useProject();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.project_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.client_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.city.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-extrabold text-2xl text-slate-900">
            Multi-Project Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Independently track residential houses, commercial buildings, and villas with isolated ledgers
          </p>
        </div>

        <button
          onClick={onOpenAddProject}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md shadow-brand-500/20 transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>+ Add Project</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by project name, code (e.g. NIR-2026-001), client, or city..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <Filter className="w-3.5 h-3.5 text-slate-400 mr-1 hidden sm:block" />
          {['All', 'Active', 'Planning', 'On Hold', 'Completed'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                statusFilter === st
                  ? 'bg-navy-950 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-heading font-bold text-slate-700 text-base">No Construction Projects Found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Try adjusting your search filter or click below to register a new building project.
          </p>
          <button
            onClick={onOpenAddProject}
            className="mt-4 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> + Add First Project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
          {filteredProjects.map((p) => {
            const budgetPercent = p.approved_budget > 0 ? Math.round((p.actual_expenditure / p.approved_budget) * 100) : 0;
            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition overflow-hidden flex flex-col justify-between"
              >
                {/* Card Top */}
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200">
                          {p.project_code}
                        </span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                          p.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}>
                          {p.status}
                        </span>
                      </div>
                      <h3 className="font-heading font-bold text-slate-900 text-base mt-2 line-clamp-1">
                        {p.name}
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{p.site_address}, {p.city}</span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Progress</span>
                      <span className="font-heading font-extrabold text-base text-brand-600">
                        {p.progress_percent}%
                      </span>
                    </div>
                  </div>

                  {/* Client & Specs Strip */}
                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium block">Client</span>
                      <span className="font-bold text-slate-800 truncate block">{p.client_name}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium block">Built-up Area</span>
                      <span className="font-bold text-slate-800">{p.builtup_area_sqft} Sq.Ft</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium block">Structure</span>
                      <span className="font-bold text-slate-800">G+{p.floors_count} Floors</span>
                    </div>
                  </div>

                  {/* Financial Metrics Strip */}
                  <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-500 font-medium">Approved Budget:</span>
                      <span className="font-bold text-slate-900">{formatINR(p.approved_budget)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-500 font-medium">Actual Spent:</span>
                      <span className="font-bold text-brand-600">{formatINR(p.actual_expenditure)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-semibold pt-1.5 border-t border-slate-200">
                      <span className="text-slate-600">Remaining Balance:</span>
                      <span className={p.remaining_budget >= 0 ? 'text-emerald-600 font-bold' : 'text-red-600 font-bold'}>
                        {formatINR(p.remaining_budget)}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2.5 overflow-hidden">
                      <div
                        className={`h-full ${budgetPercent > 90 ? 'bg-red-500' : 'bg-brand-500'}`}
                        style={{ width: `${Math.min(100, budgetPercent)}%` }}
                      />
                    </div>
                  </div>

                  {/* Stage and Milestone */}
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      Stage: <strong className="text-slate-800">{p.current_stage}</strong>
                    </span>
                    <span className="text-slate-400 text-[11px] flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      Target: {formatDate(p.expected_completion_date)}
                    </span>
                  </div>
                </div>

                {/* Card Action Footer */}
                <div className="px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">
                    Type: <strong className="text-slate-700">{p.project_type}</strong>
                  </span>

                  <button
                    onClick={() => onOpenProjectWorkspace(p)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold transition shadow-sm"
                  >
                    <span>Open Project</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
