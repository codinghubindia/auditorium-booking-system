import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.js';
import { bookingsApi } from '../../api/bookings.api.js';
import { venuesApi } from '../../api/venues.api.js';
import { availabilityApi } from '../../api/availability.api.js';
import { Booking, Venue, DayBookingSummary } from '../../types/index.js';
import { formatDateIST, getTodayIST } from '../../lib/utils.js';
import { StatusBadge } from '../../components/common/StatusBadge.js';
import { LoadingSpinner } from '../../components/common/LoadingSpinner.js';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [upcomingBookings, setUpcomingBookings] = useState<Booking[]>([]);
  const [todaysBookings, setTodaysBookings] = useState<DayBookingSummary[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const todayStr = getTodayIST();
        const [bookingsRes, venuesRes, availRes] = await Promise.all([
          bookingsApi.getBookings({ status: 'CONFIRMED', from: todayStr, limit: 5 }),
          venuesApi.getActiveVenues(),
          availabilityApi.getAvailability(todayStr).catch(() => null),
        ]);
        setUpcomingBookings(bookingsRes.bookings);
        setTotalCount(bookingsRes.pagination.totalCount);
        setVenues(venuesRes);
        if (availRes?.bookingsOfTheDay) {
          setTodaysBookings(availRes.bookingsOfTheDay);
        }
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 font-sans">

      {/* ── Hero Banner ─────────────────────────────────────────── */}
      <section
        aria-label="Department Overview"
        className="relative rounded-2xl bg-[#003087] text-white p-7 sm:p-10 shadow-xl shadow-blue-950/20 overflow-hidden anim-fade-up"
      >
        {/* Subtle background geometry */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 right-32 w-60 h-60 bg-[#D4A017]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-4 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-[#D4A017]/40 to-transparent pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-[#D4A017]/20 text-[#D4A017] border border-[#D4A017]/30">
                {user?.department?.code || 'DEPT'}
              </span>
              <span className="text-[11px] text-blue-200 font-medium uppercase tracking-wider">
                Global Academy of Technology &bull; Bengaluru
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              {user?.department?.name || 'Department Console'}
            </h1>

            <p className="text-sm text-blue-100 leading-relaxed max-w-lg">
              Institutional venue reservation suite for academic symposiums, guest keynotes, and campus conferences.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <Link
              to="/app/availability"
              className="px-6 py-3 rounded-xl bg-[#D4A017] hover:bg-amber-500 text-white text-sm font-bold uppercase tracking-wider text-center shadow-lg shadow-amber-900/30 active:scale-95 transition-all border-b-2 border-amber-700/40"
            >
              Reserve a Hall
            </Link>
            <Link
              to="/app/my-bookings"
              className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold uppercase tracking-wider text-center border border-white/20 hover:border-white/40 transition-all"
            >
              My Bookings
            </Link>
          </div>
        </div>
      </section>

      {/* ── KPI Tiles ───────────────────────────────────────────── */}
      <section aria-label="Key Performance Metrics" className="grid grid-cols-1 sm:grid-cols-3 gap-5 anim-fade-up anim-fade-up-d1">
        {/* Tile 1 */}
        <div className="relative p-7 rounded-2xl bg-white border border-slate-200 shadow-sm card-hover overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50 rounded-full -translate-y-8 translate-x-8 group-hover:bg-blue-100 transition-colors" />
          <span className="text-xs font-bold text-slate-500 uppercase tracking-widest block relative z-10">
            Upcoming Bookings
          </span>
          <div className="text-5xl font-black text-[#003087] mt-3 font-mono anim-count-up relative z-10">
            {totalCount}
          </div>
          <p className="text-sm text-slate-500 mt-2 relative z-10">Confirmed reservations from today onward</p>
          <div className="mt-4 h-1 w-12 rounded-full bg-[#D4A017] relative z-10" />
        </div>

        {/* Tile 2 */}
        <div className="relative p-7 rounded-2xl bg-white border border-slate-200 shadow-sm card-hover overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-50 rounded-full -translate-y-8 translate-x-8 group-hover:bg-amber-100 transition-colors" />
          <span className="text-xs font-bold text-slate-500 uppercase tracking-widest block relative z-10">
            Campus Venues Available
          </span>
          <div className="text-5xl font-black text-[#003087] mt-3 font-mono anim-count-up relative z-10">
            {venues.length}
          </div>
          <p className="text-sm text-slate-500 mt-2 relative z-10">Auditoriums, seminar rooms, amphitheatre &amp; labs</p>
          <div className="mt-4 h-1 w-12 rounded-full bg-[#D4A017] relative z-10" />
        </div>

        {/* Tile 3 */}
        <div className="relative p-7 rounded-2xl bg-white border border-slate-200 shadow-sm card-hover overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-50 rounded-full -translate-y-8 translate-x-8 group-hover:bg-emerald-100 transition-colors" />
          <span className="text-xs font-bold text-slate-500 uppercase tracking-widest block relative z-10">
            Daily Academic Windows
          </span>
          <div className="text-5xl font-black text-[#003087] mt-3 font-mono anim-count-up relative z-10">
            3
          </div>
          <p className="text-sm text-slate-500 mt-2 relative z-10 font-mono">09:00–11:00 &bull; 11:00–13:00 &bull; 13:00–17:00</p>
          <div className="mt-4 h-1 w-12 rounded-full bg-[#D4A017] relative z-10" />
        </div>
      </section>

      {/* ── Campus Venues Directory ──────────────────────────────── */}
      <section aria-label="Campus Venues Directory" className="space-y-4 anim-fade-up anim-fade-up-d2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#003087]">
              Campus Venue Infrastructure
              <span className="ml-2 text-sm font-semibold text-slate-400">({venues.length} Facilities)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Available facilities across Global Academy of Technology</p>
          </div>
          <Link to="/app/availability" className="text-xs font-semibold text-[#003087] hover:text-[#002570] hover:underline underline-offset-2">
            View Live Schedule &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {venues.map((v) => (
            <div
              key={v.id}
              className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm space-y-2.5 card-hover group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-[#003087] border border-blue-200">
                  {v.code}
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm" title="Active Venue" />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-800 truncate" title={v.name}>
                  {v.name}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                  Academic Facility &bull; Active
                </p>
              </div>

              <Link
                to="/app/availability"
                className="block text-center py-2 rounded-lg bg-blue-50 hover:bg-[#003087] text-xs font-semibold text-[#003087] hover:text-white border border-blue-200 hover:border-[#003087] transition-all"
              >
                Check Slot
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* ── Upcoming Department Reservations ────────────────────── */}
      <section
        aria-label="Upcoming Department Reservations"
        className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden anim-fade-up anim-fade-up-d3"
      >
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="text-base font-bold text-[#003087]">Upcoming Reservations</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Authorized bookings under {user?.department?.name || 'your department'}
            </p>
          </div>
          <Link
            to="/app/my-bookings"
            className="text-xs font-semibold text-[#003087] hover:text-[#002570] hover:underline underline-offset-2"
          >
            All Bookings &rarr;
          </Link>
        </div>

        <div className="p-6">
          {isLoading ? (
            <div className="py-12 text-center">
              <LoadingSpinner size="md" />
              <div className="text-xs text-slate-400 mt-2">Retrieving reservation schedule...</div>
            </div>
          ) : upcomingBookings.length === 0 ? (
            <div className="py-14 text-center max-w-sm mx-auto space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#003087] mx-auto flex items-center justify-center font-black text-lg border border-blue-200">
                0
              </div>
              <h3 className="text-sm font-bold text-slate-800">No Upcoming Reservations</h3>
              <p className="text-xs text-slate-500">
                Your department has no upcoming hall bookings. Reserve an auditorium or seminar room anytime.
              </p>
              <Link
                to="/app/availability"
                className="inline-block mt-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-[#003087] hover:bg-[#002570] border-b-2 border-[#D4A017]/50 transition-all shadow-md active:scale-95"
              >
                Reserve a Slot Now
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingBookings.map((b) => (
                <div
                  key={b.id}
                  className="py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 hover:bg-slate-50 rounded-xl px-3 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] font-bold text-[#003087] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                        {b.bookingReference}
                      </span>
                      <StatusBadge status={b.status} />
                    </div>

                    <h3 className="text-sm font-bold text-slate-800">{b.purpose?.title}</h3>

                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold text-slate-700">{b.venue?.name}</span>
                      <span>&bull;</span>
                      <span>{formatDateIST(b.bookingDate)}</span>
                      <span>&bull;</span>
                      <span className="font-mono text-[#D4A017] font-semibold">{b.slotLabel}</span>
                      <span>&bull;</span>
                      <span>Coordinator: <strong className="text-slate-700">{b.bookedBy}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      to="/app/my-bookings"
                      className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-[#003087] hover:bg-[#002570] border-b-2 border-[#D4A017]/40 transition-all shadow-sm active:scale-95"
                    >
                      Manage
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── Campus Bookings of the Day ───────────────────────────── */}
      <section
        aria-label="Campus Bookings of the Day"
        className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden anim-fade-up anim-fade-up-d4"
      >
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-mono text-emerald-700 uppercase tracking-widest font-bold">
                Live Daily Roster
              </span>
            </div>
            <h2 className="text-base font-bold text-[#003087]">
              Campus Bookings of the Day
              <span className="ml-2 text-sm font-semibold text-slate-400">({todaysBookings.length} Scheduled)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Today's scheduled events across all departments
            </p>
          </div>
          <Link
            to="/app/availability"
            className="text-xs font-semibold text-[#003087] hover:text-[#002570] hover:underline underline-offset-2"
          >
            Check All Venues &rarr;
          </Link>
        </div>

        <div className="p-6">
          {todaysBookings.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              No institutional events scheduled across campus for today. All venue slots are clear.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {todaysBookings.map((b) => (
                <div
                  key={b.id}
                  className={`p-4 rounded-xl border transition-all ${
                    b.isOwner
                      ? 'border-[#D4A017]/50 bg-amber-50'
                      : 'border-slate-200 bg-white hover:border-blue-200 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="font-mono text-[10px] font-bold text-[#003087] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      {b.bookingReference}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-slate-600">
                      {b.slotLabel}
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-slate-800 truncate" title={b.purposeTitle}>
                    {b.purposeTitle}
                  </h4>

                  <div className="text-[11px] text-slate-400 mt-2.5 flex items-center justify-between pt-2.5 border-t border-slate-100">
                    <span className="font-semibold text-slate-600">{b.deptCode} &bull; {b.deptName}</span>
                    <span className="text-slate-400 font-mono text-[10px]">{b.bookedBy}</span>
                  </div>
                  {b.isOwner && (
                    <div className="mt-2 text-[10px] font-bold text-[#D4A017] uppercase tracking-wider">
                      Your Department&apos;s Reservation
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
