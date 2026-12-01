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
import { z } from 'zod';
import { AuthGuard } from '../../common/guards/auth.guard';
import { RolesGuard, Roles } from '../../common/guards/roles.guard';
import { PermissionsGuard, RequirePermissions } from '../../common/guards/permissions.guard';
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import { ADMIN_ROLES } from '../../common/rbac/permissions';
import { parseWithZod } from '../../common/validation/zod-validate';
import type { ActorContext } from '../../common/types';
import { CouponsService, type CreateCouponInput, type UpdateCouponInput } from './coupons.service';

const createCouponSchema = z.object({
  code: z.string().min(3).max(32),
  description: z.string().max(500).nullable().optional(),
  discountType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']).optional().default('PERCENTAGE'),
  discountValue: z.number().positive(),
  maxDiscountAmount: z.number().positive().nullable().optional(),
  minOrderAmount: z.number().nonnegative().nullable().optional(),
  usageType: z.enum(['SINGLE_USE', 'MULTIPLE_USE']),
  usageLimit: z.number().int().positive().nullable().optional(),
  expiresAt: z.string().min(1),
  isActive: z.boolean().optional().default(true),
});

const updateCouponSchema = z.object({
  code: z.string().min(3).max(32).optional(),
  description: z.string().max(500).nullable().optional(),
  discountType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']).optional(),
  discountValue: z.number().positive().optional(),
  maxDiscountAmount: z.number().positive().nullable().optional(),
  minOrderAmount: z.number().nonnegative().nullable().optional(),
  usageType: z.enum(['SINGLE_USE', 'MULTIPLE_USE']).optional(),
  usageLimit: z.number().int().positive().nullable().optional(),
  expiresAt: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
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
