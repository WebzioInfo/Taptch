import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import { EntitlementsService } from './entitlements.service';
import type { ActorContext } from '../../common/types';

@ApiTags('Entitlements')
@Controller('api/v1/entitlements')
@UseGuards(AuthGuard)
export class EntitlementsController {
  constructor(private entitlementsService: EntitlementsService) {}

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get active plan limits and entitlements for user' })
  async getMyEntitlements(@CurrentActor() actor: ActorContext) {
    return this.entitlementsService.getActorEntitlements(actor);
  }
}

@ApiTags('Public Plans')
@Controller('api/v1/plans')
export class PublicPlansController {
  constructor(private entitlementsService: EntitlementsService) {}

  @Public()
  @Get('public')
  @ApiOperation({ summary: 'List active, publicly available subscription plans' })
  async getPublicPlans() {
    return this.entitlementsService.getPublicPlans();
  }
}

