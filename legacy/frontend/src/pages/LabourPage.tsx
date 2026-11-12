import React, { useState, useEffect } from 'react';
import { Users2, Plus, Calendar, Clock, ReceiptIndianRupee, CheckCircle2, AlertCircle, X, ShieldCheck } from 'lucide-react';
import { api, formatINR, formatDate } from '../api';
import { useProject } from '../context/ProjectContext';
import { LabourWorker, LabourAttendance, LabourWagePayment } from '../types';

export const LabourPage: React.FC = () => {
  const { selectedProject } = useProject();
  const [activeTab, setActiveTab] = useState<'attendance' | 'wages' | 'workers'>('attendance');
  const [workers, setWorkers] = useState<LabourWorker[]>([]);
  const [attendance, setAttendance] = useState<LabourAttendance[]>([]);
  const [wages, setWages] = useState<LabourWagePayment[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  // Modal states
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [isWageModalOpen, setIsWageModalOpen] = useState(false);
  const [isWorkerModalOpen, setIsWorkerModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // New Attendance Form
  const [attForm, setAttForm] = useState({
    worker_id: 1,
    date: new Date().toISOString().split('T')[0],
    shift: 'General',
    status: 'Present',
    hours_worked: 8.0,
    overtime_hours: 0.0,
    work_description: 'RCC column shuttering and reinforcement tying',
    advance_taken: 0.0,
  });

  // New Wage Form
  const [wageForm, setWageForm] = useState({
    worker_id: 1,
    period_start: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    period_end: new Date().toISOString().split('T')[0],
    days_present: 12.0,
    regular_amount: 10200.0,
    overtime_amount: 600.0,
    allowances: 200.0,
    deductions: 0.0,
    advance_deducted: 500.0,
    net_paid: 10500.0,
    payment_mode: 'Cash',
    paid_at: new Date().toISOString().split('T')[0],
    notes: 'Bi-weekly wage settlement',
  });

  // New Worker Form
  const [workerForm, setWorkerForm] = useState({
    full_name: '',
    trade: 'Mason',
    wage_type: 'Daily',
    standard_rate: 850,
    overtime_rate: 120,
    phone: '',
    aadhaar_last4: '',
  });

  const loadData = async () => {
    try {
      const wList = await api.getWorkers();
      setWorkers(wList);
      if (wList.length > 0) {
        setAttForm(prev => ({ ...prev, worker_id: wList[0].id }));
        setWageForm(prev => ({ ...prev, worker_id: wList[0].id }));
      }

      if (selectedProject) {
        const [att, wgs] = await Promise.all([
          api.getAttendance(selectedProject.id, selectedDate),
          api.getWages(selectedProject.id),
        ]);
        setAttendance(att);
        setWages(wgs);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedProject, selectedDate]);

  // Handle Attendance Submit
  const handleRecordAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setErrorMessage(null);
    try {
      await api.recordAttendance({
        project_id: selectedProject.id,
        ...attForm,
        hours_worked: Number(attForm.hours_worked),
        overtime_hours: Number(attForm.overtime_hours),
        advance_taken: Number(attForm.advance_taken),
      });
      setIsAttendanceModalOpen(false);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Duplicate attendance entry detected');
    }
  };

  // Handle Wage Payment Submit
  const handleRecordWage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      const net =
        Number(wageForm.regular_amount) +
        Number(wageForm.overtime_amount) +
        Number(wageForm.allowances) -
        Number(wageForm.deductions) -
        Number(wageForm.advance_deducted);

      await api.recordWage({
        project_id: selectedProject.id,
        ...wageForm,
        days_present: Number(wageForm.days_present),
        regular_amount: Number(wageForm.regular_amount),
        overtime_amount: Number(wageForm.overtime_amount),
        allowances: Number(wageForm.allowances),
        deductions: Number(wageForm.deductions),
        advance_deducted: Number(wageForm.advance_deducted),
        net_paid: net,
      });
      setIsWageModalOpen(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to record wage payment');
    }
  };

  // Handle Create Worker
  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workerForm.full_name.trim()) return;
    try {
      await api.createWorker({
        ...workerForm,
        standard_rate: Number(workerForm.standard_rate),
        overtime_rate: Number(workerForm.overtime_rate),
      });
      setIsWorkerModalOpen(false);
      setWorkerForm({
        full_name: '',
        trade: 'Mason',
        wage_type: 'Daily',
        standard_rate: 850,
        overtime_rate: 120,
        phone: '',
        aadhaar_last4: '',
      });
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to add worker');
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
            <Users2 className="w-6 h-6 text-brand-600" />
            Labour Workforce & Attendance
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Site muster roll, overtime, advances, and biometric-grade duplicate check for <strong>{selectedProject.name}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setIsWorkerModalOpen(true)}
            className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
          >
            + Register Worker
          </button>
          <button
            onClick={() => {
              setErrorMessage(null);
              setIsAttendanceModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md transition flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Record Daily Attendance
          </button>
          <button
            onClick={() => setIsWageModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold shadow-md transition flex items-center gap-1.5"
          >
            <ReceiptIndianRupee className="w-4 h-4 text-brand-400" />
            Wage Settlement Slip
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        {[
          { id: 'attendance', label: '1. Daily Attendance Register' },
          { id: 'wages', label: '2. Wage Payment Receipts' },
          { id: 'workers', label: '3. Worker Master Roster' },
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

      {/* Attendance Tab */}
      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-bold text-slate-700">Filter by Attendance Date:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300"
              />
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {attendance.length} workers recorded for this date
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Worker</th>
                    <th className="py-3 px-4">Trade</th>
                    <th className="py-3 px-4">Shift</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Hours</th>
                    <th className="py-3 px-4 text-right">Overtime</th>
                    <th className="py-3 px-4 text-right">Advance Taken</th>
                    <th className="py-3 px-4">Work Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendance.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No attendance recorded for {formatDate(selectedDate)}. Click "Record Daily Attendance" above.
                      </td>
                    </tr>
                  ) : (
                    attendance.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-4 font-bold text-slate-900">{a.worker_name}</td>
                        <td className="py-2.5 px-4 text-slate-600">{a.worker_trade}</td>
                        <td className="py-2.5 px-4 font-medium">{a.shift}</td>
                        <td className="py-2.5 px-4">
                          <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            a.status === 'Present' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {a.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-semibold">{a.hours_worked} hrs</td>
                        <td className="py-2.5 px-4 text-right text-brand-600 font-semibold">{a.overtime_hours} hrs</td>
                        <td className="py-2.5 px-4 text-right text-red-600 font-semibold">{formatINR(a.advance_taken)}</td>
                        <td className="py-2.5 px-4 text-slate-500 truncate max-w-xs">{a.work_description || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Wages Tab */}
      {activeTab === 'wages' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
            <h3 className="font-heading font-bold text-sm text-slate-900">Wage Settlement Register</h3>
            <span className="text-xs text-slate-400">{wages.length} wage slips</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Receipt No</th>
                  <th className="py-3 px-4">Worker</th>
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4 text-right">Days Present</th>
                  <th className="py-3 px-4 text-right">Regular</th>
                  <th className="py-3 px-4 text-right">Overtime</th>
                  <th className="py-3 px-4 text-right">Advances Less</th>
                  <th className="py-3 px-4 text-right">Net Paid</th>
                  <th className="py-3 px-4 text-center">Mode</th>
                  <th className="py-3 px-4">Paid On</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {wages.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400">
                      No wage payouts recorded yet for this project.
                    </td>
                  </tr>
                ) : (
                  wages.map((w) => (
                    <tr key={w.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-mono font-bold text-brand-600">{w.receipt_number}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{w.worker_name} ({w.worker_code})</td>
                      <td className="py-2.5 px-4 text-slate-500">{formatDate(w.period_start)} - {formatDate(w.period_end)}</td>
                      <td className="py-2.5 px-4 text-right font-semibold">{w.days_present}</td>
                      <td className="py-2.5 px-4 text-right">{formatINR(w.regular_amount)}</td>
                      <td className="py-2.5 px-4 text-right text-brand-600">{formatINR(w.overtime_amount)}</td>
                      <td className="py-2.5 px-4 text-right text-red-600">-{formatINR(w.advance_deducted)}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-emerald-600 text-sm">{formatINR(w.net_paid)}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[10px]">
                          {w.payment_mode}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500">{formatDate(w.paid_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Workers Roster Tab */}
      {activeTab === 'workers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workers.map((w) => (
            <div key={w.id} className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
                  {w.worker_code}
                </span>
                <h4 className="font-heading font-bold text-sm text-slate-900 mt-1">{w.full_name}</h4>
                <p className="text-xs text-slate-500">Trade: <strong className="text-slate-700">{w.trade}</strong></p>
                <div className="mt-2 text-xs text-slate-600">
                  Rate: <strong>{formatINR(w.standard_rate)} / {w.wage_type}</strong> • OT: <strong>{formatINR(w.overtime_rate)}/hr</strong>
                </div>
              </div>
              <div className="text-right text-[11px] text-slate-400">
                Aadhaar: ****{w.aadhaar_last4 || 'N/A'}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Record Attendance Modal (with strict duplicate prevention) */}
      {isAttendanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Record Daily Attendance (Muster Roll)</h3>
              <button onClick={() => setIsAttendanceModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordAttendance} className="p-5 space-y-3 text-xs">
              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div>
                <label className="font-bold text-slate-700 block mb-1">Worker *</label>
                <select
                  value={attForm.worker_id}
                  onChange={(e) => setAttForm({ ...attForm, worker_id: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  {workers.map(w => (
                    <option key={w.id} value={w.id}>{w.full_name} ({w.trade} - {w.worker_code})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={attForm.date}
                    onChange={(e) => setAttForm({ ...attForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Shift</label>
                  <select
                    value={attForm.shift}
                    onChange={(e) => setAttForm({ ...attForm, shift: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="General">General (8 hrs)</option>
                    <option value="Morning">Morning Shift</option>
                    <option value="Night">Night Shift</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Status</label>
                  <select
                    value={attForm.status}
                    onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Present">Present</option>
                    <option value="Half Day">Half Day</option>
                    <option value="Absent">Absent</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Hours</label>
                  <input
                    type="number"
                    step="0.5"
                    value={attForm.hours_worked}
                    onChange={(e) => setAttForm({ ...attForm, hours_worked: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Overtime (Hrs)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={attForm.overtime_hours}
                    onChange={(e) => setAttForm({ ...attForm, overtime_hours: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Advance Taken Today (₹)</label>
                <input
                  type="number"
                  value={attForm.advance_taken}
                  onChange={(e) => setAttForm({ ...attForm, advance_taken: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Work Done</label>
                <input
                  type="text"
                  placeholder="e.g. Beam reinforcement binding grid 2-4"
                  value={attForm.work_description}
                  onChange={(e) => setAttForm({ ...attForm, work_description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAttendanceModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  Save Attendance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Wage Slip Modal */}
      {isWageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Generate Wage Settlement & Payment Receipt</h3>
              <button onClick={() => setIsWageModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordWage} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Worker *</label>
                <select
                  value={wageForm.worker_id}
                  onChange={(e) => setWageForm({ ...wageForm, worker_id: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  {workers.map(w => (
                    <option key={w.id} value={w.id}>{w.full_name} ({w.trade})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Period Start</label>
                  <input
                    type="date"
                    value={wageForm.period_start}
                    onChange={(e) => setWageForm({ ...wageForm, period_start: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Period End</label>
                  <input
                    type="date"
                    value={wageForm.period_end}
                    onChange={(e) => setWageForm({ ...wageForm, period_end: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Days Present</label>
                  <input
                    type="number"
                    step="0.5"
                    value={wageForm.days_present}
                    onChange={(e) => setWageForm({ ...wageForm, days_present: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Regular Pay (₹)</label>
                  <input
                    type="number"
                    value={wageForm.regular_amount}
                    onChange={(e) => setWageForm({ ...wageForm, regular_amount: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Overtime Pay (₹)</label>
                  <input
                    type="number"
                    value={wageForm.overtime_amount}
                    onChange={(e) => setWageForm({ ...wageForm, overtime_amount: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Advances to Deduct (₹)</label>
                  <input
                    type="number"
                    value={wageForm.advance_deducted}
                    onChange={(e) => setWageForm({ ...wageForm, advance_deducted: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-red-600 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Payment Mode</label>
                  <select
                    value={wageForm.payment_mode}
                    onChange={(e) => setWageForm({ ...wageForm, payment_mode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Cash">Cash in Hand</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT)</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs flex justify-between items-center">
                <span className="font-bold text-emerald-900">Net Wages Payable:</span>
                <span className="font-heading font-extrabold text-base text-emerald-700">
                  {formatINR(
                    Number(wageForm.regular_amount) +
                    Number(wageForm.overtime_amount) +
                    Number(wageForm.allowances) -
                    Number(wageForm.deductions) -
                    Number(wageForm.advance_deducted)
                  )}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsWageModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-navy-950 hover:bg-navy-900 text-white font-bold"
                >
                  Issue Wage Slip & Payout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register Worker Modal */}
      {isWorkerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Register Worker in Master Roster</h3>
              <button onClick={() => setIsWorkerModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateWorker} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Pappu Mistri"
                  value={workerForm.full_name}
                  onChange={(e) => setWorkerForm({ ...workerForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Trade / Skill</label>
                  <select
                    value={workerForm.trade}
                    onChange={(e) => setWorkerForm({ ...workerForm, trade: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Mason">Mason (Mistri)</option>
                    <option value="Helper">Helper (Beldar)</option>
                    <option value="Carpenter">Shuttering Carpenter</option>
                    <option value="Bar Bender">Bar Bender / Steel Fixer</option>
                    <option value="Electrician">Electrician</option>
                    <option value="Plumber">Plumber</option>
                    <option value="Painter">Painter</option>
                    <option value="Tile Mason">Tile Mason</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Standard Daily Rate (₹)</label>
                  <input
                    type="number"
                    value={workerForm.standard_rate}
                    onChange={(e) => setWorkerForm({ ...workerForm, standard_rate: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Overtime Rate (₹/hr)</label>
                  <input
                    type="number"
                    value={workerForm.overtime_rate}
                    onChange={(e) => setWorkerForm({ ...workerForm, overtime_rate: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Aadhaar (Last 4 Digits)</label>
                  <input
                    type="text"
                    maxLength={4}
                    placeholder="e.g. 5521"
                    value={workerForm.aadhaar_last4}
                    onChange={(e) => setWorkerForm({ ...workerForm, aadhaar_last4: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsWorkerModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  Save Worker
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
