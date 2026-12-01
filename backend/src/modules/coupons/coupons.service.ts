import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import * as crypto from 'crypto';
import { DatabaseService } from '../../database/database.service';
import * as schema from '../../database/schema';
import type { ActorContext } from '../../common/types';
import {
  calculateShippingCost,
  DEFAULT_SHIPPING_SETTINGS,
  ShippingService,
  type ShippingSettingsData,
} from '../shipping/shipping.service';
import {
  calculateTaxBreakdown,
  DEFAULT_TAX_SETTINGS,
  TaxService,
  type TaxMethod,
  type TaxSettingsData,
} from '../tax/tax.service';

export type CouponDiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT';
export type CouponUsageType = 'SINGLE_USE' | 'MULTIPLE_USE';

export interface CreateCouponInput {
  code: string;
  description?: string | null;
  discountType?: CouponDiscountType;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount?: number | null;
  usageType: CouponUsageType;
  usageLimit?: number | null;
  expiresAt: string;
  isActive?: boolean;
}

export interface UpdateCouponInput {
  code?: string;
  description?: string | null;
  discountType?: CouponDiscountType;
  discountValue?: number;
  maxDiscountAmount?: number | null;
  minOrderAmount?: number | null;
  usageType?: CouponUsageType;
  usageLimit?: number | null;
  expiresAt?: string;
  isActive?: boolean;
}

export interface PricingWithCoupon {
  subtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  shippingCost: number;
  taxAmount: number;
  taxRate: number;
  taxMethod: TaxMethod;
  taxLabel: string;
  gstEnabled: boolean;
  totalAmount: number;
  originalTotalAmount: number;
}

export function normalizeCouponCode(code: string): string {
  return String(code || '').trim().toUpperCase();
}

export function computeCouponEffectiveStatus(coupon: {
  isActive: boolean;
  usageType: string;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: Date | string;
}): 'ACTIVE' | 'USED' | 'EXHAUSTED' | 'EXPIRED' | 'DISABLED' {
  if (coupon.usageType === 'SINGLE_USE' && coupon.usedCount >= 1) {
    return 'USED';
  }
  if (
    coupon.usageType === 'MULTIPLE_USE' &&
    coupon.usageLimit != null &&
    coupon.usedCount >= coupon.usageLimit
  ) {
    return 'EXHAUSTED';
  }
  if (new Date() > new Date(coupon.expiresAt)) {
    return 'EXPIRED';
  }
  if (!coupon.isActive) {
    return 'DISABLED';
  }
  return 'ACTIVE';
}

export function calculateDiscountedOrderPricing(
  subtotal: number,
  coupon?: {
    discountType: string;
    discountValue: number;
    maxDiscountAmount?: number | null;
  } | null,
  shippingSettings: Pick<
    ShippingSettingsData,
    | 'shippingEnabled'
    | 'defaultShippingCharge'
    | 'freeShippingEnabled'
    | 'freeShippingThreshold'
    | 'minOrderAmount'
    | 'maxOrderAmount'
    | 'minShippingCharge'
    | 'maxShippingCharge'
  > = DEFAULT_SHIPPING_SETTINGS,
  options?: { enforceOrderBounds?: boolean },
  taxSettings: Pick<
    TaxSettingsData,
    'gstEnabled' | 'gstRate' | 'taxMethod' | 'taxLabel'
  > = DEFAULT_TAX_SETTINGS,
): PricingWithCoupon {
  const safeSubtotal = Math.max(0, Math.round(subtotal));
  const shippingCost = calculateShippingCost(safeSubtotal, shippingSettings, options);
  const originalTax = calculateTaxBreakdown(safeSubtotal, taxSettings);
  const originalTotalAmount = safeSubtotal + shippingCost + originalTax.addedToTotal;

  if (!coupon) {
    return {
      subtotal: safeSubtotal,
      discountAmount: 0,
      discountedSubtotal: safeSubtotal,
      shippingCost,
      taxAmount: originalTax.taxAmount,
      taxRate: originalTax.taxRate,
      taxMethod: originalTax.taxMethod,
      taxLabel: originalTax.taxLabel,
      gstEnabled: originalTax.gstEnabled,
      totalAmount: originalTotalAmount,
      originalTotalAmount,
    };
  }

  let rawDiscount = 0;
  if (coupon.discountType === 'FIXED_AMOUNT') {
    rawDiscount = Math.round(Number(coupon.discountValue || 0));
  } else {
    rawDiscount = Math.round((safeSubtotal * Number(coupon.discountValue || 0)) / 100);
  }

  if (coupon.maxDiscountAmount != null && Number(coupon.maxDiscountAmount) > 0) {
    rawDiscount = Math.min(rawDiscount, Math.round(Number(coupon.maxDiscountAmount)));
  }

  const discountAmount = Math.max(0, Math.min(rawDiscount, safeSubtotal));
  const discountedSubtotal = Math.max(0, safeSubtotal - discountAmount);
  const discountedTax = calculateTaxBreakdown(discountedSubtotal, taxSettings);
  const effectiveShipping = discountedSubtotal === 0 && discountAmount >= safeSubtotal ? 0 : shippingCost;
  const totalAmount = Math.max(0, discountedSubtotal + effectiveShipping + discountedTax.addedToTotal);

  return {
    subtotal: safeSubtotal,
    discountAmount,
    discountedSubtotal,
    shippingCost: effectiveShipping,
    taxAmount: discountedTax.taxAmount,
    taxRate: discountedTax.taxRate,
    taxMethod: discountedTax.taxMethod,
    taxLabel: discountedTax.taxLabel,
    gstEnabled: discountedTax.gstEnabled,
    totalAmount,
    originalTotalAmount,
  };
}

@Injectable()
export class CouponsService {
  constructor(
    private readonly dbService: DatabaseService,
    @Optional() private readonly shippingService?: ShippingService,
    @Optional() private readonly taxService?: TaxService,
  ) {}

  async listCouponsForAdmin(query: {
    q?: string;
    status?: string;
    usageType?: string;
  }) {
    const rows = await this.dbService.db
      .select()
      .from(schema.coupons)
      .orderBy(desc(schema.coupons.createdAt));

    const enriched = rows.map((row) => ({
      ...row,
      effectiveStatus: computeCouponEffectiveStatus(row),
    }));

    const search = (query.q || '').trim().toUpperCase();
    const statusFilter = (query.status || 'all').toUpperCase();
    const usageFilter = (query.usageType || 'all').toUpperCase();

    const filtered = enriched.filter((c) => {
      if (search && !c.code.includes(search) && !(c.description || '').toUpperCase().includes(search)) {
        return false;
      }
      if (statusFilter !== 'ALL' && c.effectiveStatus !== statusFilter) {
        return false;
      }
      if (usageFilter !== 'ALL' && c.usageType !== usageFilter) {
        return false;
      }
      return true;
    });

    const stats = {
      totalCoupons: enriched.length,
      activeCoupons: enriched.filter((c) => c.effectiveStatus === 'ACTIVE').length,
      totalRedemptions: enriched.reduce((sum, c) => sum + (c.usedCount || 0), 0),
      singleUseRemaining: enriched.filter(
        (c) => c.usageType === 'SINGLE_USE' && c.effectiveStatus === 'ACTIVE',
      ).length,
      expiredOrUsed: enriched.filter(
        (c) =>
          c.effectiveStatus === 'EXPIRED' ||
          c.effectiveStatus === 'USED' ||
          c.effectiveStatus === 'EXHAUSTED',
      ).length,
    };

    return { coupons: filtered, stats };
  }

  async createCoupon(actor: ActorContext, input: CreateCouponInput) {
    const normalizedCode = normalizeCouponCode(input.code);
    if (!/^[A-Z0-9_-]{3,32}$/.test(normalizedCode)) {
      throw new BadRequestException(
        'Coupon code must be 3–32 characters using only letters, numbers, hyphens, or underscores.',
      );
    }

    const discountType: CouponDiscountType = input.discountType || 'PERCENTAGE';
    const discountValue = Number(input.discountValue);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      throw new BadRequestException('Discount value must be greater than 0.');
    }
    if (discountType === 'PERCENTAGE' && discountValue > 100) {
      throw new BadRequestException('Percentage discount must be between 1 and 100.');
    }

    const expiresAt = new Date(input.expiresAt);
    if (Number.isNaN(expiresAt.getTime())) {
      throw new BadRequestException('A valid expiry date and time is required.');
    }
    if (expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Expiry date and time must be in the future.');
    }

    const usageType: CouponUsageType = input.usageType || 'MULTIPLE_USE';
    let usageLimit: number | null = null;
    if (usageType === 'SINGLE_USE') {
      usageLimit = 1;
    } else if (input.usageLimit != null) {
      const parsedLimit = Math.floor(Number(input.usageLimit));
      if (!Number.isFinite(parsedLimit) || parsedLimit < 1) {
        throw new BadRequestException('Usage limit must be at least 1.');
      }
      usageLimit = parsedLimit;
    }

    if (input.minOrderAmount != null && Number(input.minOrderAmount) < 0) {
      throw new BadRequestException('Minimum order amount cannot be negative.');
    }
    if (input.maxDiscountAmount != null && Number(input.maxDiscountAmount) <= 0) {
      throw new BadRequestException('Maximum discount cap must be greater than 0.');
    }

    const [existing] = await this.dbService.db
      .select({ id: schema.coupons.id })
      .from(schema.coupons)
      .where(eq(schema.coupons.code, normalizedCode))
      .limit(1);

    if (existing) {
      throw new ConflictException(`Coupon code "${normalizedCode}" already exists.`);
    }

    const couponId = `cpn_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
    const [created] = await this.dbService.db
      .insert(schema.coupons)
      .values({
        id: couponId,
        code: normalizedCode,
        description: input.description?.trim() || null,
        discountType,
        discountValue,
        maxDiscountAmount: input.maxDiscountAmount != null ? Number(input.maxDiscountAmount) : null,
        minOrderAmount: input.minOrderAmount != null ? Number(input.minOrderAmount) : null,
        usageType,
        usageLimit,
        usedCount: 0,
        expiresAt,
        isActive: input.isActive !== false,
        createdBy: actor.userId,
      })
      .returning();

    await this.recordAudit(actor.userId, 'COUPON_CREATED', couponId, {
      code: created.code,
      discountType: created.discountType,
      discountValue: created.discountValue,
      usageType: created.usageType,
      usageLimit: created.usageLimit,
      expiresAt: created.expiresAt,
    });

    return {
      ...created,
      effectiveStatus: computeCouponEffectiveStatus(created),
    };
  }

  async updateCoupon(actor: ActorContext, id: string, input: UpdateCouponInput) {
    const [existing] = await this.dbService.db
      .select()
      .from(schema.coupons)
      .where(eq(schema.coupons.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Coupon not found.');
    }

    let nextCode = existing.code;
    if (input.code !== undefined) {
      nextCode = normalizeCouponCode(input.code);
      if (!/^[A-Z0-9_-]{3,32}$/.test(nextCode)) {
        throw new BadRequestException(
          'Coupon code must be 3–32 characters using only letters, numbers, hyphens, or underscores.',
        );
      }
      if (nextCode !== existing.code) {
        const [dup] = await this.dbService.db
          .select({ id: schema.coupons.id })
          .from(schema.coupons)
          .where(eq(schema.coupons.code, nextCode))
          .limit(1);
        if (dup) {
          throw new ConflictException(`Coupon code "${nextCode}" already exists.`);
        }
      }
    }

    const nextDiscountType = (input.discountType ?? existing.discountType) as CouponDiscountType;
    const nextDiscountValue =
      input.discountValue !== undefined ? Number(input.discountValue) : existing.discountValue;
    if (!Number.isFinite(nextDiscountValue) || nextDiscountValue <= 0) {
      throw new BadRequestException('Discount value must be greater than 0.');
    }
    if (nextDiscountType === 'PERCENTAGE' && nextDiscountValue > 100) {
      throw new BadRequestException('Percentage discount must be between 1 and 100.');
    }

    const nextExpiresAt =
      input.expiresAt !== undefined ? new Date(input.expiresAt) : new Date(existing.expiresAt);
    if (Number.isNaN(nextExpiresAt.getTime())) {
      throw new BadRequestException('A valid expiry date and time is required.');
    }

    const nextUsageType = (input.usageType ?? existing.usageType) as CouponUsageType;
    let nextUsageLimit =
      input.usageLimit !== undefined
        ? input.usageLimit === null
          ? null
          : Math.floor(Number(input.usageLimit))
        : existing.usageLimit;

    if (nextUsageType === 'SINGLE_USE') {
      nextUsageLimit = 1;
    } else if (nextUsageLimit != null && nextUsageLimit < existing.usedCount) {
      throw new BadRequestException(
        `Usage limit cannot be lower than current redemptions (${existing.usedCount}).`,
      );
    }

    const nextIsActive = input.isActive !== undefined ? Boolean(input.isActive) : existing.isActive;
    if (nextIsActive && nextUsageType === 'SINGLE_USE' && existing.usedCount >= 1) {
      throw new BadRequestException(
        'Single-use coupon has already been redeemed and cannot be re-enabled.',
      );
    }

    const [updated] = await this.dbService.db
      .update(schema.coupons)
      .set({
        code: nextCode,
        description:
          input.description !== undefined ? input.description?.trim() || null : existing.description,
        discountType: nextDiscountType,
        discountValue: nextDiscountValue,
        maxDiscountAmount:
          input.maxDiscountAmount !== undefined
            ? input.maxDiscountAmount === null
              ? null
              : Number(input.maxDiscountAmount)
            : existing.maxDiscountAmount,
        minOrderAmount:
          input.minOrderAmount !== undefined
            ? input.minOrderAmount === null
              ? null
              : Number(input.minOrderAmount)
            : existing.minOrderAmount,
        usageType: nextUsageType,
        usageLimit: nextUsageLimit,
        expiresAt: nextExpiresAt,
        isActive: nextIsActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.coupons.id, id))
      .returning();

    await this.recordAudit(actor.userId, 'COUPON_UPDATED', id, {
      code: updated.code,
      isActive: updated.isActive,
      expiresAt: updated.expiresAt,
      discountValue: updated.discountValue,
    });

    return {
      ...updated,
      effectiveStatus: computeCouponEffectiveStatus(updated),
    };
  }

  async deleteCoupon(actor: ActorContext, id: string) {
    const [existing] = await this.dbService.db
      .select()
      .from(schema.coupons)
      .where(eq(schema.coupons.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Coupon not found.');
    }

    if (existing.usedCount > 0) {
      throw new BadRequestException(
        'Cannot delete a coupon that has already been redeemed. Disable it instead to preserve order audit history.',
      );
    }

    await this.dbService.db.delete(schema.coupons).where(eq(schema.coupons.id, id));
    await this.recordAudit(actor.userId, 'COUPON_DELETED', id, { code: existing.code });

    return { deleted: true, id };
  }

  async getCouponRedemptions(couponId: string) {
    const [coupon] = await this.dbService.db
      .select()
      .from(schema.coupons)
      .where(eq(schema.coupons.id, couponId))
      .limit(1);

    if (!coupon) {
      throw new NotFoundException('Coupon not found.');
    }

    const rows = await this.dbService.db
      .select({
        id: schema.couponRedemptions.id,
        orderId: schema.couponRedemptions.orderId,
        orderNumber: schema.orders.orderNumber,
        couponCode: schema.couponRedemptions.couponCode,
        originalAmount: schema.couponRedemptions.originalAmount,
        discountAmount: schema.couponRedemptions.discountAmount,
        finalAmount: schema.couponRedemptions.finalAmount,
        redeemedAt: schema.couponRedemptions.redeemedAt,
      })
      .from(schema.couponRedemptions)
      .leftJoin(schema.orders, eq(schema.couponRedemptions.orderId, schema.orders.id))
      .where(eq(schema.couponRedemptions.couponId, couponId))
      .orderBy(desc(schema.couponRedemptions.redeemedAt));

    return {
      coupon: {
        ...coupon,
        effectiveStatus: computeCouponEffectiveStatus(coupon),
      },
      redemptions: rows,
    };
  }

  /**
   * Authoritative server-side coupon validation (never consumes usage).
   */
  async validateCouponForSubtotal(
    rawCode: string,
    subtotal: number,
    txOrDb: any = this.dbService.db,
  ) {
    const code = normalizeCouponCode(rawCode);
    if (!code) {
      throw new BadRequestException('Invalid coupon code.');
    }

    const [coupon] = await txOrDb
      .select()
      .from(schema.coupons)
      .where(eq(schema.coupons.code, code))
      .limit(1);

    if (!coupon) {
      throw new BadRequestException('Invalid coupon code.');
    }

    if (coupon.usageType === 'SINGLE_USE' && coupon.usedCount >= 1) {
      throw new BadRequestException('Coupon is already used.');
    }

    if (new Date() > new Date(coupon.expiresAt)) {
      throw new BadRequestException('Coupon has expired.');
    }

    if (!coupon.isActive) {
      throw new BadRequestException('Coupon is currently disabled.');
    }

    if (
      coupon.usageType === 'MULTIPLE_USE' &&
      coupon.usageLimit != null &&
      coupon.usedCount >= coupon.usageLimit
    ) {
      throw new BadRequestException('Coupon is no longer available.');
    }

    if (coupon.minOrderAmount != null && subtotal < Number(coupon.minOrderAmount)) {
      throw new BadRequestException('Minimum order amount not reached.');
    }

    if (
      !Number.isFinite(Number(coupon.discountValue)) ||
      Number(coupon.discountValue) <= 0 ||
      (coupon.discountType === 'PERCENTAGE' && Number(coupon.discountValue) > 100)
    ) {
      throw new BadRequestException('Invalid coupon code.');
    }

    const activeShippingSettings = this.shippingService
      ? await this.shippingService.getSettings(txOrDb)
      : DEFAULT_SHIPPING_SETTINGS;
    const activeTaxSettings = this.taxService
      ? await this.taxService.getSettings(txOrDb)
      : DEFAULT_TAX_SETTINGS;
    const pricing = calculateDiscountedOrderPricing(
      subtotal,
      coupon,
      activeShippingSettings,
      undefined,
      activeTaxSettings,
    );

    return {
      valid: true,
      message: 'Coupon successfully applied.',
      coupon: {
        id: coupon.id,
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        maxDiscountAmount: coupon.maxDiscountAmount,
        minOrderAmount: coupon.minOrderAmount,
        usageType: coupon.usageType,
        expiresAt: coupon.expiresAt,
      },
      pricing,
    };
  }

  /**
   * Atomically redeems a coupon inside an active DB transaction ONLY after payment success.
   * Uses row-level locking (FOR UPDATE) + unique order_id redemption record for concurrency & webhook idempotency.
   */
  async redeemCouponForOrder(
    tx: any,
    order: {
      id: string;
      userId: string;
      couponId?: string | null;
      couponCode?: string | null;
      discountAmount?: number | null;
      totalAmount: number;
      originalTotalAmount?: number | null;
    },
  ): Promise<{ redeemed: boolean; duplicate?: boolean }> {
    if (!order.couponId) {
      return { redeemed: false };
    }

    const [existingRedemption] = await tx
      .select({ id: schema.couponRedemptions.id })
      .from(schema.couponRedemptions)
      .where(eq(schema.couponRedemptions.orderId, order.id))
      .limit(1);

    if (existingRedemption) {
      return { redeemed: true, duplicate: true };
    }

    const couponQuery: any = tx
      .select()
      .from(schema.coupons)
      .where(eq(schema.coupons.id, order.couponId));
    const [coupon] =
      typeof couponQuery.for === 'function'
        ? await couponQuery.for('update').limit(1)
        : await couponQuery.limit(1);

    if (!coupon) {
      throw new BadRequestException('Applied coupon no longer exists.');
    }

    if (coupon.usageType === 'SINGLE_USE' && coupon.usedCount >= 1) {
      throw new BadRequestException('Coupon is already used.');
    }

    if (
      coupon.usageType === 'MULTIPLE_USE' &&
      coupon.usageLimit != null &&
      coupon.usedCount >= coupon.usageLimit
    ) {
      throw new BadRequestException('Coupon is no longer available.');
    }

    if (!coupon.isActive) {
      throw new BadRequestException('Coupon is currently disabled.');
    }

    const nextUsedCount = Number(coupon.usedCount || 0) + 1;
    const nextIsActive = coupon.usageType === 'SINGLE_USE' ? false : coupon.isActive;

    await tx
      .update(schema.coupons)
      .set({
        usedCount: nextUsedCount,
        isActive: nextIsActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.coupons.id, coupon.id));

    const discountAmt = Number(order.discountAmount || 0);
    const originalAmt = Number(order.originalTotalAmount ?? order.totalAmount + discountAmt);

    await tx.insert(schema.couponRedemptions).values({
      id: crypto.randomUUID(),
      couponId: coupon.id,
      orderId: order.id,
      userId: order.userId,
      couponCode: order.couponCode || coupon.code,
      originalAmount: originalAmt,
      discountAmount: discountAmt,
      finalAmount: Number(order.totalAmount || 0),
      redeemedAt: new Date(),
    });

    return { redeemed: true };
  }

  private async recordAudit(
    actorUserId: string,
    action: string,
    targetId: string,
    metadata: Record<string, any>,
  ) {
    try {
      await this.dbService.db.insert(schema.auditLogs).values({
        id: crypto.randomUUID(),
        actorId: actorUserId,
        action,
        resourceType: 'coupon',
        resourceId: targetId,
        metadata,
      });
    } catch {
      // Non-blocking audit log failure should not break coupon admin operation
    }
  }
}
