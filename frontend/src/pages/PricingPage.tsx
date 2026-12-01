import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { ApiClient } from '../services/api';
import { useSession } from '../lib/auth/client';
import { brandConfig } from '../config/brand';
import type { PlanTier } from '../types';
import { Ripple } from '../components/landing/Ripple';
import {
  CarouselProgressBar,
  SlidingTabBar,
  useMobileCarousel,
} from '../components/landing/MobileCarouselPrimitives';

export const PUBLIC_PLANS = [
  {
    id: 'nano',
    name: 'Nano',
    tag: 'FREE FOREVER',
    price: '₹0',
    period: 'forever',
    desc: 'Essential digital identity for individual professionals and graduates.',
    features: [
      '1 Digital Profile',
      'Standard Minimal Theme',
      'Instant vCard Download',
      'Dynamic Profile QR Code',
      '7-Day Analytics Retention',
    ],
    cta: 'Start Free',
    popular: false,
  },
  {
    id: 'micro',
    name: 'Micro',
    tag: 'SOLO PROFESSIONAL',
    price: '₹499',
    period: '/year',
    desc: 'Ideal for consultants, solo practitioners, and independent advisors.',
    features: [
      '2 Digital Profiles',
      '1 Linked Business Profile',
      '3 Luxury Themes',
      'Contact Exchange Lead Form',
      'Photo Gallery (5 items)',
      '30-Day Analytics',
    ],
    cta: 'Get Micro',
    popular: false,
  },
  {
    id: 'mini',
    name: 'Mini',
    tag: 'MOST POPULAR',
    price: '₹1,499',
    period: '/year',
    desc: 'Engineered for growing small businesses, boutique studios, and practices.',
    features: [
      '5 Digital Profiles',
      '2 Linked Businesses',
      'All 6 Luxury Themes',
      'Products & Menu Catalogue',
      'Direct WhatsApp & UPI Pay',
      'PDF Brochure Attachments',
      'Custom QR Styling & Logo',
      '90-Day Analytics & CSV Export',
    ],
    cta: 'Get Mini',
    popular: true,
  },
  {
    id: 'max',
    name: 'Max',
    tag: 'ENTERPRISE SUITE',
    price: '₹2,999',
    period: '/year',
    desc: 'Enterprise prestige and multi-business digital identity suite.',
    features: [
      'Unlimited Digital Profiles',
      '5 Linked Businesses',
      'All 6 Luxury Themes',
      'Full Product & Service Matrix',
      'Custom Domain Support',
      'Team Member Delegation',
      '365-Day Advanced Analytics',
      'Priority Phone & WhatsApp Support',
    ],
    cta: 'Get Max',
    popular: false,
  },
] as const;

type PlanId = (typeof PUBLIC_PLANS)[number]['id'];
type ComparisonValue = string | boolean;

export interface ComparisonRow {
  group: string;
  name: string;
  nano: ComparisonValue;
  micro: ComparisonValue;
  mini: ComparisonValue;
  max: ComparisonValue;
}

export const COMPARISON_FEATURES: ComparisonRow[] = [
  { group: 'Profiles', name: 'Digital Profiles', nano: '1', micro: '2', mini: '5', max: 'Unlimited' },
  { group: 'Profiles', name: 'Linked Businesses', nano: 'None', micro: '1', mini: '2', max: '5' },
  { group: 'Design', name: 'Themes Access', nano: 'Standard', micro: '3 Themes', mini: 'All 6 Luxury', max: 'All 6 Luxury' },
  { group: 'Design', name: 'Instant vCard Download', nano: true, micro: true, mini: true, max: true },
  { group: 'Business tools', name: 'Products & Catalogue', nano: false, micro: false, mini: true, max: true },
  { group: 'Business tools', name: 'WhatsApp Direct Chat', nano: true, micro: true, mini: true, max: true },
  { group: 'Business tools', name: 'UPI Payment Link', nano: false, micro: false, mini: true, max: true },
  { group: 'Business tools', name: 'PDF Brochures', nano: false, micro: false, mini: true, max: true },
  { group: 'Business tools', name: 'Custom Domain Support', nano: false, micro: false, mini: false, max: true },
  { group: 'Analytics', name: 'Analytics History', nano: '7 Days', micro: '30 Days', mini: '90 Days', max: '365 Days' },
];

function renderCellValue(value: ComparisonValue, isPopularCol: boolean) {
  if (typeof value === 'boolean') {
    if (value) {
      return (
        <Check
          className="w-4 h-4 mx-auto text-[#000000]"
          strokeWidth={1.5}
          aria-label="Included"
        />
      );
    }
    return (
      <span className="text-[#5f5e61]/55" aria-label="Not included">
        &ndash;
      </span>
    );
  }

  if (value === 'None') {
    return <span className="text-[#5f5e61]/55">&ndash;</span>;
  }

  return (
    <span className={isPopularCol ? 'text-[#000000] font-medium' : 'text-[#46464a]'}>
      {value}
    </span>
  );
}

function PlanColumnSkeleton({ highlighted }: { highlighted: boolean }) {
  const barBg = highlighted ? 'bg-white/15' : 'bg-[#e1e3e4]';
  return (
    <div
      className={`snap-start shrink-0 w-[80vw] max-w-[320px] lg:w-auto lg:max-w-none flex flex-col justify-between ${highlighted
          ? 'bg-[#000000] text-[#ffffff] rounded-[28px] p-8 lg:p-10 lg:-my-8 lg:py-16'
          : 'py-8 px-2 lg:px-0'
        }`}
    >
      <div>
        <div className={`h-3 w-24 rounded-full animate-pulse mb-4 ${barBg}`} />
        <div className={`h-8 w-28 rounded-full animate-pulse mb-4 ${barBg}`} />
        <div className={`h-4 w-full rounded-full animate-pulse mb-2 ${barBg}`} />
        <div className={`h-4 w-3/4 rounded-full animate-pulse mb-8 ${barBg}`} />
        <div className={`h-12 w-32 rounded-full animate-pulse mb-8 ${barBg}`} />
        <div className={`h-[1.5px] w-6 mb-8 ${highlighted ? 'bg-white/30' : 'bg-[#000000]/20'}`} />
        <div className="space-y-3.5 mb-10">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={`h-3.5 w-4/5 rounded-full animate-pulse ${barBg}`} />
          ))}
        </div>
      </div>
      <div className={`h-12 w-full rounded-full animate-pulse ${barBg}`} />
    </div>
  );
}

export function PricingPage() {
  const plans = PUBLIC_PLANS;
  const popularIndex = Math.max(
    0,
    plans.findIndex((p) => p.popular),
  );

  const { data: session, isPending: isSessionPending } = useSession();
  const isAuthenticated = Boolean(session?.user);

  const entitlementsQuery = useQuery({
    queryKey: ['entitlements', 'me', session?.user?.id],
    queryFn: () => ApiClient.get<{ tier: PlanTier }>('/api/v1/entitlements/me'),
    enabled: isAuthenticated,
    retry: false,
  });

  const currentTier = entitlementsQuery.data?.tier ?? null;
  const isPlansLoading = isSessionPending || (isAuthenticated && entitlementsQuery.isLoading);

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
  } = useMobileCarousel(plans.length, popularIndex);

  const tabs = plans.map((p) => ({ id: p.id, label: p.name }));
  const brandWord = brandConfig.name.toLowerCase();

  // Group comparison rows dynamically while preserving order
  const groupedComparison = COMPARISON_FEATURES.reduce<
    Array<{ group: string; rows: ComparisonRow[] }>
  >((acc, row) => {
    const groupName = row.group || 'Features';
    const existing = acc.find((g) => g.group === groupName);
    if (existing) {
      existing.rows.push(row);
    } else {
      acc.push({ group: groupName, rows: [row] });
    }
    return acc;
  }, []);

  return (
      <div className="flex flex-col w-full bg-[#f3f4f5] text-[#191c1d]">
        {/* 1. PAGE HEADER (Compact desktop height so plans & prices show in first 900px) */}
        <section className="relative w-full overflow-hidden pt-[72px] pb-[48px]">
          <div className="max-w-[1440px] mx-auto px-6 lg:px-20 relative z-10">
            <div className="max-w-3xl">
              <p className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#5f5e61] mb-4 font-medium">
                (Pricing) {plans.length} plans
              </p>
              <h1 className="font-display-hero text-[clamp(3rem,6vw,5.5rem)] leading-[0.95] tracking-[-0.04em] text-[#000000] font-normal mb-6">
                Simple yearly plans.
                <br />
                <em className="font-editorial-accent italic font-normal">Endless taps.</em>
              </h1>
              <p className="text-base lg:text-[20px] lg:leading-[32px] text-[#5f5e61] max-w-[520px] mb-6 tracking-[-0.01em]">
                No hidden fees. Unlimited taps and profile scans on every plan.
              </p>
              <Link
                to="/nfc-cards"
                className="inline-flex items-center gap-2 text-base text-[#000000] hover:opacity-70 transition-opacity group"
              >
                <span>Looking for the physical card? Browse NFC cards</span>
                <span className="font-editorial-inline text-lg italic transition-transform group-hover:translate-x-1">
                  &rarr;
                </span>
              </Link>
            </div>
          </div>

                  {/* Faint Concentric Ripple Arc Decoration */}
                  <Ripple
                    tone="light"
                    className="absolute -right-24 top-1/2 -translate-y-1/2 w-[340px] h-[340px] lg:w-[480px] lg:h-[480px] opacity-40"
                  />
                </section>

                {/* 2. PLANS (Mobile Carousel opening on Popular plan, 4 Aligned Columns on Desktop) */}
                <section ref={sectionRef} className="w-full pt-4 pb-16 lg:pt-8 lg:pb-20">
                  <div className="max-w-[1440px] mx-auto px-0 lg:px-20">
                    {entitlementsQuery.isError && (
                      <div className="px-6 lg:px-0 mb-6 flex items-center gap-3 text-sm text-[#5f5e61]">
                        <span>Unable to load your active subscription details.</span>
                        <button
                          type="button"
                          onClick={() => entitlementsQuery.refetch()}
                          className="text-[#000000] underline underline-offset-4 hover:opacity-75 transition-opacity"
                        >
                          Try again
                        </button>
                      </div>
                    )}

                      {/* Mobile Plan Switcher Tabs */}
                      <div className="lg:hidden px-6 mb-4">
                        <SlidingTabBar
                          tabs={tabs}
                          activeIndex={activeIndex}
                          onSelect={scrollToIndex}
                          ariaLabel="Pricing plan selector"
                        />
                      </div>

                      {/* Mobile Edge Fades + Track */}
                      <div className="relative">
                        {canPrev && (
                          <div
                            aria-hidden="true"
                            className="lg:hidden pointer-events-none absolute left-0 top-0 bottom-0 w-10 z-20 bg-gradient-to-r from-[#f3f4f5] to-transparent"
                          />
                        )}
                        {canNext && (
                          <div
                            aria-hidden="true"
                            className="lg:hidden pointer-events-none absolute right-0 top-0 bottom-0 w-12 z-20 bg-gradient-to-l from-[#f3f4f5] to-transparent"
                          />
                        )}

                        <div
                          ref={trackRef}
                          role="region"
                          aria-label="Pricing plans"
                          tabIndex={0}
                          onScroll={syncFromScroll}
                          onKeyDown={handleKeyDown}
                          className="flex overflow-x-auto snap-x snap-mandatory gap-4 pl-[20px] pr-[20px] pb-4 pt-3 lp-carousel-track scrollbar-none lg:grid lg:grid-cols-4 lg:gap-10 lg:px-0 lg:overflow-visible lg:pb-0 lg:pt-8 lg:items-stretch focus:outline-none"
                        >
                          {isPlansLoading
                            ? plans.map((plan) => (
                              <PlanColumnSkeleton key={plan.id} highlighted={plan.popular} />
                            ))
                            : plans.map((plan, idx) => {
                              const isPopular = plan.popular;
                              const isCurrent = Boolean(isAuthenticated && currentTier === plan.id);
                              const ctaLabel = isCurrent
                                ? 'Current plan'
                                : isAuthenticated
                                  ? `Upgrade to ${plan.name}`
                                  : plan.cta;
                              const ctaTo = isAuthenticated
                                ? `/support?topic=billing&plan=${plan.id}`
                                : plan.id === 'nano'
                                  ? '/register'
                                  : `/register?plan=${plan.id}`;

                              const isActiveSlide = activeIndex === idx;
                              const mobileSlideFocus = isActiveSlide
                                ? 'opacity-100 scale-100'
                                : 'opacity-65 scale-[0.98] lg:opacity-100 lg:scale-100';

                              if (isPopular) {
                                return (
                                  <article
                                    key={plan.id}
                                    ref={(el) => {
                                      itemRefs.current[idx] = el;
                                    }}
                                    role="group"
                                    aria-label={`Plan ${idx + 1} of ${plans.length}`}
                                    data-popular="true"
                                    className={`snap-start shrink-0 w-[80vw] max-w-[320px] lg:w-auto lg:max-w-none relative flex flex-col bg-[#000000] text-[#ffffff] p-8 lg:p-10 rounded-[28px] lg:-my-8 lg:py-16 overflow-hidden transition-[opacity,transform] duration-150 ${mobileSlideFocus}`}
                                  >
                                    {/* Faint Ripple Arc Inside Highlighted Panel */}
                                    <Ripple
                                      tone="dark"
                                      className="absolute -right-20 -top-20 w-72 h-72 opacity-20"
                                    />

                                    <div className="relative z-10 flex flex-col">
                                      <p className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#858384] mb-3 font-medium">
                                        {plan.tag}
                                      </p>
                                      <h2 className="text-[28px] lg:text-[32px] leading-[1.2] font-semibold tracking-[-0.02em] text-[#ffffff] mb-3">
                                        {plan.name}
                                      </h2>
                                      <p className="text-sm lg:text-base text-[#a1a0a3] lg:min-h-[72px] mb-6 leading-relaxed">
                                        {plan.desc}
                                      </p>
                                      <div className="flex items-baseline gap-2 mb-6">
                                        <span className="font-display-hero text-[44px] lg:text-[52px] leading-none font-semibold text-[#ffffff] tabular-nums tracking-[-0.03em]">
                                          {plan.price}
                                        </span>
                                        <span className="text-sm lg:text-base text-[#858384]">
                                          {plan.period}
                                        </span>
                                      </div>
                                      <div className="w-6 h-[1.5px] bg-[#ffffff] mb-6" />
                                      <ul className="space-y-3 text-sm lg:text-[15px] text-[#ffffff]/90 mb-8">
                                        {plan.features.map((f) => (
                                          <li key={f} className="flex items-start gap-2.5">
                                            <Check
                                              className="w-4 h-4 mt-0.5 shrink-0 text-[#ffffff]"
                                              strokeWidth={1.5}
                                            />
                                            <span>{f}</span>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>

                                    <div className="mt-auto pt-4 relative z-10">
                                      {isCurrent ? (
                                        <button
                                          type="button"
                                          disabled
                                          className="w-full py-3.5 px-6 rounded-full bg-white/10 text-[#858384] text-sm font-medium cursor-not-allowed"
                                        >
                                          {ctaLabel}
                                        </button>
                                      ) : (
                                        <Link
                                          to={ctaTo}
                                          className="w-full inline-flex items-center justify-center bg-[#f3f4f5] text-[#000000] rounded-full py-3.5 px-6 text-sm font-medium hover:bg-[#ffffff] active:scale-[0.98] transition-all"
                                        >
                                          {ctaLabel}
                                        </Link>
                                      )}
                                    </div>
                                  </article>
                                );
                              }

                              return (
                                <article
                                  key={plan.id}
                                  ref={(el) => {
                                    itemRefs.current[idx] = el;
                                  }}
                                  role="group"
                                  aria-label={`Plan ${idx + 1} of ${plans.length}`}
                                  className={`snap-start shrink-0 w-[80vw] max-w-[320px] lg:w-auto lg:max-w-none flex flex-col py-8 px-2 lg:px-0 transition-[opacity,transform] duration-150 ${mobileSlideFocus}`}
                                >
                                  <div className="flex flex-col">
                                    <p className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#5f5e61] mb-3 font-medium">
                                      {plan.tag}
                                    </p>
                                    <h2 className="text-[28px] lg:text-[32px] leading-[1.2] font-semibold tracking-[-0.02em] text-[#000000] mb-3">
                                      {plan.name}
                                    </h2>
                                    <p className="text-sm lg:text-base text-[#5f5e61] lg:min-h-[72px] mb-6 leading-relaxed">
                                      {plan.desc}
                                    </p>
                                    <div className="flex items-baseline gap-2 mb-6">
                                      <span className="font-display-hero text-[44px] lg:text-[52px] leading-none font-semibold text-[#000000] tabular-nums tracking-[-0.03em]">
                                        {plan.price}
                                      </span>
                                      <span className="text-sm lg:text-base text-[#5f5e61]">
                                        {plan.period}
                                      </span>
                                    </div>
                                    <div className="w-6 h-[1.5px] bg-[#000000] mb-6" />
                                    <ul className="space-y-3 text-sm lg:text-[15px] text-[#191c1d] mb-8">
                                      {plan.features.map((f) => (
                                        <li key={f} className="flex items-start gap-2.5">
                                          <Check
                                            className="w-4 h-4 mt-0.5 shrink-0 text-[#000000]"
                                            strokeWidth={1.5}
                                          />
                                          <span>{f}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>

                                  <div className="mt-auto pt-4">
                                    {isCurrent ? (
                                      <button
                                        type="button"
                                        disabled
                                        className="w-full py-3.5 px-6 rounded-full bg-[#e7e8e9] text-[#5f5e61] text-sm font-medium cursor-not-allowed"
                                      >
                                        {ctaLabel}
                                      </button>
                                    ) : (
                                      <Link
                                        to={ctaTo}
                                        className="w-full inline-flex items-center justify-center bg-[#000000] text-[#ffffff] rounded-full py-3.5 px-6 text-sm font-medium hover:bg-[#1c1b1c] active:scale-[0.98] transition-all"
                                      >
                                        {ctaLabel}
                                      </Link>
                                    )}
                                  </div>
                                </article>
                              );
                            })}
                        </div>
                      </div>

                        {/* Mobile Progress Bar + Counter + Arrows */}
                        <CarouselProgressBar
                          count={plans.length}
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
                      </div>
                      </section>

                      {/* 3. COMPARISON TABLE (Borderless, sticky header, soft tint on popular column) */}
                      <section className="w-full mt-12 lg:mt-24 pb-24 lg:pb-32">
                        <div className="max-w-[1440px] mx-auto px-6 lg:px-20">
                          <div className="mb-10 lg:mb-14">
                            <h2 className="font-display-hero text-[36px] leading-[42px] lg:text-[56px] lg:leading-[64px] text-[#000000] tracking-[-0.03em] font-normal mb-3">
                              Every plan,{' '}
                              <em className="font-editorial-inline italic font-normal">side by side.</em>
                            </h2>
                            <p className="text-base lg:text-[20px] lg:leading-[32px] text-[#5f5e61]">
                              A full breakdown of what each plan includes.
                            </p>
                          </div>

                          <div className="relative w-full">
                            <div className="w-full overflow-x-auto">
                              <table className="w-full border-collapse text-left min-w-[600px]">
                                <thead className="sticky top-[72px] bg-[#f3f4f5]/95 backdrop-blur-md z-20">
                                  <tr>
                                    <th className="sticky left-0 z-30 bg-[#f3f4f5]/95 py-5 pr-4 w-[36%] font-label-caps text-xs uppercase tracking-[0.12em] text-[#5f5e61] font-medium">
                                      Features
                                    </th>
                                    {plans.map((plan) => (
                                      <th
                                        key={plan.id}
                                        className={`py-5 px-4 w-[16%] text-center font-semibold text-[#000000] text-lg lg:text-2xl tracking-tight ${plan.popular ? 'bg-[#e7e8e9]/70 rounded-t-2xl' : ''
                                          }`}
                                      >
                                        {plan.name}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="text-sm lg:text-base text-[#191c1d]">
                                  {groupedComparison.map((group) => (
                                    <React.Fragment key={group.group}>
                                      <tr>
                                        <td className="sticky left-0 z-10 bg-[#f3f4f5] pt-10 pb-2 pr-4 font-label-caps text-xs uppercase tracking-[0.12em] text-[#5f5e61] font-medium">
                                          {group.group}
                                        </td>
                                        {plans.map((plan) => (
                                          <td
                                            key={plan.id}
                                            className={`pt-10 pb-2 ${plan.popular ? 'bg-[#e7e8e9]/70' : ''}`}
                                          />
                                        ))}
                                      </tr>
                                      {group.rows.map((row) => (
                                        <tr key={row.name}>
                                          <td className="sticky left-0 z-10 bg-[#f3f4f5] py-3 pr-4 text-[#191c1d]">
                                            {row.name}
                                          </td>
                                          {plans.map((plan) => {
                                            const val = row[plan.id as PlanId];
                                            return (
                                              <td
                                                key={plan.id}
                                                className={`py-3 px-4 text-center tabular-nums ${plan.popular ? 'bg-[#e7e8e9]/70' : ''
                                                  }`}
                                              >
                                                {renderCellValue(val, plan.popular)}
                                              </td>
                                            );
                                          })}
                                        </tr>
                                      ))}
                                    </React.Fragment>
                                  ))}

                                  {/* Bottom CTA Row */}
                                  <tr>
                                    <td className="sticky left-0 z-10 bg-[#f3f4f5] pt-10 pr-4" />
                                    {plans.map((plan) => {
                                      const isCurrent = Boolean(isAuthenticated && currentTier === plan.id);
                                      const ctaLabel = isCurrent
                                        ? 'Current plan'
                                        : isAuthenticated
                                          ? `Upgrade to ${plan.name}`
                                          : plan.cta;
                                      const ctaTo = isAuthenticated
                                        ? `/support?topic=billing&plan=${plan.id}`
                                        : plan.id === 'nano'
                                          ? '/register'
                                          : `/register?plan=${plan.id}`;

                                      return (
                                        <td
                                          key={plan.id}
                                          className={`pt-10 px-2 pb-6 ${plan.popular ? 'bg-[#e7e8e9]/70 rounded-b-2xl' : ''
                                            }`}
                                        >
                                          {isCurrent ? (
                                            <button
                                              type="button"
                                              disabled
                                              className="w-full py-3 px-4 rounded-full bg-[#e1e3e4] text-[#5f5e61] text-xs lg:text-sm font-medium cursor-not-allowed"
                                            >
                                              {ctaLabel}
                                            </button>
                                          ) : (
                                            <Link
                                              to={ctaTo}
                                              className="w-full inline-flex items-center justify-center bg-[#000000] text-[#ffffff] rounded-full py-3 px-4 text-xs lg:text-sm font-medium hover:bg-[#1c1b1c] active:scale-[0.98] transition-all whitespace-nowrap"
                                            >
                                              {ctaLabel}
                                            </Link>
                                          )}
                                        </td>
                                      );
                                    })}
                                  </tr>
                                </tbody>
                              </table>
                            </div>

                            {/* Mobile Right-Edge Fade */}
                            <div
                              aria-hidden="true"
                              className="lg:hidden pointer-events-none absolute top-0 right-0 bottom-0 w-8 bg-gradient-to-l from-[#f3f4f5] to-transparent z-20"
                            />
                          </div>
                        </div>
                </section>

                {/* 4. CLOSING BLACK SECTION (Full-bleed #000000) */}
                <section
                  data-dark-section="true"
                  className="relative w-full bg-[#000000] text-[#ffffff] pt-24 lg:pt-32 pb-0 overflow-hidden"
                >
                  <Ripple
                    tone="dark"
                    className="absolute -left-32 top-12 w-[420px] h-[420px] lg:w-[560px] lg:h-[560px] opacity-20"
                  />

                  <div className="max-w-[1440px] mx-auto px-6 lg:px-20 relative z-10 flex flex-col items-center text-center">
                    <h2 className="font-display-hero text-[clamp(2.75rem,6vw,5.5rem)] leading-[0.95] tracking-[-0.04em] font-normal text-[#ffffff] mb-10">
                      Start free.{' '}
                      <em className="font-editorial-accent italic font-normal">Upgrade</em> when you grow.
                    </h2>
                    <Link
                      to="/register"
                      className="inline-flex items-center gap-2 bg-[#f3f4f5] text-[#000000] rounded-full py-4 px-10 text-base font-medium hover:bg-[#ffffff] active:scale-[0.98] transition-all mb-6"
                    >
                      <span>Start Free</span>
                      <span className="font-editorial-inline text-lg italic">&rarr;</span>
                    </Link>
                    <p className="text-base text-[#858384] mb-16 lg:mb-24">Nano is free forever.</p>
                  </div>

                  {/* Giant lowercase wordmark with concentric ripple arcs emitting from the "." */}
                  <div className="relative w-full max-w-[1440px] mx-auto px-6 lg:px-20 pt-4 pb-4 select-none overflow-hidden">
                    <div className="relative flex items-baseline justify-center">
                      <span className="font-display-hero text-[20vw] lg:text-[240px] leading-[0.8] tracking-[-0.05em] font-semibold text-[#ffffff]">
                        {brandWord}
                      </span>
                      <span className="relative inline-block font-display-hero text-[20vw] lg:text-[240px] leading-[0.8] tracking-[-0.05em] font-semibold text-[#ffffff]">
                        .
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-1/2 bottom-[14%] -translate-x-1/2 translate-y-1/2 w-[320px] h-[320px] lg:w-[520px] lg:h-[520px] text-[#ffffff] opacity-[0.12]"
                        >
                          <svg className="w-full h-full" fill="none" viewBox="0 0 500 500">
                            <circle cx="250" cy="250" r="60" stroke="currentColor" strokeWidth="1.25" />
                            <circle cx="250" cy="250" r="120" stroke="currentColor" strokeWidth="1.25" />
                            <circle cx="250" cy="250" r="180" stroke="currentColor" strokeWidth="1.25" />
                            <circle cx="250" cy="250" r="240" stroke="currentColor" strokeWidth="1.25" />
                          </svg>
                        </span>
                      </span>
                    </div>
                  </div>
                </section>
              </div>
            );
}
