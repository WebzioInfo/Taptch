import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import type { ActorContext } from '../../common/types';
import { UserProfileService, type UploadedImageFile } from './user-profile.service';

@ApiTags('User Profile')
@Controller('api/v1/profile')
@UseGuards(AuthGuard)
@ApiBearerAuth()
export class UserProfileController {
  constructor(private readonly userProfileService: UserProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Get authenticated user profile' })
  async getProfile(@CurrentActor() actor: ActorContext) {
    return this.userProfileService.getProfile(actor);
  }

  @Patch()
  @ApiOperation({ summary: 'Update authenticated user personal information' })
  async updateProfile(@CurrentActor() actor: ActorContext, @Body() body: unknown) {
    return this.userProfileService.updateProfile(actor, body);
  }

  @Post('image')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  @ApiOperation({ summary: 'Upload or replace authenticated user profile image in Cloudinary' })
  async uploadImage(
    @CurrentActor() actor: ActorContext,
    @UploadedFile() file: UploadedImageFile | undefined,
  ) {
    return this.userProfileService.uploadProfileImage(actor, file);
  }

  @Delete('image')
  @ApiOperation({ summary: 'Remove authenticated user profile image' })
  async removeImage(@CurrentActor() actor: ActorContext) {
    return this.userProfileService.removeProfileImage(actor);
  }

  @Post('email-change/request')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Request 6-digit OTP to verify a new email address' })
  async requestEmailChange(@CurrentActor() actor: ActorContext, @Body() body: unknown) {
    return this.userProfileService.requestEmailChange(actor, body);
  }

  @Post('email-change/verify')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Verify 6-digit OTP and update authenticated user email' })
  async verifyEmailChange(@CurrentActor() actor: ActorContext, @Body() body: unknown) {
    return this.userProfileService.verifyEmailChange(actor, body);
  }
}
