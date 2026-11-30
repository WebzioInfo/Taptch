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
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

export function buildTemplateDataContext(profile: CustomTemplateProfileInput): Record<string, unknown> {
  const primaryBiz = profile.businesses?.[0];
  const rawWhatsapp = (profile.whatsapp || profile.phone || '').replace(/[^0-9]/g, '');
  const whatsappUrl = rawWhatsapp ? `https://wa.me/${rawWhatsapp}` : '';
  const telUrl = profile.phone ? `tel:${profile.phone.replace(/\s+/g, '')}` : '';
  const mailtoUrl = profile.email ? `mailto:${profile.email}` : '';
  const slug = profile.slug || 'profile';

  const ventures = (profile.businesses || []).map((b) => ({
    companyName: b.companyName || b.name || '',
    roleTitle: b.roleTitle || b.jobTitle || b.tagline || '',
    description: b.description || '',
    websiteUrl: sanitizeTemplateUrl(b.websiteUrl || b.businessWebsite || ''),
    logoUrl: sanitizeTemplateUrl(b.logoUrl || ''),
    address: b.address || b.businessAddress || '',
  }));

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
    .map((s) => ({
      platform: s.platform || 'link',
      label: s.label || s.platform || 'Link',
      url: sanitizeTemplateUrl(s.url),
    }));

  return {
    displayName: profile.displayName || '',
    fullName: profile.displayName || '',
    headline: profile.headline || '',
    designation: profile.headline || primaryBiz?.roleTitle || primaryBiz?.jobTitle || '',
    company: primaryBiz?.companyName || primaryBiz?.name || '',
    bio: profile.bio || '',
    avatarUrl: sanitizeTemplateUrl(profile.avatarUrl || ''),
    coverUrl: sanitizeTemplateUrl(profile.coverUrl || ''),
    phone: profile.phone || '',
    whatsapp: profile.whatsapp || '',
    email: profile.email || '',
    website: sanitizeTemplateUrl(profile.website || ''),
    address: profile.address || '',
    location: profile.location || '',
    slug,
    profileUrl: `/p/${slug}`,
    whatsappUrl,
    telUrl,
    mailtoUrl,
    // Business aliases
    businessName: primaryBiz?.companyName || primaryBiz?.name || profile.displayName || '',
    businessLogo: sanitizeTemplateUrl(primaryBiz?.logoUrl || profile.avatarUrl || ''),
    businessDescription: primaryBiz?.description || profile.bio || '',
    businessTagline: primaryBiz?.tagline || profile.headline || '',
    businessWebsite: sanitizeTemplateUrl(primaryBiz?.websiteUrl || primaryBiz?.businessWebsite || profile.website || ''),
    businessAddress: primaryBiz?.address || primaryBiz?.businessAddress || profile.address || '',
    socialLinks,
    ventures,
    businesses: ventures,
    products,
    catalogueItems: products,
    skills: profile.skills || [],
  };
}

function renderFlatAndConditionals(
  template: string,
  scope: Record<string, unknown>,
  root: Record<string, unknown>,
): string {
  let out = template;

  out = out.replace(
    /\{\{#if\s+([a-zA-Z0-9_.]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_m, key: string, inner: string) => {
      const val = key in scope ? scope[key] : root[key];
      const truthy = Array.isArray(val) ? val.length > 0 : Boolean(val && String(val).trim() !== '');
      return truthy ? renderFlatAndConditionals(inner, scope, root) : '';
    },
  );

  out = out.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_m, key: string) => {
    const val = key in scope ? scope[key] : root[key];
    if (val === null || val === undefined) return '';
    const lowerKey = key.toLowerCase();
    if (
      lowerKey.endsWith('url') ||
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
