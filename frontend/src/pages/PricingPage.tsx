import { brandConfig } from '../config/brand';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Check } from 'lucide-react';
import { useSession } from '../lib/auth/client';
import { PRICING_PLANS } from '../content/pricingPlans';

const questions = [
  ['Do I need an NFC card?', 'No. Sign in, create your digital profile and share its link or QR code once published. You can order a physical card separately.'],
  ['Which profile should I choose?', 'A personal profile introduces you and your work. A company profile represents one business. Each staff profile shows a person’s photo, role and contact information alongside the company details.'],
  ['Can I change a profile after sharing it?', 'Yes. Edit the profile in your dashboard and publish the changes. Keep the same username so your existing links continue to work.'],
];

export function PricingPage() {
  const { data: session } = useSession();
  const [params, setParams] = useSearchParams();
  const business = params.get('for') === 'business' || (!params.has('for') && session?.user?.accountType === 'business');
  const plans = PRICING_PLANS.filter(p => p.id === 'free' || (business ? p.id === 'business' : p.id === 'professional'));
  const builder = business && session?.user?.accountType !== 'personal' ? '/builder/new?mode=company' : '/builder/new';
  return <div className="bg-white text-[#172234]">
    <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-8 sm:py-16">
      <header className="text-center">
        <h1 className="text-[clamp(2.6rem,6vw,4.9rem)] font-medium leading-[1.04] tracking-[-.06em]">Digital profile plans</h1>
        <p className="mx-auto mt-5 max-w-lg leading-relaxed text-slate-600">Start with a free profile. Share it with a link or QR code, then add an NFC card whenever you like.</p>
        <div role="group" aria-label="Plan audience" className="mt-7 inline-flex rounded-full bg-[#eef1f5] p-1">
          {['Personal','Business'].map((label,i) => {
            const active = business === Boolean(i);
            return <button key={label} aria-pressed={active} onClick={() => setParams({ for:label.toLowerCase() },{replace:true})}
              className={'min-h-11 rounded-full px-6 text-sm font-medium ' + (active ? 'bg-white text-black shadow-sm' : 'text-slate-600')}>{label}</button>;
          })}
        </div>
      </header>
      <section aria-label="Profile plans" className="mt-9 grid gap-4 md:grid-cols-2">
        {plans.map(plan => {
          const free = plan.id === 'free';
          return <article key={plan.id} className={'flex flex-col rounded-[28px] p-7 sm:p-10 ' + (free ? 'bg-[#f2f4f6]' : 'bg-[#162337] text-white')}>
            <h2 className="text-2xl font-medium tracking-tight">{plan.name}</h2>
            <div className="my-6 flex items-baseline gap-3"><strong className="text-5xl font-medium tracking-[-.055em]">{free ? plan.price : 'Enquire'}</strong>
              <span className="text-sm">{free ? plan.billingPeriod : 'Annual plan'}</span></div>
            <p className="leading-relaxed">{free && business ? 'Create a profile for your business and share it with a link or QR code.' : plan.description}</p>
            <ul className="my-7 space-y-3 border-t border-current/20 pt-6">
              {plan.features.map(f => <li key={f} className="flex items-start gap-3 text-sm"><Check size={17} aria-hidden className="shrink-0"/>{f}</li>)}
            </ul>
            {free ? <Link to={builder} className="mt-auto flex min-h-12 items-center justify-between rounded-full bg-[#162337] px-5 font-medium text-white">
              Create a free profile<ArrowUpRight size={18}/>
            </Link> : <a className="mt-auto flex min-h-12 items-center justify-between rounded-full bg-white px-5 font-medium text-[#162337]"
              href={'mailto:' + brandConfig.supportEmail + '?subject=' + encodeURIComponent(plan.name + ' plan enquiry')}>
              Ask about {plan.name}<ArrowUpRight size={18}/>
            </a>}
          </article>;
        })}
      </section>
      <aside className="my-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#edf3ff] p-6">
        <div><h2 className="text-lg font-medium">Prefer to share with a tap?</h2><p className="mt-1 text-sm">PVC and metal NFC cards are sold separately.</p></div>
        <Link to="/shop" className="rounded-full border border-slate-400 px-5 py-3 text-sm font-medium">Shop cards</Link>
      </aside>
      <section className="mt-14 grid gap-6 md:grid-cols-[1fr_2fr]"><h2 className="text-3xl font-medium tracking-tight">Common questions</h2>
        <div>{questions.map(([q,a]) => <details className="border-b py-5 first:pt-0" key={q}><summary className="cursor-pointer font-medium">{q}</summary><p className="mt-3 leading-relaxed text-slate-600">{a}</p></details>)}</div>
      </section>
    </div>
  </div>;
}
