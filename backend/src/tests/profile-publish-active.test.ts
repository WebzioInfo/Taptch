import { describe, it, expect, vi } from 'vitest';
import { ProfilesService } from '../modules/profiles/profiles.service';

function makeService(initialActiveProfileId: string | null) {
  const userUpdateSet = vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) });
  const profileUpdateSet = vi.fn().mockImplementation((payload: any) => ({
    where: vi.fn().mockReturnValue({
      returning: vi.fn().mockResolvedValue([
        {
          id: 'p1',
          slug: 'alex-1',
          ownerId: 'u1',
          profileType: 'personal',
          status: 'PUBLISHED',
          isActive: Boolean(payload.isActive),
        },
      ]),
    }),
  }));

  const tx = {
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([{ activeProfileId: initialActiveProfileId }]),
        }),
      }),
    }),
    update: vi.fn().mockImplementation((table: any) => {
      // users table has activeProfileId, profiles table has status
      if (table && 'activeProfileId' in table) {
        return { set: userUpdateSet };
      }
      return { set: profileUpdateSet };
    }),
  };

  const dbService = {
    withActor: vi.fn().mockImplementation(async (_actor: any, fn: any) => fn(tx)),
  } as any;

  const redisService = {
    del: vi.fn().mockResolvedValue(undefined),
    set: vi.fn().mockResolvedValue(undefined),
  } as any;

  const service = new ProfilesService(dbService, redisService);
  vi.spyOn(service, 'findOne').mockResolvedValue({
    id: 'p1',
    slug: 'alex-1',
    ownerId: 'u1',
    profileType: 'personal',
    status: 'DRAFT',
    isActive: false,
    displayName: 'Alex',
    headline: null,
    bio: null,
    avatarUrl: null,
    coverUrl: null,
    phone: null,
    whatsapp: null,
    email: null,
    website: null,
    address: null,
    templateId: 'cinematic-noir',
    themeId: 'cinematic-noir',
    customTemplate: null,
    customFields: {},
    themeConfig: {},
    socialLinks: [],
    sections: [],
    businesses: [],
    catalogue: [],
  } as any);
  vi.spyOn(service, 'findBySlug').mockResolvedValue({
    id: 'p1',
    slug: 'alex-1',
    displayName: 'Alex',
    status: 'DRAFT',
  } as any);

  return { service, userUpdateSet, profileUpdateSet };
}

describe('ProfilesService.publish personal active-profile auto-activation', () => {
  it('activates the first published personal profile when user has no activeProfileId', async () => {
    const { service, userUpdateSet, profileUpdateSet } = makeService(null);

    const res = await service.publish({ userId: 'u1', isAdmin: false } as any, 'p1');

    expect(profileUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PUBLISHED', isActive: true }),
    );
    expect(userUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({ activeProfileId: 'p1' }),
    );
    expect(res.isActive).toBe(true);
  });

  it('does not overwrite an existing activeProfileId when publishing another personal profile', async () => {
    const { service, userUpdateSet, profileUpdateSet } = makeService('p-existing');

    const res = await service.publish({ userId: 'u1', isAdmin: false } as any, 'p1');

    expect(profileUpdateSet).toHaveBeenCalledWith(
      expect.not.objectContaining({ isActive: true }),
    );
    expect(userUpdateSet).not.toHaveBeenCalled();
    expect(res.isActive).toBe(false);
  });
});
