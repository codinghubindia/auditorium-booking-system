import React, { useState } from 'react';
import { Modal } from '../common/Modal.js';
import { adminApi } from '../../api/admin.api.js';

interface DepartmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const inputCls = 'w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#003087] focus:ring-2 focus:ring-[#003087]/10 transition-all';
const labelCls = 'block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5';
const subLabelCls = 'block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5';

export const DepartmentModal: React.FC<DepartmentModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [initialUsername, setInitialUsername] = useState('');
  const [initialEmail, setInitialEmail] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    setName('');
    setCode('');
    setInitialUsername('');
    setInitialEmail('');
    setInitialPassword('');
    setError(null);
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if ((initialUsername.trim() || initialPassword.trim()) && !initialEmail.trim()) {
      setError('Institutional email is required when auto-provisioning a department login account (used for 2FA OTP).');
      return;
    }

    setIsSubmitting(true);

    try {
      await adminApi.createDepartment({
        name,
        code: code.toUpperCase(),
        initialUsername: initialUsername.trim() || undefined,
        initialPassword: initialPassword || undefined,
        initialEmail: initialEmail.trim().toLowerCase() || undefined,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to register department');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Register Academic Department"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 font-sans">
        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
            {error}
          </div>
        )}

        <div>
          <label className={labelCls}>Department Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
            placeholder="e.g. Artificial Intelligence & Data Science"
          />
        </div>

        <div>
          <label className={labelCls}>Unique Code *</label>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className={`${inputCls} font-mono uppercase`}
            placeholder="e.g. AIDS"
          />
        </div>

        <div className="pt-3 border-t border-slate-100">
          <span className="text-xs font-bold text-[#003087] uppercase tracking-wider block mb-1 font-mono">
            Auto-Provision Department Login Account
          </span>
          <span className="text-[11px] text-slate-500 block mb-3">
            Optional — leave blank to skip account creation.
          </span>

          <div className="space-y-3">
            <div>
              <label className={subLabelCls}>Username</label>
              <input
                type="text"
                value={initialUsername}
                onChange={(e) => setInitialUsername(e.target.value)}
                className={`${inputCls} font-mono`}
                placeholder="e.g. aids_dept"
              />
            </div>

            <div>
              <label className={subLabelCls}>Institutional Email (2FA OTP)</label>
              <input
                type="email"
                required={Boolean(initialUsername.trim() || initialPassword.trim())}
                value={initialEmail}
                onChange={(e) => setInitialEmail(e.target.value)}
                className={inputCls}
                placeholder="e.g. aids.dept@gat.ac.in"
              />
            </div>

            <div>
              <label className={subLabelCls}>Initial Password</label>
              <input
                type="password"
                value={initialPassword}
                onChange={(e) => setInitialPassword(e.target.value)}
                className={inputCls}
                placeholder="Leave blank to skip account creation"
              />
            </div>
          </div>
        </div>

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
            {isSubmitting ? 'Registering...' : 'Register Department'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
