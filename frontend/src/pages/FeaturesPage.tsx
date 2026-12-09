import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Download,
  Globe,
  Layers,
  Link2,
  MapPin,
  Phone,
  Share2,
  Smartphone,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react';
import { useSession } from '../lib/auth/client';
import { WalletCard } from '../components/taptch/WalletShowcase/WalletCard';

const PVC_MODELS = [
  { name: 'Matte Black PVC', finish: 'Black' },
  { name: 'Chalk White PVC', finish: 'White' },
] as const;

const METAL_MODELS = [
  { name: 'Brushed Black Metal', finish: 'Black' },
  { name: 'Brushed Silver Metal', finish: 'Silver' },
  { name: 'Brushed Gold Metal', finish: 'Gold' },
  { name: 'Rose Gold Metal', finish: 'Rose Gold' },
] as const;

const REVEAL = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.15 },
  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
};

export function FeaturesPage() {
  const { data: session } = useSession();
  const accountHref = session?.user ? '/dashboard' : '/register';
  const accountLabel = session?.user ? 'Open Dashboard' : 'Get Started';

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F3F4F6] text-[#202C3F] font-stitch-body">
      {/* HERO SECTION */}
      <section className="border-b border-[#DCE2EA] bg-[#F3F4F6] pt-12 pb-16 sm:pt-16 sm:pb-24">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="flex flex-col items-start lg:col-span-6">
            <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#64748B]">
              TAPTCH FEATURES
            </span>
            <h1 className="font-stitch-display mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#202C3F] sm:text-5xl sm:leading-[1.08]">
              Everything you need to make every connection count.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#3B475B] sm:text-base">
              From premium NFC cards to your personalized digital identity, Taptch brings your
              professional presence together in one simple experience.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/nfc-cards"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#202C3F] px-6 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#151E2C]"
              >
                <span>Explore NFC Cards</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={accountHref}
                className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#DCE2EA] bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#202C3F] transition-colors hover:bg-[#F8FAFC]"
              >
                {accountLabel}
              </Link>
            </div>
          </div>

          {/* Physical NFC Card + Smartphone Digital Profile Composition */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto flex max-w-[460px] flex-col items-center rounded-3xl border border-[#DCE2EA] bg-white p-6 shadow-sm sm:p-8">
              <div className="w-full max-w-[270px] -mb-6 relative z-10 shadow-xl rounded-[10px]">
                <WalletCard material="Metal" finish="Black" />
              </div>

              <div className="my-2 flex items-center gap-2 rounded-full border border-[#DCE2EA] bg-[#F3F4F6] px-3 py-1 text-[11px] font-medium text-[#3B475B] z-20">
                <Wifi className="h-3.5 w-3.5 text-[#202C3F]" />
                <span>Instant NFC Tap</span>
              </div>

              <div className="w-full max-w-[290px] rounded-2xl border border-[#DCE2EA] bg-[#F8FAFC] p-4 pt-5 shadow-inner">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#202C3F] text-xs font-semibold text-white">
                    AV
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#202C3F]">Alex Vance</p>
                    <p className="text-xs text-[#64748B]">Founder &amp; Managing Director</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-[#202C3F] py-2 text-center text-[11px] font-semibold text-white">
                    Save Contact
                  </div>
                  <div className="rounded-lg border border-[#DCE2EA] bg-white py-2 text-center text-[11px] font-semibold text-[#202C3F]">
                    Exchange Info
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE 01 — PREMIUM NFC CARDS */}
      <motion.section {...REVEAL} className="border-b border-[#DCE2EA] bg-white py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#64748B]">
              01 · PREMIUM NFC CARDS
            </span>
            <h2 className="font-stitch-display mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#202C3F] sm:text-4xl">
              One tap. A lasting impression.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#3B475B] sm:text-base">
              Share your professional identity instantly with premium NFC business cards.
            </p>

            <ul className="mt-6 space-y-2.5 text-sm text-[#3B475B]">
              {[
                'NFC-enabled physical cards with instant profile access',
                'Cards connected directly to your digital profiles',
                'Permanent card destination links you control anytime',
                'Available in matte PVC and brushed stainless steel finishes',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#202C3F]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <Link
              to="/nfc-cards"
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#202C3F] px-6 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#151E2C]"
            >
              <span>Explore NFC Cards</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-6">
            <div>
              <p className="font-stitch-mono mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#64748B]">
                PVC Collection
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {PVC_MODELS.map((card) => (
                  <div
                    key={card.name}
                    className="rounded-2xl border border-[#DCE2EA] bg-[#F3F4F6] p-4"
                  >
                    <WalletCard material="PVC" finish={card.finish} compact />
                    <p className="mt-3 text-xs font-semibold text-[#202C3F]">{card.name}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="font-stitch-mono mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#64748B]">
                Metal Collection
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {METAL_MODELS.map((card) => (
                  <div
                    key={card.name}
                    className="rounded-2xl border border-[#DCE2EA] bg-[#F3F4F6] p-4"
                  >
                    <WalletCard material="Metal" finish={card.finish} compact />
                    <p className="mt-3 text-xs font-semibold text-[#202C3F]">{card.name}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* FEATURE 02 — DIGITAL IDENTITY PROFILES */}
      <motion.section {...REVEAL} className="border-b border-[#DCE2EA] bg-[#F3F4F6] py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          {/* Mockup Left */}
          <div className="order-2 lg:order-1 lg:col-span-6">
            <div className="mx-auto max-w-[340px] rounded-[28px] border border-[#DCE2EA] bg-white p-4 shadow-sm">
              <div className="h-24 rounded-2xl bg-[#202C3F] p-4 flex items-end">
                <span className="font-stitch-mono text-[10px] uppercase tracking-[0.18em] text-white/75">
                  taptch.com/alexvance
                </span>
              </div>
              <div className="px-2 pb-2">
                <div className="-mt-7 mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-white bg-[#202C3F] text-sm font-semibold text-white shadow-sm">
                  AV
                </div>
                <h3 className="text-base font-semibold text-[#202C3F]">Alex Vance</h3>
                <p className="text-xs text-[#64748B]">Product Architect · Bengaluru</p>
                <p className="mt-2 text-xs leading-relaxed text-[#3B475B]">
                  Designing connected physical-to-digital identity experiences for modern teams.
                </p>

                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between rounded-xl border border-[#DCE2EA] bg-[#F8FAFC] px-3 py-2 text-xs">
                    <span className="flex items-center gap-2 text-[#202C3F] font-medium">
                      <Phone className="h-3.5 w-3.5 text-[#64748B]" /> Direct Phone &amp; Email
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" />
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-[#DCE2EA] bg-[#F8FAFC] px-3 py-2 text-xs">
                    <span className="flex items-center gap-2 text-[#202C3F] font-medium">
                      <Globe className="h-3.5 w-3.5 text-[#64748B]" /> Website &amp; Social Links
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Text Right */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#64748B]">
              02 · DIGITAL IDENTITY PROFILES
            </span>
            <h2 className="font-stitch-display mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#202C3F] sm:text-4xl">
              Your professional identity, beautifully presented.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#3B475B] sm:text-base">
              Create a personalized digital profile that brings your professional information
              together in one place.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-2.5 text-sm text-[#3B475B] sm:grid-cols-2">
              {[
                'Profile picture & cover image',
                'Name & professional designation',
                'About section & bio',
                'Contact phone & email',
                'Social media links',
                'Website & custom links',
                'Custom username & personal URL',
                'Profile themes & visibility control',
              ].map((cap) => (
                <div key={cap} className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-[#202C3F]" />
                  <span>{cap}</span>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to={accountHref}
                className="inline-flex items-center gap-2 rounded-full bg-[#202C3F] px-6 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#151E2C]"
              >
                <span>Explore Taptch</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/templates"
                className="inline-flex items-center gap-2 rounded-full border border-[#DCE2EA] bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#202C3F] transition-colors hover:bg-[#F8FAFC]"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Browse Themes</span>
              </Link>
            </div>
          </div>
        </div>
      </motion.section>

      {/* FEATURE 03 — PERSONAL & BUSINESS PROFILES */}
      <motion.section {...REVEAL} className="border-b border-[#DCE2EA] bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#64748B]">
              03 · PERSONAL &amp; BUSINESS PROFILES
            </span>
            <h2 className="font-stitch-display mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#202C3F] sm:text-4xl">
              One platform. Different ways to connect.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-[#DCE2EA] bg-[#F3F4F6] p-6 sm:p-8">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#202C3F] text-white">
                <UserCheck className="h-5 w-5" />
              </div>
              <h3 className="font-stitch-display mt-4 text-xl font-semibold text-[#202C3F]">
                Personal
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#3B475B]">
                {[
                  'Create and manage personal digital profiles',
                  'Connect purchased NFC cards directly to your profile',
                  'Manage your title, bio, and professional details',
                  'Share personal contact details and social links in one tap',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#202C3F]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#DCE2EA] bg-[#F3F4F6] p-6 sm:p-8">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#202C3F] text-white">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="font-stitch-display mt-4 text-xl font-semibold text-[#202C3F]">
                Business
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#3B475B]">
                {[
                  'Manage business identity from your workspace',
                  'Create and manage business ventures',
                  'Display business descriptions and locations',
                  'Add website, contact details, and catalogue product/service layouts',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#202C3F]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </motion.section>

      {/* FEATURE 04 — CONTACT SHARING & LEAD MANAGEMENT */}
      <motion.section {...REVEAL} className="border-b border-[#DCE2EA] bg-[#F3F4F6] py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#64748B]">
              04 · CONTACT SHARING &amp; LEADS
            </span>
            <h2 className="font-stitch-display mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#202C3F] sm:text-4xl">
              Turn introductions into connections.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#3B475B] sm:text-base">
              Make it easier to share professional information and manage the contacts you receive.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-[#3B475B]">
              {[
                'Digital contact sharing & one-tap Save Contact (vCard)',
                'Two-way contact exchange directly from your public profile',
                'Lead & contact directory inside your dashboard',
                'Contact notes & CSV export for your records',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#202C3F]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#DCE2EA] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between border-b border-[#DCE2EA] pb-3">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#202C3F]" />
                  <span className="text-sm font-semibold text-[#202C3F]">Captured Leads</span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2EA] bg-[#F3F4F6] px-2.5 py-1 text-[11px] font-semibold text-[#202C3F]">
                  <Download className="h-3 w-3" /> Export CSV
                </span>
              </div>
              <div className="mt-3 space-y-2.5">
                {[
                  { name: 'Riya Menon', role: 'Design Lead · Studio K', note: 'Met at Design Summit' },
                  { name: 'Karthik Nair', role: 'Operations · Velo', note: 'Requested team card details' },
                ].map((lead) => (
                  <div
                    key={lead.name}
                    className="rounded-xl border border-[#DCE2EA] bg-[#F8FAFC] p-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#202C3F]">{lead.name}</p>
                      <Share2 className="h-3.5 w-3.5 text-[#64748B]" />
                    </div>
                    <p className="text-[11px] text-[#64748B]">{lead.role}</p>
                    <p className="mt-1.5 text-[11px] text-[#3B475B]">Note: {lead.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* FEATURE 05 — CARD & PROFILE MANAGEMENT */}
      <motion.section {...REVEAL} className="border-b border-[#DCE2EA] bg-white py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="order-2 lg:order-1 lg:col-span-6">
            <div className="rounded-2xl border border-[#DCE2EA] bg-[#F3F4F6] p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-[#DCE2EA] pb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[#202C3F]" />
                  <span className="text-sm font-semibold text-[#202C3F]">My NFC Cards</span>
                </div>
                <span className="font-stitch-mono text-[11px] text-[#64748B]">ACTIVE LINK</span>
              </div>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-[#DCE2EA] bg-white p-3.5">
                  <div>
                    <p className="text-xs font-semibold text-[#202C3F]">Brushed Black Metal</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#64748B]">
                      <Link2 className="h-3 w-3" /> Connected to Personal Profile
                    </p>
                  </div>
                  <span className="rounded-lg bg-[#202C3F] px-2.5 py-1 text-[11px] font-semibold text-white">
                    Linked
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#DCE2EA] bg-white p-3.5">
                  <div>
                    <p className="text-xs font-semibold text-[#202C3F]">Matte Black PVC</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#64748B]">
                      <MapPin className="h-3 w-3" /> Connected to Business Profile
                    </p>
                  </div>
                  <span className="rounded-lg border border-[#DCE2EA] px-2.5 py-1 text-[11px] font-semibold text-[#202C3F]">
                    Switch
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-6">
            <span className="font-stitch-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#64748B]">
              05 · CARD &amp; PROFILE MANAGEMENT
            </span>
            <h2 className="font-stitch-display mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#202C3F] sm:text-4xl">
              Stay in control of your digital identity.
            </h2>
            <ul className="mt-5 space-y-2.5 text-sm text-[#3B475B]">
              {[
                'View all your purchased NFC cards in one place',
                'Connect cards to any of your digital profiles',
                'Attach or disconnect profiles from cards anytime',
                'Manage card destination links without reprinting',
                'Access the associated digital profile instantly via NFC tap',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#202C3F]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </motion.section>

      {/* FINAL CTA SECTION */}
      <section className="bg-[#202C3F] py-16 text-white sm:py-24">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="font-stitch-display text-3xl font-semibold tracking-[-0.03em] sm:text-5xl">
            Make your next introduction unforgettable.
          </h2>
          <p className="mt-3 text-sm text-[#DCE2EA] sm:text-base">
            Your identity deserves more than an ordinary business card.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/nfc-cards"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-white px-7 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#202C3F] transition-colors hover:bg-[#F3F4F6]"
            >
              <span>Explore NFC Cards</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to={accountHref}
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/25 px-7 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-white/10"
            >
              {accountLabel}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export default FeaturesPage;
