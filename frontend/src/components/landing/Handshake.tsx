import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Check, Flashlight, Globe, IndianRupee, MessageCircle, Phone as PhoneIcon, Wifi } from 'lucide-react';
import { brandConfig } from '../../config/brand';
import { Phone } from './Phone';

const HANDSHAKE_STEPS = [
  {
    num: '01',
    title: 'Touch',
    desc: 'Card meets phone. Their screen wakes up with your name. Nothing to download on their side.',
  },
  {
    num: '02',
    title: 'Open',
    desc: 'Your profile loads in their browser, dressed in the template you picked.',
  },
  {
    num: '03',
    title: 'Keep',
    desc: 'One tap saves your photo, number, company and links straight into their contacts.',
  },
  {
    num: '04',
    title: 'Follow up',
    desc: 'They message you on WhatsApp, pay you on UPI or leave their details. You see all of it on your dashboard.',
  },
] as const;

function HandshakePhoneScreen({
  step,
  shortLower,
}: {
  step: number;
  shortLower: string;
}) {
  return (
    <div className="relative flex-1 w-full h-full">
      {/* Screen 1: Real Dark Lock Screen Wallpaper */}
      <div
        className={`absolute inset-0 p-5 pt-6 pb-4 flex flex-col justify-between text-white transition-all duration-[350ms] ease-out ${step === 1 ? 'opacity-100 translate-y-0 z-10' : 'opacity-0 translate-y-2 pointer-events-none z-0'
          }`}
        style={{ background: 'linear-gradient(180deg, #0C0C0D 0%, #2A2A2E 100%)' }}
      >
        <div className="text-center pt-4">
          <span className="text-xs text-neutral-300">Tuesday, 14 October</span>
          <div className="font-display-hero text-6xl tracking-tight font-light mt-1 text-white">
            10:24
          </div>
        </div>

        <div className="bg-white/10 border border-white/15 p-4 rounded-2xl flex items-center gap-3 backdrop-blur-md shadow-2xl">
          <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center font-semibold text-xs shrink-0 border border-white/20">
            <Wifi className="w-4 h-4 rotate-90" strokeWidth={1.75} />
          </div>
          <div className="text-left flex-1 min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {shortLower}. &bull; Ananya Rao
            </p>
            <p className="text-[11px] text-neutral-300 truncate">tap to open</p>
          </div>
        </div>

        <div className="flex justify-between items-center text-neutral-400 px-2">
          <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
            <Flashlight className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
            <Camera className="w-4 h-4" strokeWidth={1.5} />
          </div>
        </div>
      </div>

      {/* Screen 2: Browser Profile Loaded (Full-Height Layout) */}
      <div
        className={`absolute inset-0 bg-white text-[#0C0C0D] p-5 flex flex-col justify-between transition-all duration-[350ms] ease-out ${step === 2 ? 'opacity-100 translate-y-0 z-10' : 'opacity-0 translate-y-2 pointer-events-none z-0'
          }`}
      >
        <div className="bg-neutral-100 py-1.5 px-3 rounded-full text-center text-[10px] text-neutral-500 font-mono">
          {brandConfig.primaryDomain}/p/ananya-rao
        </div>

        <div className="flex flex-col items-center text-center my-auto py-2">
          <div className="w-16 h-16 rounded-full bg-neutral-900 text-white font-medium flex items-center justify-center mb-3 text-lg shadow-md">
            AR
          </div>
          <h4 className="font-semibold text-lg tracking-tight">Ananya Rao</h4>
          <p className="text-xs text-neutral-500 mt-0.5">Staff Experience Architect &bull; Studio 44</p>
          <div className="w-full py-2.5 bg-black text-white rounded-full text-xs font-medium mt-4">
            Save contact +
          </div>
        </div>

        <div className="space-y-2 text-xs">
          {[
            { icon: PhoneIcon, label: 'Call Mobile' },
            { icon: MessageCircle, label: 'WhatsApp' },
            { icon: Globe, label: 'Design Portfolio' },
            { icon: IndianRupee, label: 'Pay via UPI' },
          ].map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.label}
                className="px-3.5 py-2.5 rounded-xl bg-neutral-100 flex items-center justify-between font-medium"
              >
                <span className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 text-neutral-600" strokeWidth={1.5} />
                  {row.label}
                </span>
                <span className="text-neutral-400 font-editorial-accent italic">&rarr;</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Screen 3: Added to Contacts (Full-Height Layout) */}
      <div
        className={`absolute inset-0 bg-[#F8F9FA] text-[#0C0C0D] p-5 flex flex-col justify-between transition-all duration-[350ms] ease-out ${step === 3 ? 'opacity-100 translate-y-0 z-10' : 'opacity-0 translate-y-2 pointer-events-none z-0'
          }`}
      >
        <div className="bg-emerald-50 border border-emerald-200/70 px-3 py-2 rounded-full flex items-center justify-center gap-1.5 text-xs font-medium text-emerald-700">
          <Check className="w-3.5 h-3.5" strokeWidth={2} />
          <span>Saved to contacts</span>
        </div>

        <div className="text-center my-auto">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-3 text-emerald-700">
            <Check className="w-8 h-8" strokeWidth={2} />
          </div>
          <h4 className="font-semibold text-lg">Ananya Rao</h4>
          <p className="text-xs text-neutral-500 mt-1">Added to Phonebook &bull; vCard Synced</p>
        </div>

        <div className="bg-white p-4 rounded-2xl text-left text-xs space-y-2.5 border border-neutral-200/80 shadow-sm">
          <div className="flex justify-between">
            <span className="text-neutral-400">Mobile</span>
            <span className="font-medium">+91 98840 21992</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-400">Email</span>
            <span className="font-medium">ananya@rao.design</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-400">Company</span>
            <span className="font-medium">Studio 44</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-400">VCF Sync</span>
            <span className="text-emerald-600 font-medium">Automatic</span>
          </div>
        </div>
      </div>

      {/* Screen 4: WhatsApp & UPI Confirmation (Full-Height Layout) */}
      <div
        className={`absolute inset-0 bg-white text-[#0C0C0D] p-5 flex flex-col justify-between transition-all duration-[350ms] ease-out ${step === 4 ? 'opacity-100 translate-y-0 z-10' : 'opacity-0 translate-y-2 pointer-events-none z-0'
          }`}
      >
        <div className="bg-emerald-600 text-white text-xs p-3.5 rounded-2xl flex items-center justify-between shadow-sm">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-emerald-100">UPI Verified</p>
            <p className="font-medium mt-0.5">Payment Received</p>
          </div>
          <span className="text-base font-bold">₹2,500</span>
        </div>

        <div className="bg-neutral-100 p-4 rounded-2xl text-xs space-y-2.5 my-auto">
          <div className="flex items-center justify-between text-[10px] text-neutral-500">
            <span>WhatsApp Lead</span>
            <span>Just now</span>
          </div>
          <div className="bg-white p-3 rounded-xl shadow-sm text-neutral-800 leading-relaxed">
            &ldquo;Hi Ananya, caught your profile at the design mixer. Let&apos;s sync up tomorrow!&rdquo;
          </div>
          <div className="bg-white p-3 rounded-xl flex items-center justify-between">
            <span className="font-medium">Rohan Kapoor</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-900 text-white">
              Saved Lead
            </span>
          </div>
        </div>

        <div className="bg-neutral-900 text-white rounded-2xl p-3.5 flex items-center justify-between text-xs">
          <span>Dashboard synced</span>
          <span className="text-emerald-400 font-medium">● Live</span>
        </div>
      </div>
    </div>
  );
}

export function Handshake() {
  const stepRefs = useRef<Array<HTMLElement | null>>([]);
  const [activeStep, setActiveStep] = useState(1);
  const shortLower = (brandConfig.shortName || 'taptch').toLowerCase();

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.step);
            if (idx >= 1 && idx <= 4) {
              setActiveStep(idx);
            }
          }
        }
      },
      { rootMargin: '-40% 0px -40% 0px', threshold: 0 },
    );

    for (const el of stepRefs.current) {
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="handshake"
      data-dark-section="true"
      className="handshake w-full bg-[#0C0C0D] text-white pt-24 pb-20 px-6 md:px-20 relative"
    >
      <header className="max-w-[1440px] mx-auto mb-10 lg:mb-12">
        <h2 className="font-display-hero text-[36px] leading-[42px] lg:text-[56px] lg:leading-[64px] tracking-[-0.03em] text-white font-normal">
          Faster than{' '}
          <span className="font-editorial-accent italic font-normal text-white">
            finding a pen.
          </span>
        </h2>
      </header>

      <div className="handshake-grid max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
        {/* Left Column: 4 Steps (min-height: 42vh each on desktop) */}
        <div className="steps space-y-10 lg:space-y-6">
          {HANDSHAKE_STEPS.map((item, idx) => {
            const stepNum = idx + 1;
            const isActive = activeStep === stepNum;
            return (
              <article
                key={item.num}
                ref={(el) => {
                  stepRefs.current[idx] = el;
                }}
                data-step={stepNum}
                className="step lg:min-h-[42vh] flex flex-col justify-center"
              >
                <button
                  type="button"
                  onClick={() => setActiveStep(stepNum)}
                  className={`text-left transition-opacity duration-300 ${isActive ? 'opacity-100' : 'lg:opacity-35 lg:hover:opacity-75'
                    }`}
                >
                  <span
                    className="font-display-hero text-neutral-500 block mb-2 leading-none"
                    style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}
                  >
                    {item.num}
                  </span>
                  <h3 className="text-[1.5rem] leading-tight font-semibold mb-2.5 text-[#F3F4F5]">
                    {item.title}
                  </h3>
                  <p className="text-[1.05rem] text-[#F3F4F5]/85 max-w-[420px] leading-relaxed">
                    {item.desc}
                  </p>
                </button>

                {stepNum === 4 && (
                  <div className="mt-6">
                    <Link
                      to="/register"
                      className="inline-flex items-center justify-center bg-[#f3f4f5] text-[#000000] text-base font-medium rounded-full px-8 py-3.5 transition-transform duration-200 hover:scale-[0.98]"
                    >
                      Try it free
                    </Link>
                  </div>
                )}

                {/* Mobile (<1024px): Stacked smaller Phone directly under each step */}
                <div className="lg:hidden mt-8 flex justify-center">
                  <Phone
                    className="w-[270px] h-[520px]"
                    screenClassName={stepNum === 1 ? 'bg-[#0C0C0D]' : 'bg-white'}
                    statusBarTone={stepNum === 1 ? 'light' : 'dark'}
                    darkRing
                  >
                    <HandshakePhoneScreen step={stepNum} shortLower={shortLower} />
                  </Phone>
                </div>
              </article>
            );
          })}
        </div>

        {/* Right Column (Desktop >=1024px): Pure CSS position: sticky */}
          <div className="phone-col hidden lg:flex sticky top-[72px] h-[calc(100vh-72px)] self-start items-center justify-center">
            <Phone
              className="w-[320px] h-[640px]"
              screenClassName={activeStep === 1 ? 'bg-[#0C0C0D]' : 'bg-white'}
              statusBarTone={activeStep === 1 ? 'light' : 'dark'}
              darkRing
            >
              <HandshakePhoneScreen step={activeStep} shortLower={shortLower} />
            </Phone>
          </div>
        </div>
    </section>
  );
}
