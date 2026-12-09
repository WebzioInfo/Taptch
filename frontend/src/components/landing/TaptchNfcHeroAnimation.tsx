import { ArrowUpRight, Mail, Phone, UserPlus, Wifi } from 'lucide-react';

export function TaptchNfcHeroAnimation() {
  return (
    <div className="relative w-full max-w-[336px] lg:max-w-lg mx-auto flex items-center justify-center pl-6 lg:pl-8">
      {/* Physical Matte Black Taptch NFC Card (85.6 x 54 mm / 1.585:1 ratio) */}
      <div
        aria-hidden="true"
        className="anim-nfc-card card-physical absolute top-10 left-0 lg:top-14 lg:left-4 z-0 w-40 lg:w-56 aspect-[1.585/1] p-2.5 lg:p-4 flex flex-col justify-between border border-[#3B475B]"
      >
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5">
            <svg width="16" height="16" viewBox="0 0 28 28" fill="none" className="text-[#FFFFFF] lg:w-[18px] lg:h-[18px]">
              <rect x="2" y="5" width="24" height="18" rx="3" stroke="currentColor" strokeWidth="1.75" />
              <path d="M18 11.5C19.3 12.8 19.3 15.2 18 16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
              <circle cx="9.5" cy="14" r="2" fill="currentColor" />
            </svg>
            <span className="font-stitch-display text-[11px] lg:text-[13px] font-semibold text-[#FFFFFF] tracking-tight">
              Taptch
            </span>
          </div>
          <Wifi className="w-3.5 h-3.5 lg:w-4 lg:h-4 rotate-90 text-[#A4AFC2]" />
        </div>
        <div className="flex items-end justify-between">
          <div>
            <p className="font-stitch-display text-[11px] lg:text-[13px] font-medium text-[#FFFFFF]">
              Abdhullah Rikhash
            </p>
            <p className="font-stitch-body text-[10px] lg:text-[12px] text-[#A4AFC2]">Taptch</p>
          </div>
          <span className="font-stitch-mono text-[10px] lg:text-[12px] text-[#A4AFC2]">NFC</span>
        </div>
      </div>

      {/* Stationary Smartphone Hardware */}
      <div className="relative z-10 w-[256px] lg:w-80">
        {/* Hardware Side Buttons */}
        <span aria-hidden="true" className="absolute -left-1 top-20 lg:top-24 w-1 h-5 lg:h-6 rounded-l-sm bg-[#A4AFC2]" />
        <span aria-hidden="true" className="absolute -left-1 top-28 lg:top-36 w-1 h-9 lg:h-11 rounded-l-sm bg-[#A4AFC2]" />
        <span aria-hidden="true" className="absolute -left-1 top-40 lg:top-52 w-1 h-9 lg:h-11 rounded-l-sm bg-[#A4AFC2]" />
        <span aria-hidden="true" className="absolute -right-1 top-32 lg:top-40 w-1 h-12 lg:h-16 rounded-r-sm bg-[#A4AFC2]" />

        <div className="phone-chassis">
          <div className="phone-bezel">
            <div className="phone-screen relative h-[440px] lg:h-[590px] bg-[#202C3F] overflow-hidden flex flex-col">
              {/* Top Status Bar + Dynamic Island */}
              <div className="relative z-40 px-4 lg:px-5 pt-2.5 lg:pt-3 pb-1.5 lg:pb-2 flex items-center justify-between text-[#FFFFFF] bg-[#202C3F]">
                <span className="font-stitch-body text-[11px] lg:text-[12px] font-semibold tabular-nums">9:41</span>
                <div
                  className="w-20 lg:w-24 h-5 lg:h-6 rounded-full bg-[#0F1C2E] border border-[#3B475B]/60 flex items-center justify-end pr-2 lg:pr-2.5"
                  aria-hidden="true"
                >
                  <span className="w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-full bg-[#202C3F] border border-[#3B475B] flex items-center justify-center">
                    <span className="w-1 h-1 rounded-full bg-[#A4AFC2]/70" />
                  </span>
                </div>
                <div className="flex items-center gap-1 lg:gap-1.5 text-[#FFFFFF]" aria-hidden="true">
                  <svg width="13" height="10" viewBox="0 0 15 11" fill="currentColor" className="lg:w-[15px] lg:h-[11px]">
                    <rect x="0" y="7" width="2.5" height="4" rx="0.7" />
                    <rect x="4" y="5" width="2.5" height="6" rx="0.7" />
                    <rect x="8" y="2.5" width="2.5" height="8.5" rx="0.7" />
                    <rect x="12" y="0" width="2.5" height="11" rx="0.7" />
                  </svg>
                  <svg width="12" height="10" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="lg:w-[14px] lg:h-[11px]">
                    <path d="M1.5 4.2C5.2 0.8 10.8 0.8 14.5 4.2" />
                    <path d="M4.2 7C6.4 5 9.6 5 11.8 7" />
                    <circle cx="8" cy="10" r="1.2" fill="currentColor" stroke="none" />
                  </svg>
                  <svg width="18" height="10" viewBox="0 0 22 11" fill="none" className="lg:w-[21px] lg:h-[11px]">
                    <rect x="0.75" y="0.75" width="18" height="9.5" rx="2.5" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" />
                    <rect x="2.2" y="2.2" width="13.5" height="6.6" rx="1.2" fill="currentColor" />
                    <path d="M20 3.8V7.2" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </div>
              </div>

              {/* Screen Content Area */}
              <div className="relative flex-1 overflow-hidden">
                {/* STATE 3 — NFC Tap Confirmation Pill */}
                <div className="anim-tap-toast absolute top-2.5 lg:top-3 left-3 lg:left-4 right-3 lg:right-4 z-30 bg-[#0F1C2E] text-[#FFFFFF] border border-[#3B475B] rounded-[8px] px-3 lg:px-3.5 py-2 lg:py-2.5 shadow-xl flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 lg:gap-2">
                    <Wifi className="w-3.5 h-3.5 lg:w-4 lg:h-4 rotate-90 text-[#A4AFC2]" aria-hidden="true" />
                    <span className="font-stitch-body text-[11px] lg:text-[12px] font-medium text-[#FFFFFF]">
                      Taptch NFC · Abdhullah Rikhash
                    </span>
                  </div>
                  <span className="font-stitch-mono text-[10px] lg:text-[12px] text-[#A4AFC2]">OPEN</span>
                </div>

                {/* STATE 1 & 2 — Lock / Ready Screen */}
                <div className="anim-lock-screen absolute inset-0 z-10 bg-[#202C3F] text-[#FFFFFF] flex flex-col items-center justify-between py-9 lg:py-14 px-4 lg:px-6 text-center">
                  <div className="flex flex-col items-center gap-1">
                    <span className="font-stitch-display text-[36px] lg:text-[56px] leading-none font-medium text-[#FFFFFF] tabular-nums">
                      9:41
                    </span>
                    <span className="font-stitch-body text-[13px] lg:text-[15px] text-[#A4AFC2]">
                      Monday, December 7
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-[#253144] border border-[#3B475B] flex items-center justify-center">
                      <Wifi className="w-4 h-4 lg:w-5 lg:h-5 rotate-90 text-[#A4AFC2]" aria-hidden="true" />
                    </div>
                    <p className="font-stitch-body text-[11px] lg:text-[12px] font-medium text-[#A4AFC2]">
                      Tap Taptch card on back
                    </p>
                  </div>
                </div>

                {/* STATE 4, 5 & 6 — Digital Profile (Abdhullah Rikhash, Scrolls Internally) */}
                <div className="anim-profile-screen absolute inset-0 z-20 bg-[#FFFFFF] overflow-hidden">
                  <div className="anim-profile-scroll flex flex-col bg-[#FFFFFF]">
                    <div className="bg-[#202C3F] px-4 lg:px-5 pt-4 lg:pt-6 pb-3.5 lg:pb-5 text-[#FFFFFF] flex flex-col items-center text-center gap-1.5 lg:gap-2">
                      <img
                        src="/images/stitch/stitch_asset_0.jpg"
                        alt="Abdhullah Rikhash"
                        className="w-14 h-14 lg:w-20 lg:h-20 rounded-full object-cover border-2 border-[#A4AFC2]"
                      />
                      <div>
                        <p className="font-stitch-display text-[15px] lg:text-[20px] font-semibold text-[#FFFFFF]">
                          Abdhullah Rikhash
                        </p>
                        <p className="font-stitch-body text-[12px] lg:text-[15px] text-[#A4AFC2]">
                          Creative Professional
                        </p>
                      </div>
                      <span className="px-2.5 lg:px-3 py-0.5 rounded-full bg-[#253144] border border-[#3B475B] font-stitch-body text-[11px] lg:text-[12px] font-medium text-[#EBF1FF]">
                        Taptch
                      </span>
                    </div>

                    <div className="p-3.5 lg:p-5 flex flex-col gap-2.5 lg:gap-3.5 bg-[#FFFFFF]">
                      <div className="w-full py-2.5 lg:py-3 rounded-[6px] bg-[#202C3F] text-[#FFFFFF] font-stitch-body text-[12px] lg:text-[14px] font-semibold flex items-center justify-center gap-2">
                        <UserPlus className="w-3.5 h-3.5 lg:w-4 lg:h-4" aria-hidden="true" />
                        <span>Save Contact</span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 lg:gap-2.5">
                        <div className="py-1.5 lg:py-2.5 rounded-[6px] border border-[#DCE2EA] bg-[#F3F4F6] flex items-center justify-center gap-1.5 font-stitch-body text-[11px] lg:text-[12px] font-medium text-[#202C3F]">
                          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Call</span>
                        </div>
                        <div className="py-1.5 lg:py-2.5 rounded-[6px] border border-[#DCE2EA] bg-[#F3F4F6] flex items-center justify-center gap-1.5 font-stitch-body text-[11px] lg:text-[12px] font-medium text-[#202C3F]">
                          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Email</span>
                        </div>
                      </div>

                      <div className="border-t border-[#DCE2EA] pt-2 lg:pt-3 flex flex-col gap-1.5 lg:gap-2">
                        <span className="font-stitch-body text-[10px] lg:text-[12px] font-medium text-[#657082] uppercase tracking-wider">
                          Contact Details
                        </span>
                        <div className="flex items-center justify-between py-1 border-b border-[#DCE2EA]/70">
                          <span className="font-stitch-body text-[11px] lg:text-[12px] text-[#657082]">Company</span>
                          <span className="font-stitch-body text-[11px] lg:text-[13px] text-[#202C3F]">Taptch</span>
                        </div>
                        <div className="flex items-center justify-between py-1 border-b border-[#DCE2EA]/70">
                          <span className="font-stitch-body text-[11px] lg:text-[12px] text-[#657082]">Phone</span>
                          <span className="font-stitch-body text-[11px] lg:text-[13px] text-[#202C3F] tabular-nums">
                            +971 50 482 1904
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-1 border-b border-[#DCE2EA]/70">
                          <span className="font-stitch-body text-[11px] lg:text-[12px] text-[#657082]">Email</span>
                          <span className="font-stitch-body text-[11px] lg:text-[13px] text-[#202C3F]">
                            abdhullah@taptch.com
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-1 border-b border-[#DCE2EA]/70">
                          <span className="font-stitch-body text-[11px] lg:text-[12px] text-[#657082]">Website</span>
                          <span className="font-stitch-body text-[11px] lg:text-[13px] text-[#202C3F]">
                            taptch.com/abdhullah
                          </span>
                        </div>
                      </div>

                      <div className="pt-1 flex flex-col gap-1.5 lg:gap-2">
                        <span className="font-stitch-body text-[10px] lg:text-[12px] font-medium text-[#657082] uppercase tracking-wider">
                          Social Profiles
                        </span>
                        {['LinkedIn', 'Instagram', 'Behance'].map((social) => (
                          <div
                            key={social}
                            className="px-3 py-2 lg:px-3.5 lg:py-2.5 rounded-[6px] bg-[#F3F4F6] border border-[#DCE2EA] flex items-center justify-between"
                          >
                            <span className="font-stitch-body text-[11px] lg:text-[12px] font-medium text-[#202C3F]">
                              {social}
                            </span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#657082]" aria-hidden="true" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
