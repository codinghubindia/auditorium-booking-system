import React, { useState } from 'react';
import { Modal } from '../common/Modal.js';
import { SlotId, VenueAvailability, Booking } from '../../types/index.js';
import { useAuth } from '../../context/AuthContext.js';
import { bookingsApi } from '../../api/bookings.api.js';
import { formatDateIST } from '../../lib/utils.js';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  venue: VenueAvailability | null;
  slotId: SlotId | null;
  slotLabel: string;
  bookingDate: string;
  onSuccess: (booking: Booking) => void;
  onConflictRefresh: () => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  venue,
  slotId,
  slotLabel,
  bookingDate,
  onSuccess,
  onConflictRefresh,
}) => {
  const { user, isOffline } = useAuth();

  const [branch, setBranch] = useState(user?.department?.code || '');
  const [bookedBy, setBookedBy] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [purposeTitle, setPurposeTitle] = useState('');
  const [purposeDescription, setPurposeDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);

  if (!venue || !slotId) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOffline) {
      setErrorMessage('Network disconnected. Live internet connection required to confirm reservations.');
      return;
    }

    setErrorMessage(null);
    setIsConflict(false);
    setIsSubmitting(true);

    try {
      const created = await bookingsApi.createBooking({
        venueId: venue.id,
        bookingDate,
        slotId,
        branch,
        bookedBy,
        contactPhone,
        contactEmail: contactEmail.trim() || undefined,
        purpose: {
          title: purposeTitle,
          description: purposeDescription,
        },
      });
      onSuccess(created);
    } catch (err: any) {
      if (err.code === 'SLOT_ALREADY_BOOKED' || err.status === 409) {
        setIsConflict(true);
        setErrorMessage(
          'Slot Conflict: This time slot was just reserved by another department. Please choose an alternative slot or venue.'
        );
        onConflictRefresh();
      } else {
        setErrorMessage(err.message || 'Failed to confirm reservation. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Reserve Venue Slot" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-5 font-sans">

        {/* ── Reservation Summary Card ── */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-2.5">
          <div className="text-[10px] font-black text-[#003087] uppercase tracking-widest mb-1 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#003087]" />
            Reservation Target
          </div>
          {[
            { label: 'Selected Venue', value: `${venue.name} (${venue.code})`, mono: false },
            { label: 'Reservation Date', value: `${formatDateIST(bookingDate)}  —  ${bookingDate}`, mono: false },
            { label: 'Time Window', value: `${slotId}  •  ${slotLabel}`, mono: true, gold: true },
            { label: 'Host Department', value: `${user?.department?.name || 'Department'} (${user?.department?.code})`, mono: false },
          ].map((row) => (
            <div key={row.label} className="flex justify-between items-baseline text-sm">
              <span className="text-slate-500 font-medium shrink-0">{row.label}:</span>
              <span className={`font-bold ml-4 text-right ${row.gold ? 'text-[#D4A017] font-mono' : 'text-[#003087]'} ${row.mono ? 'font-mono' : ''}`}>
                {row.value}
              </span>
            </div>
          ))}
        </div>

        {/* ── Error / Conflict Alert ── */}
        {errorMessage && (
          <div className={`p-3.5 rounded-xl text-sm font-semibold border ${
            isConflict
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}>
            {errorMessage}
          </div>
        )}

        {/* ── Form Fields ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2">
              Branch / Program <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#003087] focus:ring-1 focus:ring-[#003087]/20 font-mono transition-all placeholder-slate-400"
              placeholder="e.g. ISE, CSE, AIML"
            />
          </div>

          <div>
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2">
              Faculty In-Charge <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={bookedBy}
              onChange={(e) => setBookedBy(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#003087] focus:ring-1 focus:ring-[#003087]/20 transition-all placeholder-slate-400"
              placeholder="e.g. Dr. Ramesh Kumar"
            />
          </div>

          <div>
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2">
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              required
              pattern="[0-9]{10,15}"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#003087] focus:ring-1 focus:ring-[#003087]/20 font-mono transition-all placeholder-slate-400"
              placeholder="e.g. 9876543210 (10 digits)"
            />
          </div>

          <div>
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2">
              Official Email <span className="text-slate-400 font-normal lowercase">(optional)</span>
            </label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#003087] focus:ring-1 focus:ring-[#003087]/20 transition-all placeholder-slate-400"
              placeholder="e.g. coordinator@gat.ac.in"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2">
            Event Title <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            minLength={3}
            maxLength={150}
            value={purposeTitle}
            onChange={(e) => setPurposeTitle(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#003087] focus:ring-1 focus:ring-[#003087]/20 transition-all placeholder-slate-400"
            placeholder="e.g. Technical Symposium on Embedded AI"
          />
        </div>

        <div>
          <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2">
            Event Overview &amp; Requirements <span className="text-rose-500">*</span>
          </label>
          <textarea
            required
            rows={3}
            minLength={5}
            maxLength={1000}
            value={purposeDescription}
            onChange={(e) => setPurposeDescription(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#003087] focus:ring-1 focus:ring-[#003087]/20 transition-all resize-none placeholder-slate-400"
            placeholder="Scope, expected attendees, chief guest info, A/V requirements..."
          />
        </div>

        {/* ── Action Buttons ── */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-all"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || isConflict || isOffline}
            className="px-6 py-2.5 rounded-xl text-sm font-bold uppercase tracking-wider text-white bg-[#003087] hover:bg-[#002570] border-b-2 border-[#D4A017]/50 disabled:opacity-50 shadow-md active:scale-[0.99] transition-all"
          >
            {isSubmitting ? 'Confirming...' : 'Confirm & Reserve Slot'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
