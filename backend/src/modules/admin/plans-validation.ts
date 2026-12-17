import { z } from 'zod/v3';
import type { PlanFeatures, PlanLimits, PlanSettings } from '../../database/schema/plans';

export const DEFAULT_PLAN_LIMITS: PlanLimits = {
  profiles: 1,
  nfcCards: 1,
  teamMembers: 0,
  businesses: 0,
  galleryItems: 0,
  catalogueItems: 0,
  videos: 0,
  customTemplates: 0,
};

export const DEFAULT_PLAN_FEATURES: PlanFeatures = {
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

export const DEFAULT_PLAN_SETTINGS: PlanSettings = {
  renewalEnabled: false,
};

const limitNum = z.number().int().min(-1, 'Limit must be -1 (unlimited) or >= 0').max(1_000_000);

export const planLimitsSchema = z.object({
  profiles: limitNum.default(1),
  nfcCards: limitNum.default(1),
  teamMembers: limitNum.default(0),
  businesses: limitNum.default(0),
  galleryItems: limitNum.default(0),
  catalogueItems: limitNum.default(0),
  videos: limitNum.default(0),
  customTemplates: limitNum.default(0),
});

export const planFeaturesSchema = z.object({
  profileCreation: z.boolean().default(true),
  multipleProfiles: z.boolean().default(false),
  advancedTemplates: z.boolean().default(false),
  customBranding: z.boolean().default(false),
  customProfileUrl: z.boolean().default(true),
  profileSeo: z.boolean().default(true),
  companyProfile: z.boolean().default(false),
  teamManagement: z.boolean().default(false),
  multipleTeamMembers: z.boolean().default(false),
  teamLeadCapture: z.boolean().default(false),
  companyBranding: z.boolean().default(false),
  bulkProvisioning: z.boolean().default(false),
  productCatalogue: z.boolean().default(false),
  imageGallery: z.boolean().default(false),
  videoSupport: z.boolean().default(false),
  brochureDownload: z.boolean().default(false),
  servicesSection: z.boolean().default(false),
  socialLinks: z.boolean().default(true),
  leadCapture: z.boolean().default(false),
  contactDownloads: z.boolean().default(true),
  analytics: z.boolean().default(true),
  advancedAnalytics: z.boolean().default(false),
  googleReviewLinks: z.boolean().default(false),
  customQr: z.boolean().default(true),
  standardSupport: z.boolean().default(true),
  prioritySupport: z.boolean().default(false),
  dedicatedSupport: z.boolean().default(false),
});

export const planSettingsSchema = z.object({
  renewalEnabled: z.boolean().default(false),
});

const basePlanObjectSchema = z.object({
  name: z.string().trim().min(2, 'Plan name must be at least 2 characters').max(128),
  code: z
    .string()
    .trim()
    .min(2, 'Plan code must be at least 2 characters')
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, 'Plan code may only contain letters, numbers, underscores, and hyphens')
    .transform((v) => v.toUpperCase()),
  description: z.string().trim().min(3, 'Short description is required').max(500),
  detailedDescription: z.string().trim().max(4000).optional().nullable(),
  accountType: z.enum(['PERSONAL', 'BUSINESS', 'BOTH']),
  price: z.number().min(0, 'Price must be >= 0').max(10_000_000),
  currency: z.string().trim().min(3).max(8).default('INR').transform((v) => v.toUpperCase()),
  billingType: z.enum(['FREE', 'MONTHLY', 'YEARLY', 'LIFETIME']),
  billingDuration: z.number().int().min(1).max(120).optional().nullable(),
  trialDays: z.number().int().min(0).max(365).default(0),
  isActive: z.boolean().default(true),
  isPublic: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  replaceFeatured: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(10000).default(0),
  limits: planLimitsSchema,
  features: planFeaturesSchema,
  settings: planSettingsSchema,
  adminNotes: z.string().trim().max(2000).optional().nullable(),
});

function validatePlanBusinessRules(data: z.infer<typeof basePlanObjectSchema>, ctx: z.RefinementCtx) {
  if (data.billingType === 'FREE') {
    if (data.price !== 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['price'],
        message: 'Free plans must have a price of 0.',
      });
    }
    if (data.settings.renewalEnabled) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['settings', 'renewalEnabled'],
        message: 'Free plans cannot have recurring renewal enabled.',
      });
    }
    if (data.billingDuration != null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['billingDuration'],
        message: 'Free plans must not specify a billing duration.',
      });
    }
  } else if (data.billingType === 'LIFETIME') {
    if (data.price <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['price'],
        message: 'Paid lifetime plans must have a price greater than 0.',
      });
    }
    if (data.settings.renewalEnabled) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['settings', 'renewalEnabled'],
        message: 'Lifetime plans cannot have recurring renewal enabled.',
      });
    }
    if (data.billingDuration != null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['billingDuration'],
        message: 'Lifetime plans must not specify a billing duration.',
      });
    }
  } else {
    // MONTHLY or YEARLY
    if (data.price <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['price'],
        message: 'Paid plans must have a price greater than 0.',
      });
    }
    if (data.billingDuration == null || data.billingDuration < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['billingDuration'],
        message: `Billing duration (in months) is required for ${data.billingType} plans.`,
      });
    }
  }
}

export const createPlanSchema = basePlanObjectSchema.superRefine(validatePlanBusinessRules);
export const updatePlanSchema = basePlanObjectSchema.superRefine(validatePlanBusinessRules);

export type CreatePlanDto = z.infer<typeof createPlanSchema>;
export type UpdatePlanDto = z.infer<typeof updatePlanSchema>;

export const updatePlanStatusSchema = z.object({
  isActive: z.boolean(),
});

export const assignPlanSchema = z.object({
  userId: z.string().trim().min(1, 'User is required'),
  planId: z.string().trim().min(1).optional(),
  planTier: z.string().trim().min(1).optional(),
  startDate: z.string().optional().nullable(),
  validUntil: z.string().optional().nullable(),
  status: z.enum(['active', 'inactive', 'suspended', 'expired', 'cancelled']).default('active'),
  assignmentType: z.enum(['FREE', 'MANUAL', 'PAID']).default('MANUAL'),
  renewalEnabled: z.boolean().optional(),
  paymentStatus: z
    .enum(['NOT_RECORDED', 'PENDING_VERIFICATION', 'PAID', 'PARTIALLY_PAID', 'WAIVED', 'REFUNDED'])
    .optional(),
  amountInr: z.string().max(64).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  assignmentReason: z.string().max(500).optional().nullable(),
  adminOverride: z.boolean().optional(),
}).refine((v) => Boolean(v.planId || v.planTier), {
  message: 'A plan must be selected.',
  path: ['planId'],
});

export type AssignPlanDto = z.infer<typeof assignPlanSchema>;

export const updateSubscriptionSchema = z.object({
  action: z.enum(['suspend', 'reactivate', 'cancel', 'expire', 'extend', 'change_plan']),
  validUntil: z.string().optional().nullable(),
  extendDays: z.number().int().min(1).max(3650).optional(),
  newPlanId: z.string().trim().min(1).optional(),
  notes: z.string().max(2000).optional().nullable(),
  reason: z.string().max(2000).optional().nullable(),
  renewalEnabled: z.boolean().optional(),
}).superRefine((data, ctx) => {
  if (data.action === 'suspend') {
    const r = (data.reason || data.notes || '').trim();
    if (!r) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reason'],
        message: 'A reason is required to suspend a subscription.',
      });
    }
  }
});

export type UpdateSubscriptionDto = z.infer<typeof updateSubscriptionSchema>;

export function buildLegacyEntitlementRows(planId: string, limits: any, features: any) {
  return [
    { entitlementKey: 'max_profiles', value: limits.profiles },
    { entitlementKey: 'max_cards', value: limits.nfcCards },
    { entitlementKey: 'max_team_members', value: limits.teamMembers },
    { entitlementKey: 'max_businesses', value: limits.businesses },
    { entitlementKey: 'max_gallery_items', value: limits.galleryItems },
    { entitlementKey: 'max_catalogue_items', value: limits.catalogueItems },
    { entitlementKey: 'max_videos', value: limits.videos },
    { entitlementKey: 'max_custom_templates', value: limits.customTemplates },
    { entitlementKey: 'has_gallery', value: features.imageGallery },
    { entitlementKey: 'has_product_catalogue', value: features.productCatalogue },
    { entitlementKey: 'has_service_catalogue', value: features.servicesSection },
    { entitlementKey: 'has_brochure_download', value: features.brochureDownload },
    { entitlementKey: 'has_youtube_videos', value: features.videoSupport },
    { entitlementKey: 'has_exchange_contact', value: features.leadCapture },
    { entitlementKey: 'custom_domain_allowed', value: features.customBranding },
  ].map((row) => ({
    id: `ent-${planId}-${row.entitlementKey}`.slice(0, 64),
    planId,
    entitlementKey: row.entitlementKey,
    value: row.value,
  }));
}
