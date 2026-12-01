import React from 'react';
import { useScrollReveal } from './landingData';

const ITEMS = [
  {
    title: 'Get paid where you stand',
    desc: 'A Pay button opens any UPI app with your ID filled in, or shows a QR.',
  },
  {
    title: 'WhatsApp, pre-typed',
    desc: 'Opens a chat with a friendly first line already written.',
  },
  {
    title: 'Leads that don’t vanish',
    desc: 'People send their details back. They land on your dashboard with a status.',
  },
  {
    title: 'Know who looked',
    desc: 'Views, saves and taps. No cookies, no stored IPs.',
  },
  {
    title: 'Edit once',
    desc: 'Change your job, number or photo one time. Every link you ever shared updates.',
  },
] as const;

export function SmallThings() {
  const { ref, visible } = useScrollReveal();

  return (
      <section ref={ref} id="features" className="w-full bg-[#f8f9fa] py-16 lg:py-28 px-6 md:px-20 scroll-mt-[72px]">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-32 mb-12 lg:mb-0">
            <h2 className="font-display-hero text-[36px] leading-[42px] lg:text-[56px] lg:leading-[1] tracking-[-0.03em] font-normal">
              Small things that{' '}
              <span className="font-editorial-accent italic font-normal">quietly</span> do the work.
            </h2>
          </div>

          <div className="lg:col-span-7 space-y-12 lg:space-y-16">
            {ITEMS.map((item, idx) => (
              <div
                key={item.title}
                className={`group cursor-default pb-6 lg:pb-8 lp-reveal ${visible ? 'is-visible' : ''}`}
                style={{ transitionDelay: `${idx * 60}ms` }}
              >
                <h3 className="text-2xl lg:text-3xl font-medium mb-3 group-hover:translate-x-1 transition-transform duration-200 tracking-tight">
                  {item.title}
                </h3>
                <p className="text-base text-[#5f5e61] max-w-xl leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      );
}
