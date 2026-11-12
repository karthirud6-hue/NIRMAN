import React from 'react';
import {
  LayoutDashboard,
  Building2,
  Calculator,
  Boxes,
  Warehouse,
  Users2,
  Truck,
  ShoppingCart,
  ReceiptIndianRupee,
  FileText,
  ClipboardList,
  Sparkles,
  BarChart3,
  Settings,
  PlusCircle,
  CheckCircle2,
  HardHat
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useProject } from '../../context/ProjectContext';
import { UserRole } from '../../types';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  onOpenAddProject: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, setCurrentTab, onOpenAddProject }) => {
  const { user, role, switchRoleQuick } = useAuth();
  const { projects, selectedProjectId, selectProject } = useProject();

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'projects', label: 'Projects', icon: Building2 },
    { id: 'estimates', label: 'Estimates & BOQ', icon: Calculator },
    { id: 'materials', label: 'Material Catalogue', icon: Boxes },
    { id: 'inventory', label: 'Inventory & Stock', icon: Warehouse },
    { id: 'labour', label: 'Labour & Attendance', icon: Users2 },
    { id: 'suppliers', label: 'Suppliers & Vendors', icon: Truck },
    { id: 'purchases', label: 'Purchases & POs', icon: ShoppingCart },
    { id: 'expenses', label: 'Expenses & Billing', icon: ReceiptIndianRupee },
    { id: 'documents', label: 'Document Centre', icon: FileText },
    { id: 'site_reports', label: 'Daily Site Logs', icon: ClipboardList },
    { id: 'ai', label: 'AI Civil Assistant', icon: Sparkles, badge: 'AI' },
    { id: 'analytics', label: 'Project Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings & RBAC', icon: Settings },
  ];

  const roleColors: Record<UserRole, string> = {
    owner: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    engineer: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    supervisor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    accounts: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  };

  return (
    <aside className="w-64 bg-navy-950 border-r border-navy-800 flex flex-col h-screen text-slate-300 select-none shrink-0">
      {/* Brand Header */}
      <div className="p-4 border-b border-navy-800 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-brand-500 flex items-center justify-center text-white shadow-lg shadow-brand-500/20">
            <HardHat className="w-6 h-6" />
          </div>
          <div>
            <div className="font-heading font-extrabold text-white text-lg tracking-wide flex items-center gap-1.5">
              NIRMAN
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-400 border border-brand-500/30">
                ERP
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">Civil Construction Suite</p>
          </div>
        </div>
      </div>

      {/* Active Project Selector Dropdown */}
      <div className="p-3 border-b border-navy-800 bg-navy-900/50">
        <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1.5 block">
          Current Workspace
        </label>
        <div className="space-y-1.5">
          <select
            value={selectedProjectId || ''}
            onChange={(e) => {
              const val = e.target.value;
              selectProject(val ? parseInt(val) : null);
            }}
            className="w-full bg-navy-900 border border-navy-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-brand-500 font-medium"
          >
            <option value="">🌐 Combined Business Portfolio</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                🏗️ {p.project_code} - {p.name.split('—')[0]}
              </option>
            ))}
          </select>

          <button
            onClick={onOpenAddProject}
            className="w-full flex items-center justify-center gap-1.5 text-xs py-1.5 rounded-lg bg-brand-600/10 text-brand-400 hover:bg-brand-600/20 border border-brand-500/20 font-semibold transition"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            + Add Project
          </button>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-brand-500 text-white font-semibold shadow-md shadow-brand-500/20'
                  : 'text-slate-300 hover:bg-navy-800 hover:text-white'
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-white/20 text-white">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User & Role Switcher Footer */}
      <div className="p-3 border-t border-navy-800 bg-navy-900/60">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2 truncate">
            <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-white shrink-0">
              {user?.full_name ? user.full_name[0] : 'U'}
            </div>
            <div className="truncate">
              <p className="text-xs font-semibold text-white truncate">{user?.full_name?.split('(')[0]}</p>
              <span className={`inline-block text-[9px] uppercase font-bold px-1.5 py-0.2 rounded border ${roleColors[role]}`}>
                {role}
              </span>
            </div>
          </div>
        </div>

        {/* Quick RBAC Role Test Switcher */}
        <div className="pt-2 border-t border-navy-800/80">
          <div className="text-[10px] text-slate-400 font-medium mb-1 flex items-center justify-between">
            <span>Test RBAC Role:</span>
          </div>
          <div className="grid grid-cols-2 gap-1 text-[10px]">
            {(['owner', 'engineer', 'supervisor', 'accounts'] as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => switchRoleQuick(r)}
                className={`py-0.8 px-1.5 rounded text-center capitalize transition border ${
                  role === r
                    ? 'bg-brand-500/20 text-brand-300 border-brand-500/40 font-bold'
                    : 'bg-navy-800 text-slate-400 hover:bg-navy-700 hover:text-white border-transparent'
                }`}
              >
                {r === 'owner' ? '👑 Owner' : r === 'engineer' ? '📐 Engineer' : r === 'supervisor' ? '👷 Site Sup' : '💼 Accounts'}
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
