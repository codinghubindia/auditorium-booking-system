import React, { useState, useEffect } from 'react';
import { AvailabilityGrid } from '../../components/booking/AvailabilityGrid.js';
import { BookingModal } from '../../components/booking/BookingModal.js';
import { availabilityApi } from '../../api/availability.api.js';
import { AvailabilityData, SlotId, VenueAvailability, Booking } from '../../types/index.js';
import { getTodayIST } from '../../lib/utils.js';

export const AvailabilityPage: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIST());
  const [availabilityData, setAvailabilityData] = useState<AvailabilityData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Booking Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedVenue, setSelectedVenue] = useState<VenueAvailability | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<SlotId | null>(null);

  // Booking Success Banner
  const [successMsg, setSuccessMsg] = useState<{ ref: string; venue: string } | null>(null);

  const fetchAvailability = async (date: string) => {
    setIsLoading(true);
    try {
      const data = await availabilityApi.getAvailability(date);
      setAvailabilityData(data);
    } catch (err) {
      console.error('Failed to load availability:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAvailability(selectedDate);
  }, [selectedDate]);

  const handleSelectSlot = (venue: VenueAvailability, slotId: SlotId) => {
    setSelectedVenue(venue);
    setSelectedSlotId(slotId);
    setModalOpen(true);
  };

  const handleBookingSuccess = (booking: Booking) => {
    setModalOpen(false);
    setSuccessMsg({
      ref: booking.bookingReference,
      venue: booking.venue?.name || 'Selected Hall',
    });
    fetchAvailability(selectedDate);
  };

  const getSlotLabel = (slotId: SlotId | null): string => {
    if (!slotId || !availabilityData) return '';
    return availabilityData.slotsConfig.find((s) => s.id === slotId)?.label || slotId;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 font-sans">

      {/* ── Success Banner ──────────────────────────────────────── */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between shadow-sm anim-scale-in">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <div className="text-sm">
              <span className="font-bold text-emerald-900">Booking Confirmed: </span>
              <span className="font-mono font-bold text-[#003087]">{successMsg.ref}</span>
              <span className="text-emerald-700"> reserved at </span>
              <span className="font-semibold text-emerald-900">{successMsg.venue}</span>
              <span className="text-emerald-700">.</span>
            </div>
          </div>
          <button
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-500 hover:text-emerald-700 px-2 py-1 rounded hover:bg-emerald-100 transition-colors text-sm font-bold"
          >
            &times;
          </button>
        </div>
      )}

      {/* ── Page Header ─────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 anim-fade-up">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-bold tracking-widest uppercase text-[#003087] bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 font-mono">
              Live Hall Matrix
            </span>
            <span className="text-xs text-slate-400">&bull; Global Academy of Technology</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#003087] tracking-tight">
            Venue Availability &amp; Reservation
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Real-time multi-venue scheduling grid. Click any active green slot to instantly reserve for your department.
          </p>
        </div>
      </div>

      {/* ── Availability Grid ───────────────────────────────────── */}
      <div className="anim-fade-up anim-fade-up-d1">
        <AvailabilityGrid
          data={availabilityData}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          onSelectSlot={handleSelectSlot}
          isLoading={isLoading}
        />
      </div>

      {/* ── Booking Form Modal ──────────────────────────────────── */}
      <BookingModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        venue={selectedVenue}
        slotId={selectedSlotId}
        slotLabel={getSlotLabel(selectedSlotId)}
        bookingDate={selectedDate}
        onSuccess={handleBookingSuccess}
        onConflictRefresh={() => fetchAvailability(selectedDate)}
      />
    </div>
  );
};
