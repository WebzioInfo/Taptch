import type { ProfileRenderData } from '../../templates/ProfileRenderer';
import type {
  AdminTemplateDetail,
  PreviewProfileData,
  TemplatePreviewContextResponse,
} from './templateTypes';

function extractWhatsappNumber(raw?: string | null, fallbackPhone?: string | null): string {
  if (raw) {
    const digits = raw.replace(/[^0-9+]/g, '');
    if (digits) return digits.startsWith('+') ? digits : `+${digits}`;
  }
  return fallbackPhone || '+91 90000 00000';
}

function mapSocialLinks(
  links?: Array<{ label?: string; platform?: string; url?: string }>,
): Array<{ platform: string; url: string }> {
  if (!Array.isArray(links) || links.length === 0) {
    return [
      { platform: 'linkedin', url: 'https://linkedin.com/in/alexmorgan' },
      { platform: 'instagram', url: 'https://instagram.com/alexmorgan' },
      { platform: 'twitter', url: 'https://x.com/alexmorgan' },
    ];
  }
  return links
    .filter((l) => l && l.url?.trim())
    .map((l) => ({
      platform: (l.platform || l.label || 'website').trim().toLowerCase(),
      url: l.url!.trim(),
    }));
}

type PreviewVentureItem = {
  companyName?: string;
  roleTitle?: string;
  description?: string;
  address?: string;
};

type PreviewProductItem = {
  title?: string;
  price?: string;
  description?: string;
};

type PreviewSampleInput = PreviewProfileData & {
  whatsappUrl?: string | null;
  ventures?: PreviewVentureItem[];
  products?: PreviewProductItem[];
};

export function buildAdminTemplatePreviewRenderData(
  template: AdminTemplateDetail,
  previewCtx: TemplatePreviewContextResponse | undefined,
  selectedProfileType: 'personal' | 'business',
): ProfileRenderData {
  const isBusiness = selectedProfileType === 'business';
  const rawSample: PreviewSampleInput | undefined = (
    isBusiness ? previewCtx?.business : previewCtx?.personal
  ) as PreviewSampleInput | undefined;

  const displayName = rawSample?.displayName?.trim() || 'Alex Morgan';
  const headline = rawSample?.headline?.trim() || (isBusiness ? 'Founder & Managing Director' : 'Creative Director');
  const phone = rawSample?.phone?.trim() || '+91 90000 00000';
  const email = rawSample?.email?.trim() || 'alex.morgan@example.com';
  const website = rawSample?.website?.trim() || 'https://example.com';
  const location = rawSample?.location?.trim() || 'Bengaluru, India';
  const bio =
    rawSample?.bio?.trim() ||
    'Design-led digital identity and connected commerce experiences crafted for modern teams.';

  const ventures: PreviewVentureItem[] =
    Array.isArray(rawSample?.ventures) && rawSample.ventures.length > 0
      ? rawSample.ventures
      : [
          {
            companyName: 'Studio Division',
            roleTitle: 'Primary Branch',
            description: 'Flagship studio & client operations.',
            address: location,
          },
          {
            companyName: 'Digital Lab',
            roleTitle: 'Advisory',
            description: 'Product strategy & connected hardware.',
            address: location,
          },
        ];

  const products: PreviewProductItem[] =
    Array.isArray(rawSample?.products) && rawSample.products.length > 0
      ? rawSample.products
      : [
          {
            title: 'Signature Consultation',
            price: '₹2,500',
            description: 'One-on-one brand & identity session.',
          },
          {
            title: 'Enterprise NFC Suite',
            price: '₹12,000',
            description: 'Team cards with centralized directory.',
          },
        ];

  const themeConfig: Record<string, string> | undefined = template.defaultColors
    ? Object.fromEntries(
        Object.entries(template.defaultColors).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim() !== '',
        ),
      )
    : undefined;

  return {
    id: `admin-preview-${template.id}`,
    slug: template.slug || template.id,
    displayName,
    headline,
    designation: headline,
    bio,
    avatarUrl: rawSample?.avatarUrl || null,
    profileType: selectedProfileType,
    templateId: template.slug || template.id,
    phone,
    whatsapp: extractWhatsappNumber(rawSample?.whatsappUrl || rawSample?.whatsapp, phone),
    email,
    website,
    location,
    address: location,
    socialLinks: mapSocialLinks(rawSample?.socialLinks),
    businesses: ventures.map((v, idx) => ({
      id: `preview-biz-${idx}`,
      companyName: v.companyName || 'Studio Division',
      name: v.companyName || 'Studio Division',
      roleTitle: v.roleTitle || 'Primary Branch',
      description: v.description || null,
      address: v.address || location,
      status: 'active',
    })),
    catalogue: products.map((p, idx) => ({
      id: `preview-cat-${idx}`,
      title: p.title || 'Featured Service',
      itemType: 'service',
      price: p.price || null,
      description: p.description || null,
    })),
    company: isBusiness
      ? {
          name: ventures[0]?.companyName || displayName,
          tagline: headline,
          industry: 'Technology & Design',
          mainPhone: phone,
          generalEmail: email,
          website,
          address: location,
          about: bio,
          socialLinks: mapSocialLinks(rawSample?.socialLinks),
        }
      : null,
    customFields: {
      location,
      showVentures: true,
      skipIntro: true,
    },
    themeConfig: themeConfig && Object.keys(themeConfig).length > 0 ? themeConfig : undefined,
    customTemplate: template.compiledPackage
      ? {
          id: template.id,
          slug: template.slug,
          name: template.name,
          version: template.publishedVersion || template.currentVersion,
          compiledPackage: template.compiledPackage,
        }
      : null,
    isDemo: true,
    isEmbedded: true,
    previewPlanId: 'max',
  };
}
