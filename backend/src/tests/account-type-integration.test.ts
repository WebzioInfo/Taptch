import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { sql } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import * as schema from '../database/schema';
import { AuthService } from '../modules/auth/auth.service';
import { ProfilesService } from '../modules/profiles/profiles.service';
import { EntitlementsService } from '../modules/entitlements/entitlements.service';
import { AdminService } from '../modules/admin/admin.service';
import { ActivityLogService } from '../modules/admin/activity-log.service';
import { ForbiddenException } from '@nestjs/common';
import type { ActorContext } from '../common/types';

describe('Account Type Integration (Personal, Business, Admin & Security)', () => {
  let db: any;
  let dbService: any;
  let authService: AuthService;
  let profilesService: ProfilesService;
  let entitlementsService: EntitlementsService;
  let adminService: AdminService;

  const personalActor: ActorContext = { userId: 'usr_pers_1', orgId: null, role: 'user', isAdmin: false };
  const businessActor: ActorContext = { userId: 'usr_essar_1', orgId: null, role: 'user', isAdmin: false };

  beforeAll(async () => {
    const pglite = new PGlite();
    db = drizzle(pglite, { schema });

    const migrationsDir = path.resolve(__dirname, '../database/migrations');
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      await pglite.exec(migrationSql);
    }

    dbService = {
      db,
      withActor: async (_actor: ActorContext, fn: (tx: any) => Promise<any>) => {
        return db.transaction(async (tx: any) => {
          await tx.execute(sql`SELECT set_config('app.current_user_id', ${_actor.userId}, true)`);
          await tx.execute(sql`SELECT set_config('app.is_admin', ${_actor.isAdmin ? 'true' : 'false'}, true)`);
          return fn(tx);
        });
      },
    };

    const redisStub = {
      get: async () => null,
      set: async () => undefined,
      del: async () => undefined,
    } as any;

    entitlementsService = new EntitlementsService(dbService);
    authService = new AuthService(dbService, redisStub, undefined as any);
    profilesService = new ProfilesService(dbService, redisStub, entitlementsService);
    adminService = new AdminService(dbService, redisStub, new ActivityLogService(dbService));

    // Seed Personal user, legacy Business user (ESSAR ENTERPRISES with business profile), and Admin
    await db.insert(schema.users).values([
      {
        id: 'usr_pers_1',
        name: 'Personal User',
        email: 'personal@taptch.test',
        systemRole: 'user',
        accountType: 'personal',
        status: 'active',
        emailVerified: true,
      },
      {
        id: 'usr_essar_1',
        name: 'ESSAR ENTERPRISES',
        email: 'shareefblr@taptch.test',
        systemRole: 'user',
        accountType: null, // Simulate legacy NULL before backfill
        status: 'active',
        emailVerified: true,
      },
    ]);

    await db.insert(schema.profiles).values({
      id: 'prof_essar_existing',
      ownerId: 'usr_essar_1',
      slug: 'essar-main',
      displayName: 'ESSAR ENTERPRISES',
      profileType: 'business',
      templateId: 'dark-premium',
      themeId: 'dark-premium',
      status: 'PUBLISHED',
    });

    // Run migration 0036 backfill idempotency check
    const backfillSql = fs.readFileSync(
      path.join(migrationsDir, '0036_backfill_user_account_type.sql'),
      'utf-8',
    );
    await pglite.exec(backfillSql);
  }, 30000);

  it('Test Case 1: Personal account creates/edits/deletes personal profile and is blocked from business profile', async () => {
    const ent = await entitlementsService.getActorEntitlements(personalActor);
    expect(ent.accountType).toBe('personal');

    await expect(
      profilesService.create(personalActor, {
        displayName: 'Fake Biz',
        slug: 'fake-biz-1',
        profileType: 'business',
        templateId: 'dark-premium',
      }),
    ).rejects.toThrow(ForbiddenException);

    const created = await profilesService.create(personalActor, {
      displayName: 'Personal Card',
      slug: 'pers-card-1',
      templateId: 'cinematic-noir',
    });
    expect(created.profileType).toBe('personal');

    await expect(
      profilesService.update(personalActor, created.id, { profileType: 'business' }),
    ).rejects.toThrow(ForbiddenException);

    const updated = await profilesService.update(personalActor, created.id, {
      displayName: 'Personal Card Updated',
    });
    expect(updated.displayName).toBe('Personal Card Updated');

    await profilesService.remove(personalActor, created.id);
  });

  it('Test Case 2: Business account (ESSAR ENTERPRISES) resolves as business, creates business profile, and rejects personal profile', async () => {
    const ent = await entitlementsService.getActorEntitlements(businessActor);
    expect(ent.accountType).toBe('business');

    await expect(
      profilesService.create(businessActor, {
        displayName: 'Wrong Personal',
        slug: 'wrong-pers-1',
        profileType: 'personal',
        templateId: 'cinematic-noir',
      }),
    ).rejects.toThrow(ForbiddenException);

    const created = await profilesService.create(businessActor, {
      displayName: 'ESSAR Branch 2',
      slug: 'essar-branch-2',
    });
    expect(created.profileType).toBe('business');
    expect(created.templateId).toBe('corporate-business');

    const updated = await profilesService.update(businessActor, created.id, {
      displayName: 'ESSAR Branch 2 Updated',
    });
    expect(updated.displayName).toBe('ESSAR Branch 2 Updated');

    await profilesService.remove(businessActor, created.id);
  });

  it('Test Case 3: Admin getAllUsers returns accountType, filters personal vs business, and getUserDetails includes accountType', async () => {
    const allRes = await adminService.getAllUsers(undefined, 'ALL', 'ALL', { page: 1, pageSize: 20 });
    expect(allRes.total).toBe(2);

    const bizOnly = await adminService.getAllUsers(undefined, 'ALL', 'ALL', {
      accountType: 'business',
      page: 1,
      pageSize: 20,
    });
    expect(bizOnly.items).toHaveLength(1);
    expect(bizOnly.items[0].name).toBe('ESSAR ENTERPRISES');
    expect(bizOnly.items[0].accountType).toBe('business');

    const persOnly = await adminService.getAllUsers(undefined, 'ALL', 'ALL', {
      accountType: 'personal',
      page: 1,
      pageSize: 20,
    });
    expect(persOnly.items).toHaveLength(1);
    expect(persOnly.items[0].accountType).toBe('personal');

    const detail = await adminService.getUserDetails('usr_essar_1');
    expect(detail.user.accountType).toBe('business');
    expect(detail.profiles[0].profileType).toBe('business');
  });

  it('Test Case 4: Security — Personal account cannot access or mutate Business profile (IDOR protection)', async () => {
    await expect(profilesService.findOne(personalActor, 'prof_essar_existing')).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      profilesService.update(personalActor, 'prof_essar_existing', { displayName: 'Hacked' }),
    ).rejects.toThrow(ForbiddenException);
    await expect(profilesService.remove(personalActor, 'prof_essar_existing')).rejects.toThrow(
      ForbiddenException,
    );
  });
});
