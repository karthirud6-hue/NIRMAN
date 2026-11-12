import React, { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  Plus,
  ShieldCheck,
  AlertTriangle,
  Building,
  Calendar,
  ExternalLink,
  CheckCircle2,
  X,
  FileCheck2
} from 'lucide-react';
import { api, formatDate } from '../api';
import { useProject } from '../context/ProjectContext';
import { DocumentRecord, LegalApprovalRegister } from '../types';

export const DocumentsPage: React.FC = () => {
  const { selectedProject } = useProject();
  const [activeTab, setActiveTab] = useState<'documents' | 'approvals'>('documents');
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [approvals, setApprovals] = useState<LegalApprovalRegister[]>([]);
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);

  const [approvalForm, setApprovalForm] = useState({
    approval_name: 'Fire Department No Objection Certificate (Fire NOC)',
    issuing_authority: 'Navi Mumbai Fire Brigade Services',
    application_ref_no: 'NMFB/NOC/2026/8812',
    submission_date: new Date().toISOString().split('T')[0],
    approval_date: '',
    expiry_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    status: 'In Review',
    remarks: 'Fire hydrant and evacuation plan submitted for scrutiny.',
  });

  const loadData = async () => {
    if (!selectedProject) return;
    try {
      const [docs, apps] = await Promise.all([
        api.getDocuments(selectedProject.id),
        api.getApprovals(selectedProject.id),
      ]);
      setDocuments(docs);
      setApprovals(apps);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedProject]);

  const handleRecordApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      await api.recordApproval({
        project_id: selectedProject.id,
        ...approvalForm,
        approval_date: approvalForm.approval_date || null,
        expiry_date: approvalForm.expiry_date || null,
      });
      setIsApprovalModalOpen(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to record approval');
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
            <FileText className="w-6 h-6 text-brand-600" />
            Official Document Centre & Statutory Approvals
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Printable Indian construction documents, verified business records, and municipal permit registers for <strong>{selectedProject.name}</strong>
          </p>
        </div>

        <button
          onClick={() => setIsApprovalModalOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-md transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>+ Track Government Permit / NOC</span>
        </button>
      </div>

      {/* Critical Legal Disclaimer Banner */}
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-3 shadow-sm">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <strong className="block font-bold">Statutory & Legal Document Integrity:</strong>
          <p className="text-amber-800 text-[11px]">
            Generated client/contractor agreements are professional drafts requiring qualified legal counsel review before signature. Government permits, building sanctions, and statutory certificates must be issued by the relevant jurisdiction (e.g. Municipal Corporation, RERA, Town Planning Authority). NIRMAN tracks verifiable reference numbers without fabricating official seals.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        {[
          { id: 'documents', label: '1. Official Business Documents & PDF Downloads' },
          { id: 'approvals', label: '2. Government Approvals & Permission Tracking' },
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

      {/* Documents Tab */}
      {activeTab === 'documents' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {documents.length === 0 ? (
            <div className="col-span-full p-8 text-center bg-white rounded-2xl border border-dashed border-slate-300">
              <FileCheck2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-500 font-semibold">No formal documents archived yet for this project.</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Quotations and formal paperwork generated across modules will appear here.</p>
            </div>
          ) : (
            documents.map((doc) => (
              <div
                key={doc.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between hover:border-slate-300 transition"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200 font-mono">
                      {doc.doc_number}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {doc.status}
                    </span>
                  </div>

                  <h3 className="font-heading font-bold text-base text-slate-900 mt-2.5">
                    {doc.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Type: <strong className="text-slate-700">{doc.doc_type}</strong> • Ver: <strong>v{doc.version}</strong>
                  </p>

                  <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-100 text-[11px] text-slate-600 space-y-1">
                    <div className="flex justify-between">
                      <span>Date Generated:</span>
                      <strong className="text-slate-800">{formatDate(doc.created_at)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Signatory:</span>
                      <strong className="text-slate-800">Civil Project Manager</strong>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400">PDF / A4 Print Ready</span>
                  <a
                    href={api.getPdfUrl(doc.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold transition shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5 text-brand-400" />
                    <span>Download PDF</span>
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Approvals Register Tab */}
      {activeTab === 'approvals' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex justify-between items-center">
            <div>
              <h3 className="font-heading font-bold text-sm text-slate-900">Municipal & Environmental Approvals Register</h3>
              <p className="text-xs text-slate-500">Government sanctions, Commencement Certificates (CC), and Fire NOCs</p>
            </div>
            <span className="text-xs text-slate-400">{approvals.length} permits tracked</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Permission / Approval Name</th>
                  <th className="py-3 px-4">Issuing Authority</th>
                  <th className="py-3 px-4">Application Ref No</th>
                  <th className="py-3 px-4">Submission Date</th>
                  <th className="py-3 px-4">Approval Date</th>
                  <th className="py-3 px-4">Expiry Date</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {approvals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No statutory permissions registered yet. Click "+ Track Government Permit / NOC" above.
                    </td>
                  </tr>
                ) : (
                  approvals.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-bold text-slate-900">{app.approval_name}</td>
                      <td className="py-2.5 px-4 text-slate-700 font-medium">{app.issuing_authority}</td>
                      <td className="py-2.5 px-4 font-mono text-brand-600 font-semibold">{app.application_ref_no}</td>
                      <td className="py-2.5 px-4 text-slate-500">{formatDate(app.submission_date)}</td>
                      <td className="py-2.5 px-4 text-emerald-700 font-medium">{formatDate(app.approval_date)}</td>
                      <td className="py-2.5 px-4 text-slate-500">{formatDate(app.expiry_date)}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          app.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : app.status === 'In Review'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                          {app.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 truncate max-w-xs">{app.remarks || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Track Permit Modal */}
      {isApprovalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Track Government Approval / Permission</h3>
              <button onClick={() => setIsApprovalModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordApproval} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Approval / Certificate Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Commencement Certificate (CC) / Tree Authority NOC"
                  value={approvalForm.approval_name}
                  onChange={(e) => setApprovalForm({ ...approvalForm, approval_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Issuing Authority / Jurisdiction *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Navi Mumbai Municipal Corporation (NMMC) / CIDCO"
                  value={approvalForm.issuing_authority}
                  onChange={(e) => setApprovalForm({ ...approvalForm, issuing_authority: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Application / Reference No *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. NMMC/BP/2026/112"
                    value={approvalForm.application_ref_no}
                    onChange={(e) => setApprovalForm({ ...approvalForm, application_ref_no: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Status</label>
                  <select
                    value={approvalForm.status}
                    onChange={(e) => setApprovalForm({ ...approvalForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Submitted">Submitted</option>
                    <option value="In Review">In Review</option>
                    <option value="Approved">Approved</option>
                    <option value="Conditional">Conditional Approval</option>
                    <option value="Expired">Expired</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Submission Date</label>
                  <input
                    type="date"
                    required
                    value={approvalForm.submission_date}
                    onChange={(e) => setApprovalForm({ ...approvalForm, submission_date: e.target.value })}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Approval Date</label>
                  <input
                    type="date"
                    value={approvalForm.approval_date}
                    onChange={(e) => setApprovalForm({ ...approvalForm, approval_date: e.target.value })}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={approvalForm.expiry_date}
                    onChange={(e) => setApprovalForm({ ...approvalForm, expiry_date: e.target.value })}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Remarks & Sanction Conditions</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Subject to rainwater harvesting and solar water heater installation."
                  value={approvalForm.remarks}
                  onChange={(e) => setApprovalForm({ ...approvalForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsApprovalModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  Register Approval Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
