import React from 'react';
import { Link } from 'react-router-dom';
import { PUBLIC_PLANS } from '../../pages/PricingPage';
import {
  CarouselProgressBar,
  SlidingTabBar,
  useMobileCarousel,
} from './MobileCarouselPrimitives';

export function Pricing() {
  const {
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
  } = useMobileCarousel(PUBLIC_PLANS.length);

  const tabs = PUBLIC_PLANS.map((p) => ({ id: p.id, label: p.name }));

  return (
    <section
      ref={sectionRef}
      id="pricing"
      className="w-full bg-[#f3f4f5] py-16 lg:py-28 px-0 lg:px-20 scroll-mt-[72px]"
    >
      <div className="max-w-[1440px] mx-auto">
        <div className="mb-6 lg:mb-14 text-left lg:text-center px-5 lg:px-0">
          <h2 className="font-display-hero text-[36px] leading-[42px] lg:text-[56px] lg:leading-[64px] tracking-[-0.03em] font-normal">
            Pick a plan. Pay by the year.{' '}
            <span className="font-editorial-accent italic font-normal">That&apos;s it.</span>
          </h2>
        </div>

        {/* Mobile Plan Switcher Tabs (plain text + sliding 2px underline) */}
        <div className="lg:hidden px-5 mb-4">
          <SlidingTabBar
            tabs={tabs}
            activeIndex={activeIndex}
            onSelect={scrollToIndex}
            ariaLabel="Pricing plan selector"
          />
        </div>

        {/* Carousel Wrapper with 48px Left/Right Edge Fades */}
        <div className="relative">
          {canPrev && (
            <div
              aria-hidden="true"
              className="lg:hidden pointer-events-none absolute left-0 top-0 bottom-0 w-12 z-20 bg-gradient-to-r from-[#f3f4f5] to-transparent"
            />
          )}
          {canNext && (
            <div
              aria-hidden="true"
              className="lg:hidden pointer-events-none absolute right-0 top-0 bottom-0 w-12 z-20 bg-gradient-to-l from-[#f3f4f5] to-transparent"
            />
          )}

          {/* Snap Carousel on Mobile (80vw max 300px, peek next), 4 Columns Grid on Desktop */}
          <div
            ref={trackRef}
            role="region"
            aria-label="Pricing plans"
            tabIndex={0}
            onScroll={syncFromScroll}
            onKeyDown={handleKeyDown}
            className="flex overflow-x-auto snap-x snap-mandatory gap-4 pl-[20px] pr-[20px] pb-4 pt-3 lp-carousel-track scrollbar-none lg:grid lg:grid-cols-4 lg:gap-8 lg:px-0 lg:overflow-visible lg:pb-0 focus:outline-none"
          >
            {PUBLIC_PLANS.map((plan, idx) => {
              const periodLabel = plan.period === 'forever' ? '/forever' : '/yr';
              const visibleFeatures = plan.features.slice(0, 4);
              const isActive = activeIndex === idx;
              const focusClasses = isActive
                ? 'opacity-100 scale-100'
                : 'opacity-55 scale-[0.97] lg:opacity-100 lg:scale-100';

              if (plan.popular) {
                return (
                  <div
                    key={plan.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    role="group"
                    aria-label={`Plan ${idx + 1} of ${PUBLIC_PLANS.length}`}
                    className={`snap-start shrink-0 w-[80vw] max-w-[300px] lg:w-auto lg:max-w-none flex flex-col justify-between py-10 px-7 sm:px-8 bg-[#0C0C0D] text-white rounded-3xl shadow-2xl relative transition-[opacity,transform] duration-150 ${focusClasses}`}
                  >
                    <div className="absolute -top-3 left-8 bg-neutral-800 text-[10px] uppercase font-mono tracking-widest px-3 py-1 rounded-full text-neutral-300">
                      Most Picked
                    </div>
                    <div>
                      <span className="font-label-caps text-xs uppercase tracking-widest text-neutral-400 block mb-2">
                        {plan.name}
                      </span>
                      <div className="font-display-hero text-4xl font-normal tracking-tight mb-2 text-white">
                        {plan.price}
                        <span className="text-sm text-neutral-400">{periodLabel}</span>
                      </div>
                      <p className="text-sm text-neutral-400 mb-8">{plan.desc}</p>
                      <ul className="text-sm space-y-3 text-neutral-200 mb-8">
                        {visibleFeatures.map((f) => (
                          <li key={f}>&bull; {f}</li>
                        ))}
                      </ul>
                    </div>
                    <Link
                      to="/register"
                      className="w-full py-3.5 text-center rounded-full bg-[#f3f4f5] text-[#000000] text-xs font-medium hover:scale-[0.98] transition-transform"
                    >
                      {plan.cta}
                    </Link>
                  </div>
                );
              }

              return (
                <div
                  key={plan.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  role="group"
                  aria-label={`Plan ${idx + 1} of ${PUBLIC_PLANS.length}`}
                  className={`snap-start shrink-0 w-[80vw] max-w-[300px] lg:w-auto lg:max-w-none flex flex-col justify-between py-8 px-4 transition-[opacity,transform] duration-150 ${focusClasses}`}
                >
                  <div>
                    <span className="font-label-caps text-xs uppercase tracking-widest text-[#5f5e61] block mb-2">
                      {plan.name}
                    </span>
                    <div className="font-display-hero text-4xl font-normal tracking-tight mb-2 text-[#191c1d]">
                      {plan.price}
                      <span className="text-sm text-[#5f5e61]">{periodLabel}</span>
                    </div>
                    <p className="text-sm text-[#5f5e61] mb-8">{plan.desc}</p>
                    <ul className="text-sm space-y-3 text-[#191c1d] mb-8">
                      {visibleFeatures.map((f) => (
                        <li key={f}>&bull; {f}</li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    to="/register"
                    className="w-full py-3 text-center rounded-full bg-[#000000] text-[#ffffff] text-xs font-medium hover:scale-[0.98] transition-transform"
                  >
                    {plan.cta}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile Progress Bar + Counter + Arrows + First-Visit Swipe Hint */}
        <CarouselProgressBar
          count={PUBLIC_PLANS.length}
          activeIndex={activeIndex}
          progress={progress}
          canPrev={canPrev}
          canNext={canNext}
          showSwipeHint={showSwipeHint}
          onPrev={() => scrollToIndex(activeIndex - 1)}
          onNext={() => scrollToIndex(activeIndex + 1)}
          prevLabel="Previous plan"
          nextLabel="Next plan"
        />

        <div className="mt-10 lg:mt-16 text-center text-xs text-[#5f5e61] px-5">
          Need something custom?{' '}
          <Link to="/pricing" className="text-[#191c1d] underline underline-offset-4">
            Compare all plan features
          </Link>
          .
        </div>
      </div>
    </section>
  );
}
