import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod/v3';
import { AuthGuard } from '../../common/guards/auth.guard';
import { RolesGuard, Roles } from '../../common/guards/roles.guard';
import { PermissionsGuard, RequirePermissions } from '../../common/guards/permissions.guard';
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import { ADMIN_ROLES } from '../../common/rbac/permissions';
import { parseWithZod } from '../../common/validation/zod-validate';
import type { ActorContext } from '../../common/types';
import { CouponsService, type CreateCouponInput, type UpdateCouponInput } from './coupons.service';

const CODE_REGEX = /^[A-Z0-9-]+$/;

const createCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .refine((v) => v.length >= 3 && v.length <= 32, {
        message: 'Coupon code must be between 3 and 32 characters.',
      })
      .refine((v) => CODE_REGEX.test(v), {
        message: 'Coupon code may only contain A-Z, 0-9, and hyphens.',
      }),
    description: z.string().trim().max(500).nullable().optional(),
    discountType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']).optional().default('PERCENTAGE'),
    discountValue: z.number().min(1, 'Discount must be at least 1%.'),
    maxDiscountAmount: z.number().nonnegative().nullable().optional(),
    minOrderAmount: z.number().nonnegative().nullable().optional(),
    usageType: z.enum(['SINGLE_USE', 'MULTIPLE_USE']),
    usageLimit: z.number().int().positive().nullable().optional(),
    expiresAt: z.string().min(1),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === 'PERCENTAGE' && data.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountValue'],
        message: 'Percentage discount cannot exceed 100%.',
      });
    }
    if (data.usageType === 'SINGLE_USE' && data.usageLimit != null && data.usageLimit !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['usageLimit'],
        message: 'Single-use coupons must have a usage limit of 1.',
      });
    }
    const exp = new Date(data.expiresAt);
    if (Number.isNaN(exp.getTime()) || exp.getTime() <= Date.now()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expiresAt'],
        message: 'Expiry date & time must be in the future.',
      });
    }
  });

const updateCouponSchema = z
  .object({
    code: z.unknown().optional(),
    description: z.string().trim().max(500).nullable().optional(),
    discountType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']).optional(),
    discountValue: z.number().min(1).optional(),
    maxDiscountAmount: z.number().nonnegative().nullable().optional(),
    minOrderAmount: z.number().nonnegative().nullable().optional(),
    usageType: z.enum(['SINGLE_USE', 'MULTIPLE_USE']).optional(),
    usageLimit: z.number().int().positive().nullable().optional(),
    expiresAt: z.string().min(1).optional(),
    isActive: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.code !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['code'],
        message: 'Coupon code cannot be changed after creation.',
      });
    }
    if (
      (data.discountType === undefined || data.discountType === 'PERCENTAGE') &&
      data.discountValue !== undefined &&
      data.discountValue > 100
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountValue'],
        message: 'Percentage discount cannot exceed 100%.',
      });
    }
    if (data.usageType === 'SINGLE_USE' && data.usageLimit != null && data.usageLimit !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['usageLimit'],
        message: 'Single-use coupons must have a usage limit of 1.',
      });
    }
  });

@ApiTags('Admin Coupons')
@ApiBearerAuth()
@Controller('api/v1/admin/coupons')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles(...ADMIN_ROLES)
export class AdminCouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Get()
  @RequirePermissions('products.view')
  @ApiOperation({ summary: 'List all coupons with filter & summary stats' })
  async listCoupons(
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('usageType') usageType?: string,
  ) {
    return this.couponsService.listCouponsForAdmin({ q, status, usageType });
  }

  @Post()
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Create a new promotional coupon' })
  async createCoupon(@CurrentActor() actor: ActorContext, @Body() body: unknown) {
    const parsed = parseWithZod(createCouponSchema, body) as CreateCouponInput;
    return this.couponsService.createCoupon(actor, parsed);
  }

  @Patch(':id')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Update or toggle an existing coupon' })
  async updateCoupon(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = parseWithZod(updateCouponSchema, body) as UpdateCouponInput;
    return this.couponsService.updateCoupon(actor, id, parsed);
  }

  @Delete(':id')
  @RequirePermissions('products.manage')
  @ApiOperation({ summary: 'Delete an unredeemed coupon' })
  async deleteCoupon(@CurrentActor() actor: ActorContext, @Param('id') id: string) {
    return this.couponsService.deleteCoupon(actor, id);
  }

  @Get(':id/redemptions')
  @RequirePermissions('products.view')
  @ApiOperation({ summary: 'List redemption history for a coupon' })
  async getRedemptions(@Param('id') id: string) {
    return this.couponsService.getCouponRedemptions(id);
  }
}
