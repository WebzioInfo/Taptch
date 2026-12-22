import { resolveProfileUpi } from '../layouts/template-helpers';
import type { ProfileRenderData } from '../ProfileRenderer';

export interface NormalizedBusinessProfile {
  slug?: string;
  isCompanyProfile?: boolean;
  isEmbedded?: boolean;
  companyName: string;
  tagline: string;
  industry: string;
  foundedYear?: number;
  logoUrl: string;
  employeePhotoUrl: string;
  coverUrl: string;
  ownerName: string;
  designation: string;
  department: string;
  location: string;
  address: string;
  phone: string;
  phoneExtension: string;
  whatsapp: string;
  email: string;
  website: string;
  about: string;
  branches: Array<{ name: string; address?: string; city?: string; phone?: string; mapsUrl?: string }>;
  ventures: Array<{ id?: string; name: string; role?: string; description?: string; logoUrl?: string; websiteUrl?: string }>;
  catalogue: Array<{
    id?: string;
    title: string;
    type?: string;
    description?: string;
    price?: string;
    currency?: string;
    imageUrl?: string;
    actionUrl?: string;
    actionLabel?: string;
  }>;
  businessHours: Array<{ day: string; closed: boolean; open?: string; close?: string }>;
  gstNumber: string;
  googleReviewUrl: string;
  upiId: string;
  upiPayeeName: string;
  upiQrDataUrl: string;
  socials: Array<{ id?: string; platform?: string; url: string }>;
}

export function normalizeBusinessProfile(profile: ProfileRenderData): NormalizedBusinessProfile {
  const p = profile as Record<string, any>;
  const comp = (p.company || {}) as Record<string, any>;
  const vis = (p.visibility || {}) as Record<string, any>;

  const companyName = String(comp.name || p.companyName || profile.displayName || '').trim();
  const tagline = String(comp.tagline || p.tagline || '').trim();
  const industry = String(comp.industry || '').trim();
  const foundedYear = typeof comp.foundedYear === 'number' ? comp.foundedYear : undefined;
  const logoUrl = String(comp.logoUrl || '').trim();
  const employeePhotoUrl = String(
    'employeeAvatarUrl' in p
      ? p.employeeAvatarUrl || ''
      : profile.avatarUrl && profile.avatarUrl !== comp.logoUrl
        ? profile.avatarUrl
        : '',
  ).trim();
  const coverUrl = String(comp.coverUrl || p.coverUrl || '').trim();

  const ownerName = String(profile.displayName || p.fullName || '').trim();
  const designation = String(profile.designation || p.headline || '').trim();
  const department = String(p.department || '').trim();
  const address = String(comp.address || p.address || '').trim();
  const location = String(profile.location || address || '').trim();

  const phone = String(profile.phone || comp.mainPhone || '').trim();
  const phoneExtension = String(p.phoneExtension || '').trim();
  const whatsapp = String(profile.whatsapp || phone).replace(/[^0-9]/g, '');
  const email = String(profile.email || comp.generalEmail || '').trim();
  const website = String(profile.website || comp.website || '').trim();
  const about = String(
    vis.showAbout === false ? '' : comp.about || profile.bio || '',
  ).trim();

  const branches =
    vis.showBranches !== false && Array.isArray(comp.branches)
      ? comp.branches.filter((b: any) => b && b.name)
      : [];

  const rawBusinesses = Array.isArray(p.businesses) ? p.businesses : [];
  const ventures =
    vis.showVentures !== false
      ? rawBusinesses
          .filter((b: any) => b && (b.companyName || b.name))
          .map((b: any, idx: number) => ({
            id: b.id || `v-${idx}`,
            name: String(b.companyName || b.name),
            role: String(b.roleTitle || b.tagline || '').trim() || undefined,
            description: String(b.description || '').trim() || undefined,
            logoUrl: String(b.logoUrl || '').trim() || undefined,
            websiteUrl: String(b.websiteUrl || '').trim() || undefined,
          }))
      : [];

  const catalogue =
    vis.showCatalogue !== false && Array.isArray(p.catalogue)
      ? p.catalogue
          .filter((c: any) => c && c.title)
          .map((c: any, idx: number) => ({
            id: c.id || `cat-${idx}`,
            title: String(c.title),
            type: c.type || c.itemType || 'product',
            description: String(c.description || '').trim() || undefined,
            price: c.price !== null && c.price !== undefined ? String(c.price) : undefined,
            currency: String(c.currency || '₹'),
            imageUrl: String(c.imageUrl || '').trim() || undefined,
            actionUrl: String(c.actionUrl || '').trim() || undefined,
            actionLabel: String(c.actionLabel || 'Enquire').trim(),
          }))
      : [];

  const businessHours =
    vis.showBusinessHours !== false && Array.isArray(comp.businessHours)
      ? comp.businessHours.filter((h: any) => h && h.day)
      : [];

  const gstNumber =
    vis.showGst !== false ? String(comp.gstNumber || '').trim() : '';

  const googleReviewUrl = String(
    comp.googleReviewUrl || p.googleReviewUrl || p.customFields?.googleReviewUrl || '',
  ).trim();

  const { upiId, upiPayeeName, upiQrDataUrl } = resolveProfileUpi(profile);

  const companySocials =
    vis.showCompanySocials !== false && Array.isArray(comp.socialLinks)
      ? comp.socialLinks.filter((s: any) => s && s.url)
      : [];
  const personalSocials = Array.isArray(profile.socialLinks)
    ? profile.socialLinks.filter((s: any) => s && s.url)
    : [];
  const seenUrls = new Set<string>();
  const socials: Array<{ id?: string; platform?: string; url: string }> = [];
  for (const s of [...companySocials, ...personalSocials]) {
    const u = String(s.url).trim();
    if (u && !seenUrls.has(u)) {
      seenUrls.add(u);
      socials.push({ id: s.id, platform: s.platform, url: u });
    }
  }

  return {
    slug: profile.slug,
    isCompanyProfile: profile.businessProfileType === 'company',
    isEmbedded: Boolean(profile.isEmbedded || profile.isDemo),
    companyName,
    tagline,
    industry,
    foundedYear,
    logoUrl,
    employeePhotoUrl,
    coverUrl,
    ownerName,
    designation,
    department,
    location,
    address,
    phone,
    phoneExtension,
    whatsapp,
    email,
    website,
    about,
    branches,
    ventures,
    catalogue,
    businessHours,
    gstNumber,
    googleReviewUrl,
    upiId,
    upiPayeeName,
    upiQrDataUrl,
    socials,
  };
}

export function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'B'
  );
}

export function downloadBusinessVCard(d: NormalizedBusinessProfile): void {
  if (d.slug && !d.isEmbedded) {
    const base = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
    const endpoint = `/api/v1/public/${d.isCompanyProfile ? 'company-profile' : 'visiting-card'}/${encodeURIComponent(d.slug)}/vcard`;
    const vcardUrl = base
      ? base.endsWith('/api')
        ? `${base.slice(0, -4)}${endpoint}`
        : `${base}${endpoint}`
      : endpoint;
    const a = document.createElement('a');
    a.href = vcardUrl;
    a.setAttribute('download', `${(d.companyName || d.slug || 'company').replace(/[^a-zA-Z0-9_-]/g, '_')}.vcf`);
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }

  const clean = (s?: string | null) => (s || '').replace(/[\r\n]+/g, ' ').replace(/([\\,;])/g, '\\$1');
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:;${clean(d.ownerName || d.companyName)};;;`,
    `FN:${clean(d.ownerName || d.companyName)}`,
    d.companyName ? `ORG:${clean(d.companyName)}` : '',
    d.designation ? `TITLE:${clean(d.designation)}` : '',
    d.phone ? `TEL;TYPE=CELL:${clean(d.phone)}` : '',
    d.email ? `EMAIL:${clean(d.email)}` : '',
    d.website ? `URL:${clean(d.website)}` : '',
    d.address ? `ADR;TYPE=WORK:;;${clean(d.address)};;;;` : '',
    'END:VCARD',
  ]
    .filter(Boolean)
    .join('\r\n') + '\r\n';

  const blob = new Blob([lines], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(d.ownerName || d.companyName || 'contact').replace(/[^a-zA-Z0-9_-]/g, '_')}.vcf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
