export interface PlanLimits {
  profiles: number;
  nfcCards: number;
  teamMembers: number;
  businesses: number;
  galleryItems: number;
  catalogueItems: number;
  videos: number;
  customTemplates: number;
}

export interface PlanFeatures {
  profileCreation: boolean;
  multipleProfiles: boolean;
  advancedTemplates: boolean;
  customBranding: boolean;
  customProfileUrl: boolean;
  profileSeo: boolean;
  companyProfile: boolean;
  teamManagement: boolean;
  multipleTeamMembers: boolean;
  teamLeadCapture: boolean;
  companyBranding: boolean;
  bulkProvisioning: boolean;
  productCatalogue: boolean;
  imageGallery: boolean;
  videoSupport: boolean;
  brochureDownload: boolean;
  servicesSection: boolean;
  socialLinks: boolean;
  leadCapture: boolean;
  contactDownloads: boolean;
  analytics: boolean;
  advancedAnalytics: boolean;
  googleReviewLinks: boolean;
  customQr: boolean;
  standardSupport: boolean;
  prioritySupport: boolean;
  dedicatedSupport: boolean;
}

export interface PlanSettings {
  renewalEnabled: boolean;
}

export interface PlanRow {
  id: string;
  code: string | null;
  name: string;
  description: string;
  detailedDescription?: string | null;
  accountType: 'PERSONAL' | 'BUSINESS' | 'BOTH';
  price: number;
  currency: string;
  billingType: 'FREE' | 'MONTHLY' | 'YEARLY' | 'LIFETIME';
  billingDuration?: number | null;
  trialDays: number;
  isActive: boolean;
  isPublic: boolean;
  isFeatured: boolean;
  displayOrder: number;
  limits: PlanLimits | null;
  features: PlanFeatures | null;
  settings: PlanSettings | null;
  adminNotes?: string | null;
  subscriberCount?: number;
  createdAt: string;
}

export interface SubscriptionRow {
  id: string;
  userId: string | null;
  organizationId?: string | null;
  planId: string;
  status: string;
  paymentStatus: string;
  amountInr?: string | null;
  startDate?: string | null;
  validUntil: string | null;
  renewalEnabled?: boolean;
  assignmentType?: string | null;
  assignmentReason?: string | null;
  notes?: string | null;
  createdAt: string;
  userName: string | null;
  userEmail: string | null;
  userAccountType?: string | null;
  planName?: string | null;
  planCode?: string | null;
  planPrice?: number | null;
  planCurrency?: string | null;
  planBillingType?: string | null;
}

export const DEFAULT_LIMITS: PlanLimits = {
  profiles: 1,
  nfcCards: 1,
  teamMembers: 0,
  businesses: 0,
  galleryItems: 0,
  catalogueItems: 0,
  videos: 0,
  customTemplates: 0,
};

export const DEFAULT_FEATURES: PlanFeatures = {
  profileCreation: true,
  multipleProfiles: false,
  advancedTemplates: false,
  customBranding: false,
  customProfileUrl: true,
  profileSeo: true,
  companyProfile: false,
  teamManagement: false,
  multipleTeamMembers: false,
  teamLeadCapture: false,
  companyBranding: false,
  bulkProvisioning: false,
  productCatalogue: false,
  imageGallery: false,
  videoSupport: false,
  brochureDownload: false,
  servicesSection: false,
  socialLinks: true,
  leadCapture: false,
  contactDownloads: true,
  analytics: true,
  advancedAnalytics: false,
  googleReviewLinks: false,
  customQr: true,
  standardSupport: true,
  prioritySupport: false,
  dedicatedSupport: false,
};

export const LIMIT_FIELDS: Array<{ key: keyof PlanLimits; label: string }> = [
  { key: 'profiles', label: 'Maximum Profiles' },
  { key: 'nfcCards', label: 'Maximum NFC Cards' },
  { key: 'teamMembers', label: 'Maximum Team Members' },
  { key: 'businesses', label: 'Maximum Businesses' },
  { key: 'galleryItems', label: 'Maximum Gallery Items' },
  { key: 'catalogueItems', label: 'Maximum Product Catalogue Items' },
  { key: 'videos', label: 'Maximum Videos' },
  { key: 'customTemplates', label: 'Maximum Custom Templates' },
];

export const FEATURE_GROUPS: Array<{
  group: string;
  items: Array<{ key: keyof PlanFeatures; label: string }>;
}> = [
  {
    group: 'Profile',
    items: [
      { key: 'profileCreation', label: 'Profile creation' },
      { key: 'multipleProfiles', label: 'Multiple profiles' },
      { key: 'advancedTemplates', label: 'Advanced profile templates' },
      { key: 'customBranding', label: 'Custom branding' },
      { key: 'customProfileUrl', label: 'Custom profile URL' },
      { key: 'profileSeo', label: 'Profile SEO' },
    ],
  },
  {
    group: 'Business',
    items: [
      { key: 'companyProfile', label: 'Company profile' },
      { key: 'teamManagement', label: 'Team management' },
      { key: 'multipleTeamMembers', label: 'Multiple team members' },
      { key: 'teamLeadCapture', label: 'Team lead capture' },
      { key: 'companyBranding', label: 'Company branding' },
      { key: 'bulkProvisioning', label: 'Bulk provisioning' },
    ],
  },
  {
    group: 'Content',
    items: [
      { key: 'productCatalogue', label: 'Product catalogue' },
      { key: 'imageGallery', label: 'Image gallery' },
      { key: 'videoSupport', label: 'Video support' },
      { key: 'brochureDownload', label: 'Downloadable brochure' },
      { key: 'servicesSection', label: 'Services section' },
      { key: 'socialLinks', label: 'Social media links' },
    ],
  },
  {
    group: 'Marketing & Analytics',
    items: [
      { key: 'leadCapture', label: 'Lead capture' },
      { key: 'contactDownloads', label: 'Contact downloads' },
      { key: 'analytics', label: 'Profile analytics' },
      { key: 'advancedAnalytics', label: 'Advanced analytics' },
      { key: 'googleReviewLinks', label: 'Google review links' },
      { key: 'customQr', label: 'Custom QR features' },
    ],
  },
  {
    group: 'Support',
    items: [
      { key: 'standardSupport', label: 'Standard support' },
      { key: 'prioritySupport', label: 'Priority support' },
      { key: 'dedicatedSupport', label: 'Dedicated support' },
    ],
  },
];

export function formatLimitValue(val?: number | null): string {
  if (val === -1) return 'Unlimited';
  if (val === undefined || val === null) return '0';
  return String(val);
}

export function formatPlanPrice(plan: Pick<PlanRow, 'price' | 'currency' | 'billingType'>): string {
  if (plan.billingType === 'FREE' || Number(plan.price) === 0) return 'Free';
  const sym = (plan.currency || 'INR').toUpperCase() === 'INR' ? '₹' : `${plan.currency} `;
  const cycle =
    plan.billingType === 'MONTHLY'
      ? '/mo'
      : plan.billingType === 'YEARLY'
        ? '/yr'
        : ' lifetime';
  return `${sym}${Number(plan.price).toLocaleString('en-IN')}${cycle}`;
}
