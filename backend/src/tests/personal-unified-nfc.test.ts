import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { ensurePersonalNfcToken, resolveCanonicalCardNfcUrl } from '../modules/auth/personal-nfc';
import { ProfilesService } from '../modules/profiles/profiles.service';
import { CardsService } from '../modules/cards/cards.service';

describe('Personal Account: Single Active Profile & Unified NFC URL', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ensurePersonalNfcToken generates one permanent token and reuses it without changing', async () => {
    let storedToken: string | null = null;

    const db: any = {
      select: vi.fn().mockImplementation(() => ({
        from: () => ({
          where: () => ({
            limit: () => Promise.resolve([{ personalNfcToken: storedToken }]),
          }),
        }),
      })),
      update: vi.fn().mockImplementation(() => ({
        set: (vals: any) => ({
          where: () => ({
            returning: () => {
              storedToken = vals.personalNfcToken;
              return Promise.resolve([{ personalNfcToken: storedToken }]);
            },
          }),
        }),
      })),
    };

    const first = await ensurePersonalNfcToken(db, 'user_1');
    expect(first.token).toBeTruthy();
    expect(first.url).toContain(first.token);

    const second = await ensurePersonalNfcToken(db, 'user_1');
    expect(second.token).toBe(first.token);
    expect(second.url).toBe(first.url);
  });

  it('activatePersonalProfile atomically switches active profile and rejects unauthorized or business profiles', async () => {
    const updates: any[] = [];
    const makeTx = (profileRow: any) => ({
      select: vi.fn().mockImplementation(() => ({
        from: () => ({
          where: () => ({
            for: () => ({
              limit: () => Promise.resolve(profileRow ? [profileRow] : []),
            }),
          }),
        }),
      })),
      update: vi.fn().mockImplementation(() => ({
        set: (vals: any) => ({
          where: () => {
            updates.push(vals);
            return Promise.resolve([]);
          },
        }),
      })),
    });

    // 1. Unauthorized user cannot activate another user's profile
    const svcForbidden = new ProfilesService(
      { db: { transaction: (cb: any) => cb(makeTx({ id: 'p_1', ownerId: 'user_1', profileType: 'personal', status: 'PUBLISHED' })) } } as any,
      { del: vi.fn() } as any,
      {} as any,
    );
    await expect(
      svcForbidden.activatePersonalProfile({ userId: 'user_2', orgId: null, role: 'user', isAdmin: false }, 'p_1'),
    ).rejects.toThrow(ForbiddenException);

    // 2. Business profile rejected
    const svcBiz = new ProfilesService(
      { db: { transaction: (cb: any) => cb(makeTx({ id: 'p_biz', ownerId: 'user_1', profileType: 'business', status: 'PUBLISHED' })) } } as any,
      { del: vi.fn() } as any,
      {} as any,
    );
    await expect(
      svcBiz.activatePersonalProfile({ userId: 'user_1', orgId: null, role: 'user', isAdmin: false }, 'p_biz'),
    ).rejects.toThrow(BadRequestException);

    // 3. Valid personal profile switch deactivates others then activates target
    const svcOk = new ProfilesService(
      { db: { transaction: (cb: any) => cb(makeTx({ id: 'p_2', ownerId: 'user_1', profileType: 'personal', status: 'PUBLISHED', slug: 'john-two' })) } } as any,
      { del: vi.fn() } as any,
      {} as any,
    );
    const res = await svcOk.activatePersonalProfile({ userId: 'user_1', orgId: null, role: 'user', isAdmin: false }, 'p_2');
    expect(res).toMatchObject({ success: true, id: 'p_2', isActive: true });
    expect(updates[0]).toMatchObject({ isActive: false });
    expect(updates[1]).toMatchObject({ isActive: true });
  });

  it('resolvePublicNfcToken resolves permanent personal NFC token to whichever profile is active', async () => {
    let activeSlug = 'john-a';

    const db: any = {
      select: vi.fn().mockImplementation(() => ({
        from: (table: any) => ({
          where: () => ({
            limit: () => {
              // First query is users.personalNfcToken
              if (table?.personalNfcToken) {
                return Promise.resolve([{ id: 'user_1', status: 'active' }]);
              }
              // Second query is active personal profile
              return Promise.resolve(
                activeSlug
                  ? [{ id: `prof_${activeSlug}`, slug: activeSlug, status: 'PUBLISHED', profileType: 'personal', templateId: 'cinematic-noir' }]
                  : [],
              );
            },
          }),
        }),
      })),
    };

    const cardsService = new CardsService({ db } as any);

    const resA = await cardsService.resolvePublicNfcToken('k8m2p9x4');
    expect(resA).toMatchObject({ status: 'active', destinationUrl: '/p/john-a', profileSlug: 'john-a' });

    activeSlug = 'john-b';
    const resB = await cardsService.resolvePublicNfcToken('k8m2p9x4');
    expect(resB).toMatchObject({ status: 'active', destinationUrl: '/p/john-b', profileSlug: 'john-b' });

    activeSlug = '';
    const resNone = await cardsService.resolvePublicNfcToken('k8m2p9x4');
    expect(resNone).toMatchObject({ status: 'no_active_profile', destinationUrl: null });
  });

  it('resolveCanonicalCardNfcUrl returns permanent account URL for personal cards and preserves business URLs', async () => {
    const dbPersonal: any = {
      select: vi.fn().mockImplementation(() => ({
        from: () => ({
          where: () => ({
            limit: () =>
              Promise.resolve([
                {
                  id: 'u_pers',
                  accountType: 'personal',
                  business: null,
                  personalNfcToken: '1234abcd',
                },
              ]),
          }),
        }),
      })),
    };

    const personalRes = await resolveCanonicalCardNfcUrl(dbPersonal, {
      userId: 'u_pers',
      organizationId: null,
      fallbackNfcUrl: 'https://taptch.com/OLD123',
      fallbackCardCode: 'OLD123',
    });
    expect(personalRes.isPersonal).toBe(true);
    expect(personalRes.token).toBe('1234abcd');
    expect(personalRes.url).toContain('/1234abcd');

    const bizRes = await resolveCanonicalCardNfcUrl(dbPersonal, {
      userId: 'u_biz',
      organizationId: 'org_1',
      fallbackNfcUrl: 'https://taptch.com/BIZ999',
      fallbackCardCode: 'BIZ999',
    });
    expect(bizRes.isPersonal).toBe(false);
    expect(bizRes.url).toBe('https://taptch.com/BIZ999');
  });
});
