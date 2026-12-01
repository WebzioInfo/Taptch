import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { brandConfig } from '../../config/brand';
import { usePrefersReducedMotion } from './landingData';

interface ClickRipple {
  id: number;
  x: number;
  y: number;
}

export function Final() {
  const reducedMotion = usePrefersReducedMotion();
  const [ripples, setRipples] = useState<ClickRipple[]>([]);
  const shortLower = (brandConfig.shortName || 'taptch').toLowerCase();

  const handleCanvasClick = (e: React.MouseEvent<HTMLElement>) => {
    if (reducedMotion) return;
    if ((e.target as HTMLElement).closest('a')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev, { id, x: e.clientX - rect.left, y: e.clientY - rect.top }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 1300);
  };

  return (
    <section
      id="interactive-final-canvas"
      data-dark-section="true"
      onClick={handleCanvasClick}
      className="relative w-full bg-[#0C0C0D] text-white py-16 lg:py-28 px-6 md:px-20 overflow-hidden cursor-crosshair"
    >
      {/* Click-spawned ripples */}
      {ripples.map((r) => (
        <div
          key={r.id}
          aria-hidden="true"
          className="absolute rounded-full border border-white/70 pointer-events-none"
          style={{
            left: `${r.x}px`,
            top: `${r.y}px`,
            width: '20px',
            height: '20px',
            transform: 'translate(-50%, -50%)',
            animation: 'rippleExpand 1.2s cubic-bezier(0, 0.4, 0.6, 1) forwards',
          }}
        />
      ))}

      <div className="max-w-[1440px] mx-auto flex flex-col items-center text-center relative z-10">
        <p className="text-lg lg:text-[20px] lg:leading-[32px] text-neutral-400 mb-10 max-w-md">
          Your next hello deserves better than a paper rectangle.
        </p>

        {/* Giant wordmark where the "." ripples */}
        <div className="relative my-8">
          <h2 className="font-display-hero text-[18vw] lg:text-[210px] leading-none tracking-tighter lowercase select-none text-white flex items-baseline font-normal">
            <span>{shortLower}</span>
            <span className="relative inline-block text-white">
              .
              <span
                aria-hidden="true"
                className="absolute top-[68%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border border-white/80 pointer-events-none ripple-wave-active"
                style={{ animationDelay: '0s' }}
              />
              <span
                aria-hidden="true"
                className="absolute top-[68%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border border-white/60 pointer-events-none ripple-wave-active"
                style={{ animationDelay: '1.8s' }}
              />
              <span
                aria-hidden="true"
                className="absolute top-[68%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border border-white/40 pointer-events-none ripple-wave-active"
                style={{ animationDelay: '3.6s' }}
              />
            </span>
          </h2>
        </div>

        <div className="mt-8 flex flex-col items-center">
          <Link
            to="/register"
            className="inline-flex items-center justify-center bg-[#f3f4f5] text-[#000000] text-base font-medium rounded-full px-10 py-4 transition-transform duration-200 hover:scale-[0.98] shadow-2xl mb-4"
          >
            Make mine &rarr;
          </Link>
          <span className="text-xs text-neutral-500">
            Takes about as long as your chai cooling down.
          </span>
        </div>
      </div>
    </section>
  );
}
