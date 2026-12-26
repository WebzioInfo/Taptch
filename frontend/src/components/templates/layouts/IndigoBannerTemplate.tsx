import { resolveProfileUpi } from './template-helpers';
import { ProfileExtras } from '../ProfileExtras';
import * as React from 'react';
import {
  MapPin,
  Phone,
  Mail,
  Globe,
  UserPlus,
  GraduationCap,
  ChevronRight,
  ArrowUpRight,
  Copy,
  Check,
  Share2,
} from 'lucide-react';
import { WhatsAppIcon, getSocialPlatformIcon } from '@/lib/social-icons';
import { resolveMediaUrl } from '@/lib/media-url';
import { formatTelLink, formatWhatsAppLink } from '@/lib/contact-utils';
import { buildSocialProfileUrl, getSocialPlatform } from '@/modules/social/platforms';
import type { TemplateLayoutProps } from './types';
import {
  getInitials,
  isValidUpiId,
  normalizeExternalUrl,
  useTemplateFont,
  useUpiQrDataUrl,
} from './template-helpers';
import './indigo-banner.css';

export function IndigoBannerTemplate({
  profile,
  onDownloadVCard,
  copiedUrl,
  onCopyLink,
}: TemplateLayoutProps) {
  useTemplateFont(
    'manrope',
    'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap',
  );

  const isEmbedded = Boolean(profile.isEmbedded || profile.isDemo);
  const custom = (profile.customFields || {}) as Record<string, unknown>;

  const primaryName = profile.displayName?.trim() || '';
  const headline = profile.headline?.trim() || '';
  const locationText =
    profile.location?.trim() ||
    profile.address?.trim() ||
    (typeof custom.location === 'string' ? custom.location.trim() : '');
  const ageText = typeof custom.age === 'string' ? custom.age.trim() : '';
  const bioText = profile.bio?.trim() || '';
  const resolvedAvatar = resolveMediaUrl(profile.avatarUrl);

  const phone = profile.phone?.trim() || '';
  const whatsapp = profile.whatsapp?.trim() || '';
  const email = profile.email?.trim() || '';
  const website = profile.website?.trim() || '';
  const normalizedWebsite = normalizeExternalUrl(website);

  const telHref = phone ? formatTelLink(phone) : '';
  const waHref = whatsapp ? formatWhatsAppLink(whatsapp) : '';

  const showVentures = custom.showVentures !== false;
  const businesses = showVentures
    ? (profile.businesses || []).filter((b) => Boolean((b.companyName || b.name || '').trim()))
    : [];

  const showEducation = custom.showEducation !== false;
  const education = typeof custom.education === 'string' ? custom.education.trim() : '';

  const { upiId, upiPayeeName, upiQrDataUrl: suppliedUpiQr } = resolveProfileUpi(profile);
  const hasValidUpi = isValidUpiId(upiId);
  const showUpi = hasValidUpi;
  const generatedUpiQr = useUpiQrDataUrl(suppliedUpiQr ? '' : upiId, upiPayeeName);
  const upiQrDataUrl = suppliedUpiQr || generatedUpiQr;
  const [copiedUpi, setCopiedUpi] = React.useState(false);
  const [copiedShare, setCopiedShare] = React.useState(false);

  const rawSocialLinks = (profile.socialLinks || []) as Array<{ platform: string; url?: string; username?: string }>;
  const socialLinks = rawSocialLinks.filter((l) => l && (l.url?.trim() || l.username?.trim()));

  const [activeSlide, setActiveSlide] = React.useState(0);
  const carouselRef = React.useRef<HTMLDivElement | null>(null);

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || businesses.length <= 1) return;
    const idx = Math.round(el.scrollLeft / 272);
    setActiveSlide(Math.max(0, Math.min(businesses.length - 1, idx)));
  };

  const contactTiles: Array<{
    label: string;
    value: string;
    href?: string;
    external?: boolean;
    ariaLabel?: string;
    icon: React.ReactNode;
  }> = [];
  if (phone && telHref) {
    contactTiles.push({
      label: 'Phone',
      value: phone,
      href: telHref,
      ariaLabel: `Call ${phone}`,
      icon: <Phone className="h-4 w-4 text-[#4338CA]" aria-hidden="true" />,
    });
  }
  if (email) {
    contactTiles.push({
      label: 'Email',
      value: email,
      href: `mailto:${email}`,
      ariaLabel: `Email ${email}`,
      icon: <Mail className="h-4 w-4 text-[#4338CA]" aria-hidden="true" />,
    });
  }
  if (normalizedWebsite) {
    const displayWebsite = website.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    contactTiles.push({
      label: 'Website',
      value: displayWebsite,
      href: normalizedWebsite,
      external: true,
      ariaLabel: `Open website ${displayWebsite}`,
      icon: <Globe className="h-4 w-4 text-[#4338CA]" aria-hidden="true" />,
    });
  }
  if (locationText) {
    contactTiles.push({
      label: 'Location',
      value: locationText,
      icon: <MapPin className="h-4 w-4 text-[#4338CA]" aria-hidden="true" />,
    });
  }

  const handleCopyUpi = async () => {
    if (!upiId || typeof navigator === 'undefined') return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleShareProfile = async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = profile.slug
      ? `${window.location.origin}${profile.publicProfilePath || '/' + encodeURIComponent(profile.slug)}`
      : window.location.href;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: primaryName,
          text: headline ? `${primaryName} — ${headline}` : primaryName,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    try {
      if (onCopyLink) {
        if (await onCopyLink() === false) return;
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!primaryName) {
    return (
      <div className="ta-root min-h-screen w-full flex justify-center items-start py-0 sm:py-8 px-0 sm:px-4">
        <main className="w-full max-w-[430px] bg-white sm:rounded-[20px] min-h-screen sm:min-h-0 overflow-hidden flex flex-col" aria-busy="true">
          <div className="h-[140px] w-full bg-[#F1F1FA] animate-pulse" />
          <div className="px-6 pb-8 flex flex-col gap-6">
            <div className="-mt-[52px] w-[104px] h-[104px] rounded-[24px] bg-[#E5E7EB] ring-4 ring-white animate-pulse" />
            <div className="space-y-2">
              <div className="h-7 w-48 rounded-lg bg-[#E5E7EB] animate-pulse" />
              <div className="h-4 w-56 rounded-md bg-[#F1F1FA] animate-pulse" />
            </div>
            <div className="h-12 w-full rounded-[14px] bg-[#E5E7EB] animate-pulse" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div
      className={`ta-root w-full flex justify-center items-start ${
        isEmbedded ? 'min-h-full bg-[#FFFFFF]' : 'min-h-screen bg-[#E8E9F5] sm:py-8 sm:px-4'
      }`}
    >
      <main
        className={`w-full max-w-[430px] bg-[#FFFFFF] flex flex-col overflow-hidden ${
          isEmbedded ? 'min-h-full' : 'min-h-screen sm:min-h-0 sm:rounded-[20px] sm:shadow-sm'
        }`}
      >
        {/* Top Indigo Banner */}
        <div className="h-[140px] w-full bg-[#4338CA] shrink-0" />

        <div className="px-6 pb-8 flex flex-col gap-7">
          {/* Overlapping Left-Aligned Photo & Identity */}
          <header className="flex flex-col items-start gap-4">
            {resolvedAvatar ? (
              <img
                src={resolvedAvatar}
                alt={primaryName}
                className="-mt-[52px] w-[104px] h-[104px] rounded-[24px] object-cover bg-[#E5E7EB] ring-4 ring-[#FFFFFF]"
              />
            ) : (
              <div
                className="-mt-[52px] w-[104px] h-[104px] rounded-[24px] bg-[#14142B] text-white ring-4 ring-[#FFFFFF] flex items-center justify-center text-[26px] font-bold tracking-wider"
                aria-label={primaryName}
              >
                {getInitials(primaryName)}
              </div>
            )}

            <div className="flex flex-col items-start gap-1 w-full">
              <h1 className="text-[26px] leading-tight font-bold tracking-tight text-[#14142B] break-words w-full">
                {primaryName}
              </h1>
              {headline && (
                <p className="text-[16px] leading-snug font-medium text-[#5F6178] break-words w-full">
                  {headline}
                </p>
              )}
            </div>

            {(locationText || ageText) && (
              <div className="flex flex-wrap items-center gap-2">
                {locationText && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F1F1FA] text-[12px] font-semibold text-[#4338CA]">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{locationText}</span>
                  </span>
                )}
                {ageText && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F1F1FA] text-[12px] font-semibold text-[#5F6178]">
                    {ageText}
                  </span>
                )}
              </div>
            )}

            {/* Two-Row Action Bar */}
            <div className="w-full flex flex-col gap-2.5 pt-1">
              <div className="w-full flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onDownloadVCard}
                  className="flex-1 h-12 rounded-[14px] bg-[#4338CA] text-white font-semibold text-[15px] leading-tight flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>Save Contact</span>
                </button>
                {telHref && (
                  <a
                    href={telHref}
                    aria-label="Call"
                    className="w-12 h-12 rounded-[14px] bg-[#F1F1FA] text-[#4338CA] flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity"
                  >
                    <Phone className="w-5 h-5" />
                  </a>
                )}
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="WhatsApp"
                    className="w-12 h-12 rounded-[14px] bg-[#25D366]/15 text-[#25D366] flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity"
                  >
                    <WhatsAppIcon className="w-5 h-5" />
                  </a>
                )}
              </div>

              <button
                type="button"
                onClick={handleShareProfile}
                aria-label="Share profile"
                title="Share profile"
                className="w-full h-11 rounded-[14px] bg-[#F1F1FA] text-[#4338CA] border border-[#4338CA]/15 font-semibold text-[14px] flex items-center justify-center gap-2 hover:bg-[#E5E4F7] transition-colors cursor-pointer"
              >
                {copiedShare || copiedUrl ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Profile link copied to clipboard</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Share Profile</span>
                  </>
                )}
              </button>
            </div>

            {bioText && (
              <p className="text-[15px] leading-relaxed text-[#5F6178] text-left pt-1 break-words w-full">
                {bioText}
              </p>
            )}
          </header>

          {/* Social Channels (immediately after About / Bio) */}
          {socialLinks.length > 0 && (
            <section className="flex flex-col items-center text-center gap-3">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#5F6178]">
                Follow us on
              </h2>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {socialLinks.map((s, idx) => {
                  const cfg = getSocialPlatform(s.platform);
                  const built = s.username ? buildSocialProfileUrl(s.platform, s.username) : null;
                  const href = normalizeExternalUrl(built?.url || s.url);
                  if (!href) return null;
                  return (
                    <a
                      key={`${s.platform}-${idx}`}
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={cfg?.name || s.platform}
                      className="w-11 h-11 rounded-full bg-[#F1F1FA] text-[#4338CA] flex items-center justify-center hover:bg-[#4338CA] hover:text-white transition-colors"
                    >
                      {getSocialPlatformIcon(s.platform, 'w-4 h-4', 16)}
                    </a>
                  );
                })}
              </div>
            </section>
          )}

          {/* Swipeable Ventures Carousel */}
          {businesses.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#5F6178]">
                Ventures &amp; Companies
              </h2>
              <div
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                className="ta-carousel flex gap-3 overflow-x-auto px-1 pb-1 snap-x snap-mandatory"
              >
                {businesses.map((biz, idx) => {
                  const bizName = (biz.companyName || biz.name || '').trim();
                  const bizRole = (biz.roleTitle || biz.tagline || '').trim();
                  const bizDesc = (biz.description || '').trim();
                  const bizLogo = resolveMediaUrl(biz.logoUrl);
                  const bizUrl = normalizeExternalUrl(biz.websiteUrl);
                  const CardTag: any = bizUrl ? 'a' : 'div';
                  const cardProps = bizUrl
                    ? { href: bizUrl, target: '_blank', rel: 'noreferrer' }
                    : {};

                  return (
                    <CardTag
                      key={biz.id || idx}
                      {...cardProps}
                      className="w-[260px] shrink-0 snap-start rounded-[14px] bg-[#F1F1FA] border border-[#E0E1F0] p-4 flex flex-col gap-3"
                    >
                      <div className="flex items-start justify-between">
                        {bizLogo ? (
                          <img
                            src={bizLogo}
                            alt={bizName}
                            className="w-10 h-10 rounded-[10px] object-cover bg-white border border-[#E0E1F0]"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-[10px] bg-[#E5E7EB] border border-[#E0E1F0] flex items-center justify-center text-xs font-bold text-[#14142B]">
                            {getInitials(bizName)}
                          </div>
                        )}
                        {bizUrl && <ArrowUpRight className="w-4 h-4 text-[#4338CA]" />}
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <div className="text-[15px] font-bold text-[#14142B] truncate">{bizName}</div>
                        {bizRole && (
                          <div className="text-[12px] font-semibold text-[#4338CA] truncate">
                            {bizRole}
                          </div>
                        )}
                        {bizDesc && (
                          <div className="text-[13px] text-[#5F6178] truncate pt-1">{bizDesc}</div>
                        )}
                      </div>
                    </CardTag>
                  );
                })}
              </div>
              {businesses.length > 1 && (
                <div className="flex items-center justify-center gap-1.5 pt-0.5">
                  {businesses.map((b, i) => (
                    <span
                      key={b.id || i}
                      className={`h-1.5 rounded-full transition-all ${
                        i === activeSlide ? 'w-4 bg-[#4338CA]' : 'w-1.5 bg-[#E0E1F0]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Direct Contact Full-Width Rows */}
          {contactTiles.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#5F6178]">
                Direct Contact
              </h2>
              <ul className="m-0 list-none divide-y divide-[#14142B]/10 overflow-hidden rounded-[14px] bg-[#F1F1FA] p-0">
                {contactTiles.map((tile) => {
                  const rowContent = (
                    <>
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white text-[#4338CA]"
                      >
                        {tile.icon}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[12px] font-medium leading-[16px] text-[#5F6178]">
                          {tile.label}
                        </span>
                        <span className="text-[15px] font-medium leading-[21px] text-[#14142B] break-words [overflow-wrap:anywhere]">
                          {tile.value}
                        </span>
                      </span>
                      {tile.href && (
                        <ChevronRight
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-[#5F6178] rtl:rotate-180"
                        />
                      )}
                    </>
                  );

                  return (
                    <li key={tile.label}>
                      {tile.href ? (
                        <a
                          href={tile.href}
                          aria-label={tile.ariaLabel}
                          {...(tile.external
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                          className="flex min-h-[56px] w-full items-center gap-3 px-3.5 py-3 text-start transition-colors active:bg-[#4338CA]/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4338CA]"
                        >
                          {rowContent}
                        </a>
                      ) : (
                        <div className="flex min-h-[56px] w-full items-center gap-3 px-3.5 py-3 text-start">
                          {rowContent}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Education */}
          {showEducation && education && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#5F6178]">
                Education
              </h2>
              <div className="rounded-[14px] bg-[#F1F1FA] px-4 py-3.5 flex items-center gap-3">
                <div className="w-9 h-9 rounded-[10px] bg-white text-[#4338CA] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <span className="text-[15px] font-semibold text-[#14142B] break-words">
                  {education}
                </span>
              </div>
            </section>
          )}

          {/* UPI Payment */}
          {showUpi && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#5F6178]">
                UPI Payment
              </h2>
              <div className="rounded-[14px] bg-[#F1F1FA] border border-[#E0E1F0] p-4 flex items-center gap-4">
                <div className="w-24 h-24 rounded-[12px] bg-[#FFFFFF] p-2 shrink-0 flex items-center justify-center">
                  {upiQrDataUrl && (
                    <img
                      src={upiQrDataUrl}
                      alt={`UPI QR for ${upiPayeeName}`}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-[#5F6178]">
                    Payee
                  </span>
                  <span className="text-[15px] font-bold text-[#14142B] truncate">
                    {upiPayeeName}
                  </span>
                  <span className="text-[14px] font-semibold text-[#4338CA] truncate font-mono">
                    {upiId}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="mt-1 inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-white text-[11px] font-semibold text-[#4338CA] cursor-pointer"
                  >
                    {copiedUpi ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUpi ? 'Copied' : 'Copy UPI ID'}</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          <ProfileExtras />
          <footer className="pt-2 text-center">
            <p className="text-[12px] text-[#5F6178]">Powered by taptch.</p>
          </footer>
        </div>
      </main>
    </div>
  );
}
