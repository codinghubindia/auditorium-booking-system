import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext.js';
import { adminApi } from '../../api/admin.api.js';
import { User, Department } from '../../types/index.js';
import { ResetPasswordModal } from '../../components/admin/ResetPasswordModal.js';
import { UserModal } from '../../components/admin/UserModal.js';
import { Modal } from '../../components/common/Modal.js';
import { LoadingSpinner } from '../../components/common/LoadingSpinner.js';

const filterBtnCls = (active: boolean, color: 'navy' | 'blue' | 'amber') => {
  const activeMap = {
    navy: 'bg-[#003087] text-white border-[#003087]',
    blue: 'bg-blue-50 text-blue-700 border-blue-300',
    amber: 'bg-amber-50 text-amber-700 border-amber-300',
  };
  return `px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
    active ? activeMap[color] : 'bg-white text-slate-500 border-slate-200 hover:border-[#003087]/40'
  }`;
};

export const UsersManagementPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'DEPARTMENT_USER' | 'SUPER_ADMIN'>('ALL');

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<User | null>(null);

  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchUsersAndDepts = async () => {
    setIsLoading(true);
    try {
      const [uData, dData] = await Promise.all([
        adminApi.getUsers(),
        adminApi.getDepartments(),
      ]);
      setUsers(uData);
      setDepartments(dData);
    } catch (err) {
      console.error('Failed to load user management data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsersAndDepts();
  }, []);

  const handleOpenCreate = () => { setUserToEdit(null); setUserModalOpen(true); };
  const handleOpenEdit = (user: User) => { setUserToEdit(user); setUserModalOpen(true); };
  const handleOpenResetPwd = (user: User) => { setSelectedUser(user); setPwdModalOpen(true); };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    if (currentUser?.id === userToDelete.id) {
      setDeleteError('You cannot delete your own logged-in administrator account.');
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await adminApi.deleteUser(userToDelete.id);
      setDeleteModalOpen(false);
      setUserToDelete(null);
      fetchUsersAndDepts();
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete user account');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const deptName = u.department?.name || '';
      const deptCode = u.department?.code || '';
      const userEmail = u.email || '';
      const matchesSearch =
        u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        userEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
        deptName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        deptCode.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, searchQuery, roleFilter]);

  const delegateCount = useMemo(() => users.filter((u) => u.role === 'DEPARTMENT_USER').length, [users]);
  const adminCount = users.length - delegateCount;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 anim-fade-up">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-black text-[#003087] uppercase tracking-widest font-mono bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
              Identity & Access Governance
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#003087] tracking-tight">
            System User Accounts ({users.length} Users)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Authorized login accounts, role assignments, and security administration for campus staff and delegates.
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="px-5 py-2.5 rounded-2xl bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold uppercase tracking-wider border-b-2 border-[#D4A017]/50 shadow-md active:scale-95 transition-all self-start sm:self-auto"
        >
          + Add New User
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 anim-fade-up">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search accounts by username or department..."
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
          <button onClick={() => setRoleFilter('ALL')} className={filterBtnCls(roleFilter === 'ALL', 'navy')}>
            All ({users.length})
          </button>
          <button onClick={() => setRoleFilter('DEPARTMENT_USER')} className={filterBtnCls(roleFilter === 'DEPARTMENT_USER', 'blue')}>
            Delegates ({delegateCount})
          </button>
          <button onClick={() => setRoleFilter('SUPER_ADMIN')} className={filterBtnCls(roleFilter === 'SUPER_ADMIN', 'amber')}>
            Admins ({adminCount})
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden anim-fade-up">
        {isLoading ? (
          <div className="py-24 text-center">
            <LoadingSpinner size="lg" />
            <div className="text-xs text-slate-400 mt-2 font-medium">Loading user accounts...</div>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs font-medium space-y-2">
            <div>No accounts found matching your criteria.</div>
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); setRoleFilter('ALL'); }}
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
                    <th className="py-4 px-6">Account Username</th>
                    <th className="py-4 px-6">System Role</th>
                    <th className="py-4 px-6">Assigned Department</th>
                    <th className="py-4 px-6">Status</th>
                    <th className="py-4 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-4 px-6 font-mono font-bold text-slate-800">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                            <span>@{u.username}</span>
                            {isSelf && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-sans font-bold bg-blue-50 text-[#003087] border border-blue-200">
                                You
                              </span>
                            )}
                          </div>
                          <div className="mt-1 pl-4 font-sans font-medium text-[11px]">
                            {u.email ? (
                              <span className="text-slate-500">{u.email}</span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                2FA Email Missing
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          {u.role === 'SUPER_ADMIN' ? (
                            <span className="px-2.5 py-0.5 rounded-full font-mono font-bold text-[10px] bg-amber-50 text-amber-700 border border-amber-200">
                              SUPER ADMIN
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full font-mono font-bold text-[10px] bg-blue-50 text-blue-700 border border-blue-200">
                              DEPT DELEGATE
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-6 font-medium text-slate-600">
                          {u.department ? (
                            <div>
                              <span className="text-slate-800 font-semibold">{u.department.name}</span>{' '}
                              <span className="font-mono text-[10px] text-[#003087] font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                                {u.department.code}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Central Administration</span>
                          )}
                        </td>
                        <td className="py-4 px-6">
                          {u.isActive !== false ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Active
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
                              onClick={() => handleOpenEdit(u)}
                              className="px-2.5 py-1 text-slate-700 bg-white border border-slate-200 hover:border-[#003087] rounded-lg text-xs font-semibold transition-colors"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleOpenResetPwd(u)}
                              className="px-2.5 py-1 text-amber-700 bg-amber-50 border border-amber-200 rounded-lg text-xs font-semibold transition-colors hover:bg-amber-100"
                            >
                              Reset Key
                            </button>
                            <button
                              disabled={isSelf}
                              onClick={() => { setUserToDelete(u); setDeleteError(null); setDeleteModalOpen(true); }}
                              className="px-2.5 py-1 text-rose-600 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold transition-colors hover:bg-rose-100 disabled:opacity-30 disabled:pointer-events-none"
                              title={isSelf ? 'Cannot delete your own account' : 'Delete user'}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="sm:hidden divide-y divide-slate-100 p-4 space-y-3">
              {filteredUsers.map((u) => {
                const isSelf = currentUser?.id === u.id;
                return (
                  <div key={u.id} className="pt-3 first:pt-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono font-bold text-slate-800 text-sm flex items-center gap-1.5">
                          <span>@{u.username}</span>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-sans font-bold bg-blue-50 text-[#003087] border border-blue-200">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {u.department ? (
                            <span>{u.department.name} ({u.department.code})</span>
                          ) : (
                            <span className="text-slate-400">Central Admin</span>
                          )}
                        </div>
                        <div className="text-[11px] mt-0.5">
                          {u.email ? (
                            <span className="text-slate-500">{u.email}</span>
                          ) : (
                            <span className="text-rose-600 font-semibold">2FA Email Missing</span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {u.role === 'SUPER_ADMIN' ? (
                          <span className="px-2 py-0.5 rounded-full font-mono font-bold text-[9px] bg-amber-50 text-amber-700 border border-amber-200">
                            ADMIN
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full font-mono font-bold text-[9px] bg-blue-50 text-blue-700 border border-blue-200">
                            DELEGATE
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => handleOpenEdit(u)}
                        className="flex-1 py-1.5 text-center text-slate-700 bg-white border border-slate-200 hover:border-[#003087] rounded-xl text-xs font-semibold transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleOpenResetPwd(u)}
                        className="flex-1 py-1.5 text-center text-amber-700 bg-amber-50 border border-amber-200 rounded-xl text-xs font-semibold"
                      >
                        Reset Key
                      </button>
                      <button
                        disabled={isSelf}
                        onClick={() => { setUserToDelete(u); setDeleteError(null); setDeleteModalOpen(true); }}
                        className="py-1.5 px-3 text-rose-600 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold disabled:opacity-30"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Modals */}
      <UserModal
        isOpen={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        onSaved={fetchUsersAndDepts}
        userToEdit={userToEdit}
        departments={departments}
      />

      <ResetPasswordModal
        isOpen={pwdModalOpen}
        onClose={() => setPwdModalOpen(false)}
        user={selectedUser}
      />

      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete User Account"
      >
        <div className="space-y-4 font-sans">
          {deleteError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
              {deleteError}
            </div>
          )}

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="text-xs text-slate-500">Account to be Permanently Removed:</div>
            <div className="text-sm font-bold text-slate-800 font-mono flex items-center gap-2">
              <span>@{userToDelete?.username}</span>
              <span className="text-[10px] font-sans font-semibold text-slate-500">
                ({userToDelete?.department?.name || 'Central Administration'})
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Are you sure you want to permanently delete this user account?
            <br />
            The user will immediately lose authentication access to GAT VenueDesk. Existing bookings made by this user remain attributed to their academic department.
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
