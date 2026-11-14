import React from 'react';

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  accentColor?: 'brand' | 'emerald' | 'amber' | 'rose' | 'slate';
}

export const KpiCard: React.FC<KpiCardProps> = ({ title, value, subtitle }) => {
  return (
    <div className="relative p-6 rounded-2xl border border-slate-200 bg-white shadow-sm card-hover overflow-hidden group">
      <div className="absolute top-0 right-0 w-20 h-20 bg-blue-50 rounded-full -translate-y-6 translate-x-6 group-hover:bg-blue-100 transition-colors" />
      <span className="text-xs font-black text-slate-500 uppercase tracking-widest block relative z-10">
        {title}
      </span>
      <div className="text-4xl sm:text-5xl font-black text-[#003087] tracking-tight font-mono mt-3 relative z-10 anim-count-up">
        {value}
      </div>
      {subtitle && <div className="text-sm text-slate-500 mt-2 font-medium relative z-10">{subtitle}</div>}
      <div className="mt-4 h-1 w-10 rounded-full bg-[#D4A017] relative z-10" />
    </div>
  );
};
