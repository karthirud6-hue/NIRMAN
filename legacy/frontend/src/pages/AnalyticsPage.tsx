import React from 'react';
import { BarChart3, TrendingUp, Layers, CheckCircle2, ArrowRight } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';
import { useProject } from '../context/ProjectContext';
import { formatINR } from '../api';

export const AnalyticsPage: React.FC = () => {
  const { projects, selectProject } = useProject();

  const data = projects.map((p) => ({
    name: p.project_code,
    approved: p.approved_budget,
    actual: p.actual_expenditure,
    remaining: p.remaining_budget,
    costPerSqFt: p.builtup_area_sqft > 0 ? Math.round(p.actual_expenditure / p.builtup_area_sqft) : 0,
    budgetPerSqFt: p.builtup_area_sqft > 0 ? Math.round(p.approved_budget / p.builtup_area_sqft) : 0,
  }));

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="font-heading font-extrabold text-2xl text-slate-900 flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-brand-600" />
          Cross-Project Civil & Cost Analytics
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Comparative cost per square foot, budget utilization, and progress benchmarks across Indian construction sites
        </p>
      </div>

      {/* Cross-Project Cost Benchmarks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="font-heading font-bold text-sm text-slate-900">Total Budget vs Actual Cost by Project</h3>
          <p className="text-xs text-slate-500">Comparison of capital allocation across residential builds</p>
          <div className="h-64 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
                <Tooltip formatter={(val: any) => formatINR(val)} />
                <Legend />
                <Bar dataKey="approved" fill="#3B82F6" name="Approved Budget" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actual" fill="#F97316" name="Actual Cost" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="font-heading font-bold text-sm text-slate-900">Construction Rate Benchmark (₹ per Sq.Ft)</h3>
          <p className="text-xs text-slate-500">Budgeted vs recorded actual construction rate per square foot of builtup area</p>
          <div className="h-64 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `₹${v}`} />
                <Tooltip formatter={(val: any) => `₹ ${val} / Sq.Ft`} />
                <Legend />
                <Bar dataKey="budgetPerSqFt" fill="#10B981" name="Target Rate (₹/Sq.Ft)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="costPerSqFt" fill="#6366F1" name="Actual Cost (₹/Sq.Ft)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Project Matrix Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50">
          <h3 className="font-heading font-bold text-sm text-slate-900">Project Performance Matrix</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Built-up Area</th>
                <th className="py-3 px-4 text-right">Approved Budget</th>
                <th className="py-3 px-4 text-right">Actual Cost</th>
                <th className="py-3 px-4 text-right">Variance</th>
                <th className="py-3 px-4 text-right">Cost / Sq.Ft</th>
                <th className="py-3 px-4 text-right">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.map((p) => {
                const costPerSqFt = p.builtup_area_sqft > 0 ? Math.round(p.actual_expenditure / p.builtup_area_sqft) : 0;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-brand-600">{p.project_code}</span>
                        <strong className="text-slate-900">{p.name}</strong>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{p.builtup_area_sqft} Sq.Ft</td>
                    <td className="py-3 px-4 text-right font-semibold">{formatINR(p.approved_budget)}</td>
                    <td className="py-3 px-4 text-right font-bold text-brand-600">{formatINR(p.actual_expenditure)}</td>
                    <td className={`py-3 px-4 text-right font-bold ${p.budget_variance <= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {formatINR(p.budget_variance)}
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-slate-800">₹{costPerSqFt} / Sq.Ft</td>
                    <td className="py-3 px-4 text-right font-bold text-blue-600">{p.progress_percent}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
