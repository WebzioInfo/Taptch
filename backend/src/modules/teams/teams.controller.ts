import {
  Body,
  Controller,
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
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import { parseWithZod } from '../../common/validation/zod-validate';
import type { ActorContext } from '../../common/types';
import { TeamsService } from './teams.service';

const createMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(128),
  email: z.string().trim().email().max(255),
  designation: z.string().trim().min(1).max(128),
  departmentId: z.string().max(64).nullable().optional(),
  departmentName: z.string().trim().max(128).nullable().optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  employeeId: z.string().trim().max(64).nullable().optional(),
  profileId: z.string().max(64).nullable().optional(),
});

const updateMemberSchema = createMemberSchema.partial();

const createDepartmentSchema = z.object({
  name: z.string().trim().min(1).max(128),
});

const linkProfileSchema = z.object({
  profileId: z.string().min(1).max(64),
});

const assignCardSchema = z.object({
  nfcCardId: z.string().min(1).max(64),
  reason: z.string().trim().max(255).optional(),
});

const unassignCardSchema = z.object({
  reason: z.string().trim().max(255).optional(),
});

@ApiTags('Teams')
@ApiBearerAuth()
@Controller('api/v1/teams')
@UseGuards(AuthGuard)
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Get('members')
  @ApiOperation({ summary: 'List team members for the authenticated Business Account' })
  async listMembers(
    @CurrentActor() actor: ActorContext,
    @Query('q') q?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.teamsService.listTeamMembers(actor, { q, departmentId });
  }

  @Post('members')
  @ApiOperation({ summary: 'Create a new team member' })
  async createMember(@CurrentActor() actor: ActorContext, @Body() body: unknown) {
    const parsed = parseWithZod(createMemberSchema, body) as z.infer<typeof createMemberSchema>;
    return this.teamsService.createTeamMember(actor, parsed as any);
  }

  @Patch('members/:id')
  @ApiOperation({ summary: 'Update a team member' })
  async updateMember(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = parseWithZod(updateMemberSchema, body);
    return this.teamsService.updateTeamMember(actor, id, parsed);
  }

  @Post('members/:id/deactivate')
  @ApiOperation({ summary: 'Deactivate a team member while preserving history' })
  async deactivateMember(@CurrentActor() actor: ActorContext, @Param('id') id: string) {
    return this.teamsService.deactivateTeamMember(actor, id);
  }

  @Get('departments')
  @ApiOperation({ summary: 'List departments for the Business Account' })
  async listDepartments(@CurrentActor() actor: ActorContext) {
    return this.teamsService.listDepartments(actor);
  }

  @Post('departments')
  @ApiOperation({ summary: 'Create a department' })
  async createDepartment(@CurrentActor() actor: ActorContext, @Body() body: unknown) {
    const parsed = parseWithZod(createDepartmentSchema, body);
    return this.teamsService.createDepartment(actor, parsed.name);
  }

  @Post('members/:id/link-profile')
  @ApiOperation({ summary: 'Link an existing profile to a team member' })
  async linkProfile(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = parseWithZod(linkProfileSchema, body);
    return this.teamsService.linkProfile(actor, id, parsed.profileId);
  }

  @Get('eligible-cards')
  @ApiOperation({ summary: 'List unassigned eligible NFC cards owned by the Business Account' })
  async listEligibleCards(@CurrentActor() actor: ActorContext) {
    return this.teamsService.listEligibleCards(actor);
  }

  @Post('members/:id/assign-card')
  @ApiOperation({ summary: 'Assign an eligible NFC card to a team member' })
  async assignCard(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = parseWithZod(assignCardSchema, body);
    return this.teamsService.assignCard(actor, id, parsed.nfcCardId, parsed.reason);
  }

  @Post('members/:id/unassign-card')
  @ApiOperation({ summary: 'Unassign an NFC card from a team member' })
  async unassignCard(
    @CurrentActor() actor: ActorContext,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = parseWithZod(unassignCardSchema, body ?? {});
    return this.teamsService.unassignCard(actor, id, parsed.reason);
  }
}
