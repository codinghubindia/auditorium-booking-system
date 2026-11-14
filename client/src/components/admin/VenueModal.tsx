import React, { useState } from 'react';
import { Modal } from '../common/Modal.js';
import { venuesApi } from '../../api/venues.api.js';
import { Venue } from '../../types/index.js';

interface VenueModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  venueToEdit?: Venue | null;
}

const inputCls = 'w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#003087] focus:ring-2 focus:ring-[#003087]/10 transition-all';
const labelCls = 'block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5';

export const VenueModal: React.FC<VenueModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  venueToEdit,
}) => {
  const [name, setName] = useState(venueToEdit?.name || '');
  const [code, setCode] = useState(venueToEdit?.code || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (venueToEdit) {
      setName(venueToEdit.name);
      setCode(venueToEdit.code);
    } else {
      setName('');
      setCode('');
    }
    setError(null);
  }, [venueToEdit, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (venueToEdit) {
        await venuesApi.updateVenue(venueToEdit.id, { name });
      } else {
        await venuesApi.createVenue({ name, code: code.toUpperCase() });
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save venue');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={venueToEdit ? 'Edit Venue Details' : 'Register New Campus Venue'}
    >
      <form onSubmit={handleSubmit} className="space-y-4 font-sans">
        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
            {error}
          </div>
        )}

        <div>
          <label className={labelCls}>Venue Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
            placeholder="e.g. Silver Jubilee Hall"
          />
        </div>

        <div>
          <label className={labelCls}>Unique Venue Code *</label>
          <input
            type="text"
            required
            disabled={Boolean(venueToEdit)}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className={`${inputCls} font-mono uppercase disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed`}
            placeholder="e.g. SJB3"
          />
          {venueToEdit && (
            <span className="text-[11px] text-slate-500 mt-1 block">
              Venue code cannot be modified once created to preserve booking index constraints.
            </span>
          )}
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
            {isSubmitting ? 'Saving...' : 'Save Venue'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
