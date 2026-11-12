import React, { useState, useEffect } from 'react';
import { Settings, Users, ShieldCheck, Building, Plus, CheckCircle2, X } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { User, UserRole } from '../types';

export const UsersSettingsPage: React.FC = () => {
  const { role: currentRole, user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    full_name: '',
    phone: '',
    role: 'engineer' as UserRole,
  });

  const loadUsers = async () => {
    try {
      const data = await api.getUsers();
      setUsers(data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email.trim() || !formData.password.trim() || !formData.full_name.trim()) return;
    try {
      await api.createUser(formData);
      setIsModalOpen(false);
      setFormData({
        email: '',
        password: '',
        full_name: '',
        phone: '',
        role: 'engineer',
      });
      await loadUsers();
    } catch (err: any) {
      alert(err.message || 'Failed to create user (Only Owner can add users)');
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="font-heading font-extrabold text-2xl text-slate-900 flex items-center gap-2">
          <Settings className="w-6 h-6 text-brand-600" />
          Settings, Users & Role-Based Access Control
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Manage business credentials, team roles (Owner, Engineer, Supervisor, Accounts), and compliance profile
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Company Profile Details */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Building className="w-4 h-4 text-brand-600" />
            <h3 className="font-heading font-bold text-sm text-slate-900">Verified Business Entity</h3>
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <span className="text-slate-400 font-semibold block text-[10px]">COMPANY NAME</span>
              <strong className="text-slate-900 text-sm">Shree Ram Constructions & Infra</strong>
              <p className="text-slate-500 text-[11px]">Civil Engineers & Premium Building Contractors</p>
            </div>

            <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
              <div>
                <span className="text-slate-400 font-semibold block text-[10px]">GSTIN</span>
                <span className="font-mono font-bold text-slate-800">27AABCU9603R1ZM</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block text-[10px]">PAN</span>
                <span className="font-mono font-bold text-slate-800">AABCU9603R</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <span className="text-slate-400 font-semibold block text-[10px]">REGISTERED CIVIL HEAD OFFICE</span>
              <p className="text-slate-700 mt-0.5">Plot 42, Sector 18, Vashi, Navi Mumbai, Maharashtra 400703</p>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <span className="text-slate-400 font-semibold block text-[10px]">CONTACT DETAILS</span>
              <p className="text-slate-700">Phone: +91 98201 54321</p>
              <p className="text-slate-700">Email: projects@shreeramconstructions.in</p>
            </div>
          </div>
        </div>

        {/* User Management & Roles Table */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
              <div>
                <h3 className="font-heading font-bold text-sm text-slate-900">Authorized System Users</h3>
                <p className="text-xs text-slate-500">Role-based backend enforced permissions</p>
              </div>

              {currentRole === 'owner' && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition flex items-center gap-1 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" /> + Add User
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Full Name</th>
                    <th className="py-2.5 px-4">Email ID</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Phone</th>
                    <th className="py-2.5 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 font-bold text-slate-900">{u.full_name}</td>
                      <td className="py-2.5 px-4 text-slate-600">{u.email}</td>
                      <td className="py-2.5 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          u.role === 'owner'
                            ? 'bg-amber-100 text-amber-800'
                            : u.role === 'engineer'
                            ? 'bg-blue-100 text-blue-800'
                            : u.role === 'supervisor'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-purple-100 text-purple-800'
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500">{u.phone || '-'}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className="text-emerald-600 font-bold text-[10px]">Active</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500">
            🔒 Backend RBAC is strictly validated on each request. Changing local frontend state does not bypass API authorization.
          </div>
        </div>
      </div>

      {/* Add User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-navy-950 text-white flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-white">Add Authorized Staff User</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Er. Rahul Shinde"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Work Email ID *</label>
                <input
                  type="email"
                  required
                  placeholder="name@shreeramconstructions.in"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Password *</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Role Assignment</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="engineer">Engineer / PM</option>
                    <option value="supervisor">Site Supervisor</option>
                    <option value="accounts">Accounts Staff</option>
                    <option value="owner">Business Owner / CEO</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Phone Number</label>
                <input
                  type="text"
                  placeholder="+91 98200 XXXXX"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
