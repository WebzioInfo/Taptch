import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { UserProfileService, detectImageMimeFromBuffer } from '../modules/auth/user-profile.service';

describe('UserProfileService', () => {
  const actor = {
    userId: 'user_123',
    orgId: null,
    role: 'user',
    isAdmin: false,
  };

  const baseUserRow = {
    id: 'user_123',
    name: 'Alex Morgan',
    email: 'alex@example.com',
    emailVerified: true,
    image: 'https://res.cloudinary.com/demo/image/upload/v1/taptch/profiles/user_123_old.webp',
    systemRole: 'user',
    accountType: 'personal',
    personalNfcToken: 'secret_token_should_not_leak',
    activeProfileId: 'prof_1',
    twoFactorEnabled: false,
    phoneNumber: '+91 9876543210',
    phoneNumberVerified: false,
    place: 'Bengaluru',
    business: null,
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };

  let mockDb: any;
  let mockCloudinary: any;
  let mockEmailService: any;
  let service: UserProfileService;

  beforeEach(() => {
    mockDb = {
      select: vi.fn(),
      update: vi.fn(),
      insert: vi.fn(),
      delete: vi.fn(),
    };

    mockCloudinary = {
      uploadBuffer: vi.fn(),
      deleteByPublicId: vi.fn().mockResolvedValue(true),
      extractPublicIdFromUrl: vi.fn().mockReturnValue('taptch/profiles/user_123_old'),
    };

    mockEmailService = {
      sendOtpEmail: vi.fn().mockResolvedValue({ messageId: 'msg_1' }),
    };

    service = new UserProfileService(
      { db: mockDb } as any,
      mockCloudinary,
      mockEmailService,
    );
  });

  function mockSelectSequence(results: any[][]) {
    let callIdx = 0;
    mockDb.select.mockImplementation(() => {
      const rows = results[callIdx++] ?? [];
      return {
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue(rows),
          }),
        }),
      };
    });
  }

  it('detectImageMimeFromBuffer validates JPEG, PNG, and WebP magic bytes and rejects invalid payloads', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = Buffer.from('RIFF\x00\x00\x00\x00WEBP');
    const fakeSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

    expect(detectImageMimeFromBuffer(jpeg)).toBe('image/jpeg');
    expect(detectImageMimeFromBuffer(png)).toBe('image/png');
    expect(detectImageMimeFromBuffer(webp)).toBe('image/webp');
    expect(detectImageMimeFromBuffer(fakeSvg)).toBeNull();
  });

  it('getProfile returns only safe user fields without internal tokens or storage keys', async () => {
    mockSelectSequence([[baseUserRow], []]);

    const profile = await service.getProfile(actor);

    expect(profile.id).toBe('user_123');
    expect(profile.name).toBe('Alex Morgan');
    expect(profile.email).toBe('alex@example.com');
    expect((profile as any).personalNfcToken).toBeUndefined();
    expect((profile as any).imagePublicId).toBeUndefined();
  });

  it('updateProfile rejects silent email changes without OTP verification', async () => {
    mockSelectSequence([[baseUserRow]]);

    await expect(
      service.updateProfile(actor, { name: 'Alex Morgan', email: 'hacker@example.com' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('uploadProfileImage rejects spoofed MIME types where magic bytes do not match', async () => {
    const fakePng = Buffer.from('<svg>not a png</svg>');

    await expect(
      service.uploadProfileImage(actor, {
        buffer: fakePng,
        mimetype: 'image/png',
        size: fakePng.length,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockCloudinary.uploadBuffer).not.toHaveBeenCalled();
  });

  it('uploadProfileImage uploads to taptch/profiles, saves secure_url + publicId, and deletes previous image', async () => {
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 1]);
    const newUrl = 'https://res.cloudinary.com/demo/image/upload/v2/taptch/profiles/user_123_new.png';
    const newPublicId = 'taptch/profiles/user_123_new';

    mockSelectSequence([[baseUserRow], []]);
    mockCloudinary.uploadBuffer.mockResolvedValueOnce({
      secureUrl: newUrl,
      publicId: newPublicId,
    });
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([
            { ...baseUserRow, image: newUrl },
          ]),
        }),
      }),
    });

    const updated = await service.uploadProfileImage(actor, {
      buffer: validPng,
      mimetype: 'image/png',
      size: validPng.length,
    });

    expect(mockCloudinary.uploadBuffer).toHaveBeenCalledWith(
      validPng,
      'image/png',
      expect.objectContaining({ folder: 'taptch/profiles' }),
    );
    expect(mockCloudinary.deleteByPublicId).toHaveBeenCalledWith('taptch/profiles/user_123_old');
    expect(updated.image).toBe(newUrl);
  });

  it('removeProfileImage clears image and deletes previous Cloudinary asset', async () => {
    mockSelectSequence([[baseUserRow], []]);
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([
            { ...baseUserRow, image: null },
          ]),
        }),
      }),
    });

    const updated = await service.removeProfileImage(actor);

    expect(updated.image).toBeNull();
    expect(mockCloudinary.deleteByPublicId).toHaveBeenCalledWith('taptch/profiles/user_123_old');
  });

  it('requestEmailChange rejects duplicate email belonging to another user', async () => {
    mockSelectSequence([[baseUserRow], [{ id: 'other_user' }]]);

    await expect(
      service.requestEmailChange(actor, { newEmail: 'taken@example.com' }),
    ).rejects.toThrow(ConflictException);
  });

  it('getProfile throws NotFoundException for suspended users', async () => {
    mockSelectSequence([[{ ...baseUserRow, status: 'suspended' }]]);

    await expect(service.getProfile(actor)).rejects.toThrow(NotFoundException);
  });
});
