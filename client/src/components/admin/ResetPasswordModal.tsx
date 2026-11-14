import React, { useState } from 'react';
import { Modal } from '../common/Modal.js';
import { adminApi } from '../../api/admin.api.js';
import { User } from '../../types/index.js';

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  isOpen,
  onClose,
  user,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  React.useEffect(() => {
    setNewPassword('');
    setMessage(null);
  }, [isOpen, user]);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setIsSubmitting(true);

    try {
      await adminApi.resetUserPassword(user.id, newPassword);
      setMessage({ text: `Password successfully updated for '${user.username}'.`, error: false });
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setMessage({ text: err.message || 'Failed to reset password', error: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reset Password: ${user.username}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4 font-sans">
        {message && (
          <div
            className={`p-3.5 rounded-xl text-xs font-semibold ${
              message.error
                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="bg-blue-50 p-3.5 rounded-xl border border-blue-200 text-xs flex justify-between items-center">
          <span className="text-slate-500 font-medium">Assigned Department</span>
          <span className="font-bold text-[#003087] font-mono">{user.department?.name || 'Central Administration'}</span>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            New Temporary Password (min 8 chars) *
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#003087] focus:ring-2 focus:ring-[#003087]/10 transition-all"
            placeholder="Enter temporary password"
          />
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
            {isSubmitting ? 'Updating...' : 'Force Password Reset'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
