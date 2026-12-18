import { ProfileExtras } from '../ProfileExtras';
import * as React from 'react';
import {
  MapPin,
  Phone,
  UserPlus,
  GraduationCap,
  ArrowUpRight,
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
import './teal-bento.css';

export function TealBentoTemplate({ profile, onDownloadVCard }: TemplateLayoutProps) {
  useTemplateFont(
    'sora',
    'https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&display=swap',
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

  const contactRows: Array<{ label: string; value: string; href?: string; external?: boolean }> = [];
  if (phone && telHref) contactRows.push({ label: 'Phone', value: phone, href: telHref });
  if (email) contactRows.push({ label: 'Email', value: email, href: `mailto:${email}` });
  if (normalizedWebsite) {
    contactRows.push({
      label: 'Website',
      value: website.replace(/^https?:\/\//i, '').replace(/\/+$/, ''),
      href: normalizedWebsite,
      external: true,
    });
  }
  if (locationText) contactRows.push({ label: 'Location', value: locationText });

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
      <div className="tc-root min-h-screen w-full flex justify-center items-start py-0 sm:py-8 px-0 sm:px-4">
        <main className="w-full max-w-[430px] bg-[#0A2927] sm:rounded-[28px] min-h-screen sm:min-h-0 p-4 py-8 grid grid-cols-2 gap-3 content-start" aria-busy="true">
          <div className="col-span-1 aspect-square rounded-[24px] bg-[#103836] animate-pulse" />
          <div className="col-span-1 rounded-[24px] bg-[#103836] p-4 flex flex-col justify-between">
            <div className="h-3 w-16 rounded-full bg-[#14443F] animate-pulse" />
            <div className="space-y-2">
              <div className="h-5 w-28 rounded bg-[#14443F] animate-pulse" />
              <div className="h-3.5 w-24 rounded bg-[#14443F] animate-pulse" />
            </div>
          </div>
          <div className="col-span-2 h-24 rounded-[24px] bg-[#103836] animate-pulse" />
          <div className="col-span-2 h-[56px] rounded-[24px] bg-[#14443F] animate-pulse" />
        </main>
      </div>
    );
  }

  return (
    <div
      className={`tc-root w-full flex justify-center items-start ${
        isEmbedded ? 'min-h-full bg-[#0A2927]' : 'min-h-screen bg-[#031A19] sm:py-8 sm:px-4'
      }`}
    >
      <main
        data-long-name={primaryName.length > 22 || undefined}
        className={`w-full max-w-[430px] bg-[#0A2927] p-4 py-7 grid grid-cols-2 gap-3 content-start ${
          isEmbedded ? 'min-h-full' : 'min-h-screen sm:min-h-0 sm:rounded-[28px]'
        }`}
      >
        {/* Row 1: Photo / Initials Tile + Name Tile */}
        {resolvedAvatar ? (
          <img
            src={resolvedAvatar}
            alt={primaryName}
            className="col-span-1 aspect-square w-full rounded-[24px] object-cover bg-[#184A45]"
          />
        ) : (
          <div
            className="col-span-1 aspect-square rounded-[24px] bg-[#14443F] flex items-center justify-center text-[36px] font-bold tracking-wider text-[#FF7A59]"
            aria-label={primaryName}
          >
            {getInitials(primaryName)}
          </div>
        )}

        <header className="col-span-1 rounded-[24px] bg-[#103836] p-4 flex flex-col justify-between gap-2 min-w-0">
          <div className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#FF7A59]" />
            <span className="text-[12px] font-medium text-[#8FB3AC]">Available</span>
          </div>
          <div className="flex flex-col gap-1 min-w-0">
            <h1 className="text-[18px] leading-snug font-bold text-[#E9F5F2] break-words">
              {primaryName}
            </h1>
            {headline && (
              <p className="text-[12px] leading-snug text-[#8FB3AC] break-words">{headline}</p>
            )}
          </div>
        </header>

        {/* Row 2: Bio + Location/Age Tile */}
        {(bioText || locationText || ageText) && (
          <section className="col-span-2 rounded-[24px] bg-[#103836] p-5 flex flex-col gap-3">
            {(locationText || ageText) && (
              <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-[#8FB3AC]">
                {locationText && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#14443F] text-[#E9F5F2]">
                    <MapPin className="w-3.5 h-3.5 text-[#FF7A59] shrink-0" />
                    <span>{locationText}</span>
                  </span>
                )}
                {ageText && (
                  <span className="px-2.5 py-1 rounded-full bg-[#14443F] text-[#8FB3AC]">
                    {ageText}
                  </span>
                )}
              </div>
            )}
            {bioText && (
              <p className="text-[15px] leading-relaxed text-[#E9F5F2] break-words">{bioText}</p>
            )}
          </section>
        )}

        {/* Row 3: Save Contact Tile-Button */}
        <button
          type="button"
          onClick={onDownloadVCard}
          className="col-span-2 h-[56px] rounded-[24px] bg-[#FF7A59] text-[#031A19] font-semibold text-[15px] flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
        >
          <UserPlus className="w-4 h-4 shrink-0" />
          <span>Save Contact</span>
        </button>

        {/* Call & WhatsApp Tiles */}
        {telHref && (
          <a
            href={telHref}
            className={`${
              waHref ? 'col-span-1' : 'col-span-2'
            } min-h-[88px] rounded-[24px] bg-[#14443F] p-4 flex flex-col items-start justify-between gap-2 hover:opacity-90 transition-opacity`}
          >
            <Phone className="w-6 h-6 text-[#FF7A59]" />
            <span className="text-[13px] font-semibold text-[#E9F5F2]">Call</span>
          </a>
        )}
        {waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className={`${
              telHref ? 'col-span-1' : 'col-span-2'
            } min-h-[88px] rounded-[24px] bg-[#14443F] p-4 flex flex-col items-start justify-between gap-2 hover:opacity-90 transition-opacity`}
          >
            <WhatsAppIcon className="w-6 h-6 text-[#FF7A59]" />
            <span className="text-[13px] font-semibold text-[#E9F5F2]">WhatsApp</span>
          </a>
        )}

        {/* Ventures Bento Tiles (odd last tile spans full width) */}
        {businesses.map((biz, idx) => {
          const isOddLast = businesses.length % 2 === 1 && idx === businesses.length - 1;
          const bizName = (biz.companyName || biz.name || '').trim();
          const bizRole = (biz.roleTitle || biz.tagline || '').trim();
          const bizDesc = (biz.description || '').trim();
          const bizLogo = resolveMediaUrl(biz.logoUrl);
          const bizUrl = normalizeExternalUrl(biz.websiteUrl);
          const TileTag: any = bizUrl ? 'a' : 'div';
          const tileProps = bizUrl
            ? { href: bizUrl, target: '_blank', rel: 'noreferrer' }
            : {};

          return (
            <TileTag
              key={biz.id || idx}
              {...tileProps}
              className={`${
                isOddLast ? 'col-span-2' : 'col-span-1'
              } min-h-[124px] rounded-[24px] bg-[#103836] p-4 flex flex-col justify-between gap-3`}
            >
              <div className="flex items-start justify-between gap-2">
                {bizLogo ? (
                  <img
                    src={bizLogo}
                    alt={bizName}
                    className="w-9 h-9 rounded-[12px] object-cover bg-[#184A45]"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-[12px] bg-[#14443F] text-[#FF7A59] flex items-center justify-center text-xs font-bold">
                    {getInitials(bizName)}
                  </div>
                )}
                {bizUrl && <ArrowUpRight className="w-4 h-4 text-[#FF7A59] shrink-0" />}
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-[14px] font-semibold text-[#E9F5F2] truncate">{bizName}</span>
                {bizRole && (
                  <span className="text-[12px] font-medium text-[#8FB3AC] truncate">
                    {bizRole}
                  </span>
                )}
                {bizDesc && (
                  <span className="text-[12px] text-[#8FB3AC] leading-snug line-clamp-2 pt-0.5">
                    {bizDesc}
                  </span>
                )}
              </div>
            </TileTag>
          );
        })}

        {/* Direct Contact Full-Width Tile */}
        {contactRows.length > 0 && (
          <section className="col-span-2 rounded-[24px] bg-[#103836] divide-y divide-[#1A4E49] overflow-hidden">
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
                  className="min-h-[58px] px-5 py-3 flex items-center justify-between gap-4"
                >
                  <span className="text-[12px] font-medium text-[#8FB3AC] shrink-0">
                    {row.label}
                  </span>
                  <span className="text-[14px] font-semibold text-[#E9F5F2] min-w-0 text-right">
                    {row.value}
                  </span>
                </RowTag>
              );
            })}
          </section>
        )}

        {/* Education Tile */}
        {showEducation && education && (
          <section className="col-span-2 rounded-[24px] bg-[#103836] px-5 py-4 flex items-center gap-3.5">
            <GraduationCap className="w-5 h-5 text-[#FF7A59] shrink-0" />
            <span className="text-[14px] font-medium text-[#E9F5F2] break-words">
              {education}
            </span>
          </section>
        )}

        {/* UPI Tile */}
        {showUpi && (
          <section className="col-span-2 rounded-[24px] bg-[#103836] p-5 flex items-center justify-between gap-4">
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <span className="text-[12px] font-medium text-[#8FB3AC]">UPI Payment</span>
              <span className="text-[15px] font-semibold text-[#E9F5F2] truncate">
                {upiPayeeName}
              </span>
              <span className="text-[13px] font-medium text-[#FF7A59] font-mono truncate">
                {upiId}
              </span>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="mt-1 inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-[#14443F] text-[11px] font-medium text-[#E9F5F2] cursor-pointer"
              >
                {copiedUpi ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedUpi ? 'Copied' : 'Copy UPI ID'}</span>
              </button>
            </div>
            <div className="w-24 h-24 rounded-[16px] bg-white p-2 shrink-0 flex items-center justify-center">
              {upiQrDataUrl && (
                <img
                  src={upiQrDataUrl}
                  alt={`UPI QR for ${upiPayeeName}`}
                  className="w-full h-full object-contain"
                />
              )}
            </div>
          </section>
        )}

        {/* Social Channels 3-Column Bento Grid */}
        {socialLinks.length > 0 && (
          <section className="col-span-2 grid grid-cols-3 gap-3">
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
                  className="min-h-[76px] rounded-[24px] bg-[#103836] p-3 flex flex-col items-center justify-center gap-1.5 hover:bg-[#14443F] transition-colors"
                >
                  <span className="text-[#FF7A59]">
                    {getSocialPlatformIcon(s.platform, 'w-4 h-4', 16)}
                  </span>
                  <span className="text-[12px] font-medium text-[#E9F5F2] truncate max-w-full">
                    {cfg?.name || s.platform}
                  </span>
                </a>
              );
            })}
          </section>
        )}

        <ProfileExtras />
        <footer className="col-span-2 pt-3 text-center">
          <p className="text-[12px] text-[#8FB3AC]">Powered by taptch.</p>
        </footer>
      </main>
    </div>
  );
}
