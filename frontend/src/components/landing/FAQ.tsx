import React, { useState } from 'react';
import { brandConfig } from '../../config/brand';

const FAQS = [
  {
    q: 'What is a digital card?',
    a: 'It is a physical card with an integrated NFC chip. Tapping it against any modern iOS or Android smartphone opens your web identity profile instantly without requiring apps.',
  },
  {
    q: `Can I use ${brandConfig.shortName} on the free plan?`,
    a: 'Yes. The Nano plan is entirely free forever. You get your hosted web profile, instant vCard download, and dynamic QR code access.',
  },
  {
    q: 'What’s inside the box?',
    a: 'Your customized physical NFC card in your chosen material (matte PVC or brushed metal), with a dynamic QR fallback printed on the card.',
  },
  {
    q: 'Can I put multiple profiles on one card?',
    a: 'Yes. On Micro, Mini, and Max plans, you can manage multiple profiles from your dashboard and switch which profile your NFC card points to anytime.',
  },
  {
    q: 'Do recipients need to install an app?',
    a: 'Never. That is the core philosophy. When you tap, their phone’s native browser handles everything automatically.',
  },
  {
    q: 'How does UPI payment integration work?',
    a: 'On Mini and Max plans, you can add your UPI payment link directly to your profile so clients can open their default UPI app and pay you in seconds.',
  },
  {
    q: 'What happens when I change my phone number or job?',
    a: `You update it once inside your ${brandConfig.shortName} web dashboard. Every tap on your physical card and every link previously shared immediately reflects the new data. No reprints.`,
  },
  {
    q: 'Which phones have NFC compatibility?',
    a: 'Virtually all smartphones released since 2018: iPhone XS and newer natively without any toggles, as well as over 95% of modern Android devices. For older phones, each card includes a backup QR code.',
  },
] as const;

export function FAQ() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
      <section id="faq" className="w-full bg-[#f8f9fa] py-16 lg:py-28 px-6 md:px-20">
        <div className="max-w-[720px] mx-auto">
          <div className="text-center mb-16 lg:mb-20">
            <h2 className="font-display-hero text-[36px] leading-[42px] lg:text-[56px] lg:leading-[64px] tracking-[-0.03em] font-normal">
              Asked before{' '}
              <span className="font-editorial-accent italic font-normal">you could.</span>
            </h2>
          </div>

          <div className="space-y-4">
            {FAQS.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={item.q} className="pb-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full flex justify-between items-center py-2 text-left gap-4"
                  >
                    <h3 className="text-lg font-medium text-[#191c1d]">{item.q}</h3>
                    <span className="text-xl font-light text-[#5f5e61] shrink-0">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  <div
                    className="grid transition-[grid-template-rows,opacity] duration-300 ease-out"
                    style={{
                      gridTemplateRows: isOpen ? '1fr' : '0fr',
                      opacity: isOpen ? 1 : 0,
                    }}
                  >
                    <div className="overflow-hidden">
                      <p className="text-[#5f5e61] text-sm pt-2 leading-relaxed">{item.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      );
}
