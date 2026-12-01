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
import { TaxService, type UpdateTaxSettingsInput } from './tax.service';

const updateTaxSettingsSchema = z.object({
  gstEnabled: z.boolean(),
  gstRate: z.number().min(0).max(100),
  taxMethod: z.enum(['exclusive', 'inclusive']),
  taxLabel: z.string().min(1).max(32),
  gstin: z.string().max(32).nullable().optional(),
});

@ApiTags('Admin Tax')
@ApiBearerAuth()
@Controller('api/v1/admin/tax')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles(...ADMIN_ROLES)
export class AdminTaxController {
  constructor(private readonly taxService: TaxService) {}

  @Get('settings')
  @RequirePermissions('orders.view')
  @ApiOperation({ summary: 'Get global GST / tax settings for admin' })
  async getSettings() {
    return this.taxService.getSettings();
  }

  @Put('settings')
  @RequirePermissions('settings.manage')
  @ApiOperation({ summary: 'Update global GST / tax settings' })
  async updateSettings(@CurrentActor() actor: ActorContext, @Body() body: unknown) {
    const parsed = parseWithZod(updateTaxSettingsSchema, body) as UpdateTaxSettingsInput;
    return this.taxService.updateSettings(actor, parsed);
  }

  @Post('settings/reset')
  @RequirePermissions('settings.manage')
  @ApiOperation({ summary: 'Reset tax settings to default (GST OFF, 0%)' })
  async resetSettings(@CurrentActor() actor: ActorContext) {
    return this.taxService.resetToDefaults(actor);
  }
}
