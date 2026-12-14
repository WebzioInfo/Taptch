import React from 'react';
import { Loader2 } from 'lucide-react';
import { useIsLoggingOut } from '../../lib/auth/client';

export function LogoutLoadingOverlay() {
  const isLoggingOut = useIsLoggingOut();

  if (!isLoggingOut) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Signing out"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-white/85 backdrop-blur-sm p-4 font-['Geist',sans-serif]"
    >
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-white border border-[#DCE2EA] shadow-xl px-7 py-6 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#202C3F]" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-[#202C3F]">Signing out...</p>
          <p className="text-xs text-[#5F6178]">Closing your session securely</p>
        </div>
      </div>
    </div>
  );
}
