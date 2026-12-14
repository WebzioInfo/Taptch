import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

export interface HeroSlideAsset {
  id: string;
  src: string;
  alt: string;
  desktopObjectPosition: string;
  mobileObjectPosition: string;
  /** Flip to true as each 16:9 hero asset is generated and verified */
  available: boolean;
}

export const HERO_SLIDE_ASSETS: readonly HeroSlideAsset[] = [
  {
    id: 'hero-matte-black-pvc',
    src: '/assets/hero/hero-matte-black-pvc.webp',
    alt: 'TapTch Matte Black PVC NFC business card floating in a dark navy studio',
    desktopObjectPosition: '58% 50%',
    mobileObjectPosition: '66% 50%',
    available: true,
  },
  {
    id: 'hero-chalk-white-pvc',
    src: '/assets/hero/hero-chalk-white-pvc.webp',
    alt: 'TapTch Chalk White PVC NFC business card in minimalist architectural lighting',
    desktopObjectPosition: '50% 50%',
    mobileObjectPosition: '50% 50%',
    available: true,
  },
  {
    id: 'hero-brushed-black-metal',
    src: '/assets/hero/hero-brushed-black-metal.webp',
    alt: 'TapTch Brushed Black Metal NFC business card photographed diagonally',
    desktopObjectPosition: '50% 50%',
    mobileObjectPosition: '50% 50%',
    available: true,
  },
  {
    id: 'hero-brushed-silver-metal',
    src: '/assets/hero/hero-brushed-silver-metal.webp',
    alt: 'TapTch Brushed Silver Metal NFC business card on a polished metallic pedestal',
    desktopObjectPosition: '48% 50%',
    mobileObjectPosition: '50% 50%',
    available: true,
  },
  {
    id: 'hero-brushed-gold-metal',
    src: '/assets/hero/hero-brushed-gold-metal.webp',
    alt: 'TapTch Brushed Gold Metal NFC business card in a floating studio composition',
    desktopObjectPosition: '50% 50%',
    mobileObjectPosition: '50% 50%',
    available: true,
  },
  {
    id: 'hero-rose-gold-metal',
    src: '/assets/hero/hero-rose-gold-metal.webp',
    alt: 'TapTch Rose Gold Metal NFC business card in warm copper-pink studio lighting',
    desktopObjectPosition: '50% 50%',
    mobileObjectPosition: '50% 50%',
    available: false,
  },
] as const;

const AUTOPLAY_INTERVAL_MS = 1500;
const SWIPE_THRESHOLD_PX = 40;
const SLIDE_EASE = [0.22, 1, 0.36, 1] as const;

const slideVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? '100%' : '-100%',
    opacity: 0.35,
  }),
  center: {
    x: '0%',
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? '-100%' : '100%',
    opacity: 0.35,
  }),
};

export function HeroCarousel() {
  const activeSlides = useMemo(
    () => HERO_SLIDE_ASSETS.filter((slide) => slide.available),
    [],
  );
  const isCarouselActive = activeSlides.length > 1;

  const [[activeIndex, direction], setSlideState] = useState<[number, number]>([0, 1]);
  const [isTabHidden, setIsTabHidden] = useState(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
  );
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640,
  );
  const prefersReducedMotion = useReducedMotion() ?? false;
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  // Track responsive breakpoint for per-image mobile vs desktop object-position
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    setIsMobileViewport(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Pause autoplay when browser tab is inactive
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      setIsTabHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Preload upcoming slide when carousel is active
  useEffect(() => {
    if (!isCarouselActive || typeof window === 'undefined') return;
    const nextIdx = (activeIndex + 1) % activeSlides.length;
    const nextImg = new window.Image();
    nextImg.src = activeSlides[nextIdx].src;
  }, [activeIndex, activeSlides, isCarouselActive]);

  const paginate = useCallback(
    (step: number) => {
      if (!isCarouselActive) return;
      setSlideState(([prev]) => {
        const total = activeSlides.length;
        const next = (((prev + step) % total) + total) % total;
        return [next, step >= 0 ? 1 : -1];
      });
    },
    [activeSlides.length, isCarouselActive],
  );

  const goToSlide = useCallback(
    (targetIndex: number) => {
      if (!isCarouselActive) return;
      setSlideState(([prev]) => {
        if (targetIndex === prev) return [prev, 1];
        const total = activeSlides.length;
        const normalized = ((targetIndex % total) + total) % total;
        const dir = normalized > prev ? 1 : -1;
        return [normalized, dir];
      });
    },
    [activeSlides.length, isCarouselActive],
  );

  // Continuous 3s leftward loop when slides are active (pauses only when tab is hidden or reduced-motion)
  useEffect(() => {
    if (!isCarouselActive || prefersReducedMotion || isTabHidden) {
      return;
    }
    const timer = setInterval(() => {
      paginate(1);
    }, AUTOPLAY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isCarouselActive, prefersReducedMotion, isTabHidden, paginate]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCarouselActive) return;
    if (e.target instanceof HTMLElement && e.target.closest('a, button')) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCarouselActive) return;
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      paginate(dx < 0 ? 1 : -1);
    }
  };

  const safeIndex = activeIndex % Math.max(1, activeSlides.length);
  const currentSlide = activeSlides[safeIndex] ?? HERO_SLIDE_ASSETS[0];
  const objectPosition = isMobileViewport
    ? currentSlide.mobileObjectPosition
    : currentSlide.desktopObjectPosition;

  return (
    <div className="w-full h-[100dvh] min-h-[540px] bg-white p-2 sm:p-3 lg:p-3.5">
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="TapTch NFC Product Showcase"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="relative w-full h-full rounded-[18px] sm:rounded-[22px] lg:rounded-[24px] flex flex-col items-center justify-center overflow-hidden isolate bg-[#050C19] select-none touch-pan-y"
      >
      {/* FULL-BLEED BACKGROUND IMAGE LAYER */}
      <div className="pointer-events-none absolute inset-0 z-0 w-full h-full overflow-hidden" aria-hidden="true">
        {isCarouselActive ? (
          <AnimatePresence initial={false} custom={direction}>
            <motion.div
              key={currentSlide.id}
              custom={direction}
              variants={prefersReducedMotion ? undefined : slideVariants}
              initial={prefersReducedMotion ? { opacity: 0 } : 'enter'}
              animate={prefersReducedMotion ? { opacity: 1 } : 'center'}
              exit={prefersReducedMotion ? { opacity: 0 } : 'exit'}
              transition={{
                duration: prefersReducedMotion ? 0.01 : 0.7,
                ease: SLIDE_EASE,
              }}
              className="absolute inset-0 w-full h-full overflow-hidden"
            >
              <motion.img
                src={currentSlide.src}
                alt={currentSlide.alt}
                loading="eager"
                decoding="async"
                initial={prefersReducedMotion ? undefined : { scale: 1.03 }}
                animate={prefersReducedMotion ? undefined : { scale: 1 }}
                exit={prefersReducedMotion ? undefined : { scale: 1.015 }}
                transition={{
                  duration: prefersReducedMotion ? 0.01 : 0.7,
                  ease: SLIDE_EASE,
                }}
                style={{ objectPosition }}
                className="absolute inset-0 block w-full h-full max-w-none max-h-none object-cover"
              />
            </motion.div>
          </AnimatePresence>
        ) : (
          <div className="absolute inset-0 w-full h-full overflow-hidden">
            <img
              src={currentSlide.src}
              alt={currentSlide.alt}
              loading="eager"
              decoding="async"
              style={{ objectPosition }}
              className="absolute inset-0 block w-full h-full max-w-none max-h-none object-cover"
            />
          </div>
        )}

        {/* Dark Navy Readability Gradient Overlay */}
        <div
          className="absolute inset-0 z-[1] pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(5, 12, 25, 0.38) 0%, rgba(5, 12, 25, 0.48) 50%, rgba(5, 12, 25, 0.68) 100%)',
          }}
        />
      </div >

      {/* CENTERED FOREGROUND HERO CONTENT */}
      <div className="relative z-20 w-full max-w-4xl mx-auto px-5 sm:px-10 flex flex-col items-center text-center gap-5 sm:gap-6">
        <p className="font-stitch-mono text-[11px] sm:text-[12px] text-[#EBF1FF]/85 uppercase tracking-[0.2em]">
          MEET TAPTCH
        </p>

        <h1 className="font-stitch-display text-[32px] leading-[1.12] sm:text-[54px] lg:text-[62px] sm:leading-[1.08] tracking-[-0.03em] text-[#FFFFFF] font-semibold max-w-3xl drop-shadow-[0_2px_14px_rgba(5,12,25,0.55)]">
          Connections, made effortless.
        </h1>

        <p className="font-stitch-body text-[15px] sm:text-[18px] leading-[1.6] text-[#EBF1FF]/95 max-w-xl drop-shadow-[0_1px_10px_rgba(5,12,25,0.55)]">
          One tap brings your professional identity to life. Share your details, connect instantly and make every introduction count.
        </p>

        <div className="w-full max-w-xs sm:max-w-none sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
          <Link
            to="/nfc-cards"
            className="group min-h-[44px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[6px] bg-[#FFFFFF] text-[#202C3F] text-[14px] font-semibold hover:bg-[#EBF1FF] transition-colors duration-200 shadow-sm"
          >
            <span>Explore Cards</span>
            <ArrowRight
              className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-200"
              aria-hidden="true"
            />
          </Link>
          <a
            href="#how-it-works"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[6px] border border-[#FFFFFF]/35 bg-[#0F1C2E]/45 text-[#FFFFFF] text-[14px] font-semibold backdrop-blur-sm hover:border-[#FFFFFF]/65 hover:bg-[#253144]/75 transition-colors duration-200"
          >
            <span>See How It Works</span>
          </a>
        </div>
      </div >

      {/* BOTTOM PAGINATION DOTS (shown when >= 2 verified slides are active) */}
      {isCarouselActive && (
        <div className="absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center">
          <div
            className="flex items-center justify-center gap-1.5"
            role="tablist"
            aria-label="Hero product slides"
          >
            {activeSlides.map((slide, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`View slide ${idx + 1}: ${slide.alt}`}
                  onClick={() => goToSlide(idx)}
                  className="min-h-[44px] px-1 inline-flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-300 ${isActive ? 'w-7 bg-[#FFFFFF]' : 'w-2 bg-[#FFFFFF]/35 hover:bg-[#FFFFFF]/70'
                      }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )
      }
      </div >
    </div>
  );
}
