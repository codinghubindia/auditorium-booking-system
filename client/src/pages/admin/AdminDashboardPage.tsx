import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../api/admin.api.js';
import { AdminDashboardData } from '../../types/index.js';
import { KpiCard } from '../../components/admin/KpiCard.js';
import { LoadingSpinner } from '../../components/common/LoadingSpinner.js';
import { formatDateIST } from '../../lib/utils.js';

export const AdminDashboardPage: React.FC = () => {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [storageData, setStorageData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [dashMetrics, storageStats] = await Promise.all([
          adminApi.getDashboardMetrics(),
          adminApi.getStorageStats(),
        ]);
        setData(dashMetrics);
        setStorageData(storageStats);
      } catch (err) {
        console.error('Failed to load admin dashboard:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  if (isLoading) {
    return (
      <div className="py-24 text-center">
        <LoadingSpinner size="lg" />
        <div className="text-xs text-slate-500 mt-2 font-medium">Aggregating institutional metrics...</div>
      </div>
    );
  }

  const summary = data?.summary;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 anim-fade-up">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-black text-[#003087] uppercase tracking-widest font-mono bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
              Central Administration Console
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#003087] tracking-tight">
            Institutional System Overview
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Campus venue utilization, active departments, live reservations, and database health.
          </p>
        </div>

        {/* Quick Action & Storage Pill */}
        <div className="flex items-center gap-3 self-start sm:self-auto flex-wrap">
          {storageData && (
            <div className="flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-blue-50 border border-blue-200 text-xs shadow-sm">
              <span className="text-slate-500 font-medium">Atlas Storage:</span>
              <span className="font-mono font-bold text-[#003087]">{storageData.usagePercentage}%</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                {storageData.healthStatus}
              </span>
            </div>
          )}
          <Link
            to="/admin/bookings"
            className="px-4 py-2 rounded-2xl bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold uppercase tracking-wider border-b-2 border-[#D4A017]/50 shadow-md active:scale-95 transition-all flex items-center gap-1.5"
          >
            <span>+ Book Venue / Day</span>
          </Link>
        </div>
      </div>

      {/* Quick-Action Operations Command Bar */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5 anim-fade-up anim-fade-up-d1">
        <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 px-1 font-mono">
          Administrative Operations Bar
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <Link
            to="/admin/venues"
            className="p-3 rounded-xl bg-slate-50 hover:bg-blue-50/40 border border-slate-200 hover:border-[#003087]/30 transition-all text-center group"
          >
            <div className="text-xs font-bold text-slate-700 group-hover:text-[#003087] transition-colors">
              Manage Venues
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
              {summary?.activeVenuesCount ?? 0} Facilities
            </div>
          </Link>

          <Link
            to="/admin/departments"
            className="p-3 rounded-xl bg-slate-50 hover:bg-blue-50/40 border border-slate-200 hover:border-[#003087]/30 transition-all text-center group"
          >
            <div className="text-xs font-bold text-slate-700 group-hover:text-[#003087] transition-colors">
              Departments
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
              {summary?.activeDeptsCount ?? 0} Registered
            </div>
          </Link>

          <Link
            to="/admin/users"
            className="p-3 rounded-xl bg-slate-50 hover:bg-blue-50/40 border border-slate-200 hover:border-[#003087]/30 transition-all text-center group"
          >
            <div className="text-xs font-bold text-slate-700 group-hover:text-[#003087] transition-colors">
              User Accounts
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
              Delegates &amp; Admins
            </div>
          </Link>

          <Link
            to="/admin/bookings"
            className="p-3 rounded-xl bg-slate-50 hover:bg-blue-50/40 border border-slate-200 hover:border-[#003087]/30 transition-all text-center group"
          >
            <div className="text-xs font-bold text-slate-700 group-hover:text-[#003087] transition-colors">
              Master Schedule
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
              {summary?.confirmedBookings || 0} Confirmed
            </div>
          </Link>

          <Link
            to="/admin/reports"
            className="p-3 rounded-xl bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-all text-center group col-span-2 sm:col-span-1"
          >
            <div className="text-xs font-bold text-[#003087] transition-colors">
              Reports &amp; Export
            </div>
            <div className="text-[10px] text-[#003087]/60 mt-0.5 font-mono">
              Excel (.xlsx) / CSV
            </div>
          </Link>
        </div>
      </div>

      {/* KPI Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4 anim-fade-up anim-fade-up-d2">
        <Link to="/admin/bookings" className="block transition-transform hover:scale-[1.02]">
          <KpiCard
            title="Total Bookings"
            value={summary?.totalBookings || 0}
            subtitle="Campus lifetime records"
          />
        </Link>
        <Link to="/admin/bookings" className="block transition-transform hover:scale-[1.02]">
          <KpiCard
            title="Confirmed"
            value={summary?.confirmedBookings || 0}
            subtitle="Valid active reservations"
          />
        </Link>
        <Link to="/admin/bookings" className="block transition-transform hover:scale-[1.02]">
          <KpiCard
            title="Cancelled"
            value={summary?.cancelledBookings || 0}
            subtitle="Released time slots"
          />
        </Link>
        <Link to="/admin/venues" className="block transition-transform hover:scale-[1.02]">
          <KpiCard
            title="Active Venues"
            value={summary?.activeVenuesCount || 0}
            subtitle="Auditoriums &amp; halls"
          />
        </Link>
        <Link to="/admin/departments" className="block transition-transform hover:scale-[1.02]">
          <KpiCard
            title="Departments"
            value={summary?.activeDeptsCount || 0}
            subtitle="Academic units registered"
          />
        </Link>
      </div>

      {/* Grid: Demand Analytics & Master Upcoming Reservations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 anim-fade-up anim-fade-up-d3">
        {/* Venue Demand */}
        <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Venue Demand &amp; Utilization
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">Confirmed reservation volume</p>
            </div>
            <Link to="/admin/venues" className="text-xs font-semibold text-[#003087] hover:text-[#002570]">
              Manage &rarr;
            </Link>
          </div>

          <div className="space-y-4">
            {data?.venueUtilization.map((v) => {
              const maxBookingRef = Math.max(1, ...data.venueUtilization.map((x) => x.confirmedCount));
              const pct = Math.round((v.confirmedCount / maxBookingRef) * 100);

              return (
                <div key={v.id} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-700">{v.name}</span>
                    <span className="font-mono text-[#003087] font-bold">
                      {v.confirmedCount} booking{v.confirmedCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#003087] rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Immediate Upcoming Reservations */}
        <div className="lg:col-span-2 bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-6 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Immediate Upcoming Campus Reservations
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">Earliest scheduled campus events</p>
              </div>
              <Link to="/admin/bookings" className="text-xs font-semibold text-[#003087] hover:text-[#002570]">
                Master Registry &rarr;
              </Link>
            </div>

            <div className="p-6">
              {data?.upcomingBookings.length === 0 ? (
                <div className="py-14 text-center text-xs text-slate-500">
                  No upcoming reservations scheduled across campus facilities.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data?.upcomingBookings.map((b) => (
                    <div key={b.id} className="py-3.5 flex items-center justify-between gap-4 hover:bg-blue-50/30 px-2 rounded-xl transition-colors">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-[#003087] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            {b.bookingReference}
                          </span>
                          <span className="font-bold text-xs text-slate-800">{b.purposeTitle}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                          <span className="font-medium text-slate-700">{b.venueName}</span>
                          <span>&bull;</span>
                          <span>{formatDateIST(b.bookingDate)}</span>
                          <span>&bull;</span>
                          <span className="font-mono text-[#D4A017] font-semibold">{b.slotLabel}</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="px-2.5 py-0.5 rounded text-[10px] font-bold font-mono bg-blue-50 text-[#003087] border border-blue-200">
                          {b.deptCode}
                        </span>
                        <div className="text-[10px] text-slate-500 mt-1 font-mono">{b.bookedBy}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Audit Log Activity Feed (Capped at 15 in database) */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 space-y-4 anim-fade-up anim-fade-up-d4">
        <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
          <div>
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Recent Institutional Audit Log (Last 15 Events)
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">Immutable administrative security stream</p>
          </div>
          <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 font-bold">
            Audit Stream Active
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {data?.recentLogs.map((log) => (
            <div key={log.id} className="py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-1 text-xs hover:bg-slate-50 px-2 rounded-xl transition-colors">
              <div className="flex items-center gap-2.5">
                <span className="font-mono font-bold text-[#003087] bg-blue-50 px-2.5 py-0.5 rounded text-[10px] border border-blue-200">
                  {log.action}
                </span>
                <span className="text-slate-500 text-[11px]">by</span>
                <span className="font-semibold text-slate-700">{log.actorRole}</span>
              </div>
              <span className="text-slate-400 text-[10px] font-mono">
                {new Date(log.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
