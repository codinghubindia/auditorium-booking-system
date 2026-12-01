import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal.js';
import { adminApi } from '../../api/admin.api.js';
import { User, Department } from '../../types/index.js';

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  userToEdit?: User | null;
  departments: Department[];
}

const inputCls = 'w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#003087] focus:ring-2 focus:ring-[#003087]/10 transition-all';
const labelCls = 'block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5';

export const UserModal: React.FC<UserModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  userToEdit,
  departments,
}) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'DEPARTMENT_USER' | 'SUPER_ADMIN'>('DEPARTMENT_USER');
  const [departmentId, setDepartmentId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userToEdit) {
      setUsername(userToEdit.username);
      setEmail(userToEdit.email || '');
      setPassword('');
      setRole(userToEdit.role);
      setDepartmentId(userToEdit.department?.id || '');
      setIsActive(userToEdit.isActive !== false);
    } else {
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('DEPARTMENT_USER');
      setDepartmentId(departments[0]?.id || '');
      setIsActive(true);
    }
    setError(null);
  }, [userToEdit, isOpen, departments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError('Institutional email is required for Two-Factor Authentication (OTP)');
      return;
    }

    setIsSubmitting(true);

    try {
      if (userToEdit) {
        await adminApi.updateUser(userToEdit.id, {
          username: username.toLowerCase().trim(),
          email: normalizedEmail,
          role,
          departmentId: role === 'SUPER_ADMIN' ? null : departmentId || null,
          isActive,
        });
      } else {
        if (!password || password.length < 8) {
          setError('Password must be at least 8 characters long');
          setIsSubmitting(false);
          return;
        }
        await adminApi.createUser({
          username: username.toLowerCase().trim(),
          email: normalizedEmail,
          password,
          role,
          departmentId: role === 'SUPER_ADMIN' ? null : departmentId || null,
        });
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save user account');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={userToEdit ? `Edit Staff Account: @${userToEdit.username}` : 'Register Institutional User'}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 font-sans">
        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-2xl font-medium">
            {error}
          </div>
        )}

        {/* Username */}
        <div>
          <label className={labelCls}>Institutional Username *</label>
          <input
            type="text"
            required
            minLength={3}
            maxLength={50}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={`${inputCls} font-mono`}
            placeholder="e.g. ise_dept or admin_officer"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Alphanumeric username used by faculty/staff to authenticate into GAT VenueDesk.
          </p>
        </div>

        {/* Institutional Email (Required for 2FA OTP) */}
        <div>
          <label className={labelCls}>Institutional Email (2FA OTP) *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
            placeholder="e.g. ise.hod@gat.ac.in"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Required for Two-Factor Authentication. Login OTP verification codes will be delivered to this email.
          </p>
        </div>

        {/* Password (create only) */}
        {!userToEdit && (
          <div>
            <label className={labelCls}>Initial Password * (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
              placeholder="Enter secure initial password"
            />
          </div>
        )}

        {/* Role */}
        <div>
          <label className={labelCls}>Authorization Role *</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRole('DEPARTMENT_USER')}
              className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                role === 'DEPARTMENT_USER'
                  ? 'border-[#003087] bg-blue-50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-[#003087]/40'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-800">Department Delegate</span>
                <span className={`w-2 h-2 rounded-full ${role === 'DEPARTMENT_USER' ? 'bg-[#003087]' : 'bg-slate-300'}`} />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Standard faculty account to book auditoriums for branch events.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setRole('SUPER_ADMIN')}
              className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                role === 'SUPER_ADMIN'
                  ? 'border-[#003087] bg-blue-50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-[#003087]/40'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-800">Central Admin</span>
                <span className={`w-2 h-2 rounded-full ${role === 'SUPER_ADMIN' ? 'bg-[#003087]' : 'bg-slate-300'}`} />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Full governance, venue management, and immutable audit log oversight.
              </p>
            </button>
          </div>
        </div>

        {/* Department selector */}
        {role === 'DEPARTMENT_USER' && (
          <div>
            <label className={labelCls}>Assigned Academic Department *</label>
            <select
              value={departmentId}
              required
              onChange={(e) => setDepartmentId(e.target.value)}
              style={{ colorScheme: 'light' }}
              className={inputCls}
            >
              <option value="">Select a department...</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">
              Bookings created by this user will be officially attributed to this department.
            </p>
          </div>
        )}

        {/* Active toggle (edit only) */}
        {userToEdit && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setIsActive(!isActive)}
              className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-center justify-between transition-all ${
                isActive
                  ? 'border-emerald-300 bg-emerald-50'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div>
                <span className="text-xs font-bold text-slate-800 block">
                  {isActive ? 'Account Active & Authorized' : 'Account Suspended'}
                </span>
                <span className="text-[11px] text-slate-500">
                  {isActive
                    ? 'User can authenticate and book campus venues.'
                    : 'Access is temporarily revoked. Authentication will be rejected.'}
                </span>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  isActive
                    ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
              >
                {isActive ? 'Active' : 'Inactive'}
              </span>
            </button>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors border border-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-[#003087] hover:bg-[#002570] border-b-2 border-[#D4A017]/50 disabled:opacity-50 transition-all shadow-md active:scale-95"
          >
            {isSubmitting ? 'Saving...' : userToEdit ? 'Save Changes' : 'Create User'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
