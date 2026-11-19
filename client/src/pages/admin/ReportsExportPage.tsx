import React, { useState, useEffect } from 'react';
import { reportsApi } from '../../api/reports.api.js';
import { venuesApi } from '../../api/venues.api.js';
import { adminApi } from '../../api/admin.api.js';
import { Venue, Department } from '../../types/index.js';
import { formatDateIST } from '../../lib/utils.js';
import { StatusBadge } from '../../components/common/StatusBadge.js';
import { LoadingSpinner } from '../../components/common/LoadingSpinner.js';

const selectCls = 'w-full px-3 py-2 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-[#003087] focus:ring-2 focus:ring-[#003087]/10 cursor-pointer transition-all';
const labelCls = 'block text-xs font-black text-slate-600 uppercase tracking-widest mb-1.5';

export const ReportsExportPage: React.FC = () => {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isExporting, setIsExporting] = useState<'xlsx' | 'csv' | null>(null);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [venueId, setVenueId] = useState('');
  const [status, setStatus] = useState('');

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

  const handlePreview = async () => {
    setIsLoadingPreview(true);
    try {
      const res = await reportsApi.getReportRecords({
        from: fromDate || undefined,
        to: toDate || undefined,
        departmentId: departmentId || undefined,
        venueId: venueId || undefined,
        status: status || undefined,
        limit: 25,
      });
      setRecords(res.records);
      setTotalCount(res.pagination.totalCount);
    } catch (err) {
      console.error('Failed to load report preview:', err);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  useEffect(() => {
    handlePreview();
  }, [fromDate, toDate, departmentId, venueId, status]);

  const handleExport = async (format: 'xlsx' | 'csv') => {
    setIsExporting(format);
    try {
      await reportsApi.downloadReport(
        {
          from: fromDate || undefined,
          to: toDate || undefined,
          departmentId: departmentId || undefined,
          venueId: venueId || undefined,
          status: status || undefined,
        },
        format
      );
    } catch (err: any) {
      alert(err.message || `Failed to export ${format.toUpperCase()}`);
    } finally {
      setIsExporting(null);
    }
  };

  const hasActiveFilters = Boolean(fromDate || toDate || departmentId || venueId || status);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 font-sans">

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 anim-fade-up">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-black text-[#003087] uppercase tracking-widest font-mono bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
              Data Intelligence & Audited Exports
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#003087] tracking-tight">
            Institutional Reports & Export
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Stream campus venue booking archives directly into certified Excel (.xlsx) and CSV spreadsheets.
          </p>
        </div>

        {/* Export Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => handleExport('xlsx')}
            disabled={isExporting !== null}
            className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider shadow-md transition-all disabled:opacity-50 flex items-center gap-2 active:scale-95"
          >
            {isExporting === 'xlsx' && <LoadingSpinner size="sm" className="border-white" />}
            <span>Export Excel (.xlsx)</span>
          </button>

          <button
            onClick={() => handleExport('csv')}
            disabled={isExporting !== null}
            className="px-4 py-2.5 rounded-2xl bg-white border border-slate-200 hover:border-[#003087] text-slate-700 text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-50 flex items-center gap-2 active:scale-95 shadow-sm"
          >
            {isExporting === 'csv' && <LoadingSpinner size="sm" />}
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Parameters */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5 sm:p-6 space-y-3.5 anim-fade-up">
        <div className="flex items-center justify-between">
          <div className="text-xs font-black text-slate-600 uppercase tracking-wider font-mono">
            Query Parameters &bull; {totalCount} matching records
          </div>
          {hasActiveFilters && (
            <button
              onClick={() => { setFromDate(''); setToDate(''); setDepartmentId(''); setVenueId(''); setStatus(''); }}
              className="text-xs font-semibold text-[#003087] hover:text-[#002570] transition-colors"
            >
              Reset Query ✕
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div>
            <label className={labelCls}>Start Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              style={{ colorScheme: 'light' }}
              className={`${selectCls} font-mono`}
            />
          </div>

          <div>
            <label className={labelCls}>End Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              style={{ colorScheme: 'light' }}
              className={`${selectCls} font-mono`}
            />
          </div>

          <div>
            <label className={labelCls}>Department</label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              style={{ colorScheme: 'light' }}
              className={selectCls}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Venue</label>
            <select
              value={venueId}
              onChange={(e) => setVenueId(e.target.value)}
              style={{ colorScheme: 'light' }}
              className={selectCls}
            >
              <option value="">All Venues</option>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>{v.name} ({v.code})</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Booking Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              style={{ colorScheme: 'light' }}
              className={selectCls}
            >
              <option value="">All Statuses</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLATION_REQUESTED">CANCELLATION REQUESTED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>
        </div>
      </div>

      {/* Preview Table */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden anim-fade-up">
        <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <h2 className="text-xs font-bold text-[#003087] uppercase tracking-wider font-mono">
              Dataset Preview ({records.length} of {totalCount} records)
            </h2>
          </div>
          <span className="text-[10px] font-mono text-slate-400">Stream Buffer: Active (Top 25)</span>
        </div>

        {isLoadingPreview ? (
          <div className="py-24 text-center">
            <LoadingSpinner size="lg" />
            <div className="text-xs text-slate-400 mt-2 font-medium">Generating spreadsheet preview...</div>
          </div>
        ) : records.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs font-medium">
            No matching booking records found for this query filter.
          </div>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="block sm:hidden divide-y divide-slate-100">
              {records.map((r) => (
                <div key={r.id} className="p-4 space-y-3 hover:bg-blue-50/40 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#003087] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200 text-xs">
                      {r.bookingReference}
                    </span>
                    <StatusBadge status={r.status} />
                  </div>

                  <div>
                    <div className="text-slate-800 font-bold text-sm leading-snug">{r.purposeTitle}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {r.departmentName} <span className="font-mono font-bold text-[#003087]">({r.departmentCode})</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Venue</div>
                      <div className="text-slate-700 font-medium">{r.venueName}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Coordinator</div>
                      <div className="text-slate-600 truncate">{r.bookedBy}</div>
                    </div>
                    <div className="col-span-2">
                      <div className="text-[10px] text-slate-400 uppercase font-mono">Date & Slot</div>
                      <div className="text-slate-800 font-medium">
                        {formatDateIST(r.bookingDate)}{' '}
                        <span className="font-mono text-[#D4A017] text-[10px] font-semibold">({r.slotLabel})</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-4 px-6">Reference</th>
                    <th className="py-4 px-6">Department</th>
                    <th className="py-4 px-6">Venue</th>
                    <th className="py-4 px-6">Date & Slot</th>
                    <th className="py-4 px-6">Faculty Coordinator</th>
                    <th className="py-4 px-6">Event Title</th>
                    <th className="py-4 px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((r) => (
                    <tr key={r.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="py-4 px-6">
                        <span className="font-mono font-bold text-[#003087] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                          {r.bookingReference}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-slate-800 font-medium">{r.departmentName} ({r.departmentCode})</td>
                      <td className="py-4 px-6 text-slate-700">{r.venueName} ({r.venueCode})</td>
                      <td className="py-4 px-6">
                        <div className="font-semibold text-slate-800">{formatDateIST(r.bookingDate)}</div>
                        <div className="text-[10px] font-mono text-[#D4A017] font-semibold">{r.slotLabel}</div>
                      </td>
                      <td className="py-4 px-6 text-slate-600">{r.bookedBy}</td>
                      <td className="py-4 px-6 max-w-xs truncate font-semibold text-slate-800" title={r.purposeTitle}>
                        {r.purposeTitle}
                      </td>
                      <td className="py-4 px-6">
                        <StatusBadge status={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
