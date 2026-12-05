import type { ProfileRenderData } from '@/components/templates/ProfileRenderer';

export interface BusinessVisibilityFlags {
  showAbout: boolean;
  showBranches: boolean;
  showVentures: boolean;
  showCatalogue: boolean;
  showCompanySocials: boolean;
  showBusinessHours: boolean;
  showGst: boolean;
  [key: string]: boolean;
}

export const DEFAULT_BUSINESS_VISIBILITY: BusinessVisibilityFlags = {
  showAbout: true,
  showBranches: true,
  showVentures: true,
  showCatalogue: true,
  showCompanySocials: true,
  showBusinessHours: true,
  showGst: true,
};

export interface CompanyDetailsInput {
  company?: {
    name?: string | null;
    tagline?: string | null;
    industry?: string | null;
    logoUrl?: string | null;
    coverUrl?: string | null;
    brandColor?: string | null;
    about?: string | null;
    foundedYear?: number | null;
    mainPhone?: string | null;
    generalEmail?: string | null;
    website?: string | null;
    address?: string | null;
    addressLine1?: string | null;
    addressLine2?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    country?: string | null;
    businessHours?: Array<{ day: string; closed: boolean; open?: string; close?: string }>;
    gstNumber?: string | null;
    socialLinks?: Array<{ platform: string; url: string }>;
  } | null;
  branches?: Array<{
    id?: string;
    name: string;
    address?: string | null;
    city?: string | null;
    phone?: string | null;
    mapsUrl?: string | null;
  }>;
  ventures?: Array<{
    id?: string;
    name: string;
    role?: string | null;
    logoUrl?: string | null;
    description?: string | null;
    websiteUrl?: string | null;
  }>;
  catalogueItems?: Array<{
    id?: string;
    title: string;
    type?: string;
    description?: string | null;
    price?: string | number | null;
    currency?: string | null;
    imageUrl?: string | null;
    actionUrl?: string | null;
    actionLabel?: string | null;
  }>;
}

export interface EmployeePreviewInput {
  id?: string;
  slug?: string;
  displayName?: string;
  designation?: string;
  department?: string;
  bio?: string;
  avatarUrl?: string;
  directPhone?: string;
  whatsapp?: string;
  workEmail?: string;
  phoneExtension?: string;
  locationOverride?: string;
  personalSocials?: Array<{ platform: string; url: string }>;
  upiId?: string;
  upiPayeeName?: string;
  upiQrDataUrl?: string | null;
  showUpi?: boolean;
  templateId?: string;
  themeConfig?: Record<string, unknown> | null;
  visibility?: Partial<BusinessVisibilityFlags> | null;
  isEmbedded?: boolean;
}

export function normalizeBusinessVisibility(
  raw?: Partial<BusinessVisibilityFlags> | null,
): BusinessVisibilityFlags {
  return {
    showAbout: raw?.showAbout !== false,
    showBranches: raw?.showBranches !== false,
    showVentures: raw?.showVentures !== false,
    showCatalogue: raw?.showCatalogue !== false,
    showCompanySocials: raw?.showCompanySocials !== false,
    showBusinessHours: raw?.showBusinessHours !== false,
    showGst: raw?.showGst !== false,
  };
}

/**
 * Shared composer used by both Builder live preview and Public /b/{slug} rendering.
 * Never injects mock or sample values.
 */
export function composeBusinessProfileRenderData(
  employee: EmployeePreviewInput,
  companyDetails?: CompanyDetailsInput | null,
): ProfileRenderData {
  const vis = normalizeBusinessVisibility(employee.visibility);
  const comp = companyDetails?.company || null;
  const branches = companyDetails?.branches || [];
  const ventures = companyDetails?.ventures || [];
  const catalogueItems = companyDetails?.catalogueItems || [];

  const companyAddress =
    comp?.address?.trim() ||
    [comp?.addressLine1, comp?.addressLine2, comp?.city, comp?.state, comp?.pincode, comp?.country]
      .filter((v): v is string => Boolean(v && String(v).trim()))
      .join(', ');

  const effectivePhone = employee.directPhone?.trim() || comp?.mainPhone?.trim() || undefined;
  const effectiveEmail = employee.workEmail?.trim() || comp?.generalEmail?.trim() || undefined;
  const effectiveLocation = employee.locationOverride?.trim() || companyAddress || undefined;

  const publicCompany = comp?.name?.trim()
    ? {
        name: comp.name.trim(),
        tagline: comp.tagline?.trim() || undefined,
        industry: comp.industry?.trim() || undefined,
        logoUrl: comp.logoUrl?.trim() || undefined,
        coverUrl: comp.coverUrl?.trim() || undefined,
        brandColor: comp.brandColor?.trim() || undefined,
        foundedYear: comp.foundedYear || undefined,
        mainPhone: comp.mainPhone?.trim() || undefined,
        generalEmail: comp.generalEmail?.trim() || undefined,
        website: comp.website?.trim() || undefined,
        address: companyAddress || undefined,
        about: vis.showAbout && comp.about?.trim() ? comp.about.trim() : undefined,
        businessHours:
          vis.showBusinessHours && Array.isArray(comp.businessHours) && comp.businessHours.length > 0
            ? comp.businessHours
            : undefined,
        gstNumber: vis.showGst && comp.gstNumber?.trim() ? comp.gstNumber.trim() : undefined,
        socialLinks:
          vis.showCompanySocials && Array.isArray(comp.socialLinks) && comp.socialLinks.length > 0
            ? comp.socialLinks.filter((s) => s && s.url?.trim())
            : undefined,
        branches:
          vis.showBranches && branches.length > 0
            ? branches.map((b) => ({
                name: b.name,
                address: b.address || undefined,
                city: b.city || undefined,
                phone: b.phone || undefined,
                mapsUrl: b.mapsUrl || undefined,
              }))
            : undefined,
      }
    : undefined;

  return {
    id: employee.id || 'preview-id',
    slug: employee.slug || 'preview',
    displayName: employee.displayName?.trim() || '',
    headline: employee.designation?.trim() || undefined,
    designation: employee.designation?.trim() || undefined,
    department: employee.department?.trim() || undefined,
    bio: employee.bio?.trim() || (vis.showAbout ? comp?.about?.trim() : undefined) || undefined,
    avatarUrl: employee.avatarUrl?.trim() || undefined,
    employeeAvatarUrl: employee.avatarUrl?.trim() || undefined,
    coverUrl: comp?.coverUrl?.trim() || undefined,
    phone: effectivePhone,
    whatsapp: employee.whatsapp?.trim() || undefined,
    email: effectiveEmail,
    phoneExtension: employee.phoneExtension?.trim() || undefined,
    website: comp?.website?.trim() || undefined,
    address: companyAddress || undefined,
    location: effectiveLocation,
    profileType: 'business',
    templateId: employee.templateId || 'corporate-blue',
    themeConfig: employee.themeConfig || undefined,
    socialLinks: (employee.personalSocials || []).filter((s) => s && s.url?.trim()),
    upiId: employee.showUpi !== false ? employee.upiId?.trim() || undefined : undefined,
    upiPayeeName: employee.showUpi !== false ? employee.upiPayeeName?.trim() || undefined : undefined,
    upiQrDataUrl: employee.showUpi !== false ? employee.upiQrDataUrl || undefined : undefined,
    showUpi: employee.showUpi !== false,
    businesses: vis.showVentures
      ? ventures.map((v, idx) => ({
          id: v.id || `venture-${idx}`,
          companyName: v.name,
          roleTitle: v.role || undefined,
          tagline: v.role || undefined,
          description: v.description || undefined,
          logoUrl: v.logoUrl || undefined,
          websiteUrl: v.websiteUrl || undefined,
        }))
      : [],
    catalogue: vis.showCatalogue
      ? catalogueItems.map((c, idx) => ({
          id: c.id || `cat-${idx}`,
          title: c.title,
          type: c.type || 'product',
          itemType: c.type || 'product',
          description: c.description || undefined,
          price: c.price !== null && c.price !== undefined ? String(c.price) : undefined,
          currency: c.currency || 'INR',
          imageUrl: c.imageUrl || undefined,
          actionUrl: c.actionUrl?.trim() || undefined,
          actionLabel: c.actionUrl?.trim() ? c.actionLabel || 'Enquire' : undefined,
        }))
      : [],
    company: publicCompany,
    visibility: vis,
    isDemo: false,
    isEmbedded: employee.isEmbedded ?? true,
    previewPlanId: 'max',
  };
}
