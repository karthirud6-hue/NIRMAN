import React from 'react';
import { Plus, Building, Globe, MapPin, Calendar, CheckCircle } from 'lucide-react';
import { useProject } from '../../context/ProjectContext';
import { formatDate } from '../../api';

interface NavbarProps {
  onOpenAddProject: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenAddProject }) => {
  const { selectedProject, isPortfolioMode, selectProject, projects } = useProject();
  const todayStr = formatDate(new Date().toISOString().split('T')[0]);

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 shadow-sm z-10">
      {/* Left: Project Context Banner */}
      <div className="flex items-center space-x-4">
        {isPortfolioMode ? (
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-navy-50 text-navy-800 flex items-center justify-center font-bold">
              <Globe className="w-5 h-5 text-brand-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading font-bold text-slate-900 text-base">
                  Combined Business Portfolio
                </h1>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                  {projects.length} Total Projects
                </span>
              </div>
              <p className="text-xs text-slate-500">Aggregated financial health, purchases, and site operations across India</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center font-bold">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-brand-100 text-brand-700 border border-brand-200">
                  {selectedProject?.project_code}
                </span>
                <h1 className="font-heading font-bold text-slate-900 text-base truncate max-w-md">
                  {selectedProject?.name}
                </h1>
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                  selectedProject?.status === 'Active'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}>
                  {selectedProject?.status}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {selectedProject?.city}, {selectedProject?.state}
                </span>
                <span>•</span>
                <span>Client: <strong className="text-slate-700">{selectedProject?.client_name}</strong></span>
                <span>•</span>
                <span>Stage: <strong className="text-brand-600">{selectedProject?.current_stage}</strong></span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right: Actions, Date, and Prominent "+ Add Project" */}
      <div className="flex items-center space-x-3">
        {/* Toggle Portfolio / Project Mode */}
        {selectedProject && (
          <button
            onClick={() => selectProject(isPortfolioMode ? selectedProject.id : null)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 hover:bg-slate-50 text-slate-700 transition"
          >
            {isPortfolioMode ? (
              <>
                <Building className="w-3.5 h-3.5 text-brand-600" />
                Focus on {selectedProject.project_code}
              </>
            ) : (
              <>
                <Globe className="w-3.5 h-3.5 text-navy-600" />
                View All Projects
              </>
            )}
          </button>
        )}

        {/* Date Display */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-600">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>{todayStr}</span>
        </div>

        {/* Prominent + Add Project button */}
        <button
          onClick={onOpenAddProject}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md shadow-brand-500/20 transition active:scale-95"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>+ Add Project</span>
        </button>
      </div>
    </header>
  );
};
