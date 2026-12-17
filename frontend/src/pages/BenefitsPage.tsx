import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowRight, Building2, Check, ContactRound, Globe, Mail, MapPin, Nfc, Users } from 'lucide-react';
import { useSession } from '../lib/auth/client';
import { plans, shopCards } from '../components/landing/siteNavigation';
import '../styles/benefits.css';

const examples = [
  {
    label: 'Personal',
    title: 'Introduce yourself.',
    copy: 'Share your photo, bio, contact information and social links. Add your portfolio so people can see your work after the conversation.',
    name: 'Arjun Rao',
    role: 'Independent photographer',
    details: ['Portraits and editorial photography', 'View portfolio', 'arjun@example.com'],
    icons: [ContactRound, Globe, Mail],
  },
  {
    label: 'Company',
    title: 'Introduce one business.',
    copy: 'Give your company its own card. Show what this business does, its products or services, locations, opening hours and contact details. Choose which departments and staff appear in the team directory.',
    name: 'Forma Studio',
    role: 'Architecture and interiors',
    details: ['Residential and commercial design', 'Bengaluru · Mon–Fri, 9 am–6 pm', 'Team directory · Arjun Rao, Design Lead'],
    icons: [Building2, MapPin, Users],
  },
  {
    label: 'Staff',
    title: 'Give each person a card.',
    copy: 'Each team member gets a separate profile with their photo, role, department and direct contact details. Their card also shares the company’s services and contact information.',
    name: 'Arjun Rao',
    role: 'Design Lead · Forma Studio',
    details: ['Design department', 'arjun@forma.example', 'Forma Studio · Services and locations'],
    icons: [ContactRound, Mail, Building2],
  },
] as const;

const portrait = '/images/stitch/stitch_asset_0.jpg';

export function BenefitsPage() {
  const { data: session } = useSession();
  const [index, setIndex] = useState(0);
  const preview = useRef<HTMLElement>(null);
  const example = examples[index];

  function showProfile(next: number) {
    setIndex(next);
    preview.current?.focus({ preventScroll: true });
    preview.current?.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  return (
    <div className="benefits-page">
      <div className="benefits-wrap">
        <section aria-labelledby="benefits-title">
          <div className="benefits-intro">
            <h1 id="benefits-title">A card for you.<br />A card for your team.</h1>
            <p>One tap opens a digital profile on a phone. Choose a Personal NFC Card for yourself or a Business NFC Card for your company and its team.</p>
          </div>

          <div className="benefits-grid">
            <article className="benefits-personal">
              <img src={portrait} alt="" className="benefits-portrait" />
              <div className="relative z-10">
                <h2>Personal NFC Card</h2>
                <p>Share who you are, what you do and how to reach you.</p>
                <button className="benefits-button" onClick={() => showProfile(0)}>See personal profile <ArrowDownRight size={16} /></button>
              </div>
              <div className="benefits-sample" aria-hidden="true">
                <div className="flex justify-between items-center"><strong>Taptch</strong><Nfc size={22} /></div>
                <div>Arjun Rao<small>Photographer</small></div>
              </div>
            </article>
            <article className="benefits-business">
              <img src="/images/stitch/stitch_asset_8.jpg" alt="" />
              <div className="relative">
                <h2>Business NFC Card</h2>
                <p>Represent one company with a company card and individual cards for your staff.</p>
                <Link className="benefits-button" to={plans.to}>Compare plans <ArrowRight size={16} /></Link>
              </div>
            </article>
            <button className="benefits-tile benefits-company" onClick={() => showProfile(1)}>
              <span className="flex justify-between items-center"><Building2 /><ArrowDownRight /></span>
              <span><strong>Company card</strong>Services, locations and a team directory.</span>
            </button>
            <button className="benefits-tile benefits-staff" onClick={() => showProfile(2)}>
              <span className="flex justify-between items-center"><Users /><ArrowDownRight /></span>
              <span><strong>Staff cards</strong>A photo, role and direct contact for each person.</span>
            </button>
          </div>
        </section>

        <section ref={preview} tabIndex={-1} className="benefits-preview" aria-labelledby="preview-title">
          <h2 id="preview-title">What happens when<br />someone taps?</h2>
          <div className="benefits-switch" role="group" aria-label="Choose an example profile">
            {examples.map(({ label }, i) => (
              <button key={label} aria-pressed={index === i} onClick={() => setIndex(i)}>{label}</button>
            ))}
          </div>
          <div className="benefits-demo" aria-live="polite">
            <div>
              <h3>{example.title}</h3>
              <p>{example.copy}</p>
              <Link to="/templates" className="inline-flex gap-2 items-center font-medium mt-6 hover:underline">Browse profile designs <ArrowRight size={17} /></Link>
            </div>
            <div className="benefits-profile">
              <div className="flex items-center gap-4">
                {index === 1 ? (
                  <span className="grid place-items-center bg-[#4249da] rounded-2xl text-white h-16 w-16 shrink-0"><Building2 size={30} /></span>
                ) : <img className="w-16 h-16 rounded-full object-cover shrink-0" src={portrait} alt="" />}
                <div><strong className="text-xl font-medium">{example.name}</strong><div className="text-sm text-slate-600">{example.role}</div></div>
              </div>
              <ul className="mt-5">
                {example.details.map((detail, i) => {
                  const Icon = example.icons[i];
                  return <li key={detail}><Icon size={17} className="shrink-0" />{detail}</li>;
                })}
              </ul>
              <div className="flex items-center gap-1 text-xs text-slate-500 mt-2"><Check size={14} /> Example {example.label.toLowerCase()} profile</div>
            </div>
          </div>
        </section>

        <section className="benefits-cta" data-dark-section="true">
          <img src="/assets/products/collection-fan.webp" loading="lazy" alt="Taptch NFC cards in black, white, gold and rose gold" />
          <div className="relative">
            <h2>Keep the card.<br />Update your details.</h2>
            <p>Change a phone number, job title or website on your profile without reprinting the card.</p>
            <div className="flex flex-wrap gap-3">
              <Link to={shopCards.to} className="benefits-button">{shopCards.label} <ArrowRight size={16} /></Link>
              <Link to={session?.user ? '/dashboard' : '/register'} className="benefits-button">{session?.user ? 'Dashboard' : 'Get started'}</Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
