import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import type { ActorContext } from '../../common/types';
import { CompaniesService } from './companies.service';

@ApiTags('Company')
@ApiBearerAuth()
@Controller('api/v1/company')
@UseGuards(AuthGuard)
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get()
  @ApiOperation({ summary: 'Get authenticated Business account company profile and collections' })
  async getCompany(@CurrentActor() actor: ActorContext) {
    return this.companiesService.getCompanyDetails(actor);
  }

  @Put()
  @ApiOperation({ summary: 'Create or update authenticated Business account company profile' })
  async upsertCompany(
    @CurrentActor() actor: ActorContext,
    @Body() body: Record<string, unknown>,
  ) {
    return this.companiesService.upsertCompany(actor, body || {});
  }

  // Branches
  @Post('branches')
  async createBranch(
    @CurrentActor() actor: ActorContext,
    @Body() body: Record<string, unknown>,
  ) {
    return this.companiesService.createBranch(actor, body || {});
  }

  @Patch('branches/:id')
  async updateBranch(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.companiesService.updateBranch(actor, id, body || {});
  }

  @Delete('branches/:id')
  async deleteBranch(@CurrentActor() actor: ActorContext, @Param('id') id: string) {
    return this.companiesService.deleteBranch(actor, id);
  }

  @Put('branches/reorder')
  async reorderBranches(
    @CurrentActor() actor: ActorContext,
    @Body() body: { ids?: string[] },
  ) {
    return this.companiesService.reorderBranches(actor, Array.isArray(body?.ids) ? body.ids : []);
  }

  // Ventures
  @Post('ventures')
  async createVenture(
    @CurrentActor() actor: ActorContext,
    @Body() body: Record<string, unknown>,
  ) {
    return this.companiesService.createVenture(actor, body || {});
  }

  @Patch('ventures/:id')
  async updateVenture(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.companiesService.updateVenture(actor, id, body || {});
  }

  @Delete('ventures/:id')
  async deleteVenture(@CurrentActor() actor: ActorContext, @Param('id') id: string) {
    return this.companiesService.deleteVenture(actor, id);
  }

  @Put('ventures/reorder')
  async reorderVentures(
    @CurrentActor() actor: ActorContext,
    @Body() body: { ids?: string[] },
  ) {
    return this.companiesService.reorderVentures(actor, Array.isArray(body?.ids) ? body.ids : []);
  }

  // Catalogue
  @Post('catalogue')
  async createCatalogueItem(
    @CurrentActor() actor: ActorContext,
    @Body() body: Record<string, unknown>,
  ) {
    return this.companiesService.createCatalogueItem(actor, body || {});
  }

  @Patch('catalogue/:id')
  async updateCatalogueItem(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.companiesService.updateCatalogueItem(actor, id, body || {});
  }

  @Delete('catalogue/:id')
  async deleteCatalogueItem(@CurrentActor() actor: ActorContext, @Param('id') id: string) {
    return this.companiesService.deleteCatalogueItem(actor, id);
  }

  @Put('catalogue/reorder')
  async reorderCatalogueItems(
    @CurrentActor() actor: ActorContext,
    @Body() body: { ids?: string[] },
  ) {
    return this.companiesService.reorderCatalogueItems(
      actor,
      Array.isArray(body?.ids) ? body.ids : [],
    );
  }
}
