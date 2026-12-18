import { ProfileExtras } from '../ProfileExtras';
import * as React from 'react';
import {
  Phone,
  Mail,
  Globe,
  MapPin,
  UserPlus,
  GraduationCap,
  ArrowUpRight,
  ChevronRight,
  Copy,
  Check,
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
import './terracotta-hero.css';

export function TerracottaHeroTemplate({ profile, onDownloadVCard }: TemplateLayoutProps) {
  useTemplateFont(
    'figtree',
    'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap',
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

  const upiId = typeof custom.upiId === 'string' ? custom.upiId.trim() : '';
  const hasValidUpi = isValidUpiId(upiId);
  const upiPayeeName =
    typeof custom.upiPayeeName === 'string' && custom.upiPayeeName.trim()
      ? custom.upiPayeeName.trim()
      : primaryName || 'Payee';
  const showUpi = custom.showUpi !== false && hasValidUpi;
  const upiQrDataUrl = useUpiQrDataUrl(showUpi ? upiId : '', upiPayeeName);
  const [copiedUpi, setCopiedUpi] = React.useState(false);

  const rawSocialLinks = (profile.socialLinks || []) as Array<{ platform: string; url?: string; username?: string }>;
  const socialLinks = rawSocialLinks.filter((l) => l && (l.url?.trim() || l.username?.trim()));

  const contactRows: Array<{ label: string; value: string; href?: string; external?: boolean; icon: React.ReactNode }> = [];
  if (phone && telHref) {
    contactRows.push({ label: 'Phone', value: phone, href: telHref, icon: <Phone className="w-4 h-4" /> });
  }
  if (email) {
    contactRows.push({ label: 'Email', value: email, href: `mailto:${email}`, icon: <Mail className="w-4 h-4" /> });
  }
  if (normalizedWebsite) {
    contactRows.push({
      label: 'Website',
      value: website.replace(/^https?:\/\//i, '').replace(/\/+$/, ''),
      href: normalizedWebsite,
      external: true,
      icon: <Globe className="w-4 h-4" />,
    });
  }
  if (locationText) {
    contactRows.push({ label: 'Location', value: locationText, icon: <MapPin className="w-4 h-4" /> });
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

  if (!primaryName) {
    return (
      <div className="tb-root min-h-screen w-full flex justify-center items-start py-0 sm:py-8 px-0 sm:px-4">
        <main className="w-full max-w-[430px] bg-[#FFF8F0] sm:rounded-[24px] min-h-screen sm:min-h-0 overflow-hidden flex flex-col" aria-busy="true">
          <div className="w-full aspect-[4/5] bg-[#E5DDD3] animate-pulse" />
          <div className="-mt-7 rounded-t-[28px] bg-[#FFF8F0] relative z-10 px-6 pt-8 pb-8 flex flex-col items-center gap-4">
            <div className="h-7 w-48 rounded-lg bg-[#E5DDD3] animate-pulse" />
            <div className="h-4 w-56 rounded-md bg-[#F6EADB] animate-pulse" />
            <div className="h-12 w-full rounded-full bg-[#E5DDD3] animate-pulse mt-2" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div
      className={`tb-root w-full flex justify-center items-start ${
        isEmbedded ? 'min-h-full bg-[#FFF8F0]' : 'min-h-screen bg-[#E9DCCB] sm:py-8 sm:px-4'
      }`}
    >
      <main
        className={`w-full max-w-[430px] bg-[#FFF8F0] flex flex-col relative ${
          isEmbedded ? 'min-h-full' : 'min-h-screen sm:min-h-0 sm:rounded-[24px] sm:shadow-sm overflow-clip'
        }`}
      >
        {/* 4:5 Hero Photo / Initials */}
        {resolvedAvatar ? (
          <img
            src={resolvedAvatar}
            alt={primaryName}
            className="w-full aspect-[4/5] object-cover bg-[#F3DDD4]"
          />
        ) : (
          <div
            className="w-full aspect-[4/5] bg-[#F3DDD4] flex items-center justify-center"
            aria-label={primaryName}
          >
            <span className="text-[72px] font-bold tracking-wider text-[#B4472B]">
              {getInitials(primaryName)}
            </span>
          </div>
        )}

        {/* Overlapping Rounded Sheet */}
        <div className="-mt-7 rounded-t-[28px] bg-[#FFF8F0] relative z-10 px-6 pt-8 pb-7 flex flex-col gap-7 flex-1">
          {/* Centered Header */}
          <header className="flex flex-col items-center text-center gap-3 w-full">
            <div className="flex flex-col items-center gap-1 w-full">
              <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-[#2B1B14] break-words w-full">
                {primaryName}
              </h1>
              {headline && (
                <p className="text-[16px] leading-snug font-medium text-[#7A6558] break-words w-full">
                  {headline}
                </p>
              )}
            </div>

            {(locationText || ageText) && (
              <p className="text-[13px] font-medium text-[#7A6558]">
                {locationText}
                {locationText && ageText && <span aria-hidden="true"> · </span>}
                {ageText}
              </p>
            )}

            {bioText && (
              <p className="text-[15px] leading-relaxed text-[#7A6558] max-w-[38ch] pt-1 break-words">
                {bioText}
              </p>
            )}
          </header>

          {/* Vertical Venture Timeline */}
          {businesses.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[#7A6558]">
                Ventures &amp; Companies
              </h2>
              <div className="relative pl-6 flex flex-col gap-5 before:content-[''] before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-[#E6D6C3]">
                {businesses.map((biz, idx) => {
                  const bizName = (biz.companyName || biz.name || '').trim();
                  const bizRole = (biz.roleTitle || biz.tagline || '').trim();
                  const bizDesc = (biz.description || '').trim();
                  const bizLogo = resolveMediaUrl(biz.logoUrl);
                  const bizUrl = normalizeExternalUrl(biz.websiteUrl);
                  const RowTag: any = bizUrl ? 'a' : 'div';
                  const rowProps = bizUrl
                    ? { href: bizUrl, target: '_blank', rel: 'noreferrer' }
                    : {};

                  return (
                    <RowTag key={biz.id || idx} {...rowProps} className="relative flex items-start gap-3">
                      <span className="absolute -left-6 top-2 w-2.5 h-2.5 rounded-full bg-[#B4472B] ring-4 ring-[#FFF8F0]" />
                      {bizLogo ? (
                        <img
                          src={bizLogo}
                          alt={bizName}
                          className="w-10 h-10 rounded-[12px] object-cover bg-[#F6EADB] shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-[12px] bg-[#F3DDD4] text-[#B4472B] shrink-0 flex items-center justify-center text-xs font-bold">
                          {getInitials(bizName)}
                        </div>
                      )}
                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[15px] font-semibold text-[#2B1B14] truncate">
                            {bizName}
                          </span>
                          {bizUrl && <ArrowUpRight className="w-4 h-4 text-[#B4472B] shrink-0" />}
                        </div>
                        {bizRole && (
                          <span className="text-[12px] font-semibold text-[#B4472B]">
                            {bizRole}
                          </span>
                        )}
                        {bizDesc && (
                          <span className="text-[14px] text-[#7A6558] leading-snug break-words">
                            {bizDesc}
                          </span>
                        )}
                      </div>
                    </RowTag>
                  );
                })}
              </div>
            </section>
          )}

          {/* Direct Contact Full-Width Rows */}
          {contactRows.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[#7A6558]">
                Direct Contact
              </h2>
              <div className="flex flex-col gap-2.5">
                {contactRows.map((row) => {
                  const RowTag: any = row.href ? 'a' : 'div';
                  const rowProps = row.href
                    ? {
                        href: row.href,
                        ...(row.external ? { target: '_blank', rel: 'noreferrer' } : {}),
                      }
                    : {};
                  return (
                    <RowTag
                      key={row.label}
                      {...rowProps}
                      className="min-h-[64px] rounded-[20px] bg-[#F6EADB] px-4 py-3 flex items-center gap-3.5"
                    >
                      <div className="w-10 h-10 rounded-full bg-[#F3DDD4] text-[#B4472B] flex items-center justify-center shrink-0">
                        {row.icon}
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col">
                        <span className="text-[12px] font-medium text-[#7A6558]">{row.label}</span>
                        <span className="text-[15px] font-semibold text-[#2B1B14] truncate">
                          {row.value}
                        </span>
                      </div>
                      {row.href && <ChevronRight className="w-4 h-4 text-[#7A6558] shrink-0" />}
                    </RowTag>
                  );
                })}
              </div>
            </section>
          )}

          {/* Education */}
          {showEducation && education && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[#7A6558]">
                Education
              </h2>
              <div className="rounded-[20px] bg-[#F6EADB] px-4 py-3.5 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#F3DDD4] text-[#B4472B] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <span className="text-[15px] font-semibold text-[#2B1B14] break-words">
                  {education}
                </span>
              </div>
            </section>
          )}

          {/* UPI Payment Card */}
          {showUpi && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[#7A6558]">
                UPI Payment
              </h2>
              <div className="rounded-[20px] bg-[#F6EADB] p-5 flex flex-col items-center text-center gap-3.5">
                <div className="w-32 h-32 rounded-[16px] bg-[#FFF8F0] border border-[#E6D6C3] p-3 flex items-center justify-center">
                  {upiQrDataUrl && (
                    <img
                      src={upiQrDataUrl}
                      alt={`UPI QR for ${upiPayeeName}`}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
                <div className="flex flex-col gap-0.5 min-w-0 max-w-full">
                  <span className="text-[15px] font-semibold text-[#2B1B14] truncate">
                    {upiPayeeName}
                  </span>
                  <span className="text-[14px] font-medium text-[#7A6558] font-mono truncate">
                    {upiId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="w-full min-h-[48px] rounded-full bg-[#FFF8F0] border border-[#E6D6C3] px-4 flex items-center justify-between text-[14px] font-semibold text-[#B4472B] cursor-pointer"
                >
                  <span>{copiedUpi ? 'Copied UPI ID' : 'Copy UPI ID'}</span>
                  {copiedUpi ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </section>
          )}

          {/* Social Channels 3-Column Grid */}
          {socialLinks.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[#7A6558]">
                Social Channels
              </h2>
              <div className="grid grid-cols-3 gap-2.5">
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
                      className="min-h-[68px] rounded-[20px] bg-[#F6EADB] p-3 flex flex-col items-center justify-center gap-1.5 text-[#2B1B14] hover:bg-[#F3DDD4] transition-colors"
                    >
                      <span className="text-[#B4472B]">
                        {getSocialPlatformIcon(s.platform, 'w-4 h-4', 16)}
                      </span>
                      <span className="text-[12px] font-medium truncate max-w-full">
                        {cfg?.name || s.platform}
                      </span>
                    </a>
                  );
                })}
              </div>
            </section>
          )}

          <ProfileExtras />
          <footer className="pt-2 text-center">
            <p className="text-[12px] text-[#7A6558]">Powered by taptch.</p>
          </footer>
        </div>

        {/* Sticky Bottom Action Bar Inside Column */}
        <div className="sticky bottom-0 z-20 bg-[#FFF8F0]/95 backdrop-blur-sm border-t border-[#E6D6C3] px-5 py-3.5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onDownloadVCard}
            className="flex-1 h-12 rounded-full bg-[#B4472B] text-white font-semibold text-[15px] flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>Save Contact</span>
          </button>
          {telHref && (
            <a
              href={telHref}
              aria-label="Call"
              className="w-12 h-12 rounded-full bg-[#F6EADB] text-[#B4472B] flex items-center justify-center shrink-0 hover:bg-[#F3DDD4] transition-colors"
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
              className="w-12 h-12 rounded-full bg-[#F6EADB] text-[#B4472B] flex items-center justify-center shrink-0 hover:bg-[#F3DDD4] transition-colors"
            >
              <WhatsAppIcon className="w-5 h-5" />
            </a>
          )}
        </div>
      </main>
    </div>
  );
}
