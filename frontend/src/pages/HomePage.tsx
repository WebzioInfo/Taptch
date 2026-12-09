import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CreditCard,
  IdCard,
  Share2,
  UserPlus,
  Wifi,
} from 'lucide-react';
import { TaptchNfcHeroAnimation } from '@/components/landing/TaptchNfcHeroAnimation';
import { LandingWalletShowcase } from '@/components/taptch/WalletShowcase/LandingWalletShowcase';

type CollectionFilter = 'all' | 'pvc' | 'metal';

const ROUTE_SECTION_MAP: Record<string, string> = {
  '/features': 'how-it-works',
  '/how-it-works': 'how-it-works',
};

const PVC_CARDS = [
  {
    name: 'Matte Black PVC',
    desc: 'Soft-touch architectural matte finish',
    image: '/images/stitch/stitch_asset_1.jpg',
    href: '/nfc-cards?material=pvc&finish=black',
    colSpan: 'lg:col-span-7',
    imgClass: 'aspect-[16/10]',
  },
  {
    name: 'Chalk White PVC',
    desc: 'Crisp mineral white tactile surface',
    image: '/images/stitch/stitch_asset_2.jpg',
    href: '/nfc-cards?material=pvc&finish=white',
    colSpan: 'lg:col-span-5',
    imgClass: 'h-full min-h-64',
  },
] as const;

const METAL_CARDS = [
  {
    name: 'Brushed Black Metal',
    desc: 'Precision-milled anodized stainless steel',
    image: '/images/stitch/stitch_asset_3.jpg',
    href: '/nfc-cards?material=metal&finish=black',
    colSpan: 'lg:col-span-7',
    imgClass: 'aspect-[4/3]',
  },
  {
    name: 'Brushed Silver Metal',
    desc: 'Raw machined satin steel',
    image: '/images/stitch/stitch_asset_4.jpg',
    href: '/nfc-cards?material=metal&finish=silver',
    colSpan: 'lg:col-span-5',
    imgClass: 'h-full min-h-64',
  },
  {
    name: 'Brushed Gold Metal',
    desc: 'Satin champagne-gold finish',
    image: '/images/stitch/stitch_asset_5.jpg',
    href: '/nfc-cards?material=metal&finish=gold',
    colSpan: 'lg:col-span-5',
    imgClass: 'aspect-[4/3]',
  },
  {
    name: 'Rose Gold Metal',
    desc: 'Warm brushed copper-rose steel',
    image: '/images/stitch/stitch_asset_6.jpg',
    href: '/nfc-cards?material=metal&finish=rose%20gold',
    colSpan: 'lg:col-span-7',
    imgClass: 'aspect-[16/10]',
  },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    label: 'Step 01',
    title: 'Create your profile.',
    desc: 'Set up your professional digital identity.',
    icon: (
      <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true" className="text-[#202C3F]">
        <rect x="6" y="6" width="32" height="32" rx="6" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="22" cy="18" r="4.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M14 31C15.5 26.8 18.4 25 22 25C25.6 25 28.5 26.8 30 31" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    num: '02',
    label: 'Step 02',
    title: 'Tap your Taptch.',
    desc: 'Bring your NFC card close to a compatible smartphone.',
    icon: (
      <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true" className="text-[#202C3F]">
        <rect x="8" y="13" width="28" height="18" rx="3" stroke="currentColor" strokeWidth="1.5" />
        <path d="M26 19.5C27.5 21 27.5 23 26 24.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M29.5 17C32 19.8 32 24.2 29.5 27" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="15" cy="22" r="2" fill="currentColor" />
      </svg>
    ),
  },
  {
    num: '03',
    label: 'Step 03',
    title: 'Connect instantly.',
    desc: 'Your profile opens and your details are ready to share.',
    icon: (
      <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true" className="text-[#202C3F]">
        <rect x="13" y="6" width="18" height="32" rx="4" stroke="currentColor" strokeWidth="1.5" />
        <path d="M19 11H25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M18 22L21 25L27 19" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
] as const;

const BUSINESS_PILLARS = [
  {
    title: 'Central business identity',
    desc: 'Unified company details, office locations, and brand assets.',
    Icon: Building2,
  },
  {
    title: 'Multiple employee profiles',
    desc: 'Dedicated digital identities for each team member.',
    Icon: IdCard,
  },
  {
    title: 'Consistent branding',
    desc: 'Every card and profile reflects one cohesive standard.',
    Icon: CheckCircle2,
  },
  {
    title: 'Individual NFC cards',
    desc: 'Precision PVC or Metal cards tailored to each role.',
    Icon: CreditCard,
  },
] as const;

export function HomePage() {
  const location = useLocation();
  const [collectionFilter, setCollectionFilter] = useState<CollectionFilter>('all');

  useEffect(() => {
    const hashId = location.hash ? location.hash.slice(1) : '';
    const sectionId = hashId || ROUTE_SECTION_MAP[location.pathname];
    if (!sectionId) return;
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.pathname, location.hash]);

  return (
    <div className="flex flex-col w-full bg-[#F3F4F6] text-[#202C3F] font-stitch-body overflow-x-clip">
      {/* SECTION 02 — PRODUCT-LED ANIMATED HERO */}
      <section
        id="hero"
        data-dark-section="true"
        className="relative min-h-[calc(100vh-4.5rem)] flex items-center bg-[#202C3F] text-[#FFFFFF] overflow-hidden border-b border-[#3B475B]"
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 72% 48%, rgba(164, 175, 194, 0.12) 0%, rgba(15, 28, 46, 0.55) 65%, #0F1C2E 100%)',
          }}
        />

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* LEFT — TYPOGRAPHY & CTAS */}
          <div className="lg:col-span-6 flex flex-col items-start gap-6">
            <div className="flex flex-col gap-4">
              <p className="font-stitch-mono text-[12px] text-[#A4AFC2] uppercase tracking-[0.14em]">
                MEET TAPTCH
              </p>
              <h1 className="font-stitch-display text-[34px] leading-[1.15] sm:text-[48px] sm:leading-[1.12] tracking-[-0.025em] text-[#FFFFFF]">
                <span className="font-medium text-[#EBF1FF]">Connections,</span>
                <br />
                <span className="font-semibold text-[#FFFFFF]">made effortless.</span>
              </h1>
              <p className="font-stitch-body text-[16px] sm:text-[18px] leading-[1.55] text-[#A4AFC2] max-w-lg">
                One tap brings your professional identity to life. Share your details, connect instantly and make every introduction count.
              </p>
            </div>

            <div className="w-full sm:w-auto flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <Link
                to="/nfc-cards"
                className="group min-h-[44px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[6px] bg-[#FFFFFF] text-[#202C3F] text-[14px] font-semibold hover:bg-[#EBF1FF] transition-colors duration-200"
              >
                <span>Explore Cards</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-200" aria-hidden="true" />
              </Link>
              <a
                href="#how-it-works"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[6px] border border-[#3B475B] text-[#FFFFFF] text-[14px] font-semibold hover:border-[#A4AFC2] hover:bg-[#253144] transition-colors duration-200"
              >
                <span>See How It Works</span>
              </a>
            </div>

            <p className="w-full sm:w-auto text-center sm:text-left text-[13px] text-[#A4AFC2]">
              No app required. Just tap and connect.
            </p>
          </div>

          {/* RIGHT — REAL NFC CARD-TO-PHONE ANIMATION */}
          <div className="lg:col-span-6 flex items-center justify-center py-2">
            <TaptchNfcHeroAnimation />
          </div>
        </div>
      </section>

      {/* SECTION 02 — TAPTCH COLLECTION (INTERACTIVE 3D WALLET SHOWCASE) */}
      <LandingWalletShowcase />

      {/* SECTION 03 — PRODUCT DISCOVERY (PVC & METAL COLLECTIONS) */}
      <section id="products" className="bg-[#F3F4F6] py-16 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col gap-8 lg:gap-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#DCE2EA] pb-8">
            <div className="max-w-2xl flex flex-col gap-2">
              <h2 className="font-stitch-display text-[30px] sm:text-[44px] lg:text-[48px] leading-[1.12] tracking-[-0.02em] font-semibold text-[#202C3F]">
                Made to make an impression.
              </h2>
              <p className="text-[16px] sm:text-[18px] text-[#657082]">
                Choose a card that reflects your identity.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Card Collections">
              {(
                [
                  { id: 'all', label: 'All Finishes' },
                  { id: 'pvc', label: 'PVC Collection' },
                  { id: 'metal', label: 'Metal Collection' },
                ] as const
              ).map((tab) => {
                const active = collectionFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCollectionFilter(tab.id)}
                    className={`px-4 py-2 rounded-[6px] text-[14px] font-semibold transition-colors duration-200 cursor-pointer ${
                      active
                        ? 'bg-[#202C3F] text-[#FFFFFF]'
                        : 'border border-[#DCE2EA] bg-[#FFFFFF] text-[#202C3F] hover:border-[#202C3F]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* PVC Collection */}
          {(collectionFilter === 'all' || collectionFilter === 'pvc') && (
            <div id="pvc-collection" className="flex flex-col gap-6 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="font-stitch-mono text-[12px] text-[#657082] uppercase tracking-wider mb-1">
                    Collection 01
                  </p>
                  <h3 className="font-stitch-display text-[26px] lg:text-[36px] leading-tight font-semibold text-[#202C3F]">
                    PVC Collection
                  </h3>
                </div>
                <Link
                  to="/nfc-cards?material=pvc"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] border border-[#DCE2EA] bg-[#FFFFFF] text-[#202C3F] text-[14px] font-semibold hover:border-[#202C3F] transition-colors self-start sm:self-auto"
                >
                  <span>Explore Collection</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {PVC_CARDS.map((card) => (
                  <Link
                    key={card.name}
                    to={card.href}
                    className={`group ${card.colSpan} bg-[#FFFFFF] border border-[#DCE2EA] rounded-[12px] overflow-hidden flex flex-col justify-between hover:border-[#202C3F] transition-colors duration-200`}
                  >
                    <div className="overflow-hidden bg-[#F3F4F6] flex-1">
                      <img
                        src={card.image}
                        alt={card.name}
                        loading="lazy"
                        className={`w-full ${card.imgClass} object-cover group-hover:scale-[1.03] transition-transform duration-500`}
                      />
                    </div>
                    <div className="p-6 flex items-center justify-between gap-4">
                      <div>
                        <h4 className="font-stitch-display text-[20px] font-semibold text-[#202C3F]">
                          {card.name}
                        </h4>
                        <p className="text-[14px] text-[#657082]">{card.desc}</p>
                      </div>
                      <ArrowUpRight
                        className="w-5 h-5 text-[#657082] group-hover:text-[#202C3F] transition-colors shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Metal Collection */}
          {(collectionFilter === 'all' || collectionFilter === 'metal') && (
            <div id="metal-collection" className="flex flex-col gap-6 pt-8 border-t border-[#DCE2EA]">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="font-stitch-mono text-[12px] text-[#657082] uppercase tracking-wider mb-1">
                    Collection 02
                  </p>
                  <h3 className="font-stitch-display text-[26px] lg:text-[36px] leading-tight font-semibold text-[#202C3F]">
                    Metal Collection
                  </h3>
                </div>
                <Link
                  to="/nfc-cards?material=metal"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] bg-[#202C3F] text-[#FFFFFF] text-[14px] font-semibold hover:bg-[#253144] transition-colors self-start sm:self-auto"
                >
                  <span>Explore Collection</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {METAL_CARDS.map((card) => (
                  <Link
                    key={card.name}
                    to={card.href}
                    className={`group ${card.colSpan} bg-[#FFFFFF] border border-[#DCE2EA] rounded-[12px] overflow-hidden flex flex-col justify-between hover:border-[#202C3F] transition-colors duration-200`}
                  >
                    <div className="overflow-hidden bg-[#F3F4F6] flex-1">
                      <img
                        src={card.image}
                        alt={card.name}
                        loading="lazy"
                        className={`w-full ${card.imgClass} object-cover group-hover:scale-[1.03] transition-transform duration-500`}
                      />
                    </div>
                    <div className="p-6 flex items-center justify-between gap-4">
                      <div>
                        <h4 className="font-stitch-display text-[20px] font-semibold text-[#202C3F]">
                          {card.name}
                        </h4>
                        <p className="text-[14px] text-[#657082]">{card.desc}</p>
                      </div>
                      <ArrowUpRight
                        className="w-5 h-5 text-[#657082] group-hover:text-[#202C3F] transition-colors shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 04 — HOW IT WORKS */}
      <section id="how-it-works" className="bg-[#FFFFFF] border-y border-[#DCE2EA] py-16 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col gap-10">
          <div className="max-w-2xl">
            <h2 className="font-stitch-display text-[30px] sm:text-[44px] lg:text-[48px] leading-[1.12] tracking-[-0.02em] font-semibold text-[#202C3F]">
              One tap changes everything.
            </h2>
          </div>

          <div className="relative pt-2">
            <div className="hidden lg:block absolute top-7 left-0 right-0 h-px bg-[#DCE2EA]" />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <div key={step.num} className="relative flex flex-col gap-5">
                  <div className="flex items-center gap-4">
                    <span className="relative z-10 w-10 h-10 rounded-full bg-[#202C3F] text-[#FFFFFF] font-stitch-mono text-[12px] flex items-center justify-center">
                      {step.num}
                    </span>
                    <span className="font-stitch-mono text-[12px] text-[#657082] uppercase tracking-wider">
                      {step.label}
                    </span>
                  </div>
                  <div className="bg-[#F3F4F6] border border-[#DCE2EA] rounded-[12px] p-7 flex flex-col gap-4 h-full">
                    {step.icon}
                    <h3 className="font-stitch-display text-[22px] lg:text-[24px] font-semibold text-[#202C3F]">
                      {step.title}
                    </h3>
                    <p className="text-[15px] text-[#657082] leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 05 — DIGITAL PROFILE SHOWCASE */}
      <section id="digital-profile" className="bg-[#F3F4F6] py-16 lg:py-28 overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Narrative */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <h2 className="font-stitch-display text-[30px] sm:text-[44px] lg:text-[48px] leading-[1.12] tracking-[-0.02em] font-semibold text-[#202C3F]">
              Your identity goes beyond the physical.
            </h2>
            <p className="text-[16px] sm:text-[18px] leading-relaxed text-[#657082]">
              Every Taptch card opens a tailored digital profile engineered for immediate clarity. Share your role, direct contact details, and essential links without asking anyone to download an app.
            </p>
            <div className="flex flex-col gap-3 pt-4 border-t border-[#DCE2EA]">
              <div className="flex items-center gap-3">
                <UserPlus className="w-5 h-5 text-[#202C3F] shrink-0" aria-hidden="true" />
                <span className="text-[15px] text-[#202C3F]">
                  One-tap contact saving directly to address books
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Share2 className="w-5 h-5 text-[#202C3F] shrink-0" aria-hidden="true" />
                <span className="text-[15px] text-[#202C3F]">
                  Instant profile sharing in person or remotely
                </span>
              </div>
            </div>
          </div>

          {/* Portrait Smartphone Showcase */}
          <div className="lg:col-span-7 relative flex items-center justify-center py-6 lg:py-8">
            <div className="hidden sm:block absolute right-6 top-6 bottom-6 left-16 bg-[#A4AFC2]/30 border border-[#DCE2EA] rounded-[16px]" />

            <div className="hidden md:flex absolute left-4 bottom-12 z-20 bg-[#202C3F] text-[#FFFFFF] border border-[#3B475B] rounded-[12px] p-4 shadow-xl items-center gap-3.5 max-w-xs">
              <div className="w-10 h-10 rounded-[6px] bg-[#253144] flex items-center justify-center shrink-0">
                <Wifi className="w-5 h-5 rotate-90 text-[#A4AFC2]" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[14px] font-semibold text-[#FFFFFF]">NFC Profile Opened</p>
                <p className="text-[13px] text-[#A4AFC2]">taptch.com/abdhullah</p>
              </div>
            </div>

            <div className="relative z-10 w-full max-w-sm bg-[#202C3F] rounded-[16px] p-3 shadow-2xl border border-[#3B475B]">
              <div className="bg-[#FFFFFF] rounded-[12px] overflow-hidden flex flex-col">
                <div className="bg-[#202C3F] px-6 pt-8 pb-6 text-[#FFFFFF] flex flex-col items-center text-center gap-2.5">
                  <img
                    src="/images/stitch/stitch_asset_7.jpg"
                    alt="Abdhullah Rikhash profile portrait"
                    loading="lazy"
                    className="w-20 h-20 rounded-full object-cover border-2 border-[#A4AFC2]"
                  />
                  <div>
                    <h3 className="font-stitch-display text-[20px] font-semibold text-[#FFFFFF]">
                      Abdhullah Rikhash
                    </h3>
                    <p className="text-[13px] text-[#A4AFC2]">Creative Professional</p>
                  </div>
                  <p className="text-[12px] font-medium text-[#EBF1FF]">Taptch</p>
                </div>

                <div className="p-6 flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[6px] bg-[#202C3F] text-[#FFFFFF] text-[14px] font-semibold">
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                      <span>Save Contact</span>
                    </div>
                    <div className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[6px] border border-[#DCE2EA] bg-[#FFFFFF] text-[#202C3F] text-[14px] font-semibold">
                      <Share2 className="w-4 h-4" aria-hidden="true" />
                      <span>Share Profile</span>
                    </div>
                  </div>

                  <div className="border-t border-[#DCE2EA] pt-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between py-1.5 border-b border-[#DCE2EA]/60">
                      <span className="text-[12px] font-medium text-[#657082]">Email</span>
                      <span className="text-[13px] text-[#202C3F]">abdhullah@taptch.com</span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-[#DCE2EA]/60">
                      <span className="text-[12px] font-medium text-[#657082]">Phone</span>
                      <span className="text-[13px] text-[#202C3F] tabular-nums">+971 50 482 1904</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-[#657082]">Links</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {['LinkedIn', 'Instagram', 'Behance'].map((social) => (
                        <span
                          key={social}
                          className="text-center py-2 rounded-[6px] bg-[#F3F4F6] border border-[#DCE2EA] text-[12px] font-medium text-[#202C3F]"
                        >
                          {social}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 06 — FOR BUSINESS */}
      <section id="for-business" className="bg-[#FFFFFF] border-t border-[#DCE2EA] py-16 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col gap-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 flex flex-col gap-3">
              <h2 className="font-stitch-display text-[30px] sm:text-[44px] lg:text-[48px] leading-[1.12] tracking-[-0.02em] font-semibold text-[#202C3F]">
                Better connections. Stronger teams.
              </h2>
              <p className="text-[16px] sm:text-[18px] leading-relaxed text-[#657082] max-w-2xl">
                Equip entire organizations with unified NFC cards and centrally managed digital profiles. Maintain consistent brand presentation across every client introduction.
              </p>
            </div>
            <div className="lg:col-span-5 lg:flex lg:justify-end">
              <Link
                to="/register"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[6px] bg-[#202C3F] text-[#FFFFFF] text-[14px] font-semibold hover:bg-[#253144] transition-colors"
              >
                <span>Explore Business Solutions</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 rounded-[12px] overflow-hidden border border-[#DCE2EA] bg-[#F3F4F6]">
              <img
                src="/images/stitch/stitch_asset_8.jpg"
                alt="Structured geometric grid of uniform Taptch NFC business cards for teams"
                loading="lazy"
                className="w-full h-full min-h-72 object-cover"
              />
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              {BUSINESS_PILLARS.map(({ title, desc, Icon }) => (
                <div
                  key={title}
                  className="bg-[#F3F4F6] border border-[#DCE2EA] rounded-[12px] p-5 flex items-start gap-4"
                >
                  <Icon className="w-5 h-5 text-[#202C3F] mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <h3 className="text-[16px] font-semibold text-[#202C3F]">{title}</h3>
                    <p className="text-[14px] text-[#657082] leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 07 — FINAL CTA */}
      <section
        id="get-taptch"
        data-dark-section="true"
        className="bg-[#202C3F] text-[#FFFFFF] py-16 lg:py-24"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col items-start lg:flex-row lg:items-end justify-between gap-8">
          <div className="flex flex-col items-start gap-3 max-w-2xl">
            <h2 className="font-stitch-display text-[30px] sm:text-[44px] lg:text-[48px] leading-[1.12] tracking-[-0.02em] font-semibold text-[#FFFFFF]">
              Make every introduction count.
            </h2>
            <p className="text-[16px] sm:text-[18px] text-[#A4AFC2]">
              Your next connection starts with Taptch.
            </p>
          </div>
          <div className="shrink-0">
            <Link
              to="/nfc-cards"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[6px] bg-[#FFFFFF] text-[#202C3F] text-[14px] font-semibold hover:bg-[#EBF1FF] transition-colors"
            >
              <span>Get Your Taptch</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
