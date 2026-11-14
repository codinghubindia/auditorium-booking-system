import React, { useState, useEffect, useMemo } from 'react';
import { adminApi } from '../../api/admin.api.js';
import { Department } from '../../types/index.js';
import { DepartmentModal } from '../../components/admin/DepartmentModal.js';
import { Modal } from '../../components/common/Modal.js';
import { LoadingSpinner } from '../../components/common/LoadingSpinner.js';

const filterBtnCls = (active: boolean, color: 'navy' | 'emerald' | 'rose') => {
  const activeMap = {
    navy: 'bg-[#003087] text-white border-[#003087]',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-300',
    rose: 'bg-rose-50 text-rose-700 border-rose-300',
  };
  return `px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
    active ? activeMap[color] : 'bg-white text-slate-500 border-slate-200 hover:border-[#003087]/40'
  }`;
};

export const DepartmentsManagementPage: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deptToDelete, setDeptToDelete] = useState<Department | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchDepartments = async () => {
    setIsLoading(true);
    try {
      const data = await adminApi.getDepartments();
      setDepartments(data);
    } catch (err) {
      console.error('Failed to load departments:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  const handleToggleStatus = async (dept: Department) => {
    const nextStatus = !dept.isActive;
    try {
      await adminApi.toggleDepartmentStatus(dept.id, nextStatus);
      fetchDepartments();
    } catch (err: any) {
      alert(err.message || 'Failed to update department status');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deptToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await adminApi.deleteDepartment(deptToDelete.id);
      setDeleteModalOpen(false);
      setDeptToDelete(null);
      fetchDepartments();
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete department. It may have active confirmed bookings.');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredDepartments = useMemo(() => {
    return departments.filter((d) => {
      const matchesSearch =
        d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.code.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && d.isActive) ||
        (statusFilter === 'INACTIVE' && !d.isActive);
      return matchesSearch && matchesStatus;
    });
  }, [departments, searchQuery, statusFilter]);

  const activeCount = useMemo(() => departments.filter((d) => d.isActive).length, [departments]);
  const inactiveCount = departments.length - activeCount;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 anim-fade-up">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-black text-[#003087] uppercase tracking-widest font-mono bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
              Institutional Academic Registry
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#003087] tracking-tight">
            Academic Departments ({departments.length} Units)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Global Academy of Technology academic departments, authorized delegates, and unit credentials.
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="px-5 py-2.5 rounded-2xl bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold uppercase tracking-wider border-b-2 border-[#D4A017]/50 shadow-md active:scale-95 transition-all self-start sm:self-auto"
        >
          + Register Department
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 anim-fade-up">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search departments by name or code (e.g. CSE, ISE)..."
            className="w-full px-4 py-2 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-800 placeholder-slate-400 text-xs focus:outline-none focus:border-[#003087] focus:ring-2 focus:ring-[#003087]/10 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs font-bold"
            >
              ✕
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setStatusFilter('ALL')} className={filterBtnCls(statusFilter === 'ALL', 'navy')}>
            All ({departments.length})
          </button>
          <button onClick={() => setStatusFilter('ACTIVE')} className={filterBtnCls(statusFilter === 'ACTIVE', 'emerald')}>
            Active ({activeCount})
          </button>
          <button onClick={() => setStatusFilter('INACTIVE')} className={filterBtnCls(statusFilter === 'INACTIVE', 'rose')}>
            Inactive ({inactiveCount})
          </button>
        </div>
      </div>

      {/* Departments Table */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden anim-fade-up">
        {isLoading ? (
          <div className="py-24 text-center">
            <LoadingSpinner size="lg" />
            <div className="text-xs text-slate-400 mt-2 font-medium">Loading academic departments...</div>
          </div>
        ) : filteredDepartments.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs font-medium space-y-2">
            <div>No academic departments found matching your criteria.</div>
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); setStatusFilter('ALL'); }}
                className="text-[#003087] hover:text-[#002570] font-semibold hover:underline"
              >
                Clear Search Filter
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-4 px-6">Department Name</th>
                    <th className="py-4 px-6">Code</th>
                    <th className="py-4 px-6">Default Login Account</th>
                    <th className="py-4 px-6">Status</th>
                    <th className="py-4 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDepartments.map((d) => (
                    <tr key={d.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="py-4 px-6 font-semibold text-slate-800">{d.name}</td>
                      <td className="py-4 px-6">
                        <span className="font-mono font-bold text-[#003087] bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                          {d.code}
                        </span>
                      </td>
                      <td className="py-4 px-6 font-mono">
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] text-slate-600">
                          {d.user?.username ? `@${d.user.username}` : 'No account linked'}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        {d.isActive ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Active Unit
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500 border border-slate-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            Suspended
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleToggleStatus(d)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                              d.isActive
                                ? 'text-amber-700 bg-amber-50 border-amber-200 hover:bg-amber-100'
                                : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {d.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            onClick={() => { setDeptToDelete(d); setDeleteError(null); setDeleteModalOpen(true); }}
                            className="px-2.5 py-1 text-rose-600 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold transition-colors hover:bg-rose-100"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="sm:hidden divide-y divide-slate-100 p-4 space-y-3">
              {filteredDepartments.map((d) => (
                <div key={d.id} className="pt-3 first:pt-0 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-800 text-sm">{d.name}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono text-[#003087] font-bold text-[10px] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          {d.code}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {d.user?.username ? `@${d.user.username}` : 'No account'}
                        </span>
                      </div>
                    </div>
                    {d.isActive ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-slate-100 text-slate-500 border border-slate-200">
                        Suspended
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleToggleStatus(d)}
                      className={`flex-1 py-1.5 text-center rounded-xl text-xs font-semibold border ${
                        d.isActive
                          ? 'text-amber-700 bg-amber-50 border-amber-200'
                          : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                      }`}
                    >
                      {d.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      onClick={() => { setDeptToDelete(d); setDeleteError(null); setDeleteModalOpen(true); }}
                      className="py-1.5 px-3 text-rose-600 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Department Registration Modal */}
      <DepartmentModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={fetchDepartments}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete Academic Department"
      >
        <div className="space-y-4 font-sans">
          {deleteError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
              {deleteError}
            </div>
          )}

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="text-xs text-slate-500">Department to be Deleted:</div>
            <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span>{deptToDelete?.name}</span>
              <span className="font-mono text-xs text-[#003087] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                {deptToDelete?.code}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Are you sure you want to permanently remove this academic department?
            <br />
            <strong className="text-rose-600">Notice:</strong> Any user accounts assigned to this branch will be unlinked, and departments with active confirmed reservations cannot be deleted until those events conclude or are cancelled.
          </p>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setDeleteModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 transition-all shadow-md active:scale-95"
            >
              {isDeleting ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
