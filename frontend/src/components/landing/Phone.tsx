import React from 'react';
import { Battery, Signal, Wifi } from 'lucide-react';

interface PhoneProps {
  children: React.ReactNode;
  className?: string;
  screenClassName?: string;
  showDynamicIsland?: boolean;
  showStatusBar?: boolean;
  statusBarTone?: 'light' | 'dark';
  darkRing?: boolean;
}

export function Phone({
  children,
  className = 'w-[310px] sm:w-[330px] h-[640px] lg:h-[700px]',
  screenClassName = 'bg-white',
  showDynamicIsland = true,
  showStatusBar = true,
  statusBarTone = 'dark',
  darkRing = false,
}: PhoneProps) {
  const statusText = statusBarTone === 'light' ? 'text-white' : 'text-[#0C0C0D]';

  return (
    <div
      className={`relative bg-[#09090B] rounded-[48px] p-3 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.45)] overflow-hidden ring-1 ${darkRing ? 'ring-white/25' : 'ring-black/20'
        } ${className}`}
    >
      {/* Thin Titanium Edge Highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[1px] rounded-[47px] border border-white/15 z-30"
      />

      {/* Glass Reflection Highlight */}
      <div
        aria-hidden="true"
        className="absolute top-0 right-0 w-full h-full bg-gradient-to-tr from-transparent via-white/[0.04] to-transparent pointer-events-none z-30"
      />

      {/* Inner Screen */}
      <div className={`relative w-full h-full rounded-[38px] overflow-hidden flex flex-col ${screenClassName}`}>
        {/* Status Bar + Dynamic Island */}
        {(showStatusBar || showDynamicIsland) && (
          <div className={`relative z-40 flex items-center justify-between px-6 pt-3 pb-1 shrink-0 ${statusText}`}>
            <span className="text-[11px] font-semibold tracking-tight tabular-nums">9:41</span>
            {showDynamicIsland && (
              <div className="w-24 h-6 bg-black rounded-full flex items-center justify-end px-2.5 shadow-inner">
                <div className="w-2 h-2 rounded-full bg-neutral-900 border border-neutral-800" />
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <Signal className="w-3 h-3" strokeWidth={2} />
              <Wifi className="w-3 h-3" strokeWidth={2} />
              <Battery className="w-3.5 h-3.5" strokeWidth={2} />
            </div>
          </div>
        )}

        {/* Main Screen Content */}
        <div className="relative flex-1 flex flex-col overflow-hidden">{children}</div>

        {/* Home Indicator */}
        <div
          aria-hidden="true"
          className="relative z-40 pb-2 pt-1 flex justify-center shrink-0 pointer-events-none"
        >
          <div
            className={`w-28 h-1 rounded-full ${statusBarTone === 'light' ? 'bg-white/35' : 'bg-black/20'
              }`}
          />
        </div>
      </div>
    </div>
  );
}
