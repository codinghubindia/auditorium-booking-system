import React from 'react';
import { AvailabilityData, SlotId, VenueAvailability } from '../../types/index.js';

interface AvailabilityGridProps {
  data: AvailabilityData | null;
  selectedDate: string;
  onDateChange: (date: string) => void;
  onSelectSlot: (venue: VenueAvailability, slotId: SlotId) => void;
  isLoading: boolean;
}

export const AvailabilityGrid: React.FC<AvailabilityGridProps> = ({
  data,
  selectedDate,
  onDateChange,
  onSelectSlot,
  isLoading,
}) => {
  const handleDateStep = (days: number) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + days);
    onDateChange(current.toISOString().slice(0, 10));
  };

  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const isPastDate = selectedDate < todayStr;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden font-sans">

      {/* ── Header: Date Controls ── */}
      <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-mono font-black text-emerald-700 uppercase tracking-widest">
              Live Slot Matrix
            </span>
            <span className="text-[10px] font-mono text-[#D4A017] font-bold px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200">
              IST (UTC+05:30)
            </span>
          </div>
          <h2 className="text-lg font-bold text-[#003087] tracking-tight">Campus Venue Schedule</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Click any available slot to instantly reserve for your department.
          </p>
        </div>

        {/* Date navigator */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button
            onClick={() => handleDateStep(-1)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#003087]/30 text-sm font-semibold text-slate-600 hover:text-[#003087] transition-all shadow-sm active:scale-95"
          >
            &larr; Prev
          </button>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            style={{ colorScheme: 'light' }}
            className="px-3.5 py-2 rounded-xl border-2 border-slate-200 bg-white text-sm font-mono font-semibold text-[#003087] shadow-sm focus:outline-none focus:border-[#003087] focus:ring-1 focus:ring-[#003087]/20 transition-all"
          />

          <button
            onClick={() => handleDateStep(1)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#003087]/30 text-sm font-semibold text-slate-600 hover:text-[#003087] transition-all shadow-sm active:scale-95"
          >
            Next &rarr;
          </button>

          <button
            onClick={() => onDateChange(todayStr)}
            className="px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider text-white bg-[#003087] hover:bg-[#002570] border-b-2 border-[#D4A017]/50 transition-all shadow-md active:scale-95"
          >
            Today
          </button>
        </div>
      </div>

      {/* Past-date warning banner */}
      {isPastDate && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 text-sm font-medium text-amber-800 flex items-center gap-2.5">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
          <span>Historical Archive Mode — past schedules are read-only.</span>
        </div>
      )}

      {/* ── Grid Body ── */}
      <div className="p-5 sm:p-6">
        {isLoading ? (
          <div className="py-24 text-center">
            <div className="inline-block animate-spin rounded-full border-2 border-[#003087] border-t-transparent w-9 h-9 mb-4" />
            <div className="text-sm font-semibold text-slate-500">Synchronizing live slot availability...</div>
          </div>
        ) : !data || data.venues.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-sm font-medium">
            No active campus venues registered in system.
          </div>
        ) : (
          <div className="space-y-4">
            {data.venues.map((venue) => (
              <div
                key={venue.id}
                className="border border-slate-200 rounded-2xl p-4 sm:p-5 hover:border-[#003087]/20 hover:shadow-md transition-all bg-white card-hover"
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">

                  {/* Venue identity */}
                  <div className="min-w-[200px] space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-blue-50 text-[#003087] border border-blue-200">
                        {venue.code}
                      </span>
                      <h3 className="font-bold text-slate-800 text-sm">{venue.name}</h3>
                    </div>
                    <div className="text-xs text-slate-400 font-medium">
                      Institutional Venue &bull; Academic Facility
                    </div>
                    <div className="pt-0.5">
                      <button
                        type="button"
                        disabled={isPastDate || !Object.values(venue.availability).some((st) => st === 'AVAILABLE')}
                        onClick={() => {
                          const firstAvail = (['SLOT_1', 'SLOT_2', 'SLOT_3'] as SlotId[]).find(
                            (s) => venue.availability[s] === 'AVAILABLE'
                          );
                          if (firstAvail && !isPastDate) onSelectSlot(venue, firstAvail);
                        }}
                        className="text-[11px] font-bold text-[#003087] hover:text-[#002570] bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded-lg disabled:opacity-40 disabled:pointer-events-none transition-colors inline-flex items-center gap-1"
                      >
                        <span>+</span>
                        <span>Book Multiple Slots</span>
                      </button>
                    </div>
                  </div>

                  {/* 3 Slot cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                    {data.slotsConfig.map((slot) => {
                      const status = venue.availability[slot.id];
                      const slotBooking = venue.slotBookings?.[slot.id];
                      const isOwner = Boolean(slotBooking?.isOwner || venue.myBookings?.[slot.id]?.isOwner);
                      const isAvailable = status === 'AVAILABLE' && !isPastDate;

                      return (
                        <div
                          key={slot.id}
                          onClick={() => { if (isAvailable) onSelectSlot(venue, slot.id); }}
                          className={`rounded-xl border p-3.5 flex flex-col justify-between transition-all min-h-[100px] ${
                            isOwner
                              ? 'border-[#D4A017]/50 bg-amber-50 shadow-sm'
                              : slotBooking
                              ? 'border-rose-200 bg-rose-50/50'
                              : isAvailable
                              ? 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-400 cursor-pointer hover:shadow-md active:scale-[0.99] transition-all'
                              : 'border-slate-200 bg-slate-50'
                          }`}
                        >
                          {/* Slot time header */}
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-mono text-sm font-black text-[#003087]">{slot.label}</span>
                            <span className="text-[10px] text-slate-400 font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded">
                              {slot.duration}
                            </span>
                          </div>

                          {/* Status content */}
                          <div>
                            {isOwner ? (
                              <div className="pt-2 border-t border-[#D4A017]/30 space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-black uppercase tracking-wider text-[#D4A017]">
                                    Your Reservation
                                  </span>
                                  <span className="text-[10px] font-mono font-bold text-[#003087] bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                                    {slotBooking?.reference || venue.myBookings?.[slot.id]?.reference}
                                  </span>
                                </div>
                                {slotBooking?.purposeTitle && (
                                  <div className="text-xs font-semibold text-slate-700 truncate" title={slotBooking.purposeTitle}>
                                    {slotBooking.purposeTitle}
                                  </div>
                                )}
                              </div>
                            ) : slotBooking ? (
                              <div className="pt-2 border-t border-rose-200 space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-blue-50 text-[#003087] border border-blue-200">
                                    {slotBooking.deptCode}
                                  </span>
                                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 border border-rose-200">
                                    Booked
                                  </span>
                                </div>
                                <div className="text-xs font-semibold text-slate-700 truncate" title={slotBooking.purposeTitle}>
                                  {slotBooking.purposeTitle}
                                </div>
                                <div className="text-[10px] text-slate-400 truncate">{slotBooking.deptName}</div>
                              </div>
                            ) : status === 'AVAILABLE' ? (
                              <div className="flex items-center justify-between pt-2 border-t border-emerald-200">
                                <div className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                                    Available
                                  </span>
                                </div>
                                {!isPastDate && (
                                  <span className="text-[10px] font-bold text-white bg-[#003087] px-2.5 py-1 rounded-lg hover:bg-[#002570] transition-colors shadow-sm">
                                    Reserve &rarr;
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-[10px]">
                                <span className="font-semibold text-slate-400 uppercase tracking-wider">Unavailable</span>
                                <span className="font-mono text-slate-400">Reserved</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Campus Bookings of the Day ── */}
        {data?.bookingsOfTheDay && data.bookingsOfTheDay.length > 0 && (
          <div className="mt-8 pt-6 border-t border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#003087]">
                  Campus Bookings of the Day
                  <span className="ml-2 text-sm font-semibold text-slate-400">({data.bookingsOfTheDay.length} Scheduled)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Confirmed events across all campus facilities for {selectedDate}
                </p>
              </div>
              <span className="text-[10px] font-mono text-[#003087] font-bold bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                Official Campus Calendar
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.bookingsOfTheDay.map((b) => (
                <div
                  key={b.id}
                  className={`p-4 rounded-xl border transition-all ${
                    b.isOwner
                      ? 'border-[#D4A017]/50 bg-amber-50'
                      : 'border-slate-200 bg-white hover:border-blue-200 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[10px] font-bold text-[#003087] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      {b.bookingReference}
                    </span>
                    <span className="text-[10px] font-mono font-bold text-slate-500">{b.slotLabel}</span>
                  </div>
                  <div className="text-sm font-bold text-slate-800 truncate" title={b.purposeTitle}>
                    {b.purposeTitle}
                  </div>
                  <div className="text-xs text-slate-500 mt-1.5 flex items-center justify-between pt-1.5 border-t border-slate-100">
                    <span className="font-semibold text-slate-600 truncate">{b.deptName} ({b.deptCode})</span>
                    <span className="text-slate-400 font-mono text-[10px] shrink-0 ml-2">{b.bookedBy}</span>
                  </div>
                  {b.isOwner && (
                    <div className="mt-1.5 text-[10px] font-black text-[#D4A017] uppercase tracking-wider">
                      Your Department&apos;s Reservation
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
