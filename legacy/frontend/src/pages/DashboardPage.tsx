import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Building2,
  AlertTriangle,
  ReceiptIndianRupee,
  Users,
  Boxes,
  Truck,
  ArrowRight,
  Clock,
  CheckCircle,
  FileText
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { api, formatINR } from '../api';
import { useProject } from '../context/ProjectContext';

interface DashboardPageProps {
  onNavigateTab: (tab: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigateTab }) => {
  const { selectProject } = useProject();
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadOverview() {
      setIsLoading(true);
      try {
        const overview = await api.getDashboardOverview();
        setData(overview);
      } catch (e) {
        console.error("Failed to load dashboard overview", e);
      } finally {
        setIsLoading(false);
      }
    }
    loadOverview();
  }, []);

  if (isLoading || !data) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-500 font-semibold">Loading Construction Business Metrics...</p>
        </div>
      </div>
    );
  }

  // Chart data: Projects Comparison
  const projectComparisonData = (data.projects || []).map((p: any) => ({
    name: p.project_code,
    approved: p.approved_budget,
    spent: p.actual_expenditure,
    remaining: p.remaining_budget,
  }));

  // Chart data: Cost Category Breakdown
  const categoryData = [
    { name: 'Materials', value: data.material_spent || 1, color: '#F97316' },
    { name: 'Labour', value: data.labour_spent || 1, color: '#3B82F6' },
    { name: 'Site Expenses', value: data.other_expenses || 1, color: '#10B981' },
  ];

  const totalSpent = data.total_actual_expenditure || 1;
  const budgetUtilization = data.total_approved_budget > 0 
    ? Math.round((data.total_actual_expenditure / data.total_approved_budget) * 100) 
    : 0;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800 p-6 rounded-2xl text-white shadow-lg">
        <div>
          <span className="text-xs font-bold px-2.5 py-1 rounded bg-brand-500/20 text-brand-400 border border-brand-500/30 uppercase tracking-wider">
            Consolidated Business Health
          </span>
          <h2 className="font-heading font-extrabold text-2xl text-white mt-1">
            Indian Construction Operations Dashboard
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Tracking {data.total_projects} active construction sites across Maharashtra & India with 100% data isolation
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigateTab('projects')}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition border border-white/20 flex items-center gap-1.5"
          >
            <Building2 className="w-4 h-4 text-brand-400" />
            Manage All Projects
          </button>
          <button
            onClick={() => onNavigateTab('ai')}
            className="px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-xs font-bold text-white transition shadow-md shadow-brand-500/30 flex items-center gap-1.5"
          >
            Ask AI Assistant
          </button>
        </div>
      </div>

      {/* Primary KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Approved Budget */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Portfolio Budget</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <ReceiptIndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="font-heading font-extrabold text-2xl text-slate-900">
              {formatINR(data.total_approved_budget)}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">
              Estimated: <span className="font-semibold text-slate-700">{formatINR(data.total_estimated_budget)}</span>
            </p>
          </div>
        </div>

        {/* Actual Recorded Expenditure */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Actual Expenditure</span>
            <div className="w-8 h-8 rounded-lg bg-orange-50 text-brand-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="font-heading font-extrabold text-2xl text-brand-600">
              {formatINR(data.total_actual_expenditure)}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs font-bold text-slate-700">{budgetUtilization}% used</span>
              <div className="w-20 bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full ${budgetUtilization > 90 ? 'bg-red-500' : 'bg-brand-500'}`}
                  style={{ width: `${Math.min(100, budgetUtilization)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Remaining Unspent Budget */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Remaining Budget</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className={`font-heading font-extrabold text-2xl ${data.remaining_budget >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {formatINR(data.remaining_budget)}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">
              {data.remaining_budget >= 0 ? 'Within approved allocations' : 'Overrun flagged for review'}
            </p>
          </div>
        </div>

        {/* Pending Receivables & Payables */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Outstanding Balances</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Client Receivables:</span>
              <span className="font-bold text-emerald-600">{formatINR(data.pending_receivables)}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Supplier Payables:</span>
              <span className="font-bold text-amber-600">{formatINR(data.pending_payables)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Cost Breakdown Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-orange-50/60 border border-orange-200/80 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-800">Material Costs</p>
            <h4 className="font-heading font-extrabold text-lg text-slate-900">{formatINR(data.material_spent)}</h4>
            <p className="text-[10px] text-slate-500">Cement, steel, bricks, tiles & gravel</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200/80 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-800">Labour & Payroll</p>
            <h4 className="font-heading font-extrabold text-lg text-slate-900">{formatINR(data.labour_spent)}</h4>
            <p className="text-[10px] text-slate-500">Masons, bar benders, helpers & OT</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Direct Site Expenses</p>
            <h4 className="font-heading font-extrabold text-lg text-slate-900">{formatINR(data.other_expenses)}</h4>
            <p className="text-[10px] text-slate-500">Excavator rental, water, diesel & permits</p>
          </div>
        </div>
      </div>

      {/* Visual Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Project Comparison Bar Chart */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-heading font-bold text-base text-slate-900">Project Budget vs Actual Cost</h3>
              <p className="text-xs text-slate-500">Comparison of allocated budget versus expenditures by project</p>
            </div>
            <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-1 rounded">INR (₹)</span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectComparisonData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
                <Tooltip
                  formatter={(val: any) => [formatINR(val), '']}
                  contentStyle={{ backgroundColor: '#0F172A', color: '#fff', borderRadius: '8px', fontSize: '11px' }}
                />
                <Bar dataKey="approved" fill="#3B82F6" name="Approved Budget" radius={[4, 4, 0, 0]} />
                <Bar dataKey="spent" fill="#F97316" name="Actual Cost" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Share Donut Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-heading font-bold text-base text-slate-900">Cost Category Distribution</h3>
            <p className="text-xs text-slate-500">Proportion of spend across main buckets</p>
          </div>

          <div className="h-52 my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: any) => formatINR(val)} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 border-t border-slate-100 pt-3">
            {categoryData.map((cat) => (
              <div key={cat.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span className="text-slate-600">{cat.name}</span>
                </div>
                <span className="font-bold text-slate-900">{formatINR(cat.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Active Projects Table & Recent Updates */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Projects List */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
            <div>
              <h3 className="font-heading font-bold text-sm text-slate-900">Active Construction Projects</h3>
              <p className="text-xs text-slate-500">Click any project to enter its dedicated workspace</p>
            </div>
            <button
              onClick={() => onNavigateTab('projects')}
              className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1"
            >
              View All ({data.projects?.length}) <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {(data.projects || []).map((p: any) => (
              <div
                key={p.id}
                onClick={() => {
                  selectProject(p.id);
                  onNavigateTab('projects');
                }}
                className="p-4 hover:bg-slate-50/80 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
                      {p.project_code}
                    </span>
                    <h4 className="text-xs font-bold text-slate-900">{p.name}</h4>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Client: <strong className="text-slate-700">{p.client_name}</strong> • Stage: <strong className="text-brand-600">{p.current_stage}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-6 shrink-0">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Budget vs Spent</span>
                    <span className="text-xs font-bold text-slate-900">{formatINR(p.actual_expenditure)}</span>
                    <span className="text-[10px] text-slate-400 block">of {formatINR(p.approved_budget)}</span>
                  </div>

                  <div className="w-24 text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Progress</span>
                    <span className="text-xs font-bold text-brand-600">{p.progress_percent}%</span>
                    <div className="w-full bg-slate-100 h-1 rounded-full mt-1 overflow-hidden">
                      <div className="bg-brand-500 h-full" style={{ width: `${p.progress_percent}%` }} />
                    </div>
                  </div>

                  <span className="p-1 rounded-lg bg-slate-100 text-slate-500 hover:text-slate-900">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Site Logs Feed */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
            <div>
              <h3 className="font-heading font-bold text-sm text-slate-900">Recent Daily Site Logs</h3>
              <p className="text-[11px] text-slate-500">Live field reports from supervisors</p>
            </div>
            <button
              onClick={() => onNavigateTab('site_reports')}
              className="text-xs font-bold text-brand-600 hover:text-brand-700"
            >
              Open
            </button>
          </div>

          <div className="space-y-3">
            {(data.recent_updates || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No recent site reports recorded.</p>
            ) : (
              (data.recent_updates || []).map((rep: any) => (
                <div key={rep.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-900 truncate max-w-[160px]">{rep.project_name}</span>
                    <span className="text-[10px] font-semibold text-slate-400">{rep.date}</span>
                  </div>
                  <p className="text-slate-600 line-clamp-2 mt-0.5">{rep.work}</p>
                  <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-200/40 text-[10px]">
                    <span className="text-slate-500">👷 {rep.workers} Workers on site</span>
                    <span className={`px-1.5 py-0.2 rounded font-bold ${
                      rep.status === 'Approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {rep.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
