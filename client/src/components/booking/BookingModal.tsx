import React, { useState, useEffect } from 'react';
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

type OperationalSlot = 'SLOT_1' | 'SLOT_2' | 'SLOT_3';

const SLOT_OPTIONS: { id: OperationalSlot; label: string; time: string }[] = [
  { id: 'SLOT_1', label: 'Slot 1', time: '09:00 AM - 11:00 AM' },
  { id: 'SLOT_2', label: 'Slot 2', time: '11:00 AM - 01:00 PM' },
  { id: 'SLOT_3', label: 'Slot 3', time: '01:00 PM - 05:00 PM' },
];

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  venue,
  slotId,
  slotLabel: _initialSlotLabel,
  bookingDate,
  onSuccess,
  onConflictRefresh,
}) => {
  const { user, isOffline } = useAuth();

  const [selectedSlotIds, setSelectedSlotIds] = useState<OperationalSlot[]>(
    slotId && slotId !== 'ALL_DAY' ? [slotId] : ['SLOT_1']
  );
  const [branch, setBranch] = useState(user?.department?.code || '');
  const [bookedBy, setBookedBy] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [purposeTitle, setPurposeTitle] = useState('');
  const [purposeDescription, setPurposeDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);

  useEffect(() => {
    if (slotId && slotId !== 'ALL_DAY') {
      setSelectedSlotIds([slotId]);
    } else if (slotId === 'ALL_DAY') {
      setSelectedSlotIds(['SLOT_1', 'SLOT_2', 'SLOT_3']);
    }
  }, [slotId, isOpen]);

  if (!venue || !slotId) return null;

  const isSlotAvailable = (sId: OperationalSlot) => venue.availability[sId] === 'AVAILABLE';
  const availableSlots = SLOT_OPTIONS.filter((s) => isSlotAvailable(s.id));
  const allAvailableSelected =
    availableSlots.length > 0 && availableSlots.every((s) => selectedSlotIds.includes(s.id));

  const handleToggleSlot = (sId: OperationalSlot) => {
    if (!isSlotAvailable(sId)) return;
    setSelectedSlotIds((prev) => {
      if (prev.includes(sId)) {
        if (prev.length === 1) return prev; // Keep at least one slot selected
        return prev.filter((id) => id !== sId);
      } else {
        const order: OperationalSlot[] = ['SLOT_1', 'SLOT_2', 'SLOT_3'];
        return [...prev, sId].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      }
    });
  };

  const handleSelectAllAvailable = () => {
    if (availableSlots.length === 0) return;
    if (allAvailableSelected) {
      setSelectedSlotIds(
        slotId && slotId !== 'ALL_DAY' && isSlotAvailable(slotId)
          ? [slotId]
          : [availableSlots[0].id]
      );
    } else {
      setSelectedSlotIds(availableSlots.map((s) => s.id));
    }
  };

  const timeWindowDisplay =
    selectedSlotIds.length === 3
      ? 'Full Day  •  09:00 AM - 05:00 PM (All 3 Slots)'
      : selectedSlotIds
          .map((id) => {
            const opt = SLOT_OPTIONS.find((s) => s.id === id);
            return `${opt?.label || id} (${opt?.time || ''})`;
          })
          .join(' + ');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOffline) {
      setErrorMessage('Network disconnected. Live internet connection required to confirm reservations.');
      return;
    }

    if (!contactEmail.trim() || !contactEmail.includes('@')) {
      setErrorMessage('Valid official email address is required for reservation confirmation and calendar invites.');
      return;
    }

    if (selectedSlotIds.length === 0) {
      setErrorMessage('Please select at least one time slot to reserve.');
      return;
    }

    setErrorMessage(null);
    setIsConflict(false);
    setIsSubmitting(true);

    try {
      const isAllDay = selectedSlotIds.length === 3;
      const created = await bookingsApi.createBooking({
        venueId: venue.id,
        bookingDate,
        slotId: isAllDay ? 'ALL_DAY' : selectedSlotIds[0],
        slotIds: selectedSlotIds,
        branch,
        bookedBy,
        contactPhone,
        contactEmail: contactEmail.trim(),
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
          'Slot Conflict: One or more requested slots were just reserved by another department. Please choose an alternative slot or venue.'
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
            { label: 'Time Window', value: timeWindowDisplay, mono: true, gold: true },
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

        {/* ── Multi-Slot Selection Selector ── */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-700 uppercase tracking-widest font-mono">
                Reserve Multiple Slots
              </span>
              <span className="text-[10px] font-mono text-[#003087] font-bold bg-blue-100/70 px-2 py-0.5 rounded-full">
                {selectedSlotIds.length} slot{selectedSlotIds.length > 1 ? 's' : ''} selected
              </span>
            </div>
            {availableSlots.length > 1 && (
              <button
                type="button"
                onClick={handleSelectAllAvailable}
                className="text-[11px] font-bold text-[#003087] hover:text-[#002570] underline decoration-dotted transition-colors"
              >
                {allAvailableSelected ? 'Reset to Single Slot' : 'Select All Available (Full Day)'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {SLOT_OPTIONS.map((s) => {
              const isAvailable = isSlotAvailable(s.id);
              const isSelected = selectedSlotIds.includes(s.id);
              const bookingInfo = venue.slotBookings?.[s.id];

              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => handleToggleSlot(s.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-[#003087] text-white border-[#003087] shadow-sm'
                      : isAvailable
                      ? 'bg-white border-emerald-300 text-slate-800 hover:bg-emerald-50 hover:border-emerald-400'
                      : 'bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-xs font-black font-mono ${isSelected ? 'text-white' : 'text-[#003087]'}`}>
                      {s.label}
                    </span>
                    <span
                      className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold ${
                        isSelected
                          ? 'bg-[#D4A017] text-slate-900'
                          : isAvailable
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {isSelected ? '✓ Selected' : isAvailable ? 'Available' : 'Booked'}
                    </span>
                  </div>
                  <div className={`text-[10px] leading-tight font-mono ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                    {s.time}
                  </div>
                  {bookingInfo && (
                    <div className="text-[9px] text-rose-600 mt-1 truncate">
                      {bookingInfo.deptCode}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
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
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2 font-mono">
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
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2 font-mono">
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
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2 font-mono">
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
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2 font-mono">
              Official Email <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#003087] focus:ring-1 focus:ring-[#003087]/20 transition-all placeholder-slate-400"
              placeholder="e.g. coordinator@gat.ac.in"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2 font-mono">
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
          <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2 font-mono">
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
            disabled={isSubmitting || isConflict || isOffline || selectedSlotIds.length === 0}
            className="px-6 py-2.5 rounded-xl text-sm font-bold uppercase tracking-wider text-white bg-[#003087] hover:bg-[#002570] border-b-2 border-[#D4A017]/50 disabled:opacity-50 shadow-md active:scale-[0.99] transition-all"
          >
            {isSubmitting
              ? 'Confirming...'
              : selectedSlotIds.length > 1
              ? `Confirm & Reserve ${selectedSlotIds.length} Slots`
              : 'Confirm & Reserve Slot'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
