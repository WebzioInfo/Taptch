import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import {
  ENFORCE_PLAN_PROFILE_LIMITS,
  EntitlementsService,
  PERSONAL_PROFILE_LIMIT,
} from '../modules/entitlements/entitlements.service';
import { ProfilesService } from '../modules/profiles/profiles.service';

describe('Temporary Personal Profile Limit (3 profiles, plan limits bypassed)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exports ENFORCE_PLAN_PROFILE_LIMITS = false and PERSONAL_PROFILE_LIMIT = 3', () => {
    expect(ENFORCE_PLAN_PROFILE_LIMITS).toBe(false);
    expect(PERSONAL_PROFILE_LIMIT).toBe(3);
  });

  it('EntitlementsService returns maxProfiles = 3 for personal accounts and leaves business accounts unchanged', async () => {
    const makeDb = (accountType: 'personal' | 'business') => ({
      select: vi.fn().mockImplementation(() => ({
        from: () => ({
          where: () => ({
            orderBy: () => ({ limit: async () => [] }),
            limit: () =>
              Promise.resolve([
                accountType === 'business'
                  ? { id: 'u_biz', accountType: 'business', business: 'Acme' }
                  : { id: 'u_pers', accountType: 'personal', business: null },
              ]),
          }),
        }),
      })),
    });

    const persSvc = new EntitlementsService({ db: makeDb('personal') } as any);
    const persEnt = await persSvc.getActorEntitlements({
      userId: 'u_pers',
      orgId: null,
      role: 'user',
      isAdmin: false,
    });
    expect(persEnt.maxProfiles).toBe(3);
    expect(persEnt.accountType).toBe('personal');

    const bizSvc = new EntitlementsService({ db: makeDb('business') } as any);
    const bizEnt = await bizSvc.getActorEntitlements({
      userId: 'u_biz',
      orgId: null,
      role: 'user',
      isAdmin: false,
    });
    expect(bizEnt.maxProfiles).toBe(20);
    expect(bizEnt.accountType).toBe('business');
  });

  it('ProfilesService.create rejects 4th personal profile with "You can create up to 3 profiles"', async () => {
    const db: any = {
      select: vi.fn().mockImplementation(() => ({
        from: () => ({
          where: () =>
            Promise.resolve([
              { id: 'p1', status: 'PUBLISHED' },
              { id: 'p2', status: 'PUBLISHED' },
              { id: 'p3', status: 'DRAFT' },
            ]),
        }),
      })),
    };

    const entitlementsService: any = {
      getActorEntitlements: vi.fn().mockResolvedValue({
        tier: 'nano',
        maxProfiles: 3,
        maxCards: 1,
        accountType: 'personal',
      }),
    };

    const profilesService = new ProfilesService(
      { db } as any,
      { del: vi.fn() } as any,
      entitlementsService,
    );

    await expect(
      profilesService.create(
        { userId: 'u_pers', orgId: null, role: 'user', isAdmin: false },
        { displayName: 'Fourth Profile', username: 'fourth-profile' },
      ),
    ).rejects.toThrow(new ForbiddenException('You can create up to 3 profiles'));
  });
});
