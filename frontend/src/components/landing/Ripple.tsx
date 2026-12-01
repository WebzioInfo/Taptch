import React from 'react';

interface RippleProps {
  className?: string;
  tone?: 'light' | 'dark';
  delays?: string[];
}

export function Ripple({
  className = 'w-[720px] h-[720px]',
  tone = 'light',
  delays = ['1.9s', '2.1s', '2.3s', '2.5s'],
}: RippleProps) {
  const borderColor = tone === 'dark' ? 'border-white' : 'border-neutral-300';
  const insets = ['inset-0', 'inset-16', 'inset-32', 'inset-48'];

  return (
    <div aria-hidden="true" className={`pointer-events-none ${className}`}>
      {delays.map((delay, idx) => (
        <div
          key={delay}
          className={`absolute ${insets[idx] || 'inset-0'} rounded-full border ${borderColor} ripple-wave-active`}
          style={{ animationDelay: delay }}
        />
      ))}
    </div>
  );
}
