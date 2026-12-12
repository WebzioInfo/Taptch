import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getInitials } from './businessProfileUtils';

export interface CorporateBlueVentureItem {
  id?: string;
  name: string;
  role?: string;
  logoUrl?: string;
}

interface CorporateBlueVenturesRowProps {
  ventures: CorporateBlueVentureItem[];
}

const DRAG_THRESHOLD_PX = 5;

export function CorporateBlueVenturesRow({ ventures }: CorporateBlueVenturesRowProps) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const ratiosRef = useRef<Map<number, number>>(new Map());

  const [activeIndex, setActiveIndex] = useState(0);
  const [isScrollable, setIsScrollable] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startScrollLeft: number;
    didDrag: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });

  // Reset active index when ventures list length changes
  useEffect(() => {
    setActiveIndex((prev) => (prev >= ventures.length ? 0 : prev));
    ratiosRef.current.clear();
  }, [ventures.length]);

  // Measure horizontal overflow to hide dots when all cards fit
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;

    const checkOverflow = () => {
      setIsScrollable(el.scrollWidth > el.clientWidth + 4);
    };

    checkOverflow();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ventures.length]);

  // Track most-visible card via IntersectionObserver
  useEffect(() => {
    const root = rowRef.current;
    if (!root || ventures.length <= 1) return;

    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const idxAttr = (entry.target as HTMLElement).dataset.ventureIndex;
            if (idxAttr === undefined) continue;
            const idx = Number(idxAttr);
            ratiosRef.current.set(idx, entry.intersectionRatio);
          }

          let bestIdx = 0;
          let bestRatio = -1;
          ratiosRef.current.forEach((ratio, idx) => {
            if (ratio > bestRatio) {
              bestRatio = ratio;
              bestIdx = idx;
            }
          });
          if (bestRatio > 0) {
            setActiveIndex(bestIdx);
          }
        },
        {
          root,
          threshold: [0.25, 0.5, 0.75, 1.0],
        },
      );

      cardRefs.current.forEach((card) => {
        if (card) observer.observe(card);
      });

      return () => observer.disconnect();
    }
  }, [ventures.length]);

  const scrollToVenture = useCallback((index: number) => {
    const card = cardRefs.current[index];
    if (!card) return;
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      inline: 'start',
      block: 'nearest',
    });
    setActiveIndex(index);
  }, []);

  const handleRowKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = rowRef.current;
    if (!el) return;
    const isRtl =
      typeof window !== 'undefined' && window.getComputedStyle(el).direction === 'rtl';

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = isRtl
        ? Math.max(0, activeIndex - 1)
        : Math.min(ventures.length - 1, activeIndex + 1);
      scrollToVenture(next);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = isRtl
        ? Math.min(ventures.length - 1, activeIndex + 1)
        : Math.max(0, activeIndex - 1);
      scrollToVenture(next);
    }
  };

  // Mouse click-and-drag scrolling (5px threshold)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = rowRef.current;
    if (!el || !isScrollable) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      didDrag: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const el = rowRef.current;
    if (!state.active || !el) return;
    const deltaX = e.clientX - state.startX;
    if (!state.didDrag && Math.abs(deltaX) > DRAG_THRESHOLD_PX) {
      state.didDrag = true;
      setIsDragging(true);
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors in synthetic test environments
      }
    }
    if (state.didDrag) {
      el.scrollLeft = state.startScrollLeft - deltaX;
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const el = rowRef.current;
    if (!state.active) return;
    if (el && state.didDrag) {
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
    state.active = false;
    state.pointerId = null;
    setIsDragging(false);
    // Clear didDrag on next tick so click handler can suppress post-drag click
    window.setTimeout(() => {
      dragStateRef.current.didDrag = false;
    }, 0);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragStateRef.current.didDrag) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Sliding window of at most 5 dots when >= 7 ventures
  const showDots = ventures.length > 1 && isScrollable;
  const useSlidingWindow = ventures.length >= 7;
  const windowStart = useSlidingWindow
    ? Math.max(0, Math.min(ventures.length - 5, activeIndex - 2))
    : 0;
  const windowEnd = useSlidingWindow ? windowStart + 5 : ventures.length;
  const visibleIndices = Array.from(
    { length: Math.max(0, windowEnd - windowStart) },
    (_, i) => windowStart + i,
  );

  return (
    <section className="space-y-3">
      <style>{`
        .corporate-blue-ventures-scroll {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .corporate-blue-ventures-scroll::-webkit-scrollbar {
          display: none;
        }
      `}</style>

      <h2
        className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8]"
        style={{ fontFamily: "'Outfit', sans-serif" }}
      >
        Ventures
      </h2>

      <div
        ref={rowRef}
        role="region"
        aria-label="Ventures"
        tabIndex={0}
        onKeyDown={handleRowKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onClickCapture={handleClickCapture}
        className={`corporate-blue-ventures-scroll flex gap-2.5 overflow-x-auto pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:rounded-xl ${
          isDragging ? 'cursor-grabbing select-none' : 'snap-x snap-mandatory'
        } ${isScrollable && !isDragging ? 'cursor-grab' : ''}`}
      >
        {ventures.map((v, idx) => (
          <div
            key={v.id || idx}
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
            data-venture-index={idx}
            className="min-w-[168px] shrink-0 snap-start space-y-2 rounded-xl bg-[#EFF6FF] p-3"
          >
            <div
              className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-[#1D4ED8] text-[12px] font-bold text-white"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              {v.logoUrl ? (
                <img src={v.logoUrl} alt={v.name} className="h-full w-full object-cover" />
              ) : (
                getInitials(v.name)
              )}
            </div>
            <div>
              <p className="text-[14px] font-semibold leading-tight text-[#0F172A]">{v.name}</p>
              {v.role && <p className="mt-0.5 text-[12px] text-[#475569]">{v.role}</p>}
            </div>
          </div>
        ))}
      </div>

      {showDots && (
        <div
          role="tablist"
          aria-label="Ventures"
          className="mt-3 flex items-center justify-center"
        >
          {visibleIndices.map((idx, posInWindow) => {
            const venture = ventures[idx];
            const isActive = idx === activeIndex;
            const isSmallEdge =
              useSlidingWindow &&
              ((posInWindow === 0 && windowStart > 0) ||
                (posInWindow === visibleIndices.length - 1 && windowEnd < ventures.length));

            return (
              <button
                key={venture?.id || idx}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Show venture ${idx + 1} of ${ventures.length}: ${venture?.name || ''}`}
                onClick={() => scrollToVenture(idx)}
                className="-mx-[6px] inline-flex h-6 min-w-[24px] items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
              >
                <span
                  aria-hidden="true"
                  className={`block rounded-full transition-all duration-200 motion-reduce:transition-none ${
                    isActive
                      ? 'h-1.5 w-4 bg-[#1D4ED8]'
                      : isSmallEdge
                        ? 'h-1 w-1 bg-[#475569]/35'
                        : 'h-1.5 w-1.5 bg-[#475569]/35'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
