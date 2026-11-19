import React from 'react';

interface StatusBadgeProps {
  status: 'CONFIRMED' | 'CANCELLED' | 'AVAILABLE' | 'BOOKED' | 'UNAVAILABLE' | string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const getBadgeStyle = () => {
    switch (status.toUpperCase()) {
      case 'CONFIRMED':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'COMPLETED':
        return 'bg-blue-50 text-[#003087] border-blue-200';
      case 'AVAILABLE':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'CANCELLATION_REQUESTED':
        return 'bg-amber-50 text-amber-900 border-amber-300';
      case 'BOOKED':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'CANCELLED':
        return 'bg-slate-100 text-slate-500 border-slate-200';
      case 'UNAVAILABLE':
        return 'bg-slate-100 text-slate-400 border-slate-200';
      default:
        return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  const getDotColor = () => {
    switch (status.toUpperCase()) {
      case 'CONFIRMED':
      case 'AVAILABLE':
        return 'bg-emerald-500';
      case 'COMPLETED':
        return 'bg-[#003087]';
      case 'CANCELLATION_REQUESTED':
        return 'bg-amber-500 animate-pulse';
      case 'BOOKED':
        return 'bg-rose-500';
      case 'CANCELLED':
        return 'bg-slate-400';
      default:
        return 'bg-blue-500';
    }
  };

  const getLabel = () => {
    if (status.toUpperCase() === 'CANCELLATION_REQUESTED') {
      return 'Cancel Requested';
    }
    if (status.toUpperCase() === 'COMPLETED') {
      return 'Completed';
    }
    return status;
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[10px] font-bold border tracking-wider uppercase ${getBadgeStyle()} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${getDotColor()}`} />
      <span>{getLabel()}</span>
    </span>
  );
};
