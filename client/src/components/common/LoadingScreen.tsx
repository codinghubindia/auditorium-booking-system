import React from 'react';

interface LoadingScreenProps {
  message?: string;
  subMessage?: string;
  fullScreen?: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  message = 'Initializing Campus Venue Infrastructure...',
  subMessage = 'Connecting to Global Academy of Technology Central Booking Service',
  fullScreen = true,
}) => {
  const containerClasses = fullScreen
    ? 'fixed inset-0 z-50 flex flex-col items-center justify-center bg-white/95 backdrop-blur-sm'
    : 'min-h-[400px] w-full flex flex-col items-center justify-center p-8';

  return (
    <div className={containerClasses} role="status" aria-live="polite">
      {/* Ambient gradient glow in background */}
      <div className="absolute w-72 h-72 rounded-full bg-blue-100/60 blur-3xl pointer-events-none" />
      <div className="absolute w-64 h-64 rounded-full bg-amber-100/40 blur-3xl pointer-events-none translate-x-24 translate-y-24" />

      <div className="relative z-10 flex flex-col items-center text-center max-w-md px-6">
        {/* Brand Monogram */}
        <div className="relative mb-6">
          <div className="absolute -inset-2 rounded-3xl bg-gradient-to-tr from-[#003087]/20 via-[#D4A017]/20 to-[#003087]/20 blur-md animate-pulse" />
          <div className="relative p-4 rounded-3xl bg-white shadow-lg border border-slate-200">
            <img
              src="/assets/main-logo.webp"
              alt="GAT Crest"
              className="h-16 w-auto object-contain"
            />
          </div>
        </div>

        {/* Institution Title */}
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#D4A017] font-mono mb-1">
          National Education Foundation
        </p>
        <h1 className="text-xl sm:text-2xl font-black text-[#003087] tracking-tight leading-tight">
          GLOBAL ACADEMY OF TECHNOLOGY
        </h1>
        <div className="flex items-center gap-1.5 justify-center mt-1 mb-6">
          <span className="text-[10px] font-mono font-bold text-[#003087] tracking-wider uppercase">
            Venue
          </span>
          <span
            className="text-[10px] font-mono font-bold tracking-wider uppercase"
            style={{
              color: 'transparent',
              WebkitTextStroke: '1px #003087',
              letterSpacing: '-0.02em',
            }}
          >
            Desk
          </span>
          <span className="text-slate-300 text-xs">·</span>
          <span className="text-[10px] text-slate-500 font-medium">Autonomous Campus Portal</span>
        </div>

        {/* Dual Ring Spinner */}
        <div className="relative w-12 h-12 mb-5">
          <div className="absolute inset-0 rounded-full border-3 border-slate-200" />
          <div className="absolute inset-0 rounded-full border-3 border-transparent border-t-[#003087] border-r-[#003087] animate-spin" />
          <div className="absolute inset-2 rounded-full border-2 border-transparent border-b-[#D4A017] animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.2s' }} />
        </div>

        {/* Dynamic Status Text */}
        <div className="space-y-1">
          <p className="text-sm font-bold text-[#003087] tracking-tight">
            {message}
          </p>
          {subMessage && (
            <p className="text-xs text-slate-500 font-medium leading-relaxed">
              {subMessage}
            </p>
          )}
        </div>

        {/* Footnote */}
        <div className="mt-8 pt-4 border-t border-slate-200/60 flex items-center gap-2 text-[10px] font-mono text-slate-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
          <span>Bengaluru, Karnataka · Realtime Sync</span>
        </div>
      </div>
    </div>
  );
};

