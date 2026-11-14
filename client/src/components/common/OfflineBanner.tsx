import React from 'react';
import { WifiOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';

export const OfflineBanner: React.FC = () => {
  const { isOffline } = useAuth();

  if (!isOffline) return null;

  return (
    <div className="bg-amber-500 text-white px-4 py-2 text-sm font-medium flex items-center justify-center gap-2 shadow-sm sticky top-0 z-50">
      <WifiOff className="w-4 h-4 animate-pulse" />
      <span>
        You are currently offline. Displayed availability may be outdated. Connect to the internet to reserve venues.
      </span>
    </div>
  );
};

