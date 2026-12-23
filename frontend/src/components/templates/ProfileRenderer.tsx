import { getSocialPlatformIcon } from '@/lib/social-icons';
import { resolveProfileUpi } from './layouts/template-helpers';
import { ProfileExtrasContext } from './ProfileExtras';
import './profile-layout.css';
import { SignatureProfile } from './SignatureProfile';
import { STANDARD_TEMPLATES, SIGNATURE_TEMPLATES } from '../../modules/templates/constants';
'use client';

import * as React from 'react';

import { IndustrialTemplate } from './layouts/IndustrialTemplate';
import { CorporateBlueTemplate } from './business/CorporateBlueTemplate';
import { TerracottaCraftTemplate } from './business/TerracottaCraftTemplate';
import { ObsidianSplitTemplate } from './business/ObsidianSplitTemplate';
import { CompanyMeridianTemplate } from './business/CompanyMeridianTemplate';
import { CompanyIronwoodTemplate } from './business/CompanyIronwoodTemplate';
import { RetailTemplate } from './layouts/RetailTemplate';
import { FoodRestaurantTemplate } from './layouts/FoodRestaurantTemplate';
import { CorporateBusinessTemplate } from './layouts/CorporateBusinessTemplate';
import { ModernBusinessTemplate } from './layouts/ModernBusinessTemplate';
import { ProfessionalServicesTemplate } from './layouts/ProfessionalServicesTemplate';
import { CreativeAgencyTemplate } from './layouts/CreativeAgencyTemplate';
import { NfcPreviewStudio } from './layouts/NfcPreviewStudio';
import { CinematicProfileTemplate } from './layouts/CinematicProfileTemplate';
import { DarkPremiumTemplate } from './layouts/DarkPremiumTemplate';
import { IndigoBannerTemplate } from './layouts/IndigoBannerTemplate';
import { TerracottaHeroTemplate } from './layouts/TerracottaHeroTemplate';
import { TealBentoTemplate } from './layouts/TealBentoTemplate';
import { CustomHtmlTemplateRenderer } from './CustomHtmlTemplateRenderer';
import type { CompiledTemplatePackage } from '@/lib/custom-template-renderer';
import { getTemplateDefaultThemeConfig } from '../../modules/templates/constants';

const LEGACY_PERSONAL_TEMPLATE_IDS = new Set([
  '',
  'cinematic-noir',
  'obsidian-luxury',
  'obsidian',
  'premium-brand',
  'clean-corporate',
  'soft-modern',
  'bold-editorial',
  'ivory-minimal',
  'ivory-minimalist',
  'aurora-creator',
  'apex-capital',
]);

const KNOWN_BUSINESS_TEMPLATE_IDS = new Set([
  'preview-studio',
  'nfc-preview-studio',
  'industrial-manufacturing',
  'retail-shopping',
  'food-restaurant',
  'corporate-business',
  'modern-business',
  'professional-services',
  'creative-agency',
  'corporate-blue',
  'terracotta-craft',
  'obsidian-split',
  'company-meridian',
  'company-ironwood',
]);

export function canonicalTemplateId(rawId?: string | null, profileType?: string | null): string {
  const isBusiness = (profileType || '').toLowerCase().trim() === 'business';
  if (isBusiness) {
    const norm = (rawId || '').toLowerCase().trim();
    if (norm === 'zenith-corporate') return 'corporate-business';
    if (norm === 'catalyst-business') return 'modern-business';
    return norm;
  }
  const norm = (rawId || 'cinematic-noir').toLowerCase().trim();
  if (LEGACY_PERSONAL_TEMPLATE_IDS.has(norm)) return 'cinematic-noir';
  if (norm === 'zenith-corporate') return 'corporate-business';
  if (norm === 'catalyst-business') return 'modern-business';
  if (KNOWN_BUSINESS_TEMPLATE_IDS.has(norm)) return norm;
  return norm;
}

export interface BusinessItem {
  id: string;
  companyName: string;
  name?: string | null;
  tagline?: string | null;
  roleTitle?: string | null;
  industry?: string | null;
  description?: string | null;
  websiteUrl?: string | null;
  logoUrl?: string | null;
  brochureUrl?: string | null;
  address?: string | null;
  status?: string | null;
}

export interface CatalogueItem {
  id: string;
  title: string;
  itemType: 'product' | 'service' | string;
  type?: string;
  description?: string | null;
  price?: string | null;
  currency?: string | null;
  imageUrl?: string | null;
  actionUrl?: string | null;
  actionLabel?: string | null;
}

export interface PublicCompanyData {
  name: string;
  tagline?: string | null;
  industry?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  brandColor?: string | null;
  foundedYear?: number | null;
  mainPhone?: string | null;
  generalEmail?: string | null;
  website?: string | null;
  address?: string | null;
  about?: string | null;
  secondaryPhone?: string | null;
  whatsapp?: string | null;
  additionalEmails?: string[];
  businessHours?: Array<{ day: string; closed: boolean; open?: string; close?: string }>;
  gstNumber?: string | null;
  socialLinks?: Array<{ platform: string; url: string }>;
  branches?: Array<{
    name: string;
    address?: string | null;
    city?: string | null;
    phone?: string | null;
    mapsUrl?: string | null;
  }>;
  contacts?: Array<{
    id?: string;
    type?: 'department' | 'general';
    label: string;
    phone: string;
    email?: string | null;
    isWhatsapp?: boolean;
    isPublic?: boolean;
  }>;
  people?: Array<{
    id?: string;
    position: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    photoUrl?: string | null;
    isPublic?: boolean;
  }>;
}

export interface ProfileRenderData {
  id: string;
  slug: string;
  publicProfilePath?: string;
  displayName: string;
  headline?: string | null;
  designation?: string | null;
  department?: string | null;
  phoneExtension?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  employeeAvatarUrl?: string | null;
  coverUrl?: string | null;
  profileType?: string | null;
  businessProfileType?: 'business_person' | 'company' | string | null;
  templateId?: string | null;
  publishedJson?: Record<string, unknown> | null;
  businesses?: BusinessItem[];
  catalogue?: CatalogueItem[];
  company?: PublicCompanyData | null;
  visibility?: Record<string, boolean> | null;
  upiId?: string;
  upiPayeeName?: string;
  upiQrDataUrl?: string;
  showUpi?: boolean;
  // Extended fields for marketing & previews
  category?: string;
  categoryLabel?: string;
  industry?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  address?: string;
  location?: string;
  workingHours?: string;
  highlights?: string[];
  socialLinks?: Array<{ platform: string; url: string }>;
  gallery?: Array<{ url: string; caption?: string }>;
  brochures?: Array<{ title: string; fileUrl: string; fileSize?: string }>;
  isDemo?: boolean;
  isEmbedded?: boolean;
  previewPlanId?: string;
  renderSource?: 'builder' | 'draft' | 'public_url' | 'nfc_redirect';
  fetchStatus?: string;
  customFields?: Record<string, unknown> | null;
  themeConfig?: Record<string, unknown> | null;
  customTemplate?: {
    id: string;
    slug?: string;
    name?: string;
    version?: number;
    compiledPackage: CompiledTemplatePackage;
  } | null;
}

export function ProfileRenderer({ profile }: { profile: ProfileRenderData }) {
  const [copiedUrl, setCopiedUrl] = React.useState(false);

  const [manualCopy, setManualCopy] = React.useState('');
  const businesses = profile.businesses || [];
  const primaryBusiness = businesses[0];

  const shareUrl = (typeof window === 'undefined' ? 'https://www.taptch.com' : window.location.origin) + (profile.isEmbedded || profile.isDemo ? '/templates/' + encodeURIComponent(profile.templateId || '') : (profile.publicProfilePath || '/' + encodeURIComponent(profile.slug)));
  const handleDownloadVCard = () => {
    if (profile.slug && !profile.isEmbedded && !profile.isDemo) {
      const base = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
      const endpoint = `/api/v1/public/${profile.businessProfileType === 'company' ? 'company-profile' : 'visiting-card'}/${encodeURIComponent(profile.slug)}/vcard`;
      const url = base
        ? base.endsWith('/api')
          ? `${base.slice(0, -4)}${endpoint}`
          : `${base}${endpoint}`
        : endpoint;
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${profile.slug}.vcf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const clean = (s: string) => s.replace(/[\r\n]+/g, ' ').replace(/([\\,;])/g, '\\$1');
    const vCardLines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N:;${clean(profile.displayName)};;;`,
      `FN:${clean(profile.displayName)}`,
      profile.headline ? `TITLE:${clean(profile.headline)}` : '',
      primaryBusiness?.companyName ? `ORG:${clean(primaryBusiness.companyName)}` : '',
      primaryBusiness?.roleTitle ? `ROLE:${clean(primaryBusiness.roleTitle)}` : '',
      profile.phone ? `TEL;TYPE=CELL:${clean(profile.phone)}` : '',
      profile.email ? `EMAIL:${clean(profile.email)}` : '',
      profile.website || primaryBusiness?.websiteUrl ? `URL:${clean(profile.website || primaryBusiness?.websiteUrl || '')}` : '',
      profile.bio ? `NOTE:${clean(profile.bio)}` : '',
      'END:VCARD',
    ]
      .filter(Boolean)
      .join('\r\n') + '\r\n';

    const blob = new Blob([vCardLines], { type: 'text/vcard;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${profile.slug}.vcf`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
      return true;
    } catch {
      setManualCopy(shareUrl);
      return false;
    }
  };

  // Dispatch to the specialized layout with canonical ID resolution
  const rawTemplateNorm = (profile.templateId || '').toLowerCase().trim();
  const templateId = canonicalTemplateId(profile.templateId, profile.profileType);
  const signature = SIGNATURE_TEMPLATES.find(t => t.id === templateId);
  const customPackage = profile.customTemplate?.compiledPackage;
  const upi = resolveProfileUpi(profile);
  const isKnownTemplate = Boolean(signature || customPackage) ||
    templateId === 'cinematic-noir' ||
    templateId === 'dark-premium' ||
    templateId === 'indigo-banner' ||
    templateId === 'terracotta-hero' ||
    templateId === 'teal-bento' ||
    KNOWN_BUSINESS_TEMPLATE_IDS.has(templateId);
  if (!rawTemplateNorm || !isKnownTemplate) {
    console.warn('[ProfileRenderer] Unknown or missing templateId:', {
      rawTemplateId: profile.templateId,
      resolvedTemplateId: templateId,
      profileType: profile.profileType,
      slug: profile.slug,
    });
  }
  const resolvedTemplateId = isKnownTemplate ? templateId : 'unknown';
  const defaultPalette = getTemplateDefaultThemeConfig(
    isKnownTemplate ? resolvedTemplateId : 'cinematic-noir',
  );

  React.useEffect(() => {
    if (!profile.templateId || !isKnownTemplate) {
      console.warn(
        `[ProfileRenderer] Missing or unknown templateId "${rawTemplateNorm || 'empty'}"; falling back to "${resolvedTemplateId}".`,
      );
    }
    if (import.meta.env.DEV) {
      console.debug('[ProfileRenderer] Template Resolution Diagnostic', {
        profileId: profile.id,
        username: profile.slug,
        apiTemplateId: profile.templateId ?? null,
        resolvedTemplateId,
        resolvedComponent:
          resolvedTemplateId === 'cinematic-noir' ? 'CinematicProfileTemplate' : resolvedTemplateId,
        renderSource: profile.renderSource || (profile.isEmbedded ? 'builder' : 'public_url'),
        fetchStatus: profile.fetchStatus || 'loaded',
      });
    }
  }, [
    profile.id,
    profile.slug,
    profile.templateId,
    rawTemplateNorm,
    isKnownTemplate,
    resolvedTemplateId,
    profile.renderSource,
    profile.isEmbedded,
    profile.fetchStatus,
  ]);

  const companyLinks = profile.visibility?.showCompanySocials === false ? [] : profile.company?.socialLinks || [];
  const topSocials = [...new Map([...(profile.socialLinks || []), ...companyLinks]
    .filter(item => /^https?:\/\//i.test(item.url))
    .map(item => [item.url, item])).values()];
  const layoutProps = {
    profile: {
      ...profile,
      templateId: resolvedTemplateId,
      businesses: profile.customFields?.showVentures === false || profile.visibility?.showVentures === false ? [] : profile.businesses,
      catalogue: profile.visibility?.showCatalogue === false ? [] : profile.catalogue,
    },
    onDownloadVCard: handleDownloadVCard,
    copiedUrl,
    onCopyLink: handleCopyLink,
    previewPlanId: profile.previewPlanId,
  };

  const legacyDesign = !signature && !profile.customTemplate && STANDARD_TEMPLATES.find(t => t.id === resolvedTemplateId);
  const renderLayout = () => {
    if (signature) return <SignatureProfile {...layoutProps} design={signature} />;
    if (customPackage) {
      return (
        <CustomHtmlTemplateRenderer
          key={`custom-${profile.customTemplate?.id}-${profile.customTemplate?.version || 1}`}
          compiledPackage={customPackage}
          profile={{
            ...profile,
            catalogueItems: profile.catalogue,
            upiQrDataUrl: upi.upiQrDataUrl,
            customFields: { ...profile.customFields, upiId: upi.upiId, upiPayeeName: upi.upiPayeeName },
          }}
        />
      );
    }

    switch (resolvedTemplateId) {
      case 'preview-studio':
      case 'nfc-preview-studio':
        return <NfcPreviewStudio key="nfc-preview-studio" {...layoutProps} />;
      case 'industrial-manufacturing':
        return <IndustrialTemplate key="industrial-manufacturing" {...layoutProps} />;
      case 'retail-shopping':
        return <RetailTemplate key="retail-shopping" {...layoutProps} />;
      case 'food-restaurant':
        return <FoodRestaurantTemplate key="food-restaurant" {...layoutProps} />;
      case 'corporate-business':
        return <CorporateBusinessTemplate key="corporate-business" {...layoutProps} />;
      case 'modern-business':
        return <ModernBusinessTemplate key="modern-business" {...layoutProps} />;
      case 'professional-services':
        return <ProfessionalServicesTemplate key="professional-services" {...layoutProps} />;
      case 'creative-agency':
        return <CreativeAgencyTemplate key="creative-agency" {...layoutProps} />;
      case 'dark-premium':
        return <DarkPremiumTemplate key="dark-premium" {...layoutProps} />;
      case 'corporate-blue':
        return <CorporateBlueTemplate key="corporate-blue" profile={profile} />;
      case 'terracotta-craft':
        return <TerracottaCraftTemplate key="terracotta-craft" profile={profile} />;
      case 'obsidian-split':
        return <ObsidianSplitTemplate key="obsidian-split" profile={profile} />;
      case 'company-meridian':
        return <CompanyMeridianTemplate key="company-meridian" profile={profile} />;
      case 'company-ironwood':
        return <CompanyIronwoodTemplate key="company-ironwood" profile={profile} />;
      case 'indigo-banner':
        return <IndigoBannerTemplate key="indigo-banner" {...layoutProps} />;
      case 'terracotta-hero':
        return <TerracottaHeroTemplate key="terracotta-hero" {...layoutProps} />;
      case 'teal-bento':
        return <TealBentoTemplate key="teal-bento" {...layoutProps} />;
      case 'cinematic-noir':
        return <CinematicProfileTemplate key="cinematic-noir" {...layoutProps} />;
      case 'unknown':
      default:
        return (
          <div
            key="unknown-template"
            data-testid="unknown-template-error"
            className="min-h-screen flex items-center justify-center bg-neutral-950 text-neutral-100 p-6"
          >
            <div className="max-w-md w-full rounded-2xl border border-neutral-800 bg-neutral-900/80 p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-amber-400">
                {import.meta.env.DEV
                  ? `Unknown profile template: "${profile.templateId || '(empty)'}"`
                  : 'Profile template unavailable'}
              </p>
              <p className="text-xs text-neutral-400">
                {import.meta.env.DEV
                  ? `Profile "${profile.slug || profile.displayName}" (${profile.profileType || 'unknown'}) references an unregistered template.`
                  : 'This profile uses a template that is no longer active. Please open the builder to select an active template.'}
              </p>
            </div>
          </div>
        );
    }
  };

  const themeStyles = React.useMemo(() => {
    const userCfg = (profile.themeConfig || {}) as Record<string, string>;
    const cfg = { ...defaultPalette, ...userCfg };
    const primary = cfg.primary || defaultPalette.primary || '#D4AF37';
    const secondary = cfg.secondary || defaultPalette.secondary || primary;
    const accent = cfg.accent || defaultPalette.accent || primary;
    const background = cfg.background || defaultPalette.background || '#0A0A0C';
    const cardBg = cfg.cardBackground || cfg.surface || defaultPalette.cardBackground || '#121216';
    const text = cfg.text || defaultPalette.text || '#EDEDED';
    const heading = cfg.heading || defaultPalette.heading || text;
    const btnBg = cfg.buttonBackground || defaultPalette.buttonBackground || primary;
    const btnText = cfg.buttonText || defaultPalette.buttonText || '#0A0A0C';
    const border = cfg.border || defaultPalette.border || 'rgba(255, 255, 255, 0.12)';

    return {
      '--bg-page': background,
      '--bg-card': cardBg,
      '--bg-surface': cardBg,
      '--color-accent': accent,
      '--color-accent-hover': secondary,
      '--color-primary': primary,
      '--color-secondary': secondary,
      '--color-text-main': text,
      '--color-text-muted': `${text}99`,
      '--color-text-heading': heading,
      '--color-border': border,
      '--color-btn-bg': btnBg,
      '--color-btn-text': btnText,
      // User-specific CSS variable overrides for scoped CSS files
      '--user-bg-page': background,
      '--user-bg-card': cardBg,
      '--user-bg-surface': cardBg,
      '--user-color-primary': primary,
      '--user-color-accent': accent,
      '--user-color-text-main': text,
      '--user-color-border': border,
      backgroundColor: background,
      color: text,
    } as React.CSSProperties;
  }, [profile.themeConfig, resolvedTemplateId, defaultPalette]);

  return (
    <div key={resolvedTemplateId} data-custom-palette={profile.themeConfig?.paletteMode === 'custom' || undefined} data-profile-layout={resolvedTemplateId} className="w-full relative min-h-full transition-colors duration-150" style={themeStyles}>
      {manualCopy && <div className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md gap-2 rounded-xl bg-white p-3 text-slate-900 shadow-xl">
        <label className="min-w-0 flex-1 text-sm">Copy this profile link
          <input ref={input => input?.select()} readOnly value={manualCopy} className="block w-full p-1" />
        </label>
        <button type="button" onClick={() => setManualCopy('')}>Done</button>
      </div>}
      {!!topSocials.length && <nav className="profile-social-bar" aria-label="Social profiles">
        {topSocials.map(item => <a key={item.url} href={item.url} aria-label={item.platform} title={item.platform} target="_blank" rel="noopener noreferrer">
          {getSocialPlatformIcon(item.platform, 'h-5 w-5', 20)}
        </a>)}
      </nav>}
      <ProfileExtrasContext.Provider value={legacyDesign ? (
        <SignatureProfile {...layoutProps} design={legacyDesign} toolsOnly />
      ) : null}>
        {renderLayout()}
      </ProfileExtrasContext.Provider>

      {isKnownTemplate && !signature && !legacyDesign && <SignatureProfile {...layoutProps} toolsOnly />}

    </div>
  );
}
