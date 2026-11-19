import React, { useState, useEffect } from 'react';
import { bookingsApi } from '../../api/bookings.api.js';
import { venuesApi } from '../../api/venues.api.js';
import { adminApi } from '../../api/admin.api.js';
import { Booking, Venue, Department, SlotId } from '../../types/index.js';
import { LoadingSpinner } from '../../components/common/LoadingSpinner.js';
import { Modal } from '../../components/common/Modal.js';
import { StatusBadge } from '../../components/common/StatusBadge.js';
import { formatDateIST, getTodayIST, getDocumentUrl } from '../../lib/utils.js';

export const MasterBookingsPage: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Filters
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [selectedVenueId, setSelectedVenueId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Admin Cancel Modal
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  // Cancellation Review Modal (for requests raised by departments)
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [bookingToReview, setBookingToReview] = useState<Booking | null>(null);
  const [adminRemarks, setAdminRemarks] = useState('');
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Detail Modal
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  // Admin Booking / Reassign Modal State
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [isReassigning, setIsReassigning] = useState(false);
  const [reassignSource, setReassignSource] = useState<Booking | null>(null);

  const [bookVenueId, setBookVenueId] = useState('');
  const [bookDate, setBookDate] = useState(getTodayIST());
  const [selectedAdminSlots, setSelectedAdminSlots] = useState<SlotId[]>(['SLOT_1', 'SLOT_2', 'SLOT_3']);
  const [bookDeptId, setBookDeptId] = useState('');
  const [bookBranch, setBookBranch] = useState('');
  const [bookFaculty, setBookFaculty] = useState('');
  const [bookPhone, setBookPhone] = useState('');
  const [bookEmail, setBookEmail] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [bookDescription, setBookDescription] = useState('');
  const [adminBookFile, setAdminBookFile] = useState<File | null>(null);
  const [adminFilePreview, setAdminFilePreview] = useState<string | null>(null);
  const [isAdminDragging, setIsAdminDragging] = useState(false);
  const adminFileInputRef = React.useRef<HTMLInputElement>(null);
  const [bookError, setBookError] = useState<string | null>(null);
  const [isBookingSubmitting, setIsBookingSubmitting] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [vList, dList] = await Promise.all([
          venuesApi.getAllVenuesAdmin(),
          adminApi.getDepartments(),
        ]);
        setVenues(vList);
        setDepartments(dList);
      } catch (err) {
        console.error('Failed to load filter metadata:', err);
      }
    };
    fetchMetadata();
  }, []);

  const fetchBookings = async () => {
    setIsLoading(true);
    try {
      const res = await bookingsApi.getBookings({
        page,
        limit: 25,
        departmentId: selectedDeptId || undefined,
        venueId: selectedVenueId || undefined,
        status: selectedStatus || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      setBookings(res.bookings);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      console.error('Failed to fetch master bookings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [page, selectedDeptId, selectedVenueId, selectedStatus, fromDate, toDate]);

  // Open fresh booking modal (Full Day or specific slot)
  const handleOpenNewBooking = () => {
    setIsReassigning(false);
    setReassignSource(null);
    setBookVenueId(venues[0]?.id || '');
    setBookDate(getTodayIST());
    setSelectedAdminSlots(['SLOT_1', 'SLOT_2', 'SLOT_3']);
    setBookDeptId(departments[0]?.id || '');
    setBookBranch(departments[0]?.code || 'CENTRAL');
    setBookFaculty('');
    setBookPhone('');
    setBookEmail('');
    setBookTitle('');
    setBookDescription('');
    setBookError(null);
    setBookModalOpen(true);
  };

  // Open reassign modal for a cancelled slot
  const handleOpenReassign = (cancelledBooking: Booking) => {
    setIsReassigning(true);
    setReassignSource(cancelledBooking);
    setBookVenueId(cancelledBooking.venue?.id || '');
    setBookDate(cancelledBooking.bookingDate);
    setSelectedAdminSlots([cancelledBooking.slotId]);
    setBookDeptId(cancelledBooking.department?.id || departments[0]?.id || '');
    setBookBranch(cancelledBooking.department?.code || cancelledBooking.branch || 'CENTRAL');
    setBookFaculty('');
    setBookPhone('');
    setBookEmail('');
    setBookTitle('');
    setBookDescription('');
    setBookError(null);
    setDetailModalOpen(false);
    setBookModalOpen(true);
  };

  const handleAdminBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookEmail.trim() || !bookEmail.includes('@')) {
      setBookError('Valid official email address is required to dispatch confirmation notifications and calendar invites.');
      return;
    }
    if (selectedAdminSlots.length === 0) {
      setBookError('Please select at least one time slot to book.');
      return;
    }
    if (!adminBookFile) {
      setBookError('Supporting event document or official poster is mandatory.');
      return;
    }

    setBookError(null);
    setIsBookingSubmitting(true);

    try {
      const uploadedDoc = await bookingsApi.uploadDocument(adminBookFile, bookBranch || 'ADMIN');
      const isAllDay = selectedAdminSlots.length === 3;
      const payload = {
        venueId: bookVenueId,
        bookingDate: bookDate,
        slotId: isAllDay ? 'ALL_DAY' : selectedAdminSlots[0],
        slotIds: selectedAdminSlots,
        departmentId: bookDeptId || undefined,
        branch: bookBranch.trim() || 'CENTRAL',
        bookedBy: bookFaculty.trim(),
        contactPhone: bookPhone.trim(),
        contactEmail: bookEmail.trim(),
        purpose: {
          title: bookTitle.trim(),
          description: bookDescription.trim(),
        },
        documentAttachment: uploadedDoc,
      };

      const result = await bookingsApi.createBooking(payload as any);
      setBookModalOpen(false);
      setSuccessToast(
        isReassigning
          ? `Slot successfully reassigned to ${bookFaculty} (${result.bookingReference})`
          : isAllDay
          ? `Full-day booking confirmed across all operational slots (${result.bookingReference})`
          : `Booking confirmed successfully (${result.bookingReference})`
      );
      setTimeout(() => setSuccessToast(null), 5000);
      fetchBookings();
    } catch (err: any) {
      setBookError(err.message || 'Failed to complete venue booking. Please check for scheduling conflicts.');
    } finally {
      setIsBookingSubmitting(false);
    }
  };

  const handleAdminCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingToCancel || !cancelReason.trim()) return;

    setIsCancelling(true);
    try {
      await bookingsApi.cancelBooking(bookingToCancel.id, cancelReason);
      setCancelModalOpen(false);
      setBookingToCancel(null);
      setCancelReason('');
      setSuccessToast('Booking successfully revoked. The slot has been released for reassignment.');
      setTimeout(() => setSuccessToast(null), 5000);
      fetchBookings();
    } catch (err: any) {
      alert(err.message || 'Failed to cancel booking');
    } finally {
      setIsCancelling(false);
    }
  };

  const hasActiveFilters = Boolean(
    selectedDeptId || selectedVenueId || selectedStatus || fromDate || toDate
  );

  const handleResetFilters = () => {
    setSelectedDeptId('');
    setSelectedVenueId('');
    setSelectedStatus('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 font-sans" style={{ minHeight: '100vh' }}>

      {/* Success Feedback Toast */}
      {successToast && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between shadow-sm anim-scale-in">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs sm:text-sm font-semibold">{successToast}</span>
          </div>
          <button
            onClick={() => setSuccessToast(null)}
            className="text-emerald-500 hover:text-emerald-700 text-sm font-bold px-2 py-1"
          >
            &times;
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 anim-fade-up">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest text-[#003087] bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 font-mono">
              Campus Master Schedule
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#003087] tracking-tight">
            Master Bookings Registry
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Institutional scheduling directory &bull; Book full-day campus events, manage slots, and reassign released venues.
          </p>
        </div>

        {/* Primary Action: Book Venue (Single slot or Full Day) */}
        <button
          onClick={handleOpenNewBooking}
          className="px-5 py-2.5 rounded-2xl bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold uppercase tracking-wider border-b-2 border-[#D4A017]/50 shadow-md active:scale-95 transition-all flex items-center gap-2 self-start sm:self-auto"
        >
          <svg className="w-4 h-4 text-[#D4A017]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          <span>Book Venue / Full Day</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5 anim-fade-up stagger-1">
        <div className="flex items-center justify-between mb-3.5">
          <div className="text-xs font-black text-slate-600 uppercase tracking-widest font-mono">
            Filter Search Criteria
          </div>
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="text-sm font-semibold text-[#003087] hover:text-[#002570] transition-colors"
            >
              Reset All Filters ✕
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div>
            <label className="text-xs font-black text-slate-600 uppercase tracking-widest mb-1.5 block">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              style={{ colorScheme: 'light' }}
              className="w-full bg-slate-50 border-2 border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-[#003087] rounded-xl px-3 py-2 cursor-pointer"
            />
          </div>

          <div>
            <label className="text-xs font-black text-slate-600 uppercase tracking-widest mb-1.5 block">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              style={{ colorScheme: 'light' }}
              className="w-full bg-slate-50 border-2 border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-[#003087] rounded-xl px-3 py-2 cursor-pointer"
            />
          </div>

          <div>
            <label className="text-xs font-black text-slate-600 uppercase tracking-widest mb-1.5 block">
              Department
            </label>
            <select
              value={selectedDeptId}
              onChange={(e) => {
                setSelectedDeptId(e.target.value);
                setPage(1);
              }}
              className="w-full bg-slate-50 border-2 border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-[#003087] rounded-xl px-3 py-2 cursor-pointer"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-black text-slate-600 uppercase tracking-widest mb-1.5 block">
              Venue
            </label>
            <select
              value={selectedVenueId}
              onChange={(e) => {
                setSelectedVenueId(e.target.value);
                setPage(1);
              }}
              className="w-full bg-slate-50 border-2 border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-[#003087] rounded-xl px-3 py-2 cursor-pointer"
            >
              <option value="">All Venues</option>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-black text-slate-600 uppercase tracking-widest mb-1.5 block">
              Booking Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="w-full bg-slate-50 border-2 border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-[#003087] rounded-xl px-3 py-2 cursor-pointer"
            >
              <option value="">All Statuses</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLATION_REQUESTED">CANCELLATION REQUESTS (Pending Review)</option>
              <option value="CANCELLED">CANCELLED (Released)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bookings Table & Mobile Cards */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden anim-fade-up stagger-2">
        {isLoading ? (
          <div className="py-24 text-center">
            <LoadingSpinner size="lg" />
            <div className="text-xs text-slate-400 mt-2 font-medium">Loading booking records...</div>
          </div>
        ) : bookings.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs font-medium space-y-2">
            <div>No bookings found matching the selected criteria.</div>
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="text-[#003087] hover:text-[#002570] font-semibold hover:underline"
              >
                Clear Active Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table View (>= 640px) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="py-4 px-6 font-semibold">Reference</th>
                    <th className="py-4 px-6 font-semibold">Department</th>
                    <th className="py-4 px-6 font-semibold">Venue</th>
                    <th className="py-4 px-6 font-semibold">Date &amp; Slot</th>
                    <th className="py-4 px-6 font-semibold">Event Title</th>
                    <th className="py-4 px-6 font-semibold">Contact</th>
                    <th className="py-4 px-6 font-semibold">Status</th>
                    <th className="py-4 px-6 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="py-4 px-6">
                        <span className="font-mono font-bold text-[#003087] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200 text-xs">
                          {b.bookingReference}
                        </span>
                      </td>
                      <td className="py-4 px-6 font-medium text-slate-800">
                        <div>{b.department?.name || 'Central Administration'}</div>
                        <span className="text-[10px] text-slate-400 font-mono font-bold">{b.branch}</span>
                      </td>
                      <td className="py-4 px-6 font-medium text-slate-700">
                        {b.venue?.name}
                      </td>
                      <td className="py-4 px-6">
                        <div className="font-semibold text-slate-800">{formatDateIST(b.bookingDate)}</div>
                        <div className="font-mono text-[#D4A017] font-semibold text-[10px]">{b.slotLabel}</div>
                      </td>
                      <td className="py-4 px-6 max-w-xs" title={b.purpose?.title}>
                        <div className="font-semibold text-slate-800 truncate">{b.purpose?.title}</div>
                        <div className="text-[10px] text-slate-400">By: {b.bookedBy}</div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="font-mono text-slate-700 text-xs">{b.contactPhone || '—'}</div>
                        {b.contactEmail && (
                          <div className="text-[10px] text-slate-400 truncate max-w-[120px]">{b.contactEmail}</div>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedBooking(b);
                              setDetailModalOpen(true);
                            }}
                            className="px-2.5 py-1 bg-white border border-slate-200 text-slate-700 hover:border-[#003087] rounded-lg text-xs font-semibold transition-colors shadow-xs"
                          >
                            View
                          </button>

                          {b.status === 'CANCELLATION_REQUESTED' ? (
                            <button
                              onClick={() => {
                                setBookingToReview(b);
                                setAdminRemarks('');
                                setReviewError(null);
                                setReviewModalOpen(true);
                              }}
                              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition-colors shadow-xs"
                            >
                              Review Request
                            </button>
                          ) : b.status === 'CONFIRMED' ? (
                            <button
                              onClick={() => {
                                setBookingToCancel(b);
                                setCancelModalOpen(true);
                              }}
                              className="px-2.5 py-1 bg-rose-50 text-rose-600 border border-rose-200 rounded-lg text-xs font-semibold transition-colors hover:bg-rose-100 shadow-xs"
                            >
                              Cancel
                            </button>
                          ) : b.status === 'CANCELLED' ? (
                            <button
                              onClick={() => handleOpenReassign(b)}
                              className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-lg text-xs font-bold transition-colors shadow-xs"
                              title="Reassign this released slot to another department"
                            >
                              Reassign Slot
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (< 640px) */}
            <div className="sm:hidden p-4 space-y-3">
              {bookings.map((b) => (
                <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#003087] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200 text-xs">
                      {b.bookingReference}
                    </span>
                    <StatusBadge status={b.status} />
                  </div>

                  <div>
                    <h3 className="text-slate-800 font-bold text-xs">{b.purpose?.title}</h3>
                    <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap gap-x-2">
                      <span>{b.venue?.name}</span>
                      <span>&bull;</span>
                      <span>{formatDateIST(b.bookingDate)}</span>
                      <span>&bull;</span>
                      <span className="font-mono text-[#D4A017] font-semibold">{b.slotLabel}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">
                      Dept: <strong className="text-slate-700">{b.department?.name || b.branch}</strong> &bull; Host: {b.bookedBy}
                    </div>
                    {b.contactPhone && (
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        Phone: {b.contactPhone}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                    <button
                      onClick={() => {
                        setSelectedBooking(b);
                        setDetailModalOpen(true);
                      }}
                      className="flex-1 py-1.5 text-center bg-white border border-slate-200 text-slate-700 hover:border-[#003087] rounded-xl text-xs font-semibold transition-colors"
                    >
                      View Details
                    </button>
                    {b.status === 'CANCELLATION_REQUESTED' ? (
                      <button
                        onClick={() => {
                          setBookingToReview(b);
                          setAdminRemarks('');
                          setReviewError(null);
                          setReviewModalOpen(true);
                        }}
                        className="py-1.5 px-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
                      >
                        Review Request
                      </button>
                    ) : b.status === 'CONFIRMED' ? (
                      <button
                        onClick={() => {
                          setBookingToCancel(b);
                          setCancelModalOpen(true);
                        }}
                        className="py-1.5 px-3 bg-rose-50 text-rose-600 border border-rose-200 rounded-xl text-xs font-semibold hover:bg-rose-100 transition-colors"
                      >
                        Cancel
                      </button>
                    ) : b.status === 'CANCELLED' ? (
                      <button
                        onClick={() => handleOpenReassign(b)}
                        className="py-1.5 px-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-colors"
                      >
                        Reassign
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="bg-white border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:border-[#003087] rounded-xl px-4 py-2 disabled:opacity-40 transition-colors"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="bg-white border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:border-[#003087] rounded-xl px-4 py-2 disabled:opacity-40 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Admin Booking / Reassign Modal (Single Slot or Full Day) ── */}
      <Modal
        isOpen={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        title={isReassigning ? 'Reassign Released Venue Slot' : 'Central Admin Venue Booking'}
        maxWidth="xl"
      >
        <form onSubmit={handleAdminBookSubmit} className="space-y-4 font-sans max-h-[calc(85vh-8rem)] overflow-y-auto pr-1">
          {isReassigning && reassignSource && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Reassigning Released Slot: <span className="font-mono text-[#003087]">{reassignSource.bookingReference}</span>
              </div>
              <p className="text-amber-700">
                Previously scheduled for <strong>{reassignSource.department?.name || reassignSource.branch}</strong> ({reassignSource.purpose?.title}).
                Fill in the new event details to immediately assign this slot.
              </p>
            </div>
          )}

          {bookError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {bookError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {/* Venue Selector */}
            <div>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1 font-mono">
                Venue <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={bookVenueId}
                disabled={isReassigning}
                onChange={(e) => setBookVenueId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-[#003087] disabled:opacity-75 disabled:bg-slate-100"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Date Selector */}
            <div>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1 font-mono">
                Booking Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={bookDate}
                min={getTodayIST()}
                disabled={isReassigning}
                onChange={(e) => setBookDate(e.target.value)}
                style={{ colorScheme: 'light' }}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-[#003087] disabled:opacity-75 disabled:bg-slate-100"
              />
            </div>
          </div>

          {/* Slot Selection: Full Day or Multiple/Individual Slots */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest font-mono">
                Booking Window(s) <span className="text-rose-500">*</span>
              </label>
              <span className="text-[10px] font-mono text-[#003087] font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                {selectedAdminSlots.length} slot{selectedAdminSlots.length > 1 ? 's' : ''} selected
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <button
                type="button"
                disabled={isReassigning}
                onClick={() => setSelectedAdminSlots(['SLOT_1', 'SLOT_2', 'SLOT_3'])}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  selectedAdminSlots.length === 3
                    ? 'bg-[#003087] text-white border-[#003087] shadow-sm'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white hover:border-[#003087]/30 disabled:opacity-40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Full Day</span>
                  <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded ${selectedAdminSlots.length === 3 ? 'bg-[#D4A017] text-slate-900 font-black' : 'bg-amber-100 text-amber-800 font-bold'}`}>
                    All 3 Slots
                  </span>
                </div>
                <div className={`text-[10px] mt-0.5 leading-snug ${selectedAdminSlots.length === 3 ? 'text-blue-100' : 'text-slate-400'}`}>
                  09:00 AM - 05:00 PM
                </div>
              </button>

              {[
                { id: 'SLOT_1' as SlotId, label: 'Slot 1', time: '09:00 AM - 11:00 AM' },
                { id: 'SLOT_2' as SlotId, label: 'Slot 2', time: '11:00 AM - 01:00 PM' },
                { id: 'SLOT_3' as SlotId, label: 'Slot 3', time: '01:00 PM - 05:00 PM' },
              ].map((s) => {
                const isSelected = selectedAdminSlots.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={isReassigning}
                    onClick={() => {
                      setSelectedAdminSlots((prev) => {
                        if (prev.includes(s.id)) {
                          if (prev.length === 1) return prev;
                          return prev.filter((id) => id !== s.id);
                        } else {
                          const order: SlotId[] = ['SLOT_1', 'SLOT_2', 'SLOT_3'];
                          return [...prev, s.id].sort((a, b) => order.indexOf(a) - order.indexOf(b));
                        }
                      });
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-[#003087] text-white border-[#003087] shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white hover:border-[#003087]/30 disabled:opacity-40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{s.label}</span>
                      <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold ${isSelected ? 'bg-[#D4A017] text-slate-900' : 'bg-slate-200 text-slate-600'}`}>
                        {isSelected ? '✓ Selected' : 'Add Slot'}
                      </span>
                    </div>
                    <div className={`text-[10px] mt-0.5 leading-snug ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                      {s.time}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {/* Beneficiary Department */}
            <div>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1 font-mono">
                Beneficiary Department <span className="text-rose-500">*</span>
              </label>
              <select
                value={bookDeptId}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  setBookDeptId(selectedId);
                  const d = departments.find((dept) => dept.id === selectedId);
                  setBookBranch(d ? d.code : 'CENTRAL');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-[#003087]"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Branch / Unit Code (Locked & Non-Editable) */}
            <div>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1 font-mono flex items-center justify-between">
                <span>Branch Code</span>
                <span className="text-[10px] text-slate-400 font-normal lowercase">(auto-locked to dept)</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  readOnly
                  disabled
                  value={bookBranch}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 border-2 border-slate-200 text-[#003087] font-mono font-bold text-xs cursor-not-allowed select-none"
                  title="Branch code is automatically locked to the selected department"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </span>
              </div>
            </div>

            {/* Faculty / In-charge */}
            <div>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1 font-mono">
                Faculty In-Charge / Coordinator <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={bookFaculty}
                onChange={(e) => setBookFaculty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-[#003087]"
                placeholder="e.g. Dr. Ramesh Kumar"
              />
            </div>

            {/* Mobile Number */}
            <div>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1 font-mono">
                Mobile Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                required
                pattern="[0-9]{10,15}"
                value={bookPhone}
                onChange={(e) => setBookPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-[#003087] font-mono"
                placeholder="e.g. 9876543210 (10 digits)"
              />
            </div>
          </div>

          {/* Official Email (Mandatory) */}
          <div>
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1 font-mono">
              Official Email <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={bookEmail}
              onChange={(e) => setBookEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-[#003087]"
              placeholder="e.g. coordinator@gat.ac.in"
            />
          </div>

          {/* Event Title */}
          <div>
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1 font-mono">
              Event Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={150}
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-[#003087]"
              placeholder="e.g. Graduation Day 2026 / National AI Symposium"
            />
          </div>

          {/* Event Overview */}
          <div>
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1 font-mono">
              Event Overview &amp; Requirements <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              minLength={5}
              maxLength={1000}
              value={bookDescription}
              onChange={(e) => setBookDescription(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-[#003087] resize-none"
              placeholder="Event requirements, chief guests, expected student/faculty attendance..."
            />
          </div>

          {/* Mandatory Supporting Document / Event Poster Upload */}
          <div>
            <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1.5 font-mono">
              Supporting Document / Event Poster <span className="text-rose-500">*</span>
            </label>
            <p className="text-[11px] text-slate-500 mb-2">
              Attach the approved event poster or administrative approval circular (PNG, JPG, WEBP, or PDF up to 10 MB).
            </p>

            {!adminBookFile ? (
              <div
                onClick={() => adminFileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsAdminDragging(true);
                }}
                onDragLeave={() => setIsAdminDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsAdminDragging(false);
                  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                    const f = e.dataTransfer.files[0];
                    if (f.size > 10 * 1024 * 1024) {
                      setBookError('File exceeds 10 MB limit.');
                      return;
                    }
                    setAdminBookFile(f);
                    setBookError(null);
                    if (f.type.startsWith('image/')) {
                      setAdminFilePreview(URL.createObjectURL(f));
                    }
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
                  isAdminDragging
                    ? 'border-[#003087] bg-blue-50/70'
                    : 'border-slate-300 hover:border-[#003087] bg-slate-50 hover:bg-slate-100/70'
                }`}
              >
                <input
                  ref={adminFileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      const f = e.target.files[0];
                      if (f.size > 10 * 1024 * 1024) {
                        setBookError('File exceeds 10 MB limit.');
                        return;
                      }
                      setAdminBookFile(f);
                      setBookError(null);
                      if (f.type.startsWith('image/')) {
                        setAdminFilePreview(URL.createObjectURL(f));
                      }
                    }
                  }}
                />
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#003087]">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#003087] hover:underline">Click to upload document</span>
                    <span className="text-xs text-slate-500"> or drag and drop</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">
                    PNG, JPG, WEBP, or PDF • Max 10 MB • Department-wise structured archive
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between p-3 rounded-xl border-2 border-blue-200 bg-blue-50/50">
                <div className="flex items-center gap-2.5 min-w-0">
                  {adminFilePreview ? (
                    <img
                      src={adminFilePreview}
                      alt="Preview"
                      className="w-10 h-10 object-cover rounded-lg border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-rose-100 border border-rose-200 text-rose-700 font-bold flex items-center justify-center text-xs shrink-0 font-mono">
                      PDF
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{adminBookFile.name}</p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      {(adminBookFile.size / (1024 * 1024)).toFixed(2)} MB • Ready for department archive
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => adminFileInputRef.current?.click()}
                    className="px-2 py-1 text-xs font-medium text-[#003087] hover:bg-blue-100/60 rounded-lg transition-colors"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (adminFilePreview) URL.revokeObjectURL(adminFilePreview);
                      setAdminBookFile(null);
                      setAdminFilePreview(null);
                      if (adminFileInputRef.current) adminFileInputRef.current.value = '';
                    }}
                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                  <input
                    ref={adminFileInputRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        const f = e.target.files[0];
                        if (f.size > 10 * 1024 * 1024) {
                          setBookError('File exceeds 10 MB limit.');
                          return;
                        }
                        setAdminBookFile(f);
                        setBookError(null);
                        if (f.type.startsWith('image/')) {
                          setAdminFilePreview(URL.createObjectURL(f));
                        }
                      }
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Responsive Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setBookModalOpen(false)}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-colors text-center"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBookingSubmitting || selectedAdminSlots.length === 0 || !adminBookFile}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-[#003087] hover:bg-[#002570] border-b-2 border-[#D4A017]/50 disabled:opacity-50 transition-all shadow-md active:scale-95 text-center"
            >
              {isBookingSubmitting
                ? 'Confirming...'
                : isReassigning
                ? 'Confirm Reassignment'
                : selectedAdminSlots.length === 3
                ? 'Confirm Full Day Booking'
                : selectedAdminSlots.length > 1
                ? `Confirm & Book ${selectedAdminSlots.length} Slots`
                : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Cancellation Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Administrative Booking Cancellation"
      >
        <form onSubmit={handleAdminCancel} className="space-y-4 font-sans">
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 space-y-1.5">
            <p className="font-bold">Administrative Override Action</p>
            <p className="leading-relaxed text-rose-700">
              Cancelling reference{' '}
              <strong className="font-mono text-[#003087]">{bookingToCancel?.bookingReference}</strong>{' '}
              will release the venue slot immediately. You can reassign this slot to another department anytime.
            </p>
          </div>

          <div>
            <label className="text-xs font-black text-slate-600 uppercase tracking-widest mb-1.5 block font-mono">
              Cancellation Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full bg-slate-50 border-2 border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-[#003087] rounded-xl px-3 py-2 placeholder-slate-400 resize-none"
              placeholder="e.g. Venue reallocated for NAAC inspection / Institutional Governing Assembly"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCancelModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={isCancelling}
              className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 transition-colors shadow-sm"
            >
              {isCancelling ? 'Revoking...' : 'Force Revoke Slot'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Details Modal with Cancellation Records & Contact Info */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title="Booking Details"
        maxWidth="lg"
      >
        {selectedBooking && (
          <div className="space-y-4 text-xs font-sans">
            <div className="bg-blue-50 border border-blue-200 p-3.5 rounded-2xl flex justify-between items-center">
              <span className="font-mono font-bold text-sm text-[#003087]">{selectedBooking.bookingReference}</span>
              <StatusBadge status={selectedBooking.status} />
            </div>

            {/* Pending Cancellation Review Prompt Banner */}
            {selectedBooking.status === 'CANCELLATION_REQUESTED' && (
              <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-200 text-xs text-amber-900 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5 text-[11px]">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    Cancellation Request Pending Administrative Action
                  </span>
                  {selectedBooking.cancellationRequest?.requestedAt && (
                    <span className="font-mono text-[10px] text-amber-700">
                      {formatDateIST(selectedBooking.cancellationRequest.requestedAt)}
                    </span>
                  )}
                </div>
                <div className="bg-white/90 p-3 rounded-xl border border-amber-200">
                  <span className="font-bold text-amber-900 block mb-0.5">Submitted Justification:</span>
                  <p className="italic text-amber-800 text-xs leading-relaxed">
                    &ldquo;{selectedBooking.cancellationRequest?.reason}&rdquo;
                  </p>
                </div>
                <div className="pt-2 border-t border-amber-200/80 flex justify-end">
                  <button
                    onClick={() => {
                      setDetailModalOpen(false);
                      setBookingToReview(selectedBooking);
                      setAdminRemarks('');
                      setReviewError(null);
                      setReviewModalOpen(true);
                    }}
                    className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs uppercase tracking-wider shadow-sm transition-all"
                  >
                    Process Cancellation Request &rarr;
                  </button>
                </div>
              </div>
            )}

            {/* Prominent Cancellation Details Banner */}
            {selectedBooking.status === 'CANCELLED' && (
              <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-200 text-xs text-rose-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-rose-900 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    Slot Revoked &amp; Available for Reassignment
                  </span>
                  {selectedBooking.cancelledAt && (
                    <span className="font-mono text-[10px] text-rose-600">
                      {formatDateIST(selectedBooking.cancelledAt)} &bull; {new Date(selectedBooking.cancelledAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
                <div>
                  <span className="font-semibold text-rose-900">Revocation Reason: </span>
                  <span className="italic text-rose-700">&ldquo;{selectedBooking.cancellationReason || 'No formal reason recorded'}&rdquo;</span>
                </div>
                {selectedBooking.cancelledBy && (
                  <div className="text-[11px] text-rose-600 font-mono">
                    Authorized by: @{selectedBooking.cancelledBy.username} ({selectedBooking.cancelledBy.role})
                  </div>
                )}
                <div className="pt-2 border-t border-rose-200/80 flex justify-end">
                  <button
                    onClick={() => handleOpenReassign(selectedBooking)}
                    className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider shadow-sm transition-all"
                  >
                    Reassign This Slot Now &rarr;
                  </button>
                </div>
              </div>
            )}

            <div className="divide-y divide-slate-100 border border-slate-200 bg-white rounded-2xl overflow-hidden">
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500">Department:</span>
                <span className="font-bold text-slate-800">{selectedBooking.department?.name || selectedBooking.branch}</span>
              </div>
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500">Venue:</span>
                <span className="font-bold text-slate-800">{selectedBooking.venue?.name}</span>
              </div>
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500">Booking Date:</span>
                <span className="font-bold text-slate-800">{formatDateIST(selectedBooking.bookingDate)}</span>
              </div>
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500">Time Window:</span>
                <span className="font-bold font-mono text-[#D4A017]">{selectedBooking.slotId} &bull; {selectedBooking.slotLabel}</span>
              </div>
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500">Faculty Coordinator:</span>
                <span className="font-bold text-slate-800">{selectedBooking.bookedBy}</span>
              </div>
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500">Mobile Number:</span>
                <span className="font-bold font-mono text-slate-800">{selectedBooking.contactPhone || 'Not recorded'}</span>
              </div>
              <div className="flex justify-between p-3.5">
                <span className="text-slate-500">Official Email:</span>
                <span className="font-mono text-slate-700">{selectedBooking.contactEmail || 'Not recorded'}</span>
              </div>
              <div className="p-3.5">
                <span className="text-slate-500 block mb-1">Event Purpose:</span>
                <span className="font-bold text-slate-800 text-sm block mb-1">{selectedBooking.purpose?.title}</span>
                <p className="text-slate-600 leading-relaxed">{selectedBooking.purpose?.description}</p>
              </div>

              {/* Supporting Document / Poster Viewer */}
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
                    <span>View File</span>
                  </a>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                {selectedBooking.status === 'CANCELLED' && (
                  <button
                    type="button"
                    onClick={() => handleOpenReassign(selectedBooking)}
                    className="px-4 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-xl text-xs font-bold transition-colors"
                  >
                    Reassign Slot
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailModalOpen(false)}
                className="bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:border-[#003087] rounded-xl px-4 py-2 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Cancellation Review Modal (Super Admin Approves / Rejects) ── */}
      <Modal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title="Review Cancellation Request"
        maxWidth="md"
      >
        {bookingToReview && (
          <div className="space-y-4 text-xs font-sans">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-sm text-[#003087]">
                  {bookingToReview.bookingReference}
                </span>
                <span className="text-[10px] uppercase font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                  Pending Review
                </span>
              </div>
              <p className="text-slate-700 text-xs">
                Requested by <strong>{bookingToReview.bookedBy}</strong> ({bookingToReview.department?.name || bookingToReview.branch}) for <strong>{bookingToReview.venue?.name}</strong> on {formatDateIST(bookingToReview.bookingDate)}.
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-1.5">
              <span className="text-[11px] font-black text-slate-600 uppercase tracking-widest block font-mono">
                Department's Stated Reason:
              </span>
              <p className="text-slate-800 italic bg-white p-3 rounded-lg border border-slate-200 leading-relaxed text-xs">
                &ldquo;{bookingToReview.cancellationRequest?.reason}&rdquo;
              </p>
            </div>

            {bookingToReview.documentAttachment && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-blue-50/60 border border-blue-200">
                <div className="min-w-0 pr-2">
                  <span className="text-[10px] font-bold text-[#003087] uppercase tracking-wider block">
                    Attached Supporting Poster / Document:
                  </span>
                  <span className="text-xs text-slate-700 font-mono truncate block">
                    {bookingToReview.documentAttachment.originalName}
                  </span>
                </div>
                <a
                  href={getDocumentUrl(bookingToReview.documentAttachment.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold rounded-lg transition-colors shrink-0"
                >
                  View Poster
                </a>
              </div>
            )}

            {reviewError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-semibold">
                {reviewError}
              </div>
            )}

            <div>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-1.5 font-mono">
                Administrator Remarks <span className="text-rose-500 font-normal">(Required if rejecting)</span>
              </label>
              <textarea
                rows={2}
                value={adminRemarks}
                onChange={(e) => setAdminRemarks(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-[#003087] resize-none"
                placeholder="e.g. Schedule approved for release / Rejection remarks explaining reason..."
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setReviewModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200"
              >
                Close
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isApproving || isRejecting}
                  onClick={async () => {
                    if (!adminRemarks.trim() || adminRemarks.trim().length < 5) {
                      setReviewError('Please provide administrative remarks of at least 5 characters to reject.');
                      return;
                    }
                    setIsRejecting(true);
                    setReviewError(null);
                    try {
                      await bookingsApi.rejectCancellation(bookingToReview.id, adminRemarks.trim());
                      setReviewModalOpen(false);
                      setSuccessToast(`Cancellation request rejected. Booking ${bookingToReview.bookingReference} remains confirmed.`);
                      setTimeout(() => setSuccessToast(null), 5000);
                      fetchBookings();
                    } catch (err: any) {
                      setReviewError(err.message || 'Failed to reject cancellation request');
                    } finally {
                      setIsRejecting(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                >
                  {isRejecting ? 'Rejecting...' : 'Reject Request'}
                </button>

                <button
                  type="button"
                  disabled={isApproving || isRejecting}
                  onClick={async () => {
                    setIsApproving(true);
                    setReviewError(null);
                    try {
                      await bookingsApi.approveCancellation(bookingToReview.id);
                      setReviewModalOpen(false);
                      setSuccessToast(`Cancellation approved. Booking ${bookingToReview.bookingReference} cancelled & slot released.`);
                      setTimeout(() => setSuccessToast(null), 5000);
                      fetchBookings();
                    } catch (err: any) {
                      setReviewError(err.message || 'Failed to approve cancellation');
                    } finally {
                      setIsApproving(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 border-b-2 border-emerald-800 transition-colors shadow-xs"
                >
                  {isApproving ? 'Approving...' : 'Approve & Release Slot'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
