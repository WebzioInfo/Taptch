import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AuthGuard } from '../../common/guards/auth.guard';
import { RolesGuard, Roles } from '../../common/guards/roles.guard';
import { PermissionsGuard, RequirePermissions } from '../../common/guards/permissions.guard';
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import { ADMIN_ROLES } from '../../common/rbac/permissions';
import { parseWithZod } from '../../common/validation/zod-validate';
import type { ActorContext } from '../../common/types';
import { ShippingService, type UpdateShippingSettingsInput } from './shipping.service';

const updateShippingSettingsSchema = z.object({
  shippingEnabled: z.boolean(),
  defaultShippingCharge: z.number().min(0),
  freeShippingEnabled: z.boolean(),
  freeShippingThreshold: z.number().min(0),
  minOrderAmount: z.number().min(0).nullable(),
  maxOrderAmount: z.number().min(0).nullable(),
  minShippingCharge: z.number().min(0),
  maxShippingCharge: z.number().min(0),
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

  @Post('settings/reset')
  @RequirePermissions('settings.manage')
  @ApiOperation({ summary: 'Reset shipping settings to default FREE shipping (₹0)' })
  async resetSettings(@CurrentActor() actor: ActorContext) {
    return this.shippingService.resetToDefaults(actor);
  }
}
