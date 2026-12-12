import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useSession } from '../lib/auth/client';

interface CardFinish {
  id: string;
  name: string;
  category: 'PVC' | 'METAL';
  materialLabel: string;
  bgColor: string;
  textColor: string;
}

const CARD_FINISHES: readonly CardFinish[] = [
  {
    id: 'matte-black',
    name: 'Matte Black',
    category: 'PVC',
    materialLabel: 'MATTE PVC',
    bgColor: '#181B20',
    textColor: '#F3F4F6',
  },
  {
    id: 'chalk-white',
    name: 'Chalk White',
    category: 'PVC',
    materialLabel: 'CHALK PVC',
    bgColor: '#F5F6F8',
    textColor: '#202C3F',
  },
  {
    id: 'brushed-black',
    name: 'Brushed Black',
    category: 'METAL',
    materialLabel: 'BRUSHED METAL',
    bgColor: '#222730',
    textColor: '#F3F4F6',
  },
  {
    id: 'brushed-silver',
    name: 'Brushed Silver',
    category: 'METAL',
    materialLabel: 'BRUSHED METAL',
    bgColor: '#D4DAE3',
    textColor: '#202C3F',
  },
  {
    id: 'brushed-gold',
    name: 'Brushed Gold',
    category: 'METAL',
    materialLabel: 'BRUSHED METAL',
    bgColor: '#C7A86D',
    textColor: '#202C3F',
  },
  {
    id: 'rose-gold',
    name: 'Rose Gold',
    category: 'METAL',
    materialLabel: 'BRUSHED METAL',
    bgColor: '#C99F95',
    textColor: '#202C3F',
  },
] as const;

const PROFILE_FIELDS = [
  'Profile picture & cover',
  'Name & designation',
  'About & bio',
  'Phone & email',
  'Social links',
  'Website & custom links',
  'Custom username & URL',
  'Themes & visibility',
] as const;

interface ComparisonRow {
  label: string;
  personal: string;
  business: string;
  isMono?: boolean;
}

const COMPARISON_ROWS: readonly ComparisonRow[] = [
  { label: 'For', personal: 'Individuals', business: 'Teams and companies' },
  {
    label: 'Profile',
    personal: 'Title, bio, details',
    business: 'Business description, locations',
  },
  {
    label: 'Create',
    personal: 'Personal profiles',
    business: 'Business profiles and ventures',
  },
  {
    label: 'Share',
    personal: 'Contact and social links',
    business: 'Website, contact, catalogue',
  },
  {
    label: 'NFC card',
    personal: 'Connect to your profile',
    business: 'Connect to your business profile',
  },
  {
    label: 'Link',
    personal: '/p/your-name',
    business: '/b/your-business',
    isMono: true,
  },
] as const;

const TAP_STEPS = [
  { step: '01', label: 'Tap the card' },
  { step: '02', label: 'Profile opens' },
  { step: '03', label: 'Save Contact or Exchange Info' },
  { step: '04', label: 'Lead appears in your dashboard' },
] as const;

const CONTACT_BULLETS = [
  'One-tap Save Contact (vCard)',
  'Two-way contact exchange',
  'Lead directory in your dashboard',
  'Notes and CSV export',
] as const;

const CARD_MANAGEMENT_BULLETS = [
  'All your purchased cards in one place',
  'Attach or disconnect profiles anytime',
  'Tap opens the connected profile instantly',
] as const;

function ContactlessIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8.5 15.5C10.2 13.8 10.2 10.2 8.5 8.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M12 17.5C14.8 14.7 14.8 9.3 12 6.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M15.5 19.5C19.5 15.5 19.5 8.5 15.5 4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

const FOCUS_ON_LIGHT =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202C3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F4F6]';
const FOCUS_ON_DARK =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3F4F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#202C3F]';

export function FeaturesPage() {
  const { data: session } = useSession();
  const accountHref = session?.user ? '/dashboard' : '/register';

  const [selectedFinishId, setSelectedFinishId] = useState<string>('brushed-gold');
  const [comparisonTab, setComparisonTab] = useState<'personal' | 'business'>('personal');
  const [destinationMode, setDestinationMode] = useState<'personal' | 'business'>('personal');

  const activeFinish =
    CARD_FINISHES.find((finish) => finish.id === selectedFinishId) ?? CARD_FINISHES[4];
  const pvcFinishes = CARD_FINISHES.filter((finish) => finish.category === 'PVC');
  const metalFinishes = CARD_FINISHES.filter((finish) => finish.category === 'METAL');

  return (
    <div className="min-h-screen bg-[#F3F4F6] font-['Geist',sans-serif] text-[#202C3F] antialiased selection:bg-[#202C3F] selection:text-[#F3F4F6]">
      {/* HERO (Flat #F3F4F6) */}
      <section className="border-b border-[#A4AFC2] bg-[#F3F4F6] pb-16 pt-[136px] lg:pb-24 lg:pt-[168px]">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-8 px-6 md:grid-cols-12 md:px-8 lg:px-[80px]">
          <div className="flex flex-col gap-6 md:col-span-7">
            <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#535F74]">
              TAPTCH FEATURES
            </span>
            <h1 className="text-[32px] font-medium leading-[36px] tracking-[-0.9px] text-[#202C3F] md:text-[60px] md:leading-[64px] md:tracking-[-1.8px]">
              Everything you need to make every{' '}
              <span className="underline decoration-[#A4AFC2] decoration-1 underline-offset-4">
                connection
              </span>{' '}
              count.
            </h1>
            <p className="max-w-prose text-[16px] font-normal leading-[24px] text-[#535F74]">
              Premium NFC cards and a digital identity, in one place.
            </p>
            <div className="flex flex-wrap items-center gap-6 pt-2">
              <Link
                to="/nfc-cards"
                className={`inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#202C3F] px-6 py-3 text-[14px] font-medium leading-[20px] text-[#F3F4F6] transition-colors duration-150 ease-out hover:bg-[#2A384F] active:bg-[#202C3F] ${FOCUS_ON_LIGHT}`}
              >
                Explore NFC Cards
              </Link>
              <Link
                to={accountHref}
                className={`inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium leading-[20px] text-[#202C3F] transition-colors duration-150 hover:text-[#535F74] ${FOCUS_ON_LIGHT}`}
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Hero Visual: ONE flat navy NFC card only, slightly angled */}
          <div className="flex justify-center md:col-span-5">
            <div className="flex aspect-[1.586/1] w-full max-w-[380px] -rotate-2 flex-col justify-between rounded-[12px] bg-[#202C3F] p-8 text-[#F3F4F6]">
              <div className="flex items-center justify-between">
                <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#F3F4F6]">
                  TAPTCH
                </span>
                <ContactlessIcon className="h-6 w-6 text-[#A4AFC2]" />
              </div>
              <div className="flex items-center justify-between">
                <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#A4AFC2]">
                  NFC CARD
                </span>
                <div className="h-6 w-8 rounded-[4px] border border-[#A4AFC2]/40" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 01 · NFC CARDS (Flat Navy #202C3F) */}
      <section
        id="nfc-cards"
        data-dark-section="true"
        className="border-b border-[#A4AFC2]/30 bg-[#202C3F] py-16 text-[#F3F4F6] lg:py-24"
      >
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-8 px-6 md:grid-cols-12 md:px-8 lg:px-[80px]">
          <div className="flex flex-col gap-6 md:col-span-6">
            <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#A4AFC2]">
              01 · NFC CARDS
            </span>
            <h2 className="text-[30px] font-medium leading-[34px] tracking-[-0.75px] text-[#F3F4F6] md:text-[44px] md:leading-[48px] md:tracking-[-1.2px]">
              One tap. A <span className="text-[#A4AFC2]">lasting</span> impression.
            </h2>
            <p className="text-[16px] font-normal leading-[24px] text-[#A4AFC2]">
              Matte PVC and brushed metal finishes.
            </p>
            <ul className="flex flex-col divide-y divide-[#A4AFC2]/30 border-b border-t border-[#A4AFC2]/30">
              <li className="py-4 text-[15px] font-normal leading-[24px] text-[#F3F4F6]">
                Instant profile access on tap
              </li>
              <li className="py-4 text-[15px] font-normal leading-[24px] text-[#F3F4F6]">
                Connected directly to your digital profile
              </li>
              <li className="py-4 text-[15px] font-normal leading-[24px] text-[#F3F4F6]">
                Permanent card link you control anytime
              </li>
              <li className="py-4 text-[15px] font-normal leading-[24px] text-[#F3F4F6]">
                Matte PVC and brushed stainless steel
              </li>
            </ul>
            <div className="pt-1">
              <Link
                to="/nfc-cards"
                className={`inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium leading-[20px] text-[#F3F4F6] transition-colors duration-150 hover:text-[#A4AFC2] ${FOCUS_ON_DARK}`}
              >
                <span>Explore NFC Cards</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Large Card Preview + Single Row of 6 Round Swatches */}
          <div className="flex flex-col items-center gap-6 md:col-span-6">
            <div
              className="flex aspect-[1.586/1] w-full max-w-[440px] flex-col justify-between rounded-[12px] p-8 transition-colors duration-150"
              style={{
                backgroundColor: activeFinish.bgColor,
                color: activeFinish.textColor,
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[20px] font-medium leading-[28px] tracking-widest">
                  TAPTCH
                </span>
                <ContactlessIcon className="h-6 w-6" />
              </div>
              <div className="flex items-center justify-between">
                <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px]">
                  {activeFinish.materialLabel}
                </span>
                <div className="h-7 w-10 rounded-[4px] border border-current opacity-40" />
              </div>
            </div>

            <div className="flex w-full max-w-[440px] flex-col items-center gap-4">
              <div className="flex w-full items-center justify-between px-2">
                <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#A4AFC2]">
                  PVC
                </span>
                <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#A4AFC2]">
                  METAL
                </span>
              </div>

              <div
                className="flex max-w-full items-center justify-start gap-4 overflow-x-auto px-2 py-2 sm:justify-center"
                role="group"
                aria-label="Card finishes"
              >
                {pvcFinishes.map((finish) => {
                  const isActive = finish.id === activeFinish.id;
                  return (
                    <button
                      key={finish.id}
                      type="button"
                      aria-label={finish.name}
                      aria-pressed={isActive}
                      onClick={() => setSelectedFinishId(finish.id)}
                      className={`h-8 w-8 shrink-0 rounded-full transition-transform duration-150 ${FOCUS_ON_DARK} ${
                        isActive
                          ? 'ring-2 ring-[#F3F4F6] ring-offset-2 ring-offset-[#202C3F]'
                          : 'border border-[#A4AFC2]/60 hover:scale-105'
                      }`}
                      style={{ backgroundColor: finish.bgColor }}
                    />
                  );
                })}

                <span className="h-5 w-px shrink-0 bg-[#A4AFC2]/30" aria-hidden="true" />

                {metalFinishes.map((finish) => {
                  const isActive = finish.id === activeFinish.id;
                  return (
                    <button
                      key={finish.id}
                      type="button"
                      aria-label={finish.name}
                      aria-pressed={isActive}
                      onClick={() => setSelectedFinishId(finish.id)}
                      className={`h-8 w-8 shrink-0 rounded-full transition-transform duration-150 ${FOCUS_ON_DARK} ${
                        isActive
                          ? 'ring-2 ring-[#F3F4F6] ring-offset-2 ring-offset-[#202C3F]'
                          : 'border border-[#A4AFC2]/60 hover:scale-105'
                      }`}
                      style={{ backgroundColor: finish.bgColor }}
                    />
                  );
                })}
              </div>

              <p className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#A4AFC2]">
                {activeFinish.name}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02 · DIGITAL PROFILE (Flat #F3F4F6) */}
      <section id="digital-profiles" className="border-b border-[#A4AFC2] bg-[#F3F4F6] py-16 lg:py-24">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-8 px-6 md:grid-cols-12 md:px-8 lg:px-[80px]">
          {/* Phone-width Sample Profile */}
          <div className="flex justify-center md:col-span-5 md:justify-start">
            <article className="w-full max-w-[340px] overflow-hidden rounded-[8px] border border-[#A4AFC2] bg-[#FFFFFF] text-[#202C3F]">
              <div className="flex h-20 items-start justify-end bg-[#202C3F] p-4">
                <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#A4AFC2]">
                  SAMPLE
                </span>
              </div>
              <div className="-mt-7 flex flex-col gap-4 px-6 pb-6">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#FFFFFF] bg-[#202C3F] text-[#F3F4F6]">
                  <span className="text-[14px] font-medium leading-[20px]">AV</span>
                </div>
                <div>
                  <h3 className="text-[20px] font-medium leading-[28px] tracking-[-0.25px] text-[#202C3F]">
                    Alex Vance
                  </h3>
                  <p className="text-[13px] font-normal leading-[20px] text-[#535F74]">
                    Product Architect · Bengaluru
                  </p>
                </div>
                <div className="divide-y divide-[#A4AFC2] border-t border-[#A4AFC2]">
                  <div className="flex items-center justify-between py-4">
                    <span className="text-[14px] font-medium leading-[20px] text-[#202C3F]">
                      Phone &amp; Email
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#535F74]" aria-hidden="true" />
                  </div>
                  <div className="flex items-center justify-between py-4">
                    <span className="text-[14px] font-medium leading-[20px] text-[#202C3F]">
                      Website &amp; Social Links
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#535F74]" aria-hidden="true" />
                  </div>
                </div>
                <p className="border-t border-[#A4AFC2] pt-4 font-['Geist_Mono',monospace] text-[12px] font-medium leading-[16px] tracking-[1.4px] text-[#535F74]">
                  taptch.com/alexvance
                </p>
              </div>
            </article>
          </div>

          <div className="flex flex-col gap-6 md:col-span-7">
            <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#535F74]">
              02 · DIGITAL PROFILE
            </span>
            <h2 className="text-[30px] font-medium leading-[34px] tracking-[-0.75px] text-[#202C3F] md:text-[44px] md:leading-[48px] md:tracking-[-1.2px]">
              Your professional identity,{' '}
              <span className="underline decoration-[#A4AFC2] decoration-1 underline-offset-4">
                in one link.
              </span>
            </h2>

            <div className="grid grid-cols-1 border-t border-[#A4AFC2] sm:grid-cols-2">
              {PROFILE_FIELDS.map((field, index) => (
                <div
                  key={field}
                  className={`border-b border-[#A4AFC2] py-4 text-[15px] font-normal leading-[24px] text-[#202C3F] ${
                    index % 2 === 0 ? 'sm:pr-6' : 'sm:pl-6'
                  }`}
                >
                  {field}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <Link
                to={accountHref}
                className={`inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium leading-[20px] text-[#202C3F] transition-colors duration-150 hover:text-[#535F74] ${FOCUS_ON_LIGHT}`}
              >
                <span>Explore Taptch</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/templates"
                className={`inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium leading-[20px] text-[#535F74] transition-colors duration-150 hover:text-[#202C3F] ${FOCUS_ON_LIGHT}`}
              >
                <span>Browse Themes</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 03 · PERSONAL VS BUSINESS (Flat #F3F4F6 — Clean Hairline Table on Desktop, 2-Segment Toggle on Mobile/Tablet) */}
      <section
        id="personal-vs-business"
        className="border-b border-[#A4AFC2] bg-[#F3F4F6] py-16 lg:py-24"
      >
        <div className="mx-auto flex max-w-[1280px] flex-col gap-8 px-6 md:px-8 lg:px-[80px]">
          <div className="flex flex-col gap-4">
            <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#535F74]">
              03 · PERSONAL VS BUSINESS
            </span>
            <h2 className="text-[30px] font-medium leading-[34px] tracking-[-0.75px] text-[#202C3F] md:text-[44px] md:leading-[48px] md:tracking-[-1.2px]">
              Personal or business. <span className="text-[#535F74]">Same card.</span>
            </h2>
          </div>

          {/* Mobile & Tablet (< 1024px): Two-segment Personal | Business toggle showing one plain list at a time */}
          <div className="flex flex-col gap-6 lg:hidden">
            <div
              role="tablist"
              aria-label="Profile comparison mode"
              className="grid w-full max-w-[360px] grid-cols-2 rounded-full border border-[#A4AFC2] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={comparisonTab === 'personal'}
                onClick={() => setComparisonTab('personal')}
                className={`min-h-[40px] rounded-full px-4 py-2 text-[14px] font-medium leading-[20px] transition-colors duration-150 ${FOCUS_ON_LIGHT} ${
                  comparisonTab === 'personal'
                    ? 'bg-[#202C3F] text-[#F3F4F6]'
                    : 'text-[#535F74] hover:text-[#202C3F]'
                }`}
              >
                Personal
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={comparisonTab === 'business'}
                onClick={() => setComparisonTab('business')}
                className={`min-h-[40px] rounded-full px-4 py-2 text-[14px] font-medium leading-[20px] transition-colors duration-150 ${FOCUS_ON_LIGHT} ${
                  comparisonTab === 'business'
                    ? 'bg-[#202C3F] text-[#F3F4F6]'
                    : 'text-[#535F74] hover:text-[#202C3F]'
                }`}
              >
                Business
              </button>
            </div>

            <dl className="divide-y divide-[#A4AFC2] border-b border-t border-[#A4AFC2]">
              {COMPARISON_ROWS.map((row) => {
                const value = comparisonTab === 'personal' ? row.personal : row.business;
                return (
                  <div key={row.label} className="flex flex-col gap-1 py-4">
                    <dt className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#535F74]">
                      {row.label}
                    </dt>
                    <dd
                      className={
                        row.isMono
                          ? "font-['Geist_Mono',monospace] text-[12px] font-medium leading-[16px] tracking-[1.4px] text-[#202C3F]"
                          : 'text-[15px] font-normal leading-[24px] text-[#202C3F]'
                      }
                    >
                      {value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>

          {/* Desktop (>= 1024px): Clean Hairline Table */}
          <div className="hidden lg:block">
            <table className="w-full border-collapse border-b border-t border-[#A4AFC2] text-left">
              <thead>
                <tr className="border-b border-[#A4AFC2]">
                  <th scope="col" className="w-[20%] py-4 pr-6" />
                  <th scope="col" className="w-[40%] px-6 py-4">
                    <span className="text-[20px] font-medium leading-[28px] tracking-[-0.25px] text-[#202C3F]">
                      Personal
                    </span>
                  </th>
                  <th scope="col" className="w-[40%] py-4 pl-6">
                    <span className="text-[20px] font-medium leading-[28px] tracking-[-0.25px] text-[#202C3F]">
                      Business
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A4AFC2]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.label}>
                    <td className="py-4 pr-6">
                      <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#535F74]">
                        {row.label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={
                          row.isMono
                            ? "font-['Geist_Mono',monospace] text-[12px] font-medium leading-[16px] tracking-[1.4px] text-[#202C3F]"
                            : 'text-[15px] font-normal leading-[24px] text-[#202C3F]'
                        }
                      >
                        {row.personal}
                      </span>
                    </td>
                    <td className="py-4 pl-6">
                      <span
                        className={
                          row.isMono
                            ? "font-['Geist_Mono',monospace] text-[12px] font-medium leading-[16px] tracking-[1.4px] text-[#202C3F]"
                            : 'text-[15px] font-normal leading-[24px] text-[#202C3F]'
                        }
                      >
                        {row.business}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 04 · CONTACTS & LEADS (Flat Navy #202C3F) */}
      <section
        id="contact-sharing"
        data-dark-section="true"
        className="border-b border-[#A4AFC2]/30 bg-[#202C3F] py-16 text-[#F3F4F6] lg:py-24"
      >
        <div className="mx-auto flex max-w-[1280px] flex-col gap-8 px-6 md:px-8 lg:px-[80px]">
          <div className="flex flex-col gap-4">
            <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#A4AFC2]">
              04 · CONTACTS &amp; LEADS
            </span>
            <h2 className="text-[30px] font-medium leading-[34px] tracking-[-0.75px] text-[#F3F4F6] md:text-[44px] md:leading-[48px] md:tracking-[-1.2px]">
              Turn introductions into <span className="text-[#A4AFC2]">contacts.</span>
            </h2>
          </div>

          {/* 4-step flow: vertical on mobile, horizontal on desktop */}
          <ol className="grid grid-cols-1 gap-6 border-b border-t border-[#A4AFC2]/30 py-6 md:grid-cols-4">
            {TAP_STEPS.map((item) => (
              <li key={item.step} className="flex items-baseline gap-2">
                <span className="font-['Geist_Mono',monospace] text-[12px] font-medium leading-[16px] tracking-[1.4px] text-[#A4AFC2]">
                  {item.step}
                </span>
                <span className="text-[15px] font-normal leading-[24px] text-[#F3F4F6]">
                  {item.label}
                </span>
              </li>
            ))}
          </ol>

          {/* Plain 4-line list */}
          <ul className="max-w-xl divide-y divide-[#A4AFC2]/30 border-b border-[#A4AFC2]/30">
            {CONTACT_BULLETS.map((bullet) => (
              <li
                key={bullet}
                className="py-4 text-[15px] font-normal leading-[24px] text-[#F3F4F6]"
              >
                {bullet}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 05 · CARD MANAGEMENT (Flat #F3F4F6) */}
      <section id="card-management" className="border-b border-[#A4AFC2] bg-[#F3F4F6] py-16 lg:py-24">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-8 px-6 md:grid-cols-12 md:px-8 lg:px-[80px]">
          <div className="flex flex-col gap-6 md:col-span-6">
            <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#535F74]">
              05 · CARD MANAGEMENT
            </span>
            <h2 className="text-[30px] font-medium leading-[34px] tracking-[-0.75px] text-[#202C3F] md:text-[44px] md:leading-[48px] md:tracking-[-1.2px]">
              Change where a card points.{' '}
              <span className="text-[#535F74]">No reprinting.</span>
            </h2>
            <ul className="divide-y divide-[#A4AFC2] border-b border-t border-[#A4AFC2]">
              {CARD_MANAGEMENT_BULLETS.map((bullet) => (
                <li
                  key={bullet}
                  className="py-4 text-[15px] font-normal leading-[24px] text-[#202C3F]"
                >
                  {bullet}
                </li>
              ))}
            </ul>
          </div>

          {/* Thin Diagram with Personal / Business switch */}
          <div className="flex flex-col gap-6 md:col-span-6">
            <div className="flex items-center gap-2">
              <div
                role="tablist"
                aria-label="Destination profile"
                className="inline-flex items-center gap-1 rounded-full border border-[#A4AFC2] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={destinationMode === 'personal'}
                  onClick={() => setDestinationMode('personal')}
                  className={`min-h-[36px] rounded-full px-4 py-1.5 text-[12px] font-medium leading-[16px] tracking-[0.2px] transition-colors duration-150 ${FOCUS_ON_LIGHT} ${
                    destinationMode === 'personal'
                      ? 'bg-[#202C3F] text-[#F3F4F6]'
                      : 'text-[#535F74] hover:text-[#202C3F]'
                  }`}
                >
                  Personal
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={destinationMode === 'business'}
                  onClick={() => setDestinationMode('business')}
                  className={`min-h-[36px] rounded-full px-4 py-1.5 text-[12px] font-medium leading-[16px] tracking-[0.2px] transition-colors duration-150 ${FOCUS_ON_LIGHT} ${
                    destinationMode === 'business'
                      ? 'bg-[#202C3F] text-[#F3F4F6]'
                      : 'text-[#535F74] hover:text-[#202C3F]'
                  }`}
                >
                  Business
                </button>
              </div>
            </div>

            <div className="flex items-center gap-4 border-b border-t border-[#A4AFC2] py-6">
              <div className="flex aspect-[1.586/1] w-28 shrink-0 flex-col justify-between rounded-[4px] bg-[#202C3F] p-2 text-[#F3F4F6]">
                <span className="font-['Geist_Mono',monospace] text-[12px] font-medium leading-[16px] tracking-[1.4px] text-[#F3F4F6]">
                  TAPTCH
                </span>
                <ContactlessIcon className="h-4 w-4 self-end text-[#A4AFC2]" />
              </div>

              <div className="relative flex flex-1 items-center">
                <div className="h-px w-full bg-[#A4AFC2]" />
                <span
                  aria-hidden="true"
                  className={`absolute h-2 w-2 rounded-full bg-[#202C3F] transition-all duration-150 ease-out ${
                    destinationMode === 'personal' ? 'left-0' : 'right-0'
                  }`}
                />
              </div>

              <div className="flex flex-col gap-2 text-right">
                <span
                  className={`text-[16px] leading-[22px] tracking-[-0.25px] transition-colors duration-150 sm:text-[20px] sm:leading-[28px] ${
                    destinationMode === 'personal'
                      ? 'font-medium text-[#202C3F]'
                      : 'font-normal text-[#A4AFC2]'
                  }`}
                >
                  Personal Profile
                </span>
                <span
                  className={`text-[16px] leading-[22px] tracking-[-0.25px] transition-colors duration-150 sm:text-[20px] sm:leading-[28px] ${
                    destinationMode === 'business'
                      ? 'font-medium text-[#202C3F]'
                      : 'font-normal text-[#A4AFC2]'
                  }`}
                >
                  Business Profile
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CTA (Flat Navy #202C3F) */}
      <section data-dark-section="true" className="bg-[#202C3F] py-16 text-[#F3F4F6] lg:py-24">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start gap-6 px-6 md:px-8 lg:px-[80px]">
          <h2 className="max-w-2xl text-[30px] font-medium leading-[34px] tracking-[-0.75px] text-[#F3F4F6] md:text-[44px] md:leading-[48px] md:tracking-[-1.2px]">
            Make your next introduction <span className="text-[#A4AFC2]">unforgettable.</span>
          </h2>
          <div className="flex flex-wrap items-center gap-6 pt-1">
            <Link
              to="/nfc-cards"
              className={`inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#F3F4F6] px-6 py-3 text-[14px] font-medium leading-[20px] text-[#202C3F] transition-colors duration-150 ease-out hover:bg-[#FFFFFF] ${FOCUS_ON_DARK}`}
            >
              Explore NFC Cards
            </Link>
            <Link
              to={accountHref}
              className={`inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium leading-[20px] text-[#F3F4F6] transition-colors duration-150 hover:text-[#A4AFC2] ${FOCUS_ON_DARK}`}
            >
              <span>Open Dashboard</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export default FeaturesPage;
