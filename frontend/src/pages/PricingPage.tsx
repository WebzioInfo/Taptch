import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Minus } from 'lucide-react';
import { useSession } from '../lib/auth/client';
import {
  COMPARISON_ROWS,
  PRICING_FAQS,
  PRICING_PLANS,
} from '../content/pricingPlans';

export function PricingPage() {
  const { data: session } = useSession();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const accountHref = session?.user ? '/dashboard' : '/register';

  const sortedPlans = [...PRICING_PLANS].sort((a, b) => a.order - b.order);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F3F4F6] text-[#202C3F] font-stitch-body">
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        {/* HERO SECTION */}
        <header className="mx-auto max-w-2xl text-center">
          <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#64748B]">
            SIMPLE, TRANSPARENT PRICING
          </span>
          <h1 className="font-stitch-display mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#202C3F] sm:text-5xl sm:leading-[1.08]">
            The right plan for every connection.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#3B475B] sm:text-base">
            Start for free and choose the experience that fits your professional identity. Simple
            yearly pricing, no hidden surprises.
          </p>
          <div className="mt-5">
            <Link
              to="/nfc-cards"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#202C3F] underline-offset-4 hover:underline"
            >
              <span>Looking for a physical NFC card? Explore our collection</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        {/* THREE-COLUMN PRICING CARDS */}
        <section aria-label="Pricing plans" className="mt-12 sm:mt-14">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {sortedPlans.map((plan) => {
              const isHighlighted = Boolean(plan.highlighted);
              const isBusiness = plan.id === 'business';

              return (
                <article
                  key={plan.id}
                  className={`relative flex flex-col justify-between rounded-2xl p-6 sm:p-8 transition-shadow duration-200 ${
                    isHighlighted
                      ? 'border-2 border-[#202C3F] bg-white shadow-[0_18px_40px_rgba(32,44,63,0.10)]'
                      : isBusiness
                        ? 'border border-[#CBD5E1] bg-white shadow-sm'
                        : 'border border-[#DCE2EA] bg-white/90'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-stitch-display text-xl font-semibold text-[#202C3F]">
                        {plan.name}
                      </h2>
                      {plan.badge && (
                        <span className="font-stitch-mono rounded-full bg-[#202C3F] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <p className="mt-2 min-h-[40px] text-xs leading-relaxed text-[#3B475B]">
                      {plan.description}
                    </p>

                    <div className="mt-5 flex items-baseline gap-2 border-b border-[#DCE2EA] pb-5">
                      <span className="font-stitch-display text-4xl font-semibold tracking-tight text-[#202C3F]">
                        {plan.price}
                      </span>
                      <span className="text-xs font-medium text-[#64748B]">
                        / {plan.billingPeriod}
                      </span>
                    </div>

                    <ul className="mt-6 space-y-3 text-sm text-[#3B475B]">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#202C3F]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 pt-4">
                    <Link
                      to={plan.id === 'free' ? '/register' : accountHref}
                      className={`inline-flex min-h-[46px] w-full items-center justify-center rounded-xl px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                        isHighlighted
                          ? 'bg-[#202C3F] text-white hover:bg-[#151E2C]'
                          : isBusiness
                            ? 'border border-[#202C3F] bg-[#202C3F]/5 text-[#202C3F] hover:bg-[#202C3F] hover:text-white'
                            : 'border border-[#DCE2EA] bg-[#F8FAFC] text-[#202C3F] hover:bg-[#E5E7EB]'
                      }`}
                    >
                      {plan.ctaLabel}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          <p className="mt-6 text-center text-xs text-[#64748B]">
            Physical PVC and Metal NFC cards are purchased separately.{' '}
            <Link to="/nfc-cards" className="font-semibold text-[#202C3F] underline-offset-4 hover:underline">
              View NFC cards
            </Link>
          </p>
        </section>

        {/* COMPARISON TABLE */}
        <section aria-label="Plan comparison" className="mt-16 sm:mt-24">
          <div className="mb-8 text-center">
            <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#64748B]">
              COMPARE PLANS
            </span>
            <h2 className="font-stitch-display mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#202C3F] sm:text-3xl">
              Everything included across tiers
            </h2>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#DCE2EA] bg-white">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE2EA] bg-[#F8FAFC]">
                  <th className="px-5 py-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#64748B]">
                    Features
                  </th>
                  <th className="px-5 py-4 text-center text-xs font-semibold uppercase tracking-[0.12em] text-[#202C3F]">
                    Free
                  </th>
                  <th className="px-5 py-4 text-center text-xs font-semibold uppercase tracking-[0.12em] text-[#202C3F]">
                    Professional
                  </th>
                  <th className="px-5 py-4 text-center text-xs font-semibold uppercase tracking-[0.12em] text-[#202C3F]">
                    Business
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE2EA]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-[#F8FAFC]/70">
                    <td className="px-5 py-3.5 text-xs font-medium text-[#202C3F] sm:text-sm">
                      {row.feature}
                    </td>
                    {([row.free, row.professional, row.business] as const).map((included, i) => (
                      <td key={i} className="px-5 py-3.5 text-center">
                        {included ? (
                          <Check className="mx-auto h-4 w-4 text-[#202C3F]" aria-label="Included" />
                        ) : (
                          <Minus className="mx-auto h-4 w-4 text-[#CBD5E1]" aria-label="Not included" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ SECTION */}
        <section aria-label="Frequently asked questions" className="mx-auto mt-16 max-w-3xl sm:mt-24">
          <div className="mb-8 text-center">
            <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#64748B]">
              FAQ
            </span>
            <h2 className="font-stitch-display mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#202C3F] sm:text-3xl">
              Frequently asked questions
            </h2>
          </div>

          <div className="divide-y divide-[#DCE2EA] rounded-2xl border border-[#DCE2EA] bg-white">
            {PRICING_FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.question} className="px-5 py-4 sm:px-6">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left"
                  >
                    <span className="text-sm font-semibold text-[#202C3F] sm:text-base">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#202C3F]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-xs leading-relaxed text-[#3B475B] sm:text-sm">
                      {item.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

export default PricingPage;
