import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MoveHorizontal } from 'lucide-react';
import { usePrefersReducedMotion } from './landingData';

  export function useMobileCarousel(itemCount: number, initialIndex = 0) {
    const safeInitial = itemCount > 0 ? Math.max(0, Math.min(itemCount - 1, initialIndex)) : 0;
    const sectionRef = useRef<HTMLElement | null>(null);
    const trackRef = useRef<HTMLDivElement | null>(null);
    const itemRefs = useRef<Array<HTMLElement | null>>([]);
    const reducedMotion = usePrefersReducedMotion();

    const [activeIndex, setActiveIndex] = useState(safeInitial);
    const [progress, setProgress] = useState(
      itemCount > 1 ? safeInitial / (itemCount - 1) : 0,
    ); // 0..1
    const [canPrev, setCanPrev] = useState(safeInitial > 0);
    const [canNext, setCanNext] = useState(itemCount > 1 && safeInitial < itemCount - 1);
    const [showSwipeHint, setShowSwipeHint] = useState(false);
    const hintTriggeredRef = useRef(safeInitial > 0);
    const initScrolledRef = useRef(false);

    const syncFromScroll = useCallback(() => {
      const el = trackRef.current;
      if (!el) return;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const left = el.scrollLeft;

      // Determine closest snapped item
      let closest = 0;
      if (maxScroll > 6) {
        let minDist = Infinity;
        const padLeft = 20;
        itemRefs.current.forEach((item, idx) => {
          if (!item) return;
          const dist = Math.abs(item.offsetLeft - padLeft - left);
          if (dist < minDist) {
            minDist = dist;
            closest = idx;
          }
        });
        setActiveIndex(closest);
        setCanPrev(left > 6);
        setCanNext(left < maxScroll - 6);
        setProgress(Math.min(1, Math.max(0, left / maxScroll)));
      } else {
        setCanPrev(activeIndex > 0);
        setCanNext(itemCount > 1 && activeIndex < itemCount - 1);
        setProgress(itemCount > 1 ? activeIndex / (itemCount - 1) : 0);
      }
    }, [activeIndex, itemCount]);

    useEffect(() => {
      if (!initScrolledRef.current && safeInitial > 0) {
        initScrolledRef.current = true;
        const el = trackRef.current;
        const target = itemRefs.current[safeInitial];
        if (el && target && typeof el.scrollTo === 'function') {
          el.scrollTo({
            left: Math.max(0, target.offsetLeft - 20),
            behavior: 'auto',
          });
        }
      }
      syncFromScroll();
  }, [itemCount, safeInitial, syncFromScroll]);

  const scrollToIndex = useCallback((idx: number) => {
    const el = trackRef.current;
    const target = itemRefs.current[idx];
    const clamped = Math.max(0, Math.min(itemCount - 1, idx));
    setActiveIndex(clamped);
    setCanPrev(clamped > 0);
    setCanNext(clamped < itemCount - 1);
    setProgress(itemCount > 1 ? clamped / (itemCount - 1) : 0);

    if (el && target && typeof el.scrollTo === 'function') {
      el.scrollTo({
        left: Math.max(0, target.offsetLeft - 20),
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [itemCount, reducedMotion]);

  // First-visit viewport nudge (56px left and back) + 3s swipe hint
  useEffect(() => {
    if (reducedMotion || hintTriggeredRef.current || itemCount <= 1) return;
    const sec = sectionRef.current;
    if (!sec || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !hintTriggeredRef.current) {
            hintTriggeredRef.current = true;
            observer.disconnect();

            const el = trackRef.current;
            if (el && el.scrollWidth > el.clientWidth + 10) {
              setShowSwipeHint(true);
              el.scrollTo({ left: 56, behavior: 'smooth' });
              window.setTimeout(() => {
                el.scrollTo({ left: 0, behavior: 'smooth' });
              }, 600);
              window.setTimeout(() => {
                setShowSwipeHint(false);
              }, 3000);
            }
          }
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(sec);
    return () => observer.disconnect();
  }, [itemCount, reducedMotion]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        scrollToIndex(Math.min(itemCount - 1, activeIndex + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        scrollToIndex(Math.max(0, activeIndex - 1));
      }
    },
    [activeIndex, itemCount, scrollToIndex],
  );

  return {
    sectionRef,
    trackRef,
    itemRefs,
    activeIndex,
    progress,
    canPrev,
    canNext,
    showSwipeHint,
    syncFromScroll,
    scrollToIndex,
    handleKeyDown,
  };
}

interface CarouselProgressBarProps {
  count: number;
  activeIndex: number;
  progress: number;
  canPrev: boolean;
  canNext: boolean;
  showSwipeHint: boolean;
  onPrev: () => void;
  onNext: () => void;
  prevLabel: string;
  nextLabel: string;
  className?: string;
}

export function CarouselProgressBar({
  count,
  activeIndex,
  progress,
  canPrev,
  canNext,
  showSwipeHint,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  className = 'lg:hidden',
}: CarouselProgressBarProps) {
  if (count <= 1) return null;

  const formattedIndex = String(activeIndex + 1).padStart(2, '0');
  const formattedTotal = String(count).padStart(2, '0');
  const segmentPercent = 100 / count;
  const translateMultiplier = (count - 1) * progress * 100;

  return (
    <div className={`mt-6 px-5 flex items-center gap-4 ${className}`}>
      {/* Thin 2px Track */}
      <div className="flex-1 h-[2px] bg-[#0C0C0D]/[0.12] rounded-full overflow-hidden relative">
        <div
          className="h-full bg-[#0C0C0D] rounded-full transition-transform duration-150 ease-out"
          style={{
            width: `${segmentPercent}%`,
            transform: `translateX(${translateMultiplier}%)`,
          }}
        />
      </div>

      {/* First-visit swipe hint */}
      <div
        className={`flex items-center gap-1 text-[11px] font-mono uppercase tracking-wider text-[#5f5e61] transition-opacity duration-300 ${showSwipeHint ? 'opacity-100' : 'opacity-0 pointer-events-none hidden sm:flex'
          }`}
      >
        <MoveHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
        <span>swipe</span>
      </div>

      {/* Counter 01 / 04 */}
      <span className="text-xs font-mono text-[#5f5e61] tabular-nums shrink-0">
        {formattedIndex} / {formattedTotal}
      </span>

      {/* 40px Arrow Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onPrev}
          disabled={!canPrev}
          aria-label={prevLabel}
          className={`w-10 h-10 rounded-full bg-[#EAEBED] text-[#0C0C0D] flex items-center justify-center transition-opacity ${canPrev ? 'opacity-100' : 'opacity-35 cursor-not-allowed'
            }`}
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!canNext}
          aria-label={nextLabel}
          className={`w-10 h-10 rounded-full bg-[#0C0C0D] text-[#F3F4F5] flex items-center justify-center transition-opacity ${canNext ? 'opacity-100' : 'opacity-35 cursor-not-allowed'
            }`}
        >
          <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}

interface SlidingTabBarProps {
  tabs: ReadonlyArray<{ id: string; label: string }>;
  activeIndex: number;
  onSelect: (index: number) => void;
  ariaLabel: string;
  className?: string;
}

export function SlidingTabBar({
  tabs,
  activeIndex,
  onSelect,
  ariaLabel,
  className = '',
}: SlidingTabBarProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  useEffect(() => {
    const updateIndicator = () => {
      const activeBtn = btnRefs.current[activeIndex];
      if (activeBtn) {
        setIndicator({
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
        });
      }
    };
    updateIndicator();
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [activeIndex, tabs.length]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSelect(Math.min(tabs.length - 1, activeIndex + 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSelect(Math.max(0, activeIndex - 1));
    }
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className={`relative flex items-center gap-6 overflow-x-auto scrollbar-none pb-2 ${className}`}
    >
      {tabs.map((tab, idx) => {
        const isActive = idx === activeIndex;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(idx)}
            className={`text-[12px] uppercase tracking-[0.12em] whitespace-nowrap shrink-0 pb-1 transition-colors duration-200 ${isActive ? 'text-[#0C0C0D] font-semibold' : 'text-[#5f5e61] hover:text-[#0C0C0D]'
              }`}
          >
            {tab.label}
          </button>
        );
      })}
      {/* Smooth 2px sliding underline */}
      <span
        aria-hidden="true"
        className="absolute bottom-0 h-[2px] bg-[#0C0C0D] transition-[transform,width] duration-200 ease-out"
        style={{
          width: `${indicator.width}px`,
          transform: `translateX(${indicator.left}px)`,
        }}
      />
    </div>
  );
}
