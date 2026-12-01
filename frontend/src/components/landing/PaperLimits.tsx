import React from 'react';
import { useScrollReveal } from './landingData';

const STATEMENTS = [
  {
    before: 'A printed card can’t be edited. ',
    accent: 'Yours',
    after: ' updates the second you save.',
    indented: false,
  },
  {
    before: 'A printed card never tells you who looked. Yours counts every ',
    accent: 'view.',
    after: '',
    indented: true,
  },
  {
    before: 'A printed card ends up in a drawer. Yours ends up in their ',
    accent: 'contacts.',
    after: '',
    indented: false,
  },
  {
    before: 'A printed card can’t take money. Yours opens ',
    accent: 'UPI.',
    after: '',
    indented: true,
  },
] as const;

export function PaperLimits() {
  const { ref, visible } = useScrollReveal();

  return (
        <section ref={ref} className="w-full bg-[#f8f9fa] py-16 lg:py-28 px-6 md:px-20">
          <div className="max-w-[1440px] mx-auto space-y-16 lg:space-y-24">
            {STATEMENTS.map((s, idx) => (
              <div
                key={idx}
                className={`max-w-5xl ${s.indented ? 'lg:ml-auto' : ''} lp-reveal ${visible ? 'is-visible' : ''
                  }`}
                style={{ transitionDelay: `${idx * 80}ms` }}
              >
                <p className="font-display-hero text-[36px] leading-[42px] lg:text-[76px] lg:leading-[1] text-[#5f5e61] tracking-tight">
                  {s.before}
                  <span className="font-editorial-accent italic text-[#000000] font-normal">
                    {s.accent}
                  </span>
                  {s.after}
                </p>
              </div>
            ))}
          </div>
        </section>
        );
}
