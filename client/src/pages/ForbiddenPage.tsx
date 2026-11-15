import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';

export const ForbiddenPage: React.FC = () => {
  const { user } = useAuth();

  const homePath = user
    ? user.role === 'SUPER_ADMIN'
      ? '/admin/dashboard'
      : '/app/dashboard'
    : '/login';

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12 font-sans">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-slate-200/80 text-center relative overflow-hidden anim-fade-up">
        {/* Accent top gradient */}
        <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-600 via-[#D4A017] to-rose-600" />

        {/* 403 Visual Monogram */}
        <div className="relative inline-flex items-center justify-center mb-6 mt-2">
          <div className="text-7xl sm:text-8xl font-black text-[#003087] tracking-tighter select-none font-mono opacity-90">
            4<span style={{ color: 'transparent', WebkitTextStroke: '2.5px #D4A017' }}>0</span>3
          </div>
        </div>

        {/* Status Pill */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-mono font-bold uppercase tracking-widest mb-3">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
          HTTP 403 · Access Restricted
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-[#003087] tracking-tight mb-2">
          Restricted Portal Resource
        </h2>
        <p className="text-sm text-slate-500 leading-relaxed mb-6">
          Your current account profile (<span className="font-mono font-semibold text-slate-700">{user?.role || 'ANONYMOUS'}</span>) does not possess the institutional privileges required to view this console view.
        </p>

        {/* User Role Card */}
        {user && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs mb-8">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <span>Signed In As:</span>
              <span className="font-mono font-bold text-[#003087]">@{user.username}</span>
            </div>
            <div className="flex items-center justify-between text-slate-500">
              <span>Department Code:</span>
              <span className="font-bold text-amber-800">{user.department?.code || (user.role === 'SUPER_ADMIN' ? 'CENTRAL_ADMIN' : 'GENERAL')}</span>
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div className="space-y-3">
          <Link
            to={homePath}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold uppercase tracking-wider shadow-md hover:shadow-lg transition-all border-b-2 border-[#D4A017]/40 active:scale-95"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span>Return to Authorized Dashboard</span>
          </Link>
        </div>

        {/* Footer Reference */}
        <div className="mt-8 pt-4 border-t border-slate-100 text-[10px] text-slate-400 font-mono">
          Security Policy &bull; Role-Based Access Control Enforced
        </div>
      </div>
    </div>
  );
};

