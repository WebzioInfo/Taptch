import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod/v3';
import { AuthGuard } from '../../common/guards/auth.guard';
import { RolesGuard, Roles } from '../../common/guards/roles.guard';
import { PermissionsGuard, RequirePermissions } from '../../common/guards/permissions.guard';
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import { ADMIN_ROLES } from '../../common/rbac/permissions';
import { parseWithZod } from '../../common/validation/zod-validate';
import type { ActorContext } from '../../common/types';
import { ShippingService, type UpdateShippingSettingsInput } from './shipping.service';

const moneyAmount = z
  .number()
  .finite('Must be a valid number.')
  .min(0, 'Amount cannot be negative.')
  .max(1000000, 'Amount cannot exceed ₹10,00,000.')
  .refine((v) => Math.round(v * 100) === v * 100, {
    message: 'At most 2 decimal places allowed.',
  });

const updateShippingSettingsSchema = z
  .object({
    shippingEnabled: z.boolean(),
    defaultShippingCharge: moneyAmount,
    freeShippingEnabled: z.boolean(),
    freeShippingThreshold: moneyAmount,
    minOrderAmount: moneyAmount.nullable(),
    maxOrderAmount: moneyAmount.nullable(),
    minShippingCharge: moneyAmount,
    maxShippingCharge: moneyAmount,
    expectedUpdatedAt: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.maxShippingCharge > 0 && data.maxShippingCharge < data.minShippingCharge) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxShippingCharge'],
        message: 'Maximum shipping charge must be at least the minimum shipping charge (or 0 for no cap).',
      });
    }
    if (
      data.minOrderAmount != null &&
      data.maxOrderAmount != null &&
      data.minOrderAmount > data.maxOrderAmount
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minOrderAmount'],
        message: 'Minimum order amount cannot exceed maximum order amount.',
      });
    }
  });

@ApiTags('Admin Shipping')
@ApiBearerAuth()
@Controller('api/v1/admin/shipping')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles(...ADMIN_ROLES)
export class AdminShippingController {
  constructor(private readonly shippingService: ShippingService) {}

  @Get('settings')
  @RequirePermissions('orders.view')
  @ApiOperation({ summary: 'Get global shipping & delivery settings for admin' })
  async getSettings() {
    return this.shippingService.getSettings();
  }

  @Put('settings')
  @RequirePermissions('settings.manage')
  @ApiOperation({ summary: 'Update global shipping & delivery settings' })
  async updateSettings(@CurrentActor() actor: ActorContext, @Body() body: unknown) {
    const parsed = parseWithZod(updateShippingSettingsSchema, body) as UpdateShippingSettingsInput;
    return this.shippingService.updateSettings(actor, parsed);
  }

  @Post('settings/preview')
  @RequirePermissions('orders.view')
  @ApiOperation({ summary: 'Preview shipping charges for sample order subtotals' })
  async previewSettings(@Body() body: unknown) {
    const parsed = parseWithZod(updateShippingSettingsSchema, body) as UpdateShippingSettingsInput;
    return this.shippingService.previewSettings(parsed);
  }

  @Post('settings/reset')
  @RequirePermissions('settings.manage')
  @ApiOperation({ summary: 'Reset shipping settings to default FREE shipping (₹0)' })
  async resetSettings(@CurrentActor() actor: ActorContext) {
    return this.shippingService.resetToDefaults(actor);
  }
}
