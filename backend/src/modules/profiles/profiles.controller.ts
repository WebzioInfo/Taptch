import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Param,
  Body,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import { z } from 'zod';
import { AuthGuard } from '../../common/guards/auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import { parseWithZod } from '../../common/validation/zod-validate';
import { ProfilesService } from './profiles.service';
import { LeadsService } from '../leads/leads.service';
import type { ActorContext } from '../../common/types';

const profileMutationSchema = z.object({
  profileType: z.enum(['personal', 'business']).optional(),
  businessProfileType: z.enum(['business_person', 'company']).optional(),
  profile_type: z.enum(['business_person', 'company']).optional(),
  updateCompanyDetailsToo: z.boolean().optional(),
  displayName: z.string().trim().min(1).max(128).optional(),
  slug: z.string().trim().min(2).max(64).optional(),
  headline: z.string().max(255).nullable().optional(),
  bio: z.string().max(5000).nullable().optional(),
  avatarUrl: z.string().max(2000).nullable().optional(),
  coverUrl: z.string().max(2000).nullable().optional(),
  phone: z.string().max(64).nullable().optional(),
  phoneNumber: z.string().max(64).nullable().optional(),
  whatsapp: z.string().max(64).nullable().optional(),
  whatsappNumber: z.string().max(64).nullable().optional(),
  whatsappDirectNumber: z.string().max(64).nullable().optional(),
  email: z.string().max(255).nullable().optional(),
  website: z.string().max(500).nullable().optional(),
  address: z.string().max(1000).nullable().optional(),
  location: z.string().max(255).nullable().optional(),
  templateId: z.string().max(64).optional(),
  themeId: z.string().max(64).optional(),
  themeConfig: z.record(z.unknown()).nullable().optional(),
  customThemeColors: z.record(z.unknown()).nullable().optional(),
  customFields: z.record(z.unknown()).optional(),
  socialLinks: z.array(z.record(z.unknown())).optional(),
  businesses: z.array(z.record(z.unknown())).optional(),
  catalogue: z.array(z.record(z.unknown())).optional(),
  // Business employee profile fields
  companyId: z.string().max(64).nullable().optional(),
  assignedTeamMemberId: z.string().max(64).nullable().optional(),
  designation: z.string().max(80).nullable().optional(),
  department: z.string().max(60).nullable().optional(),
  employeeCode: z.string().max(64).nullable().optional(),
  directPhone: z.string().max(32).nullable().optional(),
  workEmail: z.string().max(254).nullable().optional(),
  phoneExtension: z.string().max(6).nullable().optional(),
  personalSocials: z.array(z.record(z.unknown())).optional(),
  locationOverride: z.string().max(255).nullable().optional(),
  visibility: z.record(z.boolean()).optional(),
});

const updateSectionsSchema = z.object({
  sections: z.array(z.record(z.unknown())),
});

@ApiTags('Profiles')
@Controller('api/v1/profiles')
@UseGuards(AuthGuard)
export class ProfilesController {
  constructor(
    private profilesService: ProfilesService,
    private leadsService: LeadsService,
  ) { }

  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List user digital profiles' })
  async getMyProfiles(@CurrentActor() actor: ActorContext) {
    return this.profilesService.findAllForActor(actor);
  }

  @Get('personal-nfc-url')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get or provision the permanent unified NFC URL for a Personal Account' })
  async getPersonalNfcUrl(@CurrentActor() actor: ActorContext) {
    return this.profilesService.getPersonalNfcUrl(actor);
  }

  @Public()
  @Get('check-username/:username')
  @ApiOperation({ summary: 'Check if a profile username is valid and available' })
  async checkUsername(@Param('username') username: string) {
    return this.profilesService.checkUsernameAvailability(username);
  }

  @Public()
  @SkipThrottle()
  @Get('by-slug/:slug')
  @ApiOperation({ summary: 'Public profile lookup with snapshot' })
  async getPublicProfile(
    @Param('slug') slug: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const profile = await this.profilesService.findBySlug(slug);
    if (res) {
      res.setHeader(
        'Cache-Control',
        'no-cache, no-store, must-revalidate',
      );
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    return profile;
  }

  @Public()
  @SkipThrottle()
  @Get('by-slug/:slug/vcard')
  @ApiOperation({ summary: 'Download Company vCard (.vcf) with exact department and people labels' })
  async getPublicCompanyVCard(
    @Param('slug') slug: string,
    @Res() res: Response,
  ) {
    const { filename, vcard } = await this.profilesService.getCompanyVCardBySlug(slug);
    res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.send(vcard);
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get profile details for builder studio' })
  async getProfile(@CurrentActor() actor: ActorContext, @Param('id') id: string) {
    return this.profilesService.findOne(actor, id);
  }

  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create new profile draft' })
  async createProfile(@CurrentActor() actor: ActorContext, @Body() body: any) {
    const validated = parseWithZod(profileMutationSchema, body, 'Profile create');
    return this.profilesService.create(actor, validated);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update profile draft' })
  async updateProfile(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    const validated = parseWithZod(profileMutationSchema, body, 'Profile update');
    return this.profilesService.update(actor, id, validated);
  }

  @Post(':id/publish')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Publish profile and pre-compile snapshot' })
  async publishProfile(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
  ) {
    return this.profilesService.publish(actor, id);
  }

  @Post(':id/activate')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Activate a personal profile as the sole active destination for all personal NFC cards' })
  async activateProfilePost(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
  ) {
    return this.profilesService.activatePersonalProfile(actor, id);
  }

  @Patch(':id/activate')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Activate a personal profile as the sole active destination for all personal NFC cards' })
  async activateProfile(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
  ) {
    return this.profilesService.activatePersonalProfile(actor, id);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post(':id/exchange')
  @ApiOperation({ summary: 'Submit contact exchange on public profile' })
  async exchangeContact(@Param('id') id: string, @Body() body: any) {
    return this.leadsService.captureLead({ profileId: id, ...body });
  }

  @Put(':id/sections')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reorder and update profile sections' })
  async updateSections(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
    @Body() body: { sections: any[] },
  ) {
    const validated = parseWithZod(updateSectionsSchema, body, 'Profile sections');
    return this.profilesService.updateSections(actor, id, validated.sections);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete profile and release entitlement' })
  async deleteProfile(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
  ) {
    return this.profilesService.remove(actor, id);
  }
}

@ApiTags('Public')
@Controller('api/v1/public')
export class PublicCompanyVCardController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Public()
  @SkipThrottle()
  @Get('company-profile/:slug/vcard')
  @ApiOperation({ summary: 'Download Company vCard (.vcf) with exact department and people labels' })
  async downloadCompanyVCard(@Param('slug') slug: string, @Res() res: Response) {
    const { filename, vcard } = await this.profilesService.getCompanyVCardBySlug(slug);
    res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.send(vcard);
  }
}

