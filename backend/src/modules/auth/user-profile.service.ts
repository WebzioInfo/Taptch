import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
  Optional,
} from '@nestjs/common';
import { z } from 'zod/v3';
import { and, eq, gt, ne, sql } from 'drizzle-orm';
import * as crypto from 'crypto';
import { DatabaseService } from '../../database/database.service';
import * as schema from '../../database/schema';
import type { ActorContext } from '../../common/types';
import { CloudinaryStorageService } from '../uploads/cloudinary-storage.service';
import { EmailService } from './email.service';
import { resolveUserAccountType } from './account-type';
import { NotificationsService } from '../notifications/notifications.service';

const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const updateUserProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must not exceed 120 characters.'),
  phoneNumber: z
    .union([z.string(), z.null()])
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      const trimmed = val.trim();
      return trimmed.length > 0 ? trimmed : null;
    })
    .refine(
      (val) =>
        val === undefined ||
        val === null ||
        (/^[+\d\s().-]{6,24}$/.test(val) && val.replace(/\D/g, '').length >= 6),
      'Enter a valid phone number.',
    ),
  place: z
    .union([z.string(), z.null()])
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      const trimmed = val.trim();
      return trimmed.length > 0 ? trimmed : null;
    })
    .refine(
      (val) => val === undefined || val === null || val.length <= 255,
      'Location must not exceed 255 characters.',
    ),
  business: z
    .union([z.string(), z.null()])
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      const trimmed = val.trim();
      return trimmed.length > 0 ? trimmed : null;
    })
    .refine(
      (val) => val === undefined || val === null || val.length <= 255,
      'Company / business name must not exceed 255 characters.',
    ),
  email: z.string().optional(),
});

const requestEmailChangeSchema = z.object({
  newEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(255, 'Email address is too long.'),
});

const verifyEmailChangeSchema = z.object({
  newEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.'),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
});

export interface SafeUserProfile {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  phoneNumber: string | null;
  phoneNumberVerified: boolean;
  place: string | null;
  business: string | null;
  accountType: 'personal' | 'business' | null;
  systemRole: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UploadedImageFile {
  buffer: Buffer;
  mimetype: string;
  originalname?: string;
  size: number;
}

export function detectImageMimeFromBuffer(
  buffer: Buffer,
): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (!buffer || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

@Injectable()
export class UserProfileService {
  private readonly logger = new Logger(UserProfileService.name);

  constructor(
    private readonly dbService: DatabaseService,
    private readonly cloudinaryStorage: CloudinaryStorageService,
    private readonly emailService: EmailService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  private async toSafeProfile(user: typeof schema.users.$inferSelect): Promise<SafeUserProfile> {
    const resolvedAccountType = await resolveUserAccountType(this.dbService.db, user);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      image: user.image || null,
      phoneNumber: user.phoneNumber || null,
      phoneNumberVerified: user.phoneNumberVerified,
      place: user.place || null,
      business: user.business || null,
      accountType: resolvedAccountType,
      systemRole: user.systemRole,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private async findActiveUserOrThrow(userId: string) {
    const rows = await this.dbService.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    const user = rows[0];
    if (!user || user.status === 'suspended' || user.status === 'deactivated') {
      throw new NotFoundException('User account not found.');
    }
    return user;
  }

  async getProfile(actor: ActorContext): Promise<SafeUserProfile> {
    const user = await this.findActiveUserOrThrow(actor.userId);
    return this.toSafeProfile(user);
  }

  async updateProfile(actor: ActorContext, rawPayload: unknown): Promise<SafeUserProfile> {
    const parsed = updateUserProfileSchema.safeParse(rawPayload);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || 'Invalid profile data.';
      throw new BadRequestException(firstError);
    }

    const user = await this.findActiveUserOrThrow(actor.userId);

    if (
      parsed.data.email !== undefined &&
      parsed.data.email.trim().toLowerCase() !== user.email.toLowerCase()
    ) {
      throw new BadRequestException(
        'Email updates require verification. Use the email verification flow to change your email address.',
      );
    }

    const updateFields: Partial<typeof schema.users.$inferInsert> = {
      name: parsed.data.name,
      updatedAt: new Date(),
    };

    if (parsed.data.phoneNumber !== undefined) {
      updateFields.phoneNumber = parsed.data.phoneNumber;
      if (parsed.data.phoneNumber !== user.phoneNumber) {
        updateFields.phoneNumberVerified = false;
      }
    }
    if (parsed.data.place !== undefined) {
      updateFields.place = parsed.data.place;
    }
    if (parsed.data.business !== undefined) {
      updateFields.business = parsed.data.business;
    }

    const [updated] = await this.dbService.db
      .update(schema.users)
      .set(updateFields)
      .where(eq(schema.users.id, actor.userId))
      .returning();

    if (!updated) {
      throw new NotFoundException('User account not found.');
    }

    if (this.notificationsService) {
      await this.notificationsService.emitToUser({
        userId: actor.userId,
        type: 'ACCOUNT_EMAIL_UPDATED',
        category: 'account',
        title: 'Email Address Updated',
        message: 'Your account email address was verified and updated.',
        resourceType: 'user',
        resourceId: actor.userId,
        actionUrl: '/profile',
        isCritical: true,
      });
    }

    return this.toSafeProfile(updated);
  }

  async uploadProfileImage(
    actor: ActorContext,
    file: UploadedImageFile | undefined,
  ): Promise<SafeUserProfile> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Please select an image file to upload.');
    }

    if (file.buffer.length > MAX_PROFILE_IMAGE_BYTES || file.size > MAX_PROFILE_IMAGE_BYTES) {
      throw new BadRequestException('Profile image must be 5 MB or smaller.');
    }

    const declaredMime = (file.mimetype || '').toLowerCase().trim();
    if (!ALLOWED_MIME_TYPES.has(declaredMime)) {
      throw new BadRequestException('Unsupported image type. Allowed formats: JPG, JPEG, PNG, WebP.');
    }

    const detectedMime = detectImageMimeFromBuffer(file.buffer);
    if (!detectedMime) {
      throw new BadRequestException(
        'Invalid image file content. Please upload a genuine JPG, JPEG, PNG, or WebP image.',
      );
    }

    const normalizedDeclared = declaredMime === 'image/jpg' ? 'image/jpeg' : declaredMime;
    if (normalizedDeclared !== detectedMime) {
      throw new BadRequestException(
        'Image file signature does not match its declared type.',
      );
    }

    const existingUser = await this.findActiveUserOrThrow(actor.userId);
    const previousPublicId = this.cloudinaryStorage.extractPublicIdFromUrl(existingUser.image);

    const publicId = `${actor.userId}_${crypto.randomUUID()}`;
    const uploaded = await this.cloudinaryStorage.uploadBuffer(file.buffer, detectedMime, {
      folder: 'taptch/profiles',
      publicId,
      maxWidth: 1024,
      maxHeight: 1024,
    });

    let updated: typeof schema.users.$inferSelect | undefined;
    try {
      const rows = await this.dbService.db
        .update(schema.users)
        .set({
          image: uploaded.secureUrl,
          updatedAt: new Date(),
        })
        .where(eq(schema.users.id, actor.userId))
        .returning();
      updated = rows[0];
    } catch (err) {
      await this.cloudinaryStorage.deleteByPublicId(uploaded.publicId);
      throw err;
    }

    if (!updated) {
      await this.cloudinaryStorage.deleteByPublicId(uploaded.publicId);
      throw new NotFoundException('User account not found.');
    }

    if (previousPublicId && previousPublicId !== uploaded.publicId) {
      await this.cloudinaryStorage.deleteByPublicId(previousPublicId);
    }

    return this.toSafeProfile(updated);
  }

  async removeProfileImage(actor: ActorContext): Promise<SafeUserProfile> {
    const existingUser = await this.findActiveUserOrThrow(actor.userId);
    const previousPublicId = this.cloudinaryStorage.extractPublicIdFromUrl(existingUser.image);

    const [updated] = await this.dbService.db
      .update(schema.users)
      .set({
        image: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, actor.userId))
      .returning();

    if (!updated) {
      throw new NotFoundException('User account not found.');
    }

    if (previousPublicId) {
      await this.cloudinaryStorage.deleteByPublicId(previousPublicId);
    }

    return this.toSafeProfile(updated);
  }

  async requestEmailChange(actor: ActorContext, rawPayload: unknown) {
    const parsed = requestEmailChangeSchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues[0]?.message || 'Enter a valid email address.');
    }

    const user = await this.findActiveUserOrThrow(actor.userId);
    const newEmail = parsed.data.newEmail;

    if (newEmail === user.email.toLowerCase()) {
      throw new BadRequestException('This is already your current email address.');
    }

    const existing = await this.dbService.db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(and(eq(schema.users.email, newEmail), ne(schema.users.id, actor.userId)))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException('An account with this email address already exists.');
    }

    const identifier = `email_change:${actor.userId}:${newEmail}`;
    const code = String(crypto.randomInt(100000, 1000000));
    const ttlMinutes = 10;

    await this.dbService.db
      .delete(schema.verifications)
      .where(eq(schema.verifications.identifier, identifier));

    await this.dbService.db.insert(schema.verifications).values({
      id: crypto.randomUUID(),
      identifier,
      value: code,
      expiresAt: sql`NOW() + interval '10 minutes'` as unknown as Date,
    });

    await this.emailService.sendOtpEmail(newEmail, code, 'email_otp', ttlMinutes);

    this.logger.log(`Email change verification code sent for user=${actor.userId}`);
    return {
      ok: true,
      pendingEmail: newEmail,
      expiresInMinutes: ttlMinutes,
    };
  }

  async verifyEmailChange(actor: ActorContext, rawPayload: unknown): Promise<SafeUserProfile> {
    const parsed = verifyEmailChangeSchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues[0]?.message || 'Invalid verification input.');
    }

    await this.findActiveUserOrThrow(actor.userId);
    const { newEmail, code } = parsed.data;
    const identifier = `email_change:${actor.userId}:${newEmail}`;

    const rows = await this.dbService.db
      .select()
      .from(schema.verifications)
      .where(
        and(
          eq(schema.verifications.identifier, identifier),
          gt(schema.verifications.expiresAt, sql`NOW()`),
        ),
      )
      .limit(1);

    const record = rows[0];
    if (!record) {
      throw new BadRequestException('Verification code expired or not found. Please request a new code.');
    }

    const storedBuf = Buffer.from(record.value);
    const inputBuf = Buffer.from(code);
    if (storedBuf.length !== inputBuf.length || !crypto.timingSafeEqual(storedBuf, inputBuf)) {
      throw new BadRequestException('Invalid verification code.');
    }

    const conflict = await this.dbService.db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(and(eq(schema.users.email, newEmail), ne(schema.users.id, actor.userId)))
      .limit(1);

    if (conflict.length > 0) {
      throw new ConflictException('An account with this email address already exists.');
    }

    const [updated] = await this.dbService.db
      .update(schema.users)
      .set({
        email: newEmail,
        emailVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, actor.userId))
      .returning();

    await this.dbService.db
      .update(schema.accounts)
      .set({
        accountId: newEmail,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.accounts.userId, actor.userId),
          eq(schema.accounts.providerId, 'credential'),
        ),
      );

    await this.dbService.db
      .delete(schema.verifications)
      .where(eq(schema.verifications.identifier, identifier));

    if (!updated) {
      throw new NotFoundException('User account not found.');
    }

    if (this.notificationsService) {
      await this.notificationsService.emitToUser({
        userId: actor.userId,
        type: 'ACCOUNT_EMAIL_UPDATED',
        category: 'account',
        title: 'Email Address Updated',
        message: 'Your account email address was verified and updated.',
        resourceType: 'user',
        resourceId: actor.userId,
        actionUrl: '/profile',
        isCritical: true,
      });
    }

    return this.toSafeProfile(updated);
  }
}
