import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Wifi } from 'lucide-react';
import { ProfileRenderer, type ProfileRenderData } from '../templates/ProfileRenderer';
import { TEMPLATE_PREVIEW_PLACEHOLDER } from '../../modules/templates/constants';

export const PHONE_PREVIEW_PROFILE_PATH = '/rikhash';

const FALLBACK_PREVIEW_PROFILE: ProfileRenderData = {
  id: 'landing-phone-preview',
  slug: 'rikhash',
  displayName: TEMPLATE_PREVIEW_PLACEHOLDER.displayName,
  headline: TEMPLATE_PREVIEW_PLACEHOLDER.headline,
  bio: TEMPLATE_PREVIEW_PLACEHOLDER.bio,
  avatarUrl: TEMPLATE_PREVIEW_PLACEHOLDER.avatarUrl,
  profileType: 'PERSONAL',
  templateId: 'dark-premium',
  businesses: TEMPLATE_PREVIEW_PLACEHOLDER.businesses,
  publishedJson: {
    phone: TEMPLATE_PREVIEW_PLACEHOLDER.phone,
    whatsapp: TEMPLATE_PREVIEW_PLACEHOLDER.whatsapp,
    email: TEMPLATE_PREVIEW_PLACEHOLDER.email,
    location: TEMPLATE_PREVIEW_PLACEHOLDER.location,
    socialLinks: [
      { platform: 'instagram', url: 'https://instagram.com/alexmorgan' },
      { platform: 'linkedin', url: 'https://linkedin.com/in/alexmorgan' },
    ],
  },
};

function formatLocalTime(date: Date): string {
  const hours = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${mins}`;
}

export function PhoneProfilePreview() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [hasScrolledInside, setHasScrolledInside] = useState(false);
  const [isTopDark, setIsTopDark] = useState(true);
  const [currentTime, setCurrentTime] = useState(() => formatLocalTime(new Date()));

  const embedSrc = `${PHONE_PREVIEW_PROFILE_PATH}?embed=1`;

  // Update status bar clock every minute
  useEffect(() => {
    const updateClock = () => setCurrentTime(formatLocalTime(new Date()));
    const intervalId = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(intervalId);
  }, []);

  // 4.5s timeout fallback if iframe fails to load (e.g. offline/backend down)
  useEffect(() => {
    if (loadState !== 'loading') return;
    const timer = window.setTimeout(() => {
      setLoadState((prev) => (prev === 'loading' ? 'error' : prev));
    }, 4_500);
    return () => window.clearTimeout(timer);
  }, [loadState]);

  // Listen for scroll, contrast & error messages from same-origin ?embed=1 iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; isDark?: boolean } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'taptch-embed-scroll') {
        setHasScrolledInside(true);
      } else if (data.type === 'taptch-embed-contrast' && typeof data.isDark === 'boolean') {
        setIsTopDark(data.isDark);
      } else if (data.type === 'taptch-embed-error') {
        setLoadState('error');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const statusTextClass = isTopDark ? 'text-[#F3F4F6]' : 'text-[#202C3F]';
  const statusBgClass = isTopDark ? 'bg-[#202C3F]/85' : 'bg-[#F3F4F6]/85';
  const homeBarClass = isTopDark ? 'bg-[#F3F4F6]/80' : 'bg-[#202C3F]/80';

  return (
    <div
      ref={containerRef}
      className="relative flex w-full flex-col items-center justify-center py-4"
    >
      <div className="relative flex items-center justify-center">
        {/* Realistic iPhone Hardware Frame (flat #202C3F, 9:19.5 aspect ratio) */}
        <div
          className="relative aspect-[9/19.5] w-[clamp(240px,70vw,300px)] lg:w-[clamp(260px,24vw,320px)] max-h-[80vh] rounded-[46px] bg-[#202C3F] p-[10px] ring-1 ring-[#A4AFC2]/30 shadow-[0_30px_60px_rgba(32,44,63,0.18),0_2px_6px_rgba(32,44,63,0.12)]"
        >
          {/* Left Side Hardware Buttons (Action + Volume Up/Down) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[3px] top-[88px] h-6 w-[3px] rounded-l-sm border-l border-[#A4AFC2]/40 bg-[#202C3F]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[3px] top-[128px] h-11 w-[3px] rounded-l-sm border-l border-[#A4AFC2]/40 bg-[#202C3F]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[3px] top-[182px] h-11 w-[3px] rounded-l-sm border-l border-[#A4AFC2]/40 bg-[#202C3F]"
          />

          {/* Right Side Power Button */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[3px] top-[146px] h-16 w-[3px] rounded-r-sm border-r border-[#A4AFC2]/40 bg-[#202C3F]"
          />

          {/* Inner Screen Bezel + Clipping */}
          <div className="relative h-full w-full overflow-hidden rounded-[36px] border border-black bg-[#202C3F]">
            {/* Overlaid Status Bar (44px) + Dynamic Island (92x26) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[44px] items-center justify-between px-6 transition-colors duration-200 ${statusBgClass} ${statusTextClass}`}
            >
              <span className="text-[12px] font-semibold tracking-tight tabular-nums">
                {currentTime}
              </span>

              {/* Dynamic Island Pill */}
              <div className="absolute left-1/2 top-[10px] flex h-[26px] w-[92px] -translate-x-1/2 items-center justify-end rounded-full bg-black px-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#202C3F]" />
              </div>

              {/* Signal, Wi-Fi, Battery inline SVGs */}
              <div className="flex items-center gap-1.5">
                <svg width="15" height="10" viewBox="0 0 15 10" fill="none">
                  <rect x="0" y="6" width="2.5" height="4" rx="0.7" fill="currentColor" />
                  <rect x="4" y="4" width="2.5" height="6" rx="0.7" fill="currentColor" />
                  <rect x="8" y="2" width="2.5" height="8" rx="0.7" fill="currentColor" />
                  <rect x="12" y="0" width="2.5" height="10" rx="0.7" fill="currentColor" />
                </svg>
                <svg width="14" height="10" viewBox="0 0 16 12" fill="none">
                  <path
                    d="M1 4C4.9 0.5 11.1 0.5 15 4"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M3.8 7C6.1 4.9 9.9 4.9 12.2 7"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <circle cx="8" cy="10" r="1.3" fill="currentColor" />
                </svg>
                <svg width="20" height="10" viewBox="0 0 22 11" fill="none">
                  <rect
                    x="0.75"
                    y="0.75"
                    width="18"
                    height="9.5"
                    rx="2.2"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeOpacity="0.55"
                  />
                  <rect x="2.2" y="2.2" width="15" height="6.6" rx="1.2" fill="currentColor" />
                  <path d="M20 3.5V7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.6" />
                </svg>
              </div>
            </div>

            {/* Navy-tinted Loading Skeleton */}
            {loadState === 'loading' && (
              <div
                aria-hidden="true"
                className="absolute inset-0 z-10 flex flex-col items-center bg-[#202C3F] px-5 pt-16"
              >
                <div className="h-20 w-20 animate-pulse rounded-full bg-[#A4AFC2]/25" />
                <div className="mt-4 h-4 w-36 animate-pulse rounded bg-[#A4AFC2]/25" />
                <div className="mt-2 h-3 w-24 animate-pulse rounded bg-[#A4AFC2]/20" />
                <div className="mt-6 grid w-full grid-cols-2 gap-2.5">
                  <div className="h-10 animate-pulse rounded-lg bg-[#A4AFC2]/20" />
                  <div className="h-10 animate-pulse rounded-lg bg-[#A4AFC2]/20" />
                </div>
                <div className="mt-5 w-full space-y-2.5">
                  <div className="h-11 w-full animate-pulse rounded-lg bg-[#A4AFC2]/15" />
                  <div className="h-11 w-full animate-pulse rounded-lg bg-[#A4AFC2]/15" />
                  <div className="h-11 w-full animate-pulse rounded-lg bg-[#A4AFC2]/15" />
                </div>
              </div>
            )}

            {/* Fallback Interactive Profile Preview when live iframe is unreachable */}
            {loadState === 'error' && (
              <div
                data-testid="phone-preview-fallback"
                onScroll={() => setHasScrolledInside(true)}
                className="relative z-10 h-full w-full overflow-y-auto bg-[#0A0A0C] pt-[40px] pb-[24px]"
              >
                <ProfileRenderer profile={FALLBACK_PREVIEW_PROFILE} />
              </div>
            )}

            {/* Live Embedded Profile Iframe (eagerly loaded on page open) */}
            {loadState !== 'error' && (
              <iframe
                src={embedSrc}
                title="Live Taptch profile preview"
                loading="eager"
                tabIndex={0}
                sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads"
                referrerPolicy="strict-origin-when-cross-origin"
                onLoad={() => setLoadState((prev) => (prev === 'error' ? 'error' : 'loaded'))}
                onError={() => setLoadState('error')}
                className="h-full w-full border-0 bg-[#202C3F]"
              />
            )}

            {/* Home Indicator Bar */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-[8px] left-1/2 z-20 h-[4px] w-[110px] -translate-x-1/2 rounded-full transition-colors duration-200 ${homeBarClass}`}
            />
          </div>
        </div>

        {/* "NFC Profile Opened" chip overlapping lower-left bezel edge outside the screen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 -left-12 z-30 hidden items-center gap-3 rounded-[12px] border border-[#A4AFC2]/30 bg-[#202C3F] px-3.5 py-2.5 text-[#F3F4F6] shadow-[0_12px_28px_rgba(32,44,63,0.22)] md:flex"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#F3F4F6]/10">
            <Wifi className="h-4 w-4 rotate-90 text-[#A4AFC2]" />
          </div>
          <div>
            <p className="text-[12px] font-semibold leading-tight text-[#F3F4F6]">
              NFC Profile Opened
            </p>
            <p className="font-mono text-[11px] text-[#A4AFC2]">
              taptch.com{PHONE_PREVIEW_PROFILE_PATH}
            </p>
          </div>
        </div>
      </div>

      {/* Unobtrusive scroll hint beneath phone */}
      <div
        aria-hidden="true"
        className={`mt-3 inline-flex items-center gap-1 font-mono text-[11px] text-[#202C3F]/60 transition-opacity duration-300 motion-reduce:transition-none ${
          hasScrolledInside ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span>Scroll</span>
        <ChevronDown className="h-3 w-3" />
      </div>
    </div>
  );
}
