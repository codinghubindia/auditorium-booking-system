import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';

export const NotFoundPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const homePath = user
    ? user.role === 'SUPER_ADMIN'
      ? '/admin/dashboard'
      : '/app/dashboard'
    : '/login';

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12 font-sans">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-slate-200/80 text-center relative overflow-hidden anim-fade-up">
        {/* Accent top gradient */}
        <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#003087] via-[#D4A017] to-[#003087]" />

        {/* 404 Visual Monogram */}
        <div className="relative inline-flex items-center justify-center mb-6 mt-2">
          <div className="text-7xl sm:text-8xl font-black text-[#003087] tracking-tighter select-none font-mono opacity-90">
            4<span style={{ color: 'transparent', WebkitTextStroke: '2.5px #D4A017' }}>0</span>4
          </div>
        </div>

        {/* Status Pill */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-mono font-bold uppercase tracking-widest mb-3">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
          HTTP 404 · Resource Not Located
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-[#003087] tracking-tight mb-2">
          Page Not Found
        </h2>
        <p className="text-sm text-slate-500 leading-relaxed mb-8">
          The auditorium desk resource or address you navigated to does not exist, has been archived, or was moved.
        </p>

        {/* Action Controls */}
        <div className="space-y-3">
          <Link
            to={homePath}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold uppercase tracking-wider shadow-md hover:shadow-lg transition-all border-b-2 border-[#D4A017]/40 active:scale-95"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span>Return to Dashboard</span>
          </Link>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 text-xs font-semibold border border-slate-200 transition-all active:scale-95"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span>Go Back</span>
          </button>
        </div>

        {/* Footer Reference */}
        <div className="mt-8 pt-4 border-t border-slate-100 text-[10px] text-slate-400 font-mono">
          Global Academy of Technology &bull; Campus Venue Infrastructure
        </div>
      </div>
    </div>
  );
};

