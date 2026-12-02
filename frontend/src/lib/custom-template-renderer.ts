export interface CompiledTemplatePackage {
  sanitizedHtml: string;
  scopedCss: string;
  rawCss: string;
  detectedBindings: string[];
  warnings: string[];
  compiledAt: string;
}

export interface CustomTemplateProfileInput {
  id?: string;
  slug?: string;
  profileType?: string | null;
  displayName?: string;
  headline?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  website?: string | null;
  address?: string | null;
  location?: string | null;
  upiQrDataUrl?: string | null;
  customFields?: {
    education?: string | null;
    upiId?: string | null;
    upiPayeeName?: string | null;
    location?: string | null;
    showUpi?: boolean;
    showEducation?: boolean;
    showVentures?: boolean;
  } | null;
  socialLinks?: Array<{ platform: string; url: string; label?: string }>;
  skills?: string[];
  businesses?: Array<{
    id?: string;
    companyName?: string;
    name?: string | null;
    tagline?: string | null;
    roleTitle?: string | null;
    jobTitle?: string | null;
    description?: string | null;
    websiteUrl?: string | null;
    businessWebsite?: string | null;
    logoUrl?: string | null;
    address?: string | null;
    businessAddress?: string | null;
  }>;
  catalogueItems?: Array<{
    id?: string;
    title: string;
    itemType?: string;
    description?: string | null;
    price?: string | null;
    currency?: string | null;
    imageUrl?: string | null;
    actionUrl?: string | null;
  }>;
}

export function escapeHtml(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeTemplateUrl(url: unknown): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('upi://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

const NEUTRAL_AVATAR_DATA_URI =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120' fill='none'><rect width='120' height='120' rx='60' fill='%23E5E7EB'/><circle cx='60' cy='46' r='20' fill='%239CA3AF'/><path d='M24 104c6-20 22-30 36-30s30 10 36 30' fill='%239CA3AF'/></svg>";

function resolvePathValue(
  scope: Record<string, unknown>,
  root: Record<string, unknown>,
  key: string,
): unknown {
  if (key in scope) return scope[key];
  if (key in root) return root[key];
  const parts = key.split('.');
  let current: unknown = parts[0] in scope ? scope : root;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return current;
}

const SOCIAL_ICON_MAP: Record<string, { color: string; svg: string }> = {
  instagram: {
    color: '#E4405F',
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>',
  },
  linkedin: {
    color: '#0A66C2',
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>',
  },
  facebook: {
    color: '#1877F2',
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>',
  },
  youtube: {
    color: '#FF0000',
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>',
  },
  x: {
    color: '#111111',
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/></svg>',
  },
  twitter: {
    color: '#111111',
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/></svg>',
  },
  whatsapp: {
    color: '#25D366',
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
  },
  telegram: {
    color: '#26A5E4',
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
  },
  github: {
    color: '#181717',
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/></svg>',
  },
  default: {
    color: '#1E293B',
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
  },
};

export function buildTemplateDataContext(profile: CustomTemplateProfileInput): Record<string, unknown> {
  const primaryBiz = profile.businesses?.[0];
  const rawWhatsapp = (profile.whatsapp || profile.phone || '').replace(/[^0-9]/g, '');
  const whatsappUrl = rawWhatsapp ? `https://wa.me/${rawWhatsapp}` : '';
  const telUrl = profile.phone ? `tel:${profile.phone.replace(/\s+/g, '')}` : '';
  const mailtoUrl = profile.email ? `mailto:${profile.email}` : '';
  const slug = profile.slug || 'profile';

  const ventures = (profile.businesses || []).map((b) => {
    const cname = b.companyName || b.name || '';
    const role = b.roleTitle || b.jobTitle || b.tagline || '';
    const logoUrl = sanitizeTemplateUrl(b.logoUrl || '');
    return {
      name: cname,
      role,
      initial: cname ? cname.trim().charAt(0).toUpperCase() : 'V',
      companyName: cname,
      roleTitle: role,
      description: b.description || '',
      websiteUrl: sanitizeTemplateUrl(b.websiteUrl || b.businessWebsite || ''),
      logoUrl,
      hasLogo: Boolean(logoUrl),
      noLogo: !logoUrl,
      address: b.address || b.businessAddress || '',
      location: b.address || b.businessAddress || '',
    };
  });

  const products = (profile.catalogueItems || []).map((p) => ({
    title: p.title || '',
    itemType: p.itemType || 'product',
    description: p.description || '',
    price: p.price || '',
    currency: p.currency || 'INR',
    imageUrl: sanitizeTemplateUrl(p.imageUrl || ''),
    actionUrl: sanitizeTemplateUrl(p.actionUrl || ''),
  }));

  const socialLinks = (profile.socialLinks || [])
    .filter((s) => s && s.url)
    .map((s) => {
      const pKey = (s.platform || 'link').toLowerCase().trim();
      const meta = SOCIAL_ICON_MAP[pKey] || SOCIAL_ICON_MAP.default;
      return {
        platform: s.platform || 'link',
        label: s.label || s.platform || 'Link',
        url: sanitizeTemplateUrl(s.url),
        iconSvg: meta.svg,
        brandColor: meta.color,
      };
    });

  const resolvedAvatar = sanitizeTemplateUrl(profile.avatarUrl || '') || NEUTRAL_AVATAR_DATA_URI;
  const resolvedCover = sanitizeTemplateUrl(profile.coverUrl || '');
  const resolvedWebsite = sanitizeTemplateUrl(profile.website || '');
  const resolvedDisplayName = profile.displayName || '';
  const resolvedLocation = profile.location || profile.customFields?.location || profile.address || '';
  const resolvedEducation =
    profile.customFields?.showEducation === false ? '' : profile.customFields?.education || '';
  const rawUpiId =
    profile.customFields?.showUpi === false ? '' : (profile.customFields?.upiId || '').trim();
  const resolvedPayeeName =
    (profile.customFields?.upiPayeeName || '').trim() || resolvedDisplayName || 'Payee';
  const upiUri = rawUpiId
    ? `upi://pay?pa=${encodeURIComponent(rawUpiId)}&pn=${encodeURIComponent(resolvedPayeeName)}&cu=INR`
    : '';
  const upiQrUrl = rawUpiId && profile.upiQrDataUrl ? profile.upiQrDataUrl : '';

  return {
    displayName: resolvedDisplayName,
    fullName: resolvedDisplayName,
    headline: profile.headline || '',
    designation: profile.headline || primaryBiz?.roleTitle || primaryBiz?.jobTitle || '',
    company: primaryBiz?.companyName || primaryBiz?.name || '',
    companyName: primaryBiz?.companyName || primaryBiz?.name || '',
    bio: profile.bio || '',
    avatarUrl: resolvedAvatar,
    avatar: resolvedAvatar,
    profileImage: resolvedAvatar,
    coverUrl: resolvedCover,
    coverImage: resolvedCover,
    phone: profile.phone || '',
    whatsapp: profile.whatsapp || '',
    email: profile.email || '',
    website: resolvedWebsite,
    address: profile.address || '',
    location: resolvedLocation,
    education: resolvedEducation,
    upiId: rawUpiId,
    upiPayeeName: resolvedPayeeName,
    upiUri,
    upiQrUrl,
    username: slug,
    slug,
    profileUrl: `/p/${slug}`,
    whatsappUrl,
    telUrl,
    mailtoUrl,
    profile: {
      fullName: resolvedDisplayName || 'Your Name',
      displayName: resolvedDisplayName || 'Your Name',
      headline: profile.headline || '',
      designation: profile.headline || primaryBiz?.roleTitle || primaryBiz?.jobTitle || '',
      companyName: primaryBiz?.companyName || primaryBiz?.name || '',
      location: resolvedLocation,
      bio: profile.bio || '',
      avatar: resolvedAvatar,
      profileImage: resolvedAvatar,
      coverImage: resolvedCover,
      phone: profile.phone || '',
      whatsapp: profile.whatsapp || '',
      email: profile.email || '',
      website: resolvedWebsite,
      address: profile.address || '',
      username: slug,
      slug,
    },
    // Business aliases
    businessName: primaryBiz?.companyName || primaryBiz?.name || resolvedDisplayName || '',
    businessLogo: sanitizeTemplateUrl(primaryBiz?.logoUrl || '') || resolvedAvatar,
    businessDescription: primaryBiz?.description || profile.bio || '',
    businessTagline: primaryBiz?.tagline || profile.headline || '',
    businessWebsite: sanitizeTemplateUrl(primaryBiz?.websiteUrl || primaryBiz?.businessWebsite || profile.website || ''),
    businessAddress: primaryBiz?.address || primaryBiz?.businessAddress || profile.address || '',
    socialLinks,
    ventures,
    venturesCount: ventures.length,
    businesses: ventures,
    products,
    catalogueItems: products,
    skills: profile.skills || [],
  };
}

function processIfBlocks(
  template: string,
  scope: Record<string, unknown>,
  root: Record<string, unknown>,
): string {
  let out = '';
  let idx = 0;

  while (idx < template.length) {
    const startMatch = template.slice(idx).match(/\{\{#if\s+([a-zA-Z0-9_.]+)\s*\}\}/);
    if (!startMatch || startMatch.index === undefined) {
      out += template.slice(idx);
      break;
    }

    const openPos = idx + startMatch.index;
    out += template.slice(idx, openPos);

    const key = startMatch[1];
    let cursor = openPos + startMatch[0].length;
    let depth = 1;
    let closePos = -1;

    while (cursor < template.length && depth > 0) {
      const nextOpen = template.indexOf('{{#if', cursor);
      const nextClose = template.indexOf('{{/if}}', cursor);
      if (nextClose === -1) break;
      if (nextOpen !== -1 && nextOpen < nextClose) {
        depth += 1;
        cursor = nextOpen + 5;
      } else {
        depth -= 1;
        if (depth === 0) {
          closePos = nextClose;
          break;
        }
        cursor = nextClose + 7;
      }
    }

    if (closePos === -1) {
      out += template.slice(openPos);
      break;
    }

    const inner = template.slice(openPos + startMatch[0].length, closePos);
    const val = resolvePathValue(scope, root, key);
    const truthy = Array.isArray(val) ? val.length > 0 : Boolean(val && String(val).trim() !== '');
    if (truthy) {
      out += renderFlatAndConditionals(inner, scope, root);
    }
    idx = closePos + 7;
  }

  return out;
}

function renderFlatAndConditionals(
  template: string,
  scope: Record<string, unknown>,
  root: Record<string, unknown>,
): string {
  let out = processIfBlocks(template, scope, root);

  out = out.replace(/\{\{\{\s*(iconSvg)\s*\}\}\}/g, (_m, key: string) => {
    const val = resolvePathValue(scope, root, key);
    return typeof val === 'string' ? val : '';
  });

  out = out.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_m, key: string) => {
    const val = resolvePathValue(scope, root, key);
    if (val === null || val === undefined) return '';
    if (typeof val === 'string' && (val.startsWith('data:image/svg+xml') || val.startsWith('data:image/png'))) {
      return escapeHtml(val);
    }
    const lowerKey = key.toLowerCase();
    if (
      lowerKey.endsWith('url') ||
      lowerKey.endsWith('avatar') ||
      lowerKey.endsWith('profileimage') ||
      lowerKey.endsWith('coverimage') ||
      lowerKey === 'website' ||
      lowerKey === 'businesswebsite' ||
      lowerKey === 'businesslogo'
    ) {
      return escapeHtml(sanitizeTemplateUrl(val));
    }
    return escapeHtml(val);
  });

  return out;
}

export function renderCustomTemplateHtml(
  sanitizedHtml: string,
  profile: CustomTemplateProfileInput,
): string {
  const data = buildTemplateDataContext(profile);
  let output = sanitizedHtml || '';

  output = output.replace(
    /\{\{#each\s+([a-zA-Z0-9_.]+)\s*\}\}([\s\S]*?)\{\{\/each\}\}/g,
    (_m, key: string, inner: string) => {
      const list = data[key];
      if (!Array.isArray(list) || list.length === 0) return '';
      return list
        .map((item) => {
          if (item && typeof item === 'object') {
            return renderFlatAndConditionals(inner, item as Record<string, unknown>, data);
          }
          return renderFlatAndConditionals(inner, { this: item }, data);
        })
        .join('');
    },
  );

  output = renderFlatAndConditionals(output, data, data);
  return output;
}

export function buildIsolatedPreviewSrcDoc(
  pkg: Pick<CompiledTemplatePackage, 'sanitizedHtml' | 'rawCss' | 'scopedCss'>,
  profile: CustomTemplateProfileInput,
): string {
  const renderedBody = renderCustomTemplateHtml(pkg.sanitizedHtml, profile);
  const css = pkg.rawCss || pkg.scopedCss || '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
${css}
</style>
</head>
<body class="taptch-tpl-root">
${renderedBody}
</body>
</html>`;
}

export const SAMPLE_PERSONAL_PROFILE: CustomTemplateProfileInput = {
  id: 'sample-personal',
  slug: 'aarav-mehta',
  profileType: 'personal',
  displayName: 'Aarav Mehta',
  headline: 'Principal Product Architect',
  bio: 'Designing high-craft digital identity systems, NFC hardware experiences, and executive product strategy across Bengaluru & Dubai.',
  avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
  phone: '+91 98765 43210',
  whatsapp: '+919876543210',
  email: 'aarav@mehta.studio',
  website: 'https://mehta.studio',
  location: 'Bengaluru, India',
  socialLinks: [
    { platform: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/aaravmehta' },
    { platform: 'instagram', label: 'Instagram', url: 'https://instagram.com/aaravmehta' },
    { platform: 'github', label: 'GitHub', url: 'https://github.com/aaravmehta' },
  ],
  skills: ['Product Strategy', 'Design Systems', 'NFC Hardware'],
  businesses: [
    {
      companyName: 'Mehta Craft Lab',
      roleTitle: 'Founder & Lead Architect',
      description: 'Boutique industrial design & connected hardware studio.',
      websiteUrl: 'https://mehta.studio',
      address: 'Indiranagar, Bengaluru',
    },
  ],
};

export const SAMPLE_BUSINESS_PROFILE: CustomTemplateProfileInput = {
  id: 'sample-business',
  slug: 'essar-enterprises',
  profileType: 'business',
  displayName: 'Essar Enterprises',
  headline: 'Precision Metal & Smart Identity Solutions',
  bio: 'Enterprise corporate gifting, laser-engraved metal NFC cards, and multi-branch digital business suites.',
  avatarUrl: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=400&auto=format&fit=crop&q=80',
  phone: '+91 80 4123 9900',
  whatsapp: '+918041239900',
  email: 'connect@essar.example.com',
  website: 'https://essar.example.com',
  address: '42 MG Road, Bengaluru 560001',
  location: 'Bengaluru · Mumbai · Dubai',
  socialLinks: [
    { platform: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/company/essar' },
    { platform: 'instagram', label: 'Instagram', url: 'https://instagram.com/essar' },
  ],
  businesses: [
    {
      companyName: 'Essar Flagship Studio',
      roleTitle: 'Headquarters',
      description: 'Custom laser engraving and enterprise onboarding.',
      websiteUrl: 'https://essar.example.com',
      address: '42 MG Road, Bengaluru',
    },
    {
      companyName: 'Essar Dubai Branch',
      roleTitle: 'GCC Distribution',
      description: 'Regional fulfillment hub for Middle East clients.',
      websiteUrl: 'https://essar.example.com/dubai',
      address: 'DIFC, Dubai',
    },
  ],
  catalogueItems: [
    {
      title: 'Brushed Titanium NFC Card',
      itemType: 'product',
      description: 'CNC-milled titanium with custom laser etching.',
      price: '2999',
      currency: 'INR',
      actionUrl: 'https://essar.example.com/titanium',
    },
    {
      title: 'Enterprise Team Rollout',
      itemType: 'service',
      description: 'Managed digital profiles for 50+ employees.',
      price: '24999',
      currency: 'INR',
      actionUrl: 'https://essar.example.com/enterprise',
    },
  ],
};
