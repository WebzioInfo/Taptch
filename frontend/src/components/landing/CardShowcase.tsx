import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Wifi } from 'lucide-react';
import { brandConfig } from '../../config/brand';
import { Ripple } from './Ripple';
import { usePrefersReducedMotion } from './landingData';

export function CardShowcase() {
  const reducedMotion = usePrefersReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, glint: 'linear-gradient(to top right, transparent, rgba(255,255,255,0.08), transparent)' });
  const shortLower = (brandConfig.shortName || 'taptch').toLowerCase();

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rx = ((y - rect.height / 2) / (rect.height / 2)) * -12;
    const ry = ((x - rect.width / 2) / (rect.width / 2)) * 12;
    setTilt({
      rx,
      ry,
      glint: `radial-gradient(circle at ${x}px ${y}px, rgba(255,255,255,0.2) 0%, transparent 60%)`,
    });
  };

  const onMouseLeave = () => {
    setTilt({
      rx: 0,
      ry: 0,
      glint: 'linear-gradient(to top right, transparent, rgba(255,255,255,0.08), transparent)',
    });
  };

  return (
    <section
      data-dark-section="true"
      className="w-full bg-[#0C0C0D] text-white py-16 lg:py-28 px-6 md:px-20 relative overflow-hidden select-none"
    >
      {/* Concentric Expanding Wave Ripples Behind Card */}
      <Ripple
        tone="dark"
        delays={['0.5s', '1.5s', '2.5s']}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] opacity-20"
      />

      <div className="max-w-[1440px] mx-auto text-center flex flex-col items-center relative z-10">
        <h2 className="font-display-hero text-[36px] leading-[42px] lg:text-[56px] lg:leading-[64px] tracking-[-0.03em] mb-12 lg:mb-16 font-normal">
          Matte. Minimal.{' '}
          <span className="font-editorial-accent italic font-normal text-white">Memorable.</span>
        </h2>

        {/* 3D Tactile NFC Card Object */}
        <div className="card-3d-wrap my-8 cursor-grab active:cursor-grabbing">
          <div
            onMouseMove={onMouseMove}
            onMouseLeave={onMouseLeave}
            style={{
              transform: reducedMotion ? undefined : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            }}
            className="w-[310px] sm:w-[420px] h-[196px] sm:h-[268px] bg-gradient-to-tr from-[#141416] via-[#09090a] to-[#1c1c1f] rounded-[24px] p-6 sm:p-8 flex flex-col justify-between text-left shadow-[0_40px_90px_rgba(0,0,0,0.95)] relative overflow-hidden transition-transform duration-150"
          >
            {/* Specular Surface Reflection Glint */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ background: tilt.glint }}
            />

            <div className="flex items-center justify-between z-10">
              <span className="font-display-hero text-2xl font-semibold tracking-tighter lowercase text-neutral-100">
                {shortLower}.
              </span>
              <Wifi className="w-6 h-6 rotate-90 text-neutral-400" strokeWidth={1.5} />
            </div>

            <div className="flex items-end justify-between z-10">
              <div>
                <div className="font-mono text-[11px] text-neutral-500 uppercase tracking-widest">
                  Matte Black Metal &amp; PVC
                </div>
                <div className="text-sm font-medium text-neutral-300 mt-0.5">Ananya Rao</div>
              </div>
              <div className="w-10 h-8 rounded-md bg-neutral-800 flex items-center justify-center">
                <div className="w-5 h-4 bg-neutral-700/60 rounded-sm" />
              </div>
            </div>
          </div>
        </div>

        <p className="text-lg lg:text-[20px] lg:leading-[32px] text-neutral-400 max-w-lg mt-8 mb-10">
          A chip inside. A QR on the back. Nothing to charge, nothing to update, no app on their side.
        </p>

        <Link
          to="/nfc-cards"
          className="inline-flex items-center justify-center bg-[#f3f4f5] text-[#000000] text-base font-medium rounded-full px-9 py-4 transition-transform duration-200 hover:scale-[0.98] shadow-2xl"
        >
          Shop cards
        </Link>
      </div>
    </section>
  );
}
