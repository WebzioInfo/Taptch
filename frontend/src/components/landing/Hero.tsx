import React from 'react';
import { Link } from 'react-router-dom';
import { Camera, Flashlight, Globe, IndianRupee, MessageCircle, Wifi } from 'lucide-react';
import { brandConfig } from '../../config/brand';
import { Phone } from './Phone';
import { Ripple } from './Ripple';

export function Hero() {
  const shortLower = (brandConfig.shortName || 'taptch').toLowerCase();

  return (
    <section className="relative w-full min-h-[calc(100vh-5rem)] flex items-center justify-between px-6 md:px-20 pt-12 pb-24 lg:py-24 overflow-hidden">
      {/* Concentric Ambient Ripple behind phone */}
      <Ripple className="absolute right-[6%] top-1/2 -translate-y-1/2 w-[720px] h-[720px] hidden lg:block opacity-40" />

      <div className="max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Column: Copy & Actions */}
        <div className="lg:col-span-7 flex flex-col items-start z-10">
          <span className="font-label-caps text-xs uppercase tracking-[0.12em] font-medium text-[#5f5e61] mb-6 block">
            NFC cards, made in India.
          </span>

          <h1 className="font-display-hero text-[48px] leading-[52px] tracking-[-0.03em] lg:text-[96px] lg:leading-[96px] lg:tracking-[-0.04em] text-[#191c1d] mb-8 font-normal">
            Paper has your name.
            <br />
            {brandConfig.shortName} has{' '}
            <span className="font-editorial-accent italic font-normal text-[#000000] text-[52px] leading-[52px] lg:text-[104px] lg:leading-[96px] tracking-[-0.02em]">
              the rest.
            </span>
          </h1>

          <p className="text-lg lg:text-[20px] lg:leading-[32px] tracking-[-0.01em] text-[#5f5e61] max-w-xl mb-12">
            A card with a chip inside. Tap it on any phone and your number, WhatsApp, UPI and your best work open instantly. No app to install. No typing. No &ldquo;send me your number again.&rdquo;
          </p>

          <div className="flex flex-wrap items-center gap-6 md:gap-8 mb-4">
            <Link
              to="/nfc-cards"
              className="inline-flex items-center justify-center bg-[#000000] text-[#ffffff] text-base rounded-full px-9 py-4 transition-transform duration-200 hover:scale-[0.98] active:scale-[0.95] shadow-xl"
            >
              Get your card
            </Link>
            <Link
              to="/templates"
              className="group inline-flex items-center text-base text-[#191c1d] hover:text-[#5f5e61] transition-colors duration-200 gap-2"
            >
              <span>Peek at profiles</span>
              <span className="font-editorial-accent italic text-xl transition-transform duration-200 group-hover:translate-x-1">
                &rarr;
              </span>
            </Link>
          </div>

          <span className="text-sm text-[#77777b]">Free to start.</span>

          {/* Bottom scroll cue */}
          <div className="mt-16 lg:mt-20 flex items-center gap-3 text-[#77777b]">
            <span className="font-label-caps text-xs tracking-widest lowercase">scroll</span>
            <div className="w-12 h-px bg-[#77777b]/40" />
          </div>
        </div>

        {/* Right Column: Visualizer (Card taps phone, direct on background) */}
        <div className="lg:col-span-5 relative flex justify-center items-end h-[640px] lg:h-[760px] select-none">
          {/* Matte Black Physical NFC Card (Animated Slider) */}
          <div className="absolute -top-2 lg:top-4 right-1/2 translate-x-24 z-30 w-[230px] sm:w-[240px] h-[145px] sm:h-[152px] bg-[#0c0c0d] rounded-2xl p-5 flex flex-col justify-between text-[#ffffff] animate-hero-card shadow-[0_24px_50px_-10px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between">
              <span className="font-display-hero text-lg font-medium tracking-tighter lowercase">
                {shortLower}.
              </span>
              <Wifi className="w-4 h-4 rotate-90 text-neutral-400" strokeWidth={1.5} />
            </div>
            <div className="flex justify-between items-end">
              <span className="font-label-caps text-[9px] text-neutral-400 uppercase tracking-widest">
                Titanium Black
              </span>
              <div className="w-6 h-4 rounded-sm bg-neutral-800/80" />
            </div>
          </div>

          {/* Phone Hardware Frame */}
            <Phone statusBarTone="dark">
              {/* State A: iOS Lockscreen with Notification */}
                <div
                  className="absolute inset-0 text-white p-6 pt-10 flex flex-col justify-between animate-lock-screen z-20"
                  style={{ background: 'linear-gradient(180deg, #0C0C0D 0%, #2A2A2E 100%)' }}
                >
                  <div className="text-center">
                    <span className="text-xs text-neutral-400">Tuesday, 14 October</span>
                    <div className="font-display-hero text-6xl tracking-tight font-light mt-1">09:41</div>
                  </div>

                  {/* Tap banner pops */}
                  <div className="bg-neutral-900/90 rounded-2xl p-4 flex items-center gap-3 backdrop-blur-md shadow-2xl">
                    <div className="w-9 h-9 rounded-full bg-black flex items-center justify-center shrink-0">
                      <Wifi className="w-4 h-4 rotate-90 text-white" strokeWidth={1.5} />
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <div className="text-xs font-semibold text-white">{shortLower}. &bull; NFC Detected</div>
                      <div className="text-xs text-neutral-300 truncate">
                        Tap to view Ananya Rao&apos;s profile
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-xs text-neutral-500 pb-2">
                    <Flashlight className="w-4 h-4" strokeWidth={1.5} />
                    <div className="w-28 h-1 bg-white/30 rounded-full" />
                    <Camera className="w-4 h-4" strokeWidth={1.5} />
                  </div>
                </div>

                {/* State B: Profile Loaded in Browser */}
                <div className="w-full h-full flex flex-col animate-phone-profile overflow-y-auto">
                  <div className="pt-10 px-4 pb-2 bg-neutral-50 flex items-center justify-center">
                    <span className="text-[11px] text-neutral-500 font-mono">
                      {brandConfig.primaryDomain}/p/ananya
                    </span>
                  </div>

                  <div className="p-6 flex flex-col items-center text-center">
                    <div className="w-20 h-20 rounded-full bg-neutral-900 text-white font-medium text-xl flex items-center justify-center mb-4 shadow-md">
                      AR
                    </div>
                    <h3 className="text-xl font-semibold text-black tracking-tight mb-0.5">
                      Ananya Rao
                    </h3>
                    <p className="text-xs text-neutral-500 mb-1">Product Designer &bull; Bengaluru</p>
                    <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full font-medium mb-6">
                      Open for advisory
                    </span>

                    <div className="w-full py-2.5 bg-black text-white text-xs font-medium rounded-full mb-5 shadow-sm">
                      Save contact +
                    </div>

                    <div className="w-full space-y-2 text-left text-xs">
                      <div className="p-3 bg-neutral-100 rounded-xl flex items-center justify-between text-black font-medium">
                        <span className="flex items-center gap-2">
                          <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.5} /> WhatsApp
                        </span>
                        <span className="text-neutral-400 font-editorial-accent italic text-sm">&rarr;</span>
                      </div>
                      <div className="p-3 bg-neutral-100 rounded-xl flex items-center justify-between text-black font-medium">
                        <span className="flex items-center gap-2">
                          <Globe className="w-3.5 h-3.5" strokeWidth={1.5} /> Portfolio
                        </span>
                        <span className="text-neutral-400 font-editorial-accent italic text-sm">&rarr;</span>
                      </div>
                      <div className="p-3 bg-neutral-900 text-white rounded-xl flex items-center justify-between font-medium">
                        <span className="flex items-center gap-2">
                          <IndianRupee className="w-3.5 h-3.5" strokeWidth={1.5} /> Pay via UPI
                        </span>
                        <span className="text-white/60 font-editorial-accent italic text-sm">&rarr;</span>
                      </div>
                    </div>
                  </div>
                </div>
            </Phone>
        </div>
      </div>
    </section>
  );
}
