import React, { useState, useEffect } from 'react';
import { bookingsApi } from '../../api/bookings.api.js';
import { Booking } from '../../types/index.js';
import { formatDateIST, getTodayIST, getDocumentUrl } from '../../lib/utils.js';
import { StatusBadge } from '../../components/common/StatusBadge.js';
import { LoadingSpinner } from '../../components/common/LoadingSpinner.js';
import { Modal } from '../../components/common/Modal.js';

export const MyBookingsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'UPCOMING' | 'CANCELLATION_REQUESTED' | 'PAST' | 'CANCELLED'>('UPCOMING');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Cancellation Request Modal
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Detail Modal
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  const fetchBookings = async () => {
    setIsLoading(true);
    try {
      const todayStr = getTodayIST();
      let params: any = { limit: 100 };

      if (activeTab === 'UPCOMING') {
        params.status = 'CONFIRMED';
        params.from = todayStr;
      } else if (activeTab === 'CANCELLATION_REQUESTED') {
        params.status = 'CANCELLATION_REQUESTED';
      } else if (activeTab === 'PAST') {
        params.status = 'CONFIRMED';
        params.before = todayStr;
      } else if (activeTab === 'CANCELLED') {
        params.status = 'CANCELLED';
      }

      const res = await bookingsApi.getBookings(params);
      setBookings(res.bookings);
    } catch (err) {
      console.error('Failed to load department bookings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [activeTab]);

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingToCancel) return;

    if (!cancelReason.trim() || cancelReason.trim().length < 10) {
      setActionError('Please provide a genuine cancellation reason of at least 10 characters.');
      return;
    }

    setIsCancelling(true);
    setActionError(null);
    try {
      await bookingsApi.requestCancellation(bookingToCancel.id, cancelReason.trim());
      setCancelModalOpen(false);
      setBookingToCancel(null);
      setCancelReason('');
      fetchBookings();
    } catch (err: any) {
      setActionError(err.message || 'Failed to submit cancellation request');
    } finally {
      setIsCancelling(false);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    const query = searchQuery.toLowerCase();
    return (
      b.bookingReference.toLowerCase().includes(query) ||
      b.purpose?.title.toLowerCase().includes(query) ||
      b.venue?.name.toLowerCase().includes(query) ||
      b.bookedBy.toLowerCase().includes(query)
    );
  });

  const tabs = [
    { key: 'UPCOMING' as const, label: 'Upcoming Bookings' },
    { key: 'CANCELLATION_REQUESTED' as const, label: 'Cancellation Requests' },
    { key: 'PAST' as const, label: 'Past Archive' },
    { key: 'CANCELLED' as const, label: 'Cancelled' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 font-sans">

      {/* ── Page Header ─────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 anim-fade-up">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-bold tracking-widest uppercase text-[#003087] bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 font-mono">
              Department Registry
            </span>
            <span className="text-xs text-slate-400">&bull; Global Academy of Technology</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#003087] tracking-tight">
            Booking Records
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Historical and active venue bookings registered by your academic department.
          </p>
        </div>

        {/* Search */}
        <div className="w-full sm:w-80">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ref, title, venue, coordinator..."
            className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 placeholder-slate-400 text-sm focus:outline-none focus:border-[#003087] focus:ring-1 focus:ring-[#003087]/20 transition-colors shadow-sm"
          />
        </div>
      </div>

      {/* ── Segmented Tabs ──────────────────────────────────────── */}
      <div className="flex items-center p-1.5 rounded-xl bg-slate-100 border border-slate-200 max-w-fit shadow-sm anim-fade-up anim-fade-up-d1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-5 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all ${
              activeTab === tab.key
                ? 'bg-[#003087] text-white font-bold shadow-sm border-b-2 border-[#D4A017]/50'
                : 'text-slate-600 hover:text-[#003087] hover:bg-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Bookings List ───────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden anim-fade-up anim-fade-up-d2">
        {isLoading ? (
          <div className="py-24 text-center">
            <LoadingSpinner size="lg" />
            <div className="text-sm text-slate-400 mt-3 font-medium">Fetching department records...</div>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="py-20 text-center text-slate-400 text-base font-medium">
            No bookings found in this category.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredBookings.map((b) => (
              <div
                key={b.id}
                className="p-5 sm:p-6 hover:bg-blue-50/40 transition-all flex flex-col md:flex-row md:items-center md:justify-between gap-4 group"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-[#003087] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                      {b.bookingReference}
                    </span>
                    <StatusBadge status={b.status} />
                  </div>

                  <h3 className="text-base sm:text-lg font-bold text-slate-800">{b.purpose?.title}</h3>

                  <div className="text-sm text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold text-slate-700">{b.venue?.name}</span>
                    <span>&bull;</span>
                    <span>{formatDateIST(b.bookingDate)}</span>
                    <span>&bull;</span>
                    <span className="font-mono text-[#D4A017] font-semibold">{b.slotLabel}</span>
                    <span>&bull;</span>
                    <span>Faculty: <strong className="text-slate-700">{b.bookedBy}</strong></span>
                  </div>

                  {/* Pending Cancellation Alert */}
                  {b.status === 'CANCELLATION_REQUESTED' && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1 mt-2">
                      <span className="font-bold flex items-center gap-1.5 uppercase tracking-wider text-[10px] text-amber-800">
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                        Cancellation Request Pending Administrative Review:
                      </span>
                      <p className="italic text-amber-800">
                        &ldquo;{b.cancellationRequest?.reason}&rdquo;
                      </p>
                      <span className="text-[10px] text-amber-600 block font-mono">
                        Slot held on calendar until administrator approval or rejection
                      </span>
                    </div>
                  )}

                  {/* Prominent Cancellation Reason directly visible to Booking Department */}
                  {b.status === 'CANCELLED' && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1 mt-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-bold text-rose-900 flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
                          <span className="w-2 h-2 rounded-full bg-rose-500" />
                          Cancellation Justification:
                        </span>
                        {b.cancelledAt && (
                          <span className="font-mono text-[10px] text-rose-600">
                            {formatDateIST(b.cancelledAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-rose-800 italic leading-relaxed">
                        &ldquo;{b.cancellationReason || 'No formal justification recorded by administrator.'}&rdquo;
                      </p>
                      {b.cancelledBy && (
                        <div className="text-[10px] text-rose-600 font-mono">
                          Revoked by: @{b.cancelledBy.username} ({b.cancelledBy.role})
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 self-end md:self-center">
                  <button
                    onClick={() => {
                      setSelectedBooking(b);
                      setDetailModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 hover:border-[#003087] transition-all"
                  >
                    View Details
                  </button>

                  {b.status === 'CONFIRMED' && (
                    <button
                      onClick={() => {
                        setBookingToCancel(b);
                        setCancelReason('');
                        setActionError(null);
                        setCancelModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl text-sm font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-all"
                    >
                      Request Cancellation
                    </button>
                  )}

                  {b.status === 'CANCELLATION_REQUESTED' && (
                    <span className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 font-mono">
                      Review Pending
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Cancellation Modal ──────────────────────────────────── */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Request Booking Cancellation"
      >
        <form onSubmit={handleCancelSubmit} className="space-y-5 font-sans">
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 space-y-1.5">
            <p className="font-bold text-sm text-amber-900">Submit Cancellation Request to Administrator</p>
            <p className="leading-relaxed text-slate-600">
              Department users must submit a formal cancellation request with a genuine reason for booking{' '}
              <strong className="font-mono text-[#003087]">{bookingToCancel?.bookingReference}</strong>. The slot remains on hold until admin review.
            </p>
          </div>

          {actionError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
              {actionError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Genuine Reason for Cancellation <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 placeholder-slate-400 text-sm focus:outline-none focus:border-[#003087] focus:ring-1 focus:ring-[#003087]/20 resize-none transition-colors"
              placeholder="Provide a clear, genuine reason (min. 10 characters) e.g. Guest speaker cancelled / Event shifted online..."
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCancelModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors"
            >
              Keep Booking
            </button>
            <button
              type="submit"
              disabled={isCancelling}
              className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 transition-colors shadow-sm active:scale-95"
            >
              {isCancelling ? 'Submitting...' : 'Submit Cancellation Request'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Detail Modal ────────────────────────────────────────── */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title="Booking Details"
      >
        {selectedBooking && (
          <div className="space-y-4 text-xs font-sans">
            <div className="bg-blue-50 p-3.5 rounded-xl border border-blue-200 flex justify-between items-center">
              <span className="font-mono font-bold text-sm text-[#003087]">{selectedBooking.bookingReference}</span>
              <StatusBadge status={selectedBooking.status} />
            </div>

            {/* Pending Cancellation Alert Banner */}
            {selectedBooking.status === 'CANCELLATION_REQUESTED' && (
              <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-200 text-xs text-amber-900 space-y-2">
                <div className="font-bold flex items-center justify-between gap-2 flex-wrap">
                  <span className="flex items-center gap-1.5 text-amber-900 font-bold uppercase tracking-wider text-[11px]">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    Cancellation Request Under Review
                  </span>
                  {selectedBooking.cancellationRequest?.requestedAt && (
                    <span className="font-mono text-[10px] text-amber-700">
                      Submitted: {formatDateIST(selectedBooking.cancellationRequest.requestedAt)}
                    </span>
                  )}
                </div>
                <div className="bg-white/90 rounded-xl p-3 border border-amber-200 shadow-2xs">
                  <div className="font-bold text-amber-900 mb-0.5">Submitted Justification:</div>
                  <div className="italic text-amber-800 text-sm leading-snug">
                    &ldquo;{selectedBooking.cancellationRequest?.reason}&rdquo;
                  </div>
                </div>
                <p className="text-[11px] text-amber-700 font-mono">
                  The venue slot remains held until the administrator reviews and processes the request.
                </p>
              </div>
            )}

            {/* Rejection Remarks Banner if previously rejected */}
            {selectedBooking.cancellationRequest?.status === 'REJECTED' && (
              <div className="p-4 rounded-xl bg-blue-50 border-2 border-blue-200 text-xs text-blue-950 space-y-1.5">
                <span className="font-bold text-blue-900 uppercase tracking-wider text-[10px] block">
                  Administrator Rejection Remarks:
                </span>
                <p className="italic text-blue-900 bg-white/90 p-2.5 rounded-lg border border-blue-200">
                  &ldquo;{selectedBooking.cancellationRequest.adminRemarks}&rdquo;
                </p>
              </div>
            )}

            {/* Cancellation Details Banner */}
            {selectedBooking.status === 'CANCELLED' && (
              <div className="p-4 rounded-xl bg-rose-50 border-2 border-rose-200 text-xs text-rose-800 space-y-2">
                <div className="font-bold flex items-center justify-between gap-2 flex-wrap">
                  <span className="flex items-center gap-1.5 text-rose-900 font-bold uppercase tracking-wider text-[11px]">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    Booking Cancelled &amp; Slot Released
                  </span>
                  {selectedBooking.cancelledAt && (
                    <span className="font-mono text-[11px] text-rose-600">
                      {formatDateIST(selectedBooking.cancelledAt)} &bull; {new Date(selectedBooking.cancelledAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
                <div className="bg-white/90 rounded-xl p-3 border border-rose-200 shadow-2xs">
                  <div className="font-bold text-rose-900 mb-0.5">Cancellation Justification:</div>
                  <div className="italic text-rose-800 text-sm leading-snug">
                    &ldquo;{selectedBooking.cancellationReason || 'No formal justification recorded by administrator.'}&rdquo;
                  </div>
                </div>
                {selectedBooking.cancelledBy && (
                  <div className="text-[10px] text-rose-600 font-mono">
                    Revocation authorized by: @{selectedBooking.cancelledBy.username} ({selectedBooking.cancelledBy.role})
                  </div>
                )}
              </div>
            )}

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white overflow-hidden">
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500 font-medium">Venue:</span>
                <span className="font-bold text-slate-800">{selectedBooking.venue?.name}</span>
              </div>
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500 font-medium">Booking Date:</span>
                <span className="font-bold text-slate-800">{formatDateIST(selectedBooking.bookingDate)}</span>
              </div>
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500 font-medium">Time Window:</span>
                <span className="font-bold font-mono text-[#003087]">{selectedBooking.slotId} &bull; {selectedBooking.slotLabel}</span>
              </div>
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500 font-medium">Faculty Contact:</span>
                <span className="font-bold text-slate-800">{selectedBooking.bookedBy}</span>
              </div>
              {selectedBooking.contactPhone && (
                <div className="flex justify-between p-3.5">
                  <span className="text-slate-500 font-medium">Mobile Number:</span>
                  <span className="font-bold font-mono text-slate-800">{selectedBooking.contactPhone}</span>
                </div>
              )}
              {selectedBooking.contactEmail && (
                <div className="flex justify-between p-3.5">
                  <span className="text-slate-500 font-medium">Email:</span>
                  <span className="font-mono text-slate-700">{selectedBooking.contactEmail}</span>
                </div>
              )}
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500 font-medium">Branch / Program:</span>
                <span className="font-bold text-slate-800">{selectedBooking.branch}</span>
              </div>
              <div className="p-3.5">
                <span className="text-slate-500 block mb-1.5 font-medium">Event Purpose:</span>
                <span className="font-bold text-slate-800 text-sm block mb-1">{selectedBooking.purpose?.title}</span>
                <p className="text-slate-600 leading-relaxed">{selectedBooking.purpose?.description}</p>
              </div>

              {/* Supporting Document Viewer Row */}
              {selectedBooking.documentAttachment && (
                <div className="flex items-center justify-between p-3.5 bg-slate-50/80">
                  <div className="min-w-0 pr-3">
                    <span className="text-slate-500 font-medium block text-[11px]">Supporting Document / Poster:</span>
                    <span className="font-bold text-[#003087] text-xs truncate block font-mono">
                      {selectedBooking.documentAttachment.originalName}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {(selectedBooking.documentAttachment.size / (1024 * 1024)).toFixed(2)} MB &bull; {selectedBooking.documentAttachment.mimeType}
                    </span>
                  </div>
                  <a
                    href={getDocumentUrl(selectedBooking.documentAttachment.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-1.5 bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shrink-0 shadow-2xs border-b-2 border-[#D4A017]/40 active:scale-95"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                    <span>View Poster / Doc</span>
                  </a>
                </div>
              )}
            </div>

            <div className="text-right pt-1">
              <button
                type="button"
                onClick={() => setDetailModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-[#003087] transition-all"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
