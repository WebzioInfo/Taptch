import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as path from 'path';
import * as dotenv from 'dotenv';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { eq, inArray } from 'drizzle-orm';
import * as schema from '../database/schema';
import { AdminService } from '../modules/admin/admin.service';
import { EntitlementsService } from '../modules/entitlements/entitlements.service';
import {
  DEFAULT_PLAN_FEATURES as DEFAULT_FEATURES,
  DEFAULT_PLAN_LIMITS as DEFAULT_LIMITS,
  createPlanSchema,
  updatePlanSchema,
} from '../modules/admin/plans-validation';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)('Plans & Subscriptions Real PostgreSQL Integration', () => {
  let sql: postgres.Sql;
  let db: any;
  let adminService: AdminService;
  let entitlementsService: EntitlementsService;

  const createdPlanIds: string[] = [];
  const testRunTag = Date.now().toString(36);
  const personalUserId = `usr_plan_pers_${testRunTag}`;
  const businessUserId = `usr_plan_biz_${testRunTag}`;
  const adminActor: any = {
    userId: 'usr-superadmin-001',
    role: 'super_admin',
    isAdmin: true,
    email: 'admin@taptch.com',
  };

  beforeAll(async () => {
    sql = postgres(process.env.DATABASE_URL!, { prepare: false });
    db = drizzle(sql, { schema });
    const dbServiceMock: any = {
      db,
      withActor: async (_actor: any, fn: any) => fn(db),
    };
    adminService = new AdminService(dbServiceMock);
    entitlementsService = new EntitlementsService(dbServiceMock);

    await db.insert(schema.users).values([
      {
        id: personalUserId,
        email: `plan-pers-${testRunTag}@test.taptch.local`,
        name: 'Plan Personal Tester',
        accountType: 'personal',
        role: 'user',
        emailVerified: true,
      },
      {
        id: businessUserId,
        email: `plan-biz-${testRunTag}@test.taptch.local`,
        name: 'Plan Business Tester',
        accountType: 'business',
        role: 'user',
        emailVerified: true,
      },
    ]);
  });

  afterAll(async () => {
    if (!db) return;
    await db.delete(schema.planAssignmentHistory).where(inArray(schema.planAssignmentHistory.userId, [personalUserId, businessUserId])).catch(() => {});
    await db.delete(schema.tenantSubscriptions).where(inArray(schema.tenantSubscriptions.userId, [personalUserId, businessUserId])).catch(() => {});
    if (createdPlanIds.length > 0) {
      await db.delete(schema.plans).where(inArray(schema.plans.id, createdPlanIds)).catch(() => {});
    }
    await db.delete(schema.users).where(inArray(schema.users.id, [personalUserId, businessUserId])).catch(() => {});
    await sql.end();
  });

  it('20. Preserves all 8 existing seeded plans and existing subscriptions', async () => {
    const res = await adminService.getPlansAndSubscriptions();
    const ids = res.plans.map((p: any) => p.id);
    for (const expected of ['free', 'pro', 'business', 'enterprise', 'nano', 'micro', 'mini', 'max']) {
      expect(ids).toContain(expected);
    }
    const existingSub = res.subscriptions.items.find((s: any) => s.id === 'sub-apex-business');
    expect(existingSub).toBeDefined();
  });

  it('1-9. Creates Free, Monthly, Yearly, Lifetime plans for Personal, Business, and Both with full limits & features', async () => {
    const freePayload = createPlanSchema.parse({
      name: `Test Free ${testRunTag}`,
      code: `TEST_FREE_${testRunTag}`,
      description: 'Free personal test plan',
      accountType: 'PERSONAL',
      price: 0,
      currency: 'INR',
      billingType: 'FREE',
      trialDays: 0,
      isActive: true,
      isPublic: true,
      isFeatured: false,
      displayOrder: 90,
      limits: { ...DEFAULT_LIMITS, profiles: 2, nfcCards: 1 },
      features: { ...DEFAULT_FEATURES, multipleProfiles: true },
      settings: { renewalEnabled: false },
    });
    const freePlan = await adminService.createPlan(freePayload, adminActor);
    createdPlanIds.push(freePlan.id);
    expect(freePlan.billingType).toBe('FREE');
    expect(freePlan.limits?.profiles).toBe(2);

    const monthlyPayload = createPlanSchema.parse({
      name: `Test Monthly Biz ${testRunTag}`,
      code: `TEST_MO_${testRunTag}`,
      description: 'Monthly business test plan',
      accountType: 'BUSINESS',
      price: 499,
      currency: 'INR',
      billingType: 'MONTHLY',
      billingDuration: 1,
      trialDays: 7,
      isActive: true,
      isPublic: true,
      isFeatured: true,
      displayOrder: 91,
      limits: { ...DEFAULT_LIMITS, profiles: -1, nfcCards: 25, teamMembers: 15, businesses: 5, galleryItems: 40, catalogueItems: 50, videos: 10, customTemplates: 5 },
      features: { ...DEFAULT_FEATURES, companyProfile: true, teamManagement: true, multipleTeamMembers: true, productCatalogue: true, videoSupport: true, prioritySupport: true },
      settings: { renewalEnabled: true },
      adminNotes: 'Monthly test note',
    });
    const monthlyPlan = await adminService.createPlan(monthlyPayload, adminActor);
    createdPlanIds.push(monthlyPlan.id);
    expect(monthlyPlan.limits?.profiles).toBe(-1);
    expect(monthlyPlan.features?.teamManagement).toBe(true);

    const yearlyPayload = createPlanSchema.parse({
      name: `Test Yearly Both ${testRunTag}`,
      code: `TEST_YR_${testRunTag}`,
      description: 'Yearly plan for both account types',
      accountType: 'BOTH',
      price: 1999,
      currency: 'INR',
      billingType: 'YEARLY',
      billingDuration: 12,
      trialDays: 14,
      isActive: true,
      isPublic: true,
      isFeatured: false,
      displayOrder: 92,
      limits: { ...DEFAULT_LIMITS, profiles: 5, nfcCards: 5, teamMembers: 3 },
      features: { ...DEFAULT_FEATURES, multipleProfiles: true, advancedTemplates: true, leadCapture: true },
      settings: { renewalEnabled: true },
    });
    const yearlyPlan = await adminService.createPlan(yearlyPayload, adminActor);
    createdPlanIds.push(yearlyPlan.id);
    expect(yearlyPlan.accountType).toBe('BOTH');

    const lifetimePayload = createPlanSchema.parse({
      name: `Test Lifetime ${testRunTag}`,
      code: `TEST_LIFE_${testRunTag}`,
      description: 'Lifetime personal plan',
      accountType: 'PERSONAL',
      price: 4999,
      currency: 'INR',
      billingType: 'LIFETIME',
      trialDays: 0,
      isActive: true,
      isPublic: false,
      isFeatured: false,
      displayOrder: 93,
      limits: { ...DEFAULT_LIMITS, profiles: 10, nfcCards: 10 },
      features: { ...DEFAULT_FEATURES, customBranding: true, advancedAnalytics: true },
      settings: { renewalEnabled: false },
    });
    const lifetimePlan = await adminService.createPlan(lifetimePayload, adminActor);
    createdPlanIds.push(lifetimePlan.id);
    expect(lifetimePlan.billingType).toBe('LIFETIME');

    // Duplicate code rejection
    await expect(adminService.createPlan(lifetimePayload, adminActor)).rejects.toThrow(ConflictException);
  });

  it('10-12. Edits a plan and persists all modified fields in PostgreSQL', async () => {
    const targetId = createdPlanIds[2]; // yearly plan
    const updatedPayload = updatePlanSchema.parse({
      name: `Updated Yearly ${testRunTag}`,
      code: `TEST_YR_${testRunTag}`,
      description: 'Updated yearly description',
      detailedDescription: 'Full updated details',
      accountType: 'BOTH',
      price: 2499,
      currency: 'INR',
      billingType: 'YEARLY',
      billingDuration: 12,
      trialDays: 0,
      isActive: true,
      isPublic: true,
      isFeatured: true,
      displayOrder: 95,
      limits: { ...DEFAULT_LIMITS, profiles: 8, nfcCards: 12, teamMembers: 6 },
      features: { ...DEFAULT_FEATURES, multipleProfiles: true, brochureDownload: true, dedicatedSupport: true },
      settings: { renewalEnabled: true },
      adminNotes: 'Updated note',
    });

    const updated = await adminService.updatePlan(targetId, updatedPayload, adminActor);
    expect(updated.price).toBe(2499);
    expect(updated.limits?.profiles).toBe(8);
    expect(updated.features?.dedicatedSupport).toBe(true);

    const reloaded = await adminService.getPlansAndSubscriptions();
    const found = reloaded.plans.find((p: any) => p.id === targetId);
    expect(found.name).toBe(`Updated Yearly ${testRunTag}`);
    expect(found.limits.nfcCards).toBe(12);
    expect(found.adminNotes).toBe('Updated note');
  });

  it('13-19. Assigns plans, rejects incompatible accounts, manages lifecycle, and enforces entitlements', async () => {
    const personalPlanId = createdPlanIds[0]; // PERSONAL
    const businessPlanId = createdPlanIds[1]; // BUSINESS

    // 15. Reject assigning PERSONAL plan to BUSINESS user & BUSINESS plan to PERSONAL user
    await expect(
      adminService.assignSubscription({ userId: businessUserId, planId: personalPlanId, status: 'active', assignmentType: 'MANUAL' }, adminActor),
    ).rejects.toThrow(BadRequestException);

    await expect(
      adminService.assignSubscription({ userId: personalUserId, planId: businessPlanId, status: 'active', assignmentType: 'MANUAL' }, adminActor),
    ).rejects.toThrow(BadRequestException);

    // 13. Assign PERSONAL plan to Personal user
    const persAssign = await adminService.assignSubscription(
      { userId: personalUserId, planId: personalPlanId, status: 'active', assignmentType: 'FREE', assignmentReason: 'Test personal' },
      adminActor,
    );
    expect(persAssign.success).toBe(true);

    // 14. Assign BUSINESS plan to Business user
    const bizAssign = await adminService.assignSubscription(
      { userId: businessUserId, planId: businessPlanId, status: 'active', assignmentType: 'MANUAL', assignmentReason: 'Test business' },
      adminActor,
    );
    expect(bizAssign.success).toBe(true);

    // 19. Entitlement enforcement via EntitlementsService
    const persEnt = await entitlementsService.getActorEntitlements({ userId: personalUserId, role: 'user' } as any);
    expect(persEnt.maxProfiles).toBe(2);
    await expect(entitlementsService.assertWithinLimit({ userId: personalUserId, role: 'user' } as any, 'profiles', 3)).rejects.toThrow(ForbiddenException);
    await expect(entitlementsService.assertFeatureEnabled({ userId: personalUserId, role: 'user' } as any, 'teamManagement')).rejects.toThrow(ForbiddenException);

    const bizEnt = await entitlementsService.getActorEntitlements({ userId: businessUserId, role: 'user' } as any);
    expect(bizEnt.maxProfiles).toBe(-1); // Unlimited!
    await expect(entitlementsService.assertWithinLimit({ userId: businessUserId, role: 'user' } as any, 'profiles', 999)).resolves.toBeUndefined();

    // 16 & 17. Extend, Suspend, Reactivate
    const subId = bizAssign.subscription.id;
    const extended = await adminService.updateSubscriptionLifecycle(subId, { action: 'extend', extendDays: 45 }, adminActor);
    expect(extended.validUntil).toBeTruthy();

    const suspended = await adminService.updateSubscriptionLifecycle(subId, { action: 'suspend' }, adminActor);
    expect(suspended.status).toBe('suspended');

    const reactivated = await adminService.updateSubscriptionLifecycle(subId, { action: 'reactivate' }, adminActor);
    expect(reactivated.status).toBe('active');

    // 18. Expiry handling: expire subscription -> EntitlementsService treats as expired and falls back
    await adminService.updateSubscriptionLifecycle(
      persAssign.subscription.id,
      { action: 'extend', validUntil: new Date(Date.now() - 86400000).toISOString() },
      adminActor,
    );
    const expiredEnt = await entitlementsService.getActorEntitlements({ userId: personalUserId, role: 'user' } as any);
    expect(expiredEnt.isExpired).toBe(true);
  });
});
