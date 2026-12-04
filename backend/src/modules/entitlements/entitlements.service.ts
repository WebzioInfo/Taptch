import { ForbiddenException, Injectable, Optional } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RedisService } from '../../database/redis.service';
import * as schema from '../../database/schema';
import type { PlanFeatures, PlanLimits } from '../../database/schema/plans';
import { and, asc, desc, eq } from 'drizzle-orm';
import { resolveUserAccountType } from '../auth/account-type';
import type { ActorContext, PlanTier } from '../../common/types';

// TEMPORARY: plan-based limits disabled, restore plan limits later.
export const ENFORCE_PLAN_PROFILE_LIMITS = false;
export const PERSONAL_PROFILE_LIMIT = 3;

export interface PlanEntitlements {
  maxProfiles: number;
  maxCards: number;
  maxTeamMembers?: number;
  maxBusinesses?: number;
  maxGalleryItems?: number;
  maxCatalogueItems?: number;
  maxVideos?: number;
  maxCustomTemplates?: number;
  maxStorageMb: number;
  analyticsRetentionDays: number;
  allowCustomCss: boolean;
  allowCustomDomain: boolean;
  tier: PlanTier | string;
  planId?: string;
  planCode?: string | null;
  planName?: string;
  subscriptionStatus?: string;
  validUntil?: string | null;
  isExpired?: boolean;
  limits?: PlanLimits;
  features?: PlanFeatures;
  accountType?: 'personal' | 'business' | null;
}

export const TIER_LIMITS: Record<PlanTier, PlanEntitlements> = {
  nano: {
    maxProfiles: 1,
    maxCards: 1,
    maxStorageMb: 25,
    analyticsRetentionDays: 7,
    allowCustomCss: false,
    allowCustomDomain: false,
    tier: 'nano',
  },
  micro: {
    maxProfiles: 3,
    maxCards: 3,
    maxStorageMb: 100,
    analyticsRetentionDays: 30,
    allowCustomCss: false,
    allowCustomDomain: false,
    tier: 'micro',
  },
  mini: {
    maxProfiles: 10,
    maxCards: 10,
    maxStorageMb: 500,
    analyticsRetentionDays: 90,
    allowCustomCss: true,
    allowCustomDomain: true,
    tier: 'mini',
  },
  max: {
    maxProfiles: 100,
    maxCards: 100,
    maxStorageMb: 2000,
    analyticsRetentionDays: 365,
    allowCustomCss: true,
    allowCustomDomain: true,
    tier: 'max',
  },
};

@Injectable()
export class EntitlementsService {
  private readonly PUBLIC_PLANS_CACHE_KEY = 'public_plans:v1';

  constructor(
    private dbService: DatabaseService,
    @Optional() private redisService?: RedisService,
  ) { }

  async getPublicPlans() {
    if (this.redisService) {
      const raw = await this.redisService.get(this.PUBLIC_PLANS_CACHE_KEY).catch(() => null);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        } catch {
          // ignore
        }
      }
    }

    const rows = await this.dbService.db
      .select()
      .from(schema.plans)
      .where(and(eq(schema.plans.isActive, true), eq(schema.plans.isPublic, true)))
      .orderBy(asc(schema.plans.displayOrder), asc(schema.plans.price));

    if (this.redisService) {
      await this.redisService.set(this.PUBLIC_PLANS_CACHE_KEY, JSON.stringify(rows), 300).catch(() => {});
    }
    return rows;
  }

  async invalidatePublicPlansCache() {
    if (this.redisService) {
      await this.redisService.del(this.PUBLIC_PLANS_CACHE_KEY).catch(() => { });
    }
  }

  private buildFromPlanData(
    plan: {
      id: string;
      code?: string | null;
      name?: string;
      limits?: PlanLimits | null;
      features?: PlanFeatures | null;
    },
    accountType: 'personal' | 'business',
    meta?: { subscriptionStatus?: string; validUntil?: Date | null },
  ): PlanEntitlements {
    const limits = plan.limits || undefined;
    const features = plan.features || undefined;
    const baseTier = (TIER_LIMITS[plan.id as PlanTier] ? plan.id : 'mini') as PlanTier;
    const fallback = TIER_LIMITS[baseTier] || TIER_LIMITS.nano;

    return {
      maxProfiles: limits?.profiles ?? fallback.maxProfiles,
      maxCards: limits?.nfcCards ?? fallback.maxCards,
      maxTeamMembers: limits?.teamMembers ?? 0,
      maxBusinesses: limits?.businesses ?? 0,
      maxGalleryItems: limits?.galleryItems ?? 0,
      maxCatalogueItems: limits?.catalogueItems ?? 0,
      maxVideos: limits?.videos ?? 0,
      maxCustomTemplates: limits?.customTemplates ?? 0,
      maxStorageMb: fallback.maxStorageMb,
      analyticsRetentionDays: features?.advancedAnalytics ? 365 : fallback.analyticsRetentionDays,
      allowCustomCss: features?.customBranding ?? fallback.allowCustomCss,
      allowCustomDomain: features?.customBranding ?? fallback.allowCustomDomain,
      tier: plan.id,
      planId: plan.id,
      planCode: plan.code ?? plan.id.toUpperCase(),
      planName: plan.name ?? plan.id,
      subscriptionStatus: meta?.subscriptionStatus ?? 'active',
      validUntil: meta?.validUntil ? new Date(meta.validUntil).toISOString() : null,
      isExpired: false,
      limits,
      features,
      accountType,
    };
  }

  async getActorEntitlements(actor: ActorContext): Promise<PlanEntitlements> {
    if (actor.isAdmin) {
      return {
        ...TIER_LIMITS.max,
        maxProfiles: -1,
        maxCards: -1,
        maxTeamMembers: -1,
        planId: 'enterprise',
        planCode: 'ENTERPRISE',
        planName: 'Admin Override',
        accountType: 'business',
      };
    }

    const [userRows, subRows] = await Promise.all([
      this.dbService.db
        .select({
          id: schema.users.id,
          accountType: schema.users.accountType,
          business: schema.users.business,
        })
        .from(schema.users)
        .where(eq(schema.users.id, actor.userId))
        .limit(1),
      this.dbService.db
        .select()
        .from(schema.tenantSubscriptions)
        .where(
          and(
            eq(schema.tenantSubscriptions.userId, actor.userId),
            eq(schema.tenantSubscriptions.status, 'active'),
          ),
        )
        .orderBy(desc(schema.tenantSubscriptions.createdAt))
        .limit(1),
    ]);

    const accountType = userRows[0]
      ? await resolveUserAccountType(this.dbService.db, userRows[0])
      : 'personal';
    const activeSub = subRows[0] || null;
    const now = new Date();
    const isExpired = Boolean(
      activeSub?.validUntil && new Date(activeSub.validUntil).getTime() <= now.getTime(),
    );

    if (activeSub && !isExpired) {
      const snapshot = activeSub.planSnapshot as any;
      if (snapshot && (snapshot.limits || snapshot.features)) {
        return this.buildFromPlanData(
          {
            id: activeSub.planId,
            code: snapshot.code,
            name: snapshot.name,
            limits: snapshot.limits,
            features: snapshot.features,
          },
          accountType,
          { subscriptionStatus: activeSub.status, validUntil: activeSub.validUntil },
        );
      }

      const [planRow] = await this.dbService.db
        .select()
        .from(schema.plans)
        .where(eq(schema.plans.id, activeSub.planId))
        .limit(1);

      if (planRow && (planRow.limits || planRow.features)) {
        return this.buildFromPlanData(planRow, accountType, {
          subscriptionStatus: activeSub.status,
          validUntil: activeSub.validUntil,
        });
      }

      const explicitPlanTier = activeSub.planId as PlanTier | undefined;
      if (explicitPlanTier && TIER_LIMITS[explicitPlanTier]) {
        const base = TIER_LIMITS[explicitPlanTier];
        if (accountType === 'business') {
          return {
            ...base,
            maxProfiles: Math.max(base.maxProfiles, 20),
            maxCards: Math.max(base.maxCards, 50),
            planId: explicitPlanTier,
            accountType,
          };
        }
        return {
          ...base,
          maxProfiles: ENFORCE_PLAN_PROFILE_LIMITS ? base.maxProfiles : PERSONAL_PROFILE_LIMIT,
          planId: explicitPlanTier,
          accountType,
        };
      }
    }

    if (accountType === 'business') {
      return {
        ...TIER_LIMITS.mini,
        maxProfiles: 20,
        maxCards: 50,
        isExpired,
        accountType: 'business',
      };
    }

    return {
      ...TIER_LIMITS.nano,
      maxProfiles: ENFORCE_PLAN_PROFILE_LIMITS ? 1 : PERSONAL_PROFILE_LIMIT,
      maxCards: 1,
      isExpired,
      accountType: accountType || 'personal',
    };
  }

  async assertWithinLimit(
    actor: ActorContext,
    limitKey: keyof PlanLimits,
    requestedTotal: number,
  ): Promise<void> {
    const entitlements = await this.getActorEntitlements(actor);
    const map: Record<keyof PlanLimits, number | undefined> = {
      profiles: entitlements.maxProfiles,
      nfcCards: entitlements.maxCards,
      teamMembers: entitlements.maxTeamMembers,
      businesses: entitlements.maxBusinesses,
      galleryItems: entitlements.maxGalleryItems,
      catalogueItems: entitlements.maxCatalogueItems,
      videos: entitlements.maxVideos,
      customTemplates: entitlements.maxCustomTemplates,
    };
    const limit = map[limitKey];
    if (limit === undefined || limit === -1) return;
    if (requestedTotal > limit) {
      throw new ForbiddenException(
        `Your current plan allows up to ${limit} ${limitKey}. Upgrade your subscription to add more.`,
      );
    }
  }

  async assertFeatureEnabled(
    actor: ActorContext,
    featureKey: keyof PlanFeatures,
  ): Promise<void> {
    const entitlements = await this.getActorEntitlements(actor);
    if (!entitlements.features) return;
    if (entitlements.features[featureKey] === false) {
      throw new ForbiddenException(
        `Feature "${featureKey}" is not included in your current subscription plan.`,
      );
    }
  }
}
