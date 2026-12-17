export interface ThemeColorsConfig {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  cardBackground: string;
  text: string;
  heading: string;
  buttonBackground: string;
  buttonText: string;
  border: string;
  [key: string]: string;
}

export const CINEMATIC_DEFAULT_PALETTE: ThemeColorsConfig = {
  primary: '#0866F8',
  secondary: '#1A73F8',
  accent: '#0866F8',
  background: '#0A0A0B',
  cardBackground: '#111113',
  text: '#EDEBE6',
  heading: '#EDEBE6',
  buttonBackground: '#0866F8',
  buttonText: '#FFFFFF',
  border: 'rgba(237, 235, 230, 0.1)',
};

export const DARK_PREMIUM_DEFAULT_PALETTE: ThemeColorsConfig = {
  primary: '#C5A880',
  secondary: '#D8BD96',
  accent: '#C5A880',
  background: '#08090A',
  cardBackground: '#121316',
  surface: '#1A1C20',
  text: '#F4F4F6',
  heading: '#F4F4F6',
  buttonBackground: '#C5A880',
  buttonText: '#0C0D0E',
  border: '#22252A',
};

export const INDIGO_BANNER_DEFAULT_PALETTE: ThemeColorsConfig = {
  primary: '#4338CA',
  secondary: '#4F46E5',
  accent: '#4338CA',
  background: '#E8E9F5',
  cardBackground: '#FFFFFF',
  surface: '#F1F1FA',
  text: '#14142B',
  heading: '#14142B',
  buttonBackground: '#4338CA',
  buttonText: '#FFFFFF',
  border: '#E0E1F0',
};

export const TERRACOTTA_HERO_DEFAULT_PALETTE: ThemeColorsConfig = {
  primary: '#B4472B',
  secondary: '#9E3C22',
  accent: '#B4472B',
  background: '#E9DCCB',
  cardBackground: '#FFF8F0',
  surface: '#F6EADB',
  text: '#2B1B14',
  heading: '#2B1B14',
  buttonBackground: '#B4472B',
  buttonText: '#FFFFFF',
  border: '#E6D6C3',
};

export const TEAL_BENTO_DEFAULT_PALETTE: ThemeColorsConfig = {
  primary: '#FF7A59',
  secondary: '#FF8F72',
  accent: '#FF7A59',
  background: '#031A19',
  cardBackground: '#0A2927',
  surface: '#103836',
  text: '#E9F5F2',
  heading: '#E9F5F2',
  buttonBackground: '#FF7A59',
  buttonText: '#031A19',
  border: '#1A4E49',
};

export const DEFAULT_THEME_PALETTES: Record<string, ThemeColorsConfig> = {
  'cinematic-noir': CINEMATIC_DEFAULT_PALETTE,
  'dark-premium': DARK_PREMIUM_DEFAULT_PALETTE,
  'indigo-banner': INDIGO_BANNER_DEFAULT_PALETTE,
  'terracotta-hero': TERRACOTTA_HERO_DEFAULT_PALETTE,
  'teal-bento': TEAL_BENTO_DEFAULT_PALETTE,
};

export const PLAN_TIER_RANK: Record<'nano' | 'micro' | 'mini' | 'max', number> = {
  nano: 1,
  micro: 2,
  mini: 3,
  max: 4,
};

export function canAccessTemplate(
  requiredTier: 'nano' | 'micro' | 'mini' | 'max',
  userTier: 'nano' | 'micro' | 'mini' | 'max',
): boolean {
  return PLAN_TIER_RANK[userTier] >= PLAN_TIER_RANK[requiredTier];
}

export interface StandardTemplateDefinition {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: 'luxury' | 'minimal' | 'corporate' | 'creative' | 'business' | 'company';
  templateType: 'PERSONAL' | 'BUSINESS' | 'COMPANY';
  supportedProfileTypes: ('personal' | 'business' | 'company')[];
  thumbnailUrl: string;
  premiumTier: 'nano' | 'micro' | 'mini' | 'max';
  requiredPlanId?: 'nano' | 'micro' | 'mini' | 'max';
  features: string[];
  defaultColors: {
    primary: string;
    background: string;
    surface: string;
    text: string;
  };
}

/**
 * Phase 1 Profile Template Registry:
 * Supports the new two-template architecture.
 * Slot 1: Cinematic Digital Profile ('cinematic-noir') — active (Personal Profile template).
 * Slot 2: Reserved for Phase 2 implementation.
 */
export const SIGNATURE_TEMPLATES: StandardTemplateDefinition[] = [
  { id: 'personal-lumen', slug: 'personal-lumen', name: 'Lumen', category: 'creative',
    description: 'Portrait-led portfolio with a coral contact bar.', templateType: 'PERSONAL', supportedProfileTypes: ['personal'],
    thumbnailUrl: '', premiumTier: 'nano', requiredPlanId: 'nano',
    defaultColors: {"primary":"#ba422b","background":"#fff4e8","surface":"#ffffff","text":"#301d1a"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing"] },
  { id: 'personal-orbit', slug: 'personal-orbit', name: 'Orbit', category: 'minimal',
    description: 'Midnight digital identity with a round portrait and aqua details.', templateType: 'PERSONAL', supportedProfileTypes: ['personal'],
    thumbnailUrl: '', premiumTier: 'nano', requiredPlanId: 'nano',
    defaultColors: {"primary":"#69e0ce","background":"#101c29","surface":"#192d3d","text":"#f1fafe"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing"] },
  { id: 'company-atlas', slug: 'company-atlas', name: 'Atlas', category: 'company',
    description: 'A cobalt company directory with services and branch locations.', templateType: 'COMPANY', supportedProfileTypes: ['company'],
    thumbnailUrl: '', premiumTier: 'nano', requiredPlanId: 'nano',
    defaultColors: {"primary":"#174acb","background":"#eef3ff","surface":"#ffffff","text":"#142541"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing","Company details","Team directory"] },
  { id: 'company-grove', slug: 'company-grove', name: 'Grove', category: 'company',
    description: 'An editorial storefront with a warm olive palette and product gallery.', templateType: 'COMPANY', supportedProfileTypes: ['company'],
    thumbnailUrl: '', premiumTier: 'nano', requiredPlanId: 'nano',
    defaultColors: {"primary":"#4d6026","background":"#f6f3e7","surface":"#fffdf4","text":"#243218"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing","Company details","Team directory"] },
  { id: 'staff-slate', slug: 'staff-slate', name: 'Slate', category: 'corporate',
    description: 'Professional staff identity with a branded header and direct contacts.', templateType: 'BUSINESS', supportedProfileTypes: ['business'],
    thumbnailUrl: '', premiumTier: 'nano', requiredPlanId: 'nano',
    defaultColors: {"primary":"#285484","background":"#eff3f7","surface":"#ffffff","text":"#132a41"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing","Company details"] },
  { id: 'staff-pulse', slug: 'staff-pulse', name: 'Pulse', category: 'minimal',
    description: 'Compact employee badge with bold citrus accents.', templateType: 'BUSINESS', supportedProfileTypes: ['business'],
    thumbnailUrl: '', premiumTier: 'nano', requiredPlanId: 'nano',
    defaultColors: {"primary":"#e8ff61","background":"#202122","surface":"#2c2e30","text":"#f8f9f0"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing","Company details"] },
];

export const STANDARD_TEMPLATES: StandardTemplateDefinition[] = [
  {
    id: 'cinematic-noir',
    slug: 'cinematic-noir',
    name: 'Cinematic Digital Profile',
    description:
      'Dark editorial portrait profile with animated curtain intro, film grain vignette, numbered ventures roster, and instant UPI/vCard terminal.',
    category: 'luxury',
    templateType: 'PERSONAL',
    supportedProfileTypes: ['personal'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
    premiumTier: 'nano',
    requiredPlanId: 'nano',
    features: [
      'Cinematic Curtain Intro',
      'Full-Screen Portrait Hero',
      'Editorial Ventures & Education',
      'UPI QR Modal & vCard Sync',
    ],
    defaultColors: {
      primary: '#0866F8',
      background: '#0A0A0B',
      surface: '#111113',
      text: '#EDEBE6',
    },
  },
  {
    id: 'dark-premium',
    slug: 'dark-premium',
    name: 'Dark Premium',
    description:
      'Near-black architectural layout with restrained champagne gold accent, bold Plus Jakarta Sans typography, and high-contrast contact rows.',
    category: 'luxury',
    templateType: 'PERSONAL',
    supportedProfileTypes: ['personal'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
    premiumTier: 'nano',
    requiredPlanId: 'nano',
    features: [
      'Champagne Gold Accent',
      'Plus Jakarta Sans Typography',
      'Ventures & Catalogue Support',
      'Direct Coordinates & vCard',
    ],
    defaultColors: {
      primary: '#C5A880',
      background: '#08090A',
      surface: '#121316',
      text: '#F4F4F6',
    },
  },
  {
    id: 'corporate-blue',
    slug: 'corporate-blue',
    name: 'Corporate Blue',
    description: 'Confident · Cover band & sticky bar',
    category: 'corporate',
    templateType: 'BUSINESS',
    supportedProfileTypes: ['business'],
    thumbnailUrl: '',
    premiumTier: 'nano',
    requiredPlanId: 'nano',
    features: ['Cover Band & Sticky Bar', 'Outfit + Source Sans 3', 'Portfolio & Ventures', 'Direct Coordinates & UPI QR'],
    defaultColors: { primary: '#1D4ED8', background: '#EFF6FF', surface: '#FFFFFF', text: '#0F172A' },
  },
  {
    id: 'terracotta-craft',
    slug: 'terracotta-craft',
    name: 'Terracotta Craft',
    description: 'Warm · D2C & local brand',
    category: 'creative',
    templateType: 'BUSINESS',
    supportedProfileTypes: ['business'],
    thumbnailUrl: '',
    premiumTier: 'micro',
    requiredPlanId: 'micro',
    features: ['Warm D2C & Local Brand', 'Fraunces + DM Sans', 'Portfolio & Ventures', 'Direct Coordinates & UPI QR'],
    defaultColors: { primary: '#B84A32', background: '#FAF3EA', surface: '#F2E5D5', text: '#261B16' },
  },
  {
    id: 'obsidian-split',
    slug: 'obsidian-split',
    name: 'Obsidian Split',
    description: 'Bold · Asymmetric & lime accent',
    category: 'minimal',
    templateType: 'BUSINESS',
    supportedProfileTypes: ['business'],
    thumbnailUrl: '',
    premiumTier: 'micro',
    requiredPlanId: 'micro',
    features: ['Asymmetric & Lime Accent', 'Syne + Work Sans', 'Portfolio & Ventures', 'Direct Coordinates & UPI QR'],
    defaultColors: { primary: '#A3E635', background: '#09090B', surface: '#18181B', text: '#FAFAFA' },
  },
  {
    id: 'company-meridian',
    slug: 'company-meridian',
    name: 'Meridian',
    description: 'Corporate Navy · Boardroom precision in off-white, deep navy, and steel.',
    category: 'company',
    templateType: 'COMPANY',
    supportedProfileTypes: ['company'],
    thumbnailUrl: 'https://res.cloudinary.com/dhydmxcq2/image/upload/v1797322268/taptch/templates/company-meridian-thumb.svg',
    premiumTier: 'nano',
    requiredPlanId: 'nano',
    features: ['Department Directory', 'Key People & Positions', 'Live Asia/Kolkata Hours', 'Company vCard 3.0'],
    defaultColors: { primary: '#202C3F', background: '#F3F4F6', surface: '#FFFFFF', text: '#202C3F' },
  },
  {
    id: 'company-ironwood',
    slug: 'company-ironwood',
    name: 'Ironwood',
    description: 'Heritage Forest · Grounded editorial layout in warm stone, forest green, and sage.',
    category: 'company',
    templateType: 'COMPANY',
    supportedProfileTypes: ['company'],
    thumbnailUrl: 'https://res.cloudinary.com/dhydmxcq2/image/upload/v1797322268/taptch/templates/company-ironwood-thumb.svg',
    premiumTier: 'nano',
    requiredPlanId: 'nano',
    features: ['Fraunces + Plus Jakarta Sans', 'Department Directory', 'Key People & Positions', 'Company vCard 3.0'],
    defaultColors: { primary: '#1F3A2E', background: '#EDECE8', surface: '#FFFFFF', text: '#161616' },
  },
  {
    id: 'indigo-banner',
    slug: 'indigo-banner',
    name: 'Indigo Banner',
    description:
      'Crisp white card topped with a bold indigo banner, overlapping square portrait, swipeable venture cards, and 2x2 contact tiles.',
    category: 'corporate',
    templateType: 'PERSONAL',
    supportedProfileTypes: ['personal'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
    premiumTier: 'nano',
    requiredPlanId: 'nano',
    features: [
      'Indigo Banner Header',
      'Manrope Typography',
      'Swipeable Venture Cards',
      '2x2 Direct Contact Tiles & UPI QR',
    ],
    defaultColors: {
      primary: '#4338CA',
      background: '#E8E9F5',
      surface: '#F1F1FA',
      text: '#14142B',
    },
  },
  {
    id: 'terracotta-hero',
    slug: 'terracotta-hero',
    name: 'Terracotta Hero',
    description:
      'Warm sandstone editorial profile with a 4:5 hero portrait, overlapping cream sheet, vertical venture timeline, and sticky action bar.',
    category: 'luxury',
    templateType: 'PERSONAL',
    supportedProfileTypes: ['personal'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
    premiumTier: 'nano',
    requiredPlanId: 'nano',
    features: [
      '4:5 Portrait Hero',
      'Figtree Typography',
      'Vertical Venture Timeline',
      'Sticky Bottom Action Bar & UPI QR',
    ],
    defaultColors: {
      primary: '#B4472B',
      background: '#E9DCCB',
      surface: '#F6EADB',
      text: '#2B1B14',
    },
  },
  {
    id: 'teal-bento',
    slug: 'teal-bento',
    name: 'Teal Bento',
    description:
      'Deep botanical teal 2-column bento grid with coral accents, modular tiles for ventures and contacts, and crisp Sora typography.',
    category: 'creative',
    templateType: 'PERSONAL',
    supportedProfileTypes: ['personal'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
    premiumTier: 'nano',
    requiredPlanId: 'nano',
    features: [
      '2-Column Bento Grid',
      'Sora Typography',
      'Modular Venture & Contact Tiles',
      'Inline UPI Payment Tile',
    ],
    defaultColors: {
      primary: '#FF7A59',
      background: '#031A19',
      surface: '#103836',
      text: '#E9F5F2',
    },
  },
  ...SIGNATURE_TEMPLATES,
];

export interface TemplatePreviewPlaceholder {
  slug: string;
  displayName: string;
  headline: string;
  location: string;
  bio: string;
  avatarUrl: string;
  phone: string;
  whatsapp: string;
  email: string;
  instagram: string;
  education: string;
  businesses: Array<{
    id: string;
    companyName: string;
    tagline: string;
    roleTitle: string;
    websiteUrl?: string;
    logoUrl?: string;
  }>;
}

export const TEMPLATE_PREVIEW_PLACEHOLDER: TemplatePreviewPlaceholder = {
  slug: 'alex-morgan',
  displayName: 'Alex Morgan',
  headline: 'Entrepreneur',
  location: 'London, UK',
  bio: 'Building digital products and creative technology ventures.',
  avatarUrl: '',
  phone: '+44 7700 900077',
  whatsapp: '+44 7700 900077',
  email: 'alex@example.com',
  instagram: '@alexmorgan',
  education: 'Business Administration',
  businesses: [
    {
      id: 'preview-v1',
      companyName: 'Nova Technologies',
      tagline: 'Founder',
      roleTitle: 'Founder',
    },
    {
      id: 'preview-v2',
      companyName: 'Creative Labs',
      tagline: 'Co-Founder',
      roleTitle: 'Co-Founder',
    },
  ],
};

export function getTemplateDefaultThemeConfig(templateId?: string | null): ThemeColorsConfig {
  const norm = (templateId || 'cinematic-noir').toLowerCase().trim();
  const colors = SIGNATURE_TEMPLATES.find(t => t.id === norm)?.defaultColors;
  if (colors) return {
    primary: colors.primary, accent: colors.primary, secondary: colors.text, heading: colors.text,
    background: colors.background, text: colors.text, cardBackground: colors.surface,
    buttonBackground: colors.primary, buttonText: colors.text.startsWith('#f') ? '#13171b' : '#ffffff',
    border: colors.primary + '33',
  };
  return { ...(DEFAULT_THEME_PALETTES[norm] || CINEMATIC_DEFAULT_PALETTE) };
}
