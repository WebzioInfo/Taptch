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
import { TaxService, type UpdateTaxSettingsInput } from './tax.service';

const VALID_GST_STATE_CODES = new Set([
  '01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18','19',
  '20','21','22','23','24','25','26','27','28','29','30','31','32','33','34','35','36','37','38','97',
]);
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const updateTaxSettingsSchema = z.object({
  gstEnabled: z.boolean(),
  gstRate: z
    .number()
    .finite('GST rate must be a valid number.')
    .min(0, 'GST rate cannot be negative.')
    .max(100, 'GST rate cannot exceed 100%.')
    .refine((v) => Math.round(v * 100) === v * 100, {
      message: 'At most 2 decimal places allowed.',
    }),
  taxMethod: z.enum(['exclusive', 'inclusive']),
  taxLabel: z
    .string()
    .trim()
    .min(1, 'Tax display label is required.')
    .max(32, 'Tax display label must be at most 32 characters.')
    .refine((v) => !/[<>]/.test(v), {
      message: 'Tax display label must be plain text without HTML.',
    }),
  gstin: z
    .string()
    .trim()
    .transform((v) => (v ? v.toUpperCase() : null))
    .nullable()
    .optional()
    .refine(
      (v) => !v || (GSTIN_REGEX.test(v) && VALID_GST_STATE_CODES.has(v.slice(0, 2))),
      { message: 'Enter a valid 15-character Indian GSTIN.' },
    ),
  expectedUpdatedAt: z.string().optional(),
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

  @Post('settings/preview')
  @RequirePermissions('orders.view')
  @ApiOperation({ summary: 'Preview GST / tax breakdown for sample order amounts' })
  async previewSettings(@Body() body: unknown) {
    const parsed = parseWithZod(updateTaxSettingsSchema, body) as UpdateTaxSettingsInput;
    return this.taxService.previewSettings(parsed);
  }

  @Post('settings/reset')
  @RequirePermissions('settings.manage')
  @ApiOperation({ summary: 'Reset tax settings to default (GST OFF, 0%)' })
  async resetSettings(@CurrentActor() actor: ActorContext) {
    return this.taxService.resetToDefaults(actor);
  }
}
