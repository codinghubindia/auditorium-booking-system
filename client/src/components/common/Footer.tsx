import React from 'react';
import { useLocation } from 'react-router-dom';

interface FooterProps {
  className?: string;
  forceShow?: boolean;
}

export const Footer: React.FC<FooterProps> = ({ className = '', forceShow = false }) => {
  const location = useLocation();
  const currentYear = new Date().getFullYear();

  // If rendered as global layout footer, suppress on /login so LoginPage can render its own integrated instance
  if (location.pathname === '/login' && !forceShow) {
    return null;
  }

  return (
    <footer
      role="contentinfo"
      aria-label="Portal Credits and Institution Information"
      className={`relative z-20 w-full bg-white/95 backdrop-blur-md border-t border-slate-200/90 py-4 sm:py-5 px-4 sm:px-6 lg:px-8 mt-auto select-none ${className}`}
      style={{
        paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3.5 sm:gap-4 text-xs font-sans">
        {/* ── Left: Institution Branding & Accreditations ── */}
        <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5 text-center sm:text-left text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-[#003087] tracking-tight">GAT VenueDesk</span>
            <span className="text-slate-300">·</span>
            <span className="font-semibold text-slate-700">Global Academy of Technology</span>
          </div>
          <span className="hidden sm:inline text-slate-300">·</span>
          <span className="text-[11px] font-mono text-slate-400">
            Autonomous · VTU · NAAC 'A' Grade · NBA
          </span>
        </div>

        {/* ── Right: Professional ISE Branch Attribution ── */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100/90 border border-slate-200/90 shadow-2xs transition-colors">
            {/* Subtle blue pulse beacon */}
            <span className="flex h-2 w-2 relative shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#003087] opacity-60"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#003087]"></span>
            </span>

            <span className="text-[11px] text-slate-600 font-medium">
              Developed by{' '}
              <strong className="font-bold text-[#003087]">
                Department of Information Science &amp; Engineering
              </strong>
            </span>

            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#003087] text-white shadow-xs tracking-wider">
              ISE
            </span>
          </div>

          <span className="text-[11px] font-mono text-slate-400 hidden lg:inline">
            &copy; {currentYear}
          </span>
        </div>
      </div>
    </footer>
  );
};
