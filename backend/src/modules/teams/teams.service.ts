import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { and, asc, desc, eq, ilike, isNull, ne, or } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import * as schema from '../../database/schema';
import type { ActorContext } from '../../common/types';

@Injectable()
export class TeamsService {
  constructor(private readonly dbService: DatabaseService) {}

  private async ensureBusinessAccount(actor: ActorContext) {
    const [user] = await this.dbService.db
      .select({
        id: schema.users.id,
        accountType: schema.users.accountType,
        name: schema.users.name,
      })
      .from(schema.users)
      .where(eq(schema.users.id, actor.userId))
      .limit(1);

    if (!user || user.accountType?.toLowerCase() !== 'business') {
      throw new ForbiddenException('Team management is exclusively available for Business accounts.');
    }

    const orgId = `org_${actor.userId}`;
    const [org] = await this.dbService.db
      .select({ id: schema.organizations.id, name: schema.organizations.name })
      .from(schema.organizations)
      .where(eq(schema.organizations.id, orgId))
      .limit(1);

    return {
      user,
      organizationId: org?.id ?? null,
      organizationName: org?.name || user.name || 'Business Organization',
    };
  }

  async listTeamMembers(
    actor: ActorContext,
    filters?: { q?: string; departmentId?: string },
  ) {
    const { organizationName } = await this.ensureBusinessAccount(actor);

    const conditions = [eq(schema.teamMembers.businessAccountId, actor.userId)];
    if (filters?.departmentId && filters.departmentId !== 'ALL') {
      conditions.push(eq(schema.teamMembers.departmentId, filters.departmentId));
    }
    if (filters?.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      conditions.push(
        or(
          ilike(schema.teamMembers.fullName, term),
          ilike(schema.teamMembers.email, term),
          ilike(schema.teamMembers.designation, term),
        )!,
      );
    }

    const rows = await this.dbService.db
      .select({
        member: schema.teamMembers,
        departmentName: schema.departments.name,
        profileSlug: schema.profiles.slug,
        profileStatus: schema.profiles.status,
        profileDisplayName: schema.profiles.displayName,
        profileAvatarUrl: schema.profiles.avatarUrl,
        cardCode: schema.cards.serialNumber,
        cardStatus: schema.cards.status,
        cardMaterial: schema.cards.material,
      })
      .from(schema.teamMembers)
      .leftJoin(schema.departments, eq(schema.teamMembers.departmentId, schema.departments.id))
      .leftJoin(schema.profiles, eq(schema.teamMembers.profileId, schema.profiles.id))
      .leftJoin(schema.cards, eq(schema.teamMembers.nfcCardId, schema.cards.id))
      .where(and(...conditions))
      .orderBy(asc(schema.teamMembers.sortOrder), asc(schema.teamMembers.createdAt));

    const items = rows.map((r) => ({
      ...r.member,
      avatarUrl: r.profileAvatarUrl ?? null,
      departmentName: r.departmentName ?? null,
      profile: r.member.profileId
        ? {
            id: r.member.profileId,
            slug: r.profileSlug,
            status: r.profileStatus,
            displayName: r.profileDisplayName,
            avatarUrl: r.profileAvatarUrl ?? null,
          }
        : null,
      nfcCard: r.member.nfcCardId
        ? {
            id: r.member.nfcCardId,
            cardCode: r.cardCode,
            status: r.cardStatus,
            material: r.cardMaterial,
          }
        : null,
    }));

    const activeItems = items.filter((i) => i.status === 'ACTIVE');
    const stats = {
      totalMembers: activeItems.length,
      profilesCreated: activeItems.filter((i) => Boolean(i.profileId)).length,
      cardsAssigned: activeItems.filter((i) => Boolean(i.nfcCardId)).length,
      membersWithoutCards: activeItems.filter((i) => !i.nfcCardId).length,
    };

    return { organizationName, items, stats };
  }

  async listDepartments(actor: ActorContext) {
    const { organizationId } = await this.ensureBusinessAccount(actor);
    if (!organizationId) return { items: [] };
    const items = await this.dbService.db
      .select()
      .from(schema.departments)
      .where(eq(schema.departments.organizationId, organizationId))
      .orderBy(schema.departments.name);
    return { items };
  }

  async createDepartment(actor: ActorContext, name: string) {
    const { organizationId, organizationName } = await this.ensureBusinessAccount(actor);
    let orgId = organizationId;
    if (!orgId) {
      orgId = `org_${actor.userId}`;
      await this.dbService.db
        .insert(schema.organizations)
        .values({
          id: orgId,
          name: organizationName,
          slug: `org-${actor.userId.slice(0, 12)}`,
        })
        .onConflictDoNothing();
    }

    const trimmed = name.trim();
    const [existing] = await this.dbService.db
      .select()
      .from(schema.departments)
      .where(
        and(
          eq(schema.departments.organizationId, orgId),
          ilike(schema.departments.name, trimmed),
        ),
      )
      .limit(1);

    if (existing) return existing;

    const [created] = await this.dbService.db
      .insert(schema.departments)
      .values({
        id: `dept_${randomUUID()}`,
        organizationId: orgId,
        name: trimmed,
      })
      .returning();

    return created;
  }

  async createTeamMember(
    actor: ActorContext,
    dto: {
      fullName: string;
      email: string;
      designation: string;
      departmentId?: string | null;
      departmentName?: string | null;
      phone?: string | null;
      employeeId?: string | null;
      profileId?: string | null;
      showOnCompanyProfile?: boolean;
      sortOrder?: number;
    },
  ) {
    const { organizationId } = await this.ensureBusinessAccount(actor);

    let resolvedDeptId = dto.departmentId || null;
    if (!resolvedDeptId && dto.departmentName?.trim()) {
      const dept = await this.createDepartment(actor, dto.departmentName.trim());
      resolvedDeptId = dept.id;
    }

    if (dto.profileId) {
      await this.assertProfileEligible(actor.userId, dto.profileId);
    }

    const [created] = await this.dbService.db
      .insert(schema.teamMembers)
      .values({
        id: `tm_${randomUUID()}`,
        businessAccountId: actor.userId,
        organizationId,
        departmentId: resolvedDeptId,
        fullName: dto.fullName.trim(),
        email: dto.email.trim().toLowerCase(),
        designation: dto.designation.trim(),
        phone: dto.phone?.trim() || null,
        employeeId: dto.employeeId?.trim() || null,
        profileId: dto.profileId || null,
        status: 'ACTIVE',
        showOnCompanyProfile: dto.showOnCompanyProfile ?? true,
        sortOrder: dto.sortOrder ?? 0,
      })
      .returning();

    return created;
  }

  async updateTeamMember(
    actor: ActorContext,
    memberId: string,
    dto: {
      fullName?: string;
      email?: string;
      designation?: string;
      departmentId?: string | null;
      departmentName?: string | null;
      phone?: string | null;
      employeeId?: string | null;
      showOnCompanyProfile?: boolean;
      sortOrder?: number;
    },
  ) {
    await this.ensureBusinessAccount(actor);
    const [existing] = await this.dbService.db
      .select()
      .from(schema.teamMembers)
      .where(
        and(
          eq(schema.teamMembers.id, memberId),
          eq(schema.teamMembers.businessAccountId, actor.userId),
        ),
      )
      .limit(1);

    if (!existing) throw new NotFoundException('Team member not found.');

    let resolvedDeptId = dto.departmentId !== undefined ? dto.departmentId : existing.departmentId;
    if (dto.departmentName?.trim()) {
      const dept = await this.createDepartment(actor, dto.departmentName.trim());
      resolvedDeptId = dept.id;
    }

    const [updated] = await this.dbService.db
      .update(schema.teamMembers)
      .set({
        fullName: dto.fullName?.trim() ?? existing.fullName,
        email: dto.email?.trim().toLowerCase() ?? existing.email,
        designation: dto.designation?.trim() ?? existing.designation,
        departmentId: resolvedDeptId,
        phone: dto.phone !== undefined ? dto.phone?.trim() || null : existing.phone,
        employeeId:
          dto.employeeId !== undefined ? dto.employeeId?.trim() || null : existing.employeeId,
        showOnCompanyProfile:
          dto.showOnCompanyProfile !== undefined
            ? dto.showOnCompanyProfile
            : existing.showOnCompanyProfile,
        sortOrder: dto.sortOrder !== undefined ? dto.sortOrder : existing.sortOrder,
        updatedAt: new Date(),
      })
      .where(eq(schema.teamMembers.id, memberId))
      .returning();

    return updated;
  }

  async deactivateTeamMember(actor: ActorContext, memberId: string) {
    await this.ensureBusinessAccount(actor);
    const [existing] = await this.dbService.db
      .select()
      .from(schema.teamMembers)
      .where(
        and(
          eq(schema.teamMembers.id, memberId),
          eq(schema.teamMembers.businessAccountId, actor.userId),
        ),
      )
      .limit(1);

    if (!existing) throw new NotFoundException('Team member not found.');

    const [updated] = await this.dbService.db
      .update(schema.teamMembers)
      .set({ status: 'DEACTIVATED', updatedAt: new Date() })
      .where(eq(schema.teamMembers.id, memberId))
      .returning();

    return updated;
  }

  private async assertProfileEligible(
    businessAccountId: string,
    profileId: string,
    excludeMemberId?: string,
  ) {
    const [profile] = await this.dbService.db
      .select()
      .from(schema.profiles)
      .where(
        and(
          eq(schema.profiles.id, profileId),
          eq(schema.profiles.ownerId, businessAccountId),
          isNull(schema.profiles.deletedAt),
        ),
      )
      .limit(1);

    if (!profile) {
      throw new NotFoundException('Profile not found in your business account.');
    }

    const conflictConditions = [
      eq(schema.teamMembers.businessAccountId, businessAccountId),
      eq(schema.teamMembers.profileId, profileId),
      eq(schema.teamMembers.status, 'ACTIVE'),
    ];
    if (excludeMemberId) {
      conflictConditions.push(ne(schema.teamMembers.id, excludeMemberId));
    }

    const [conflict] = await this.dbService.db
      .select({ id: schema.teamMembers.id })
      .from(schema.teamMembers)
      .where(and(...conflictConditions))
      .limit(1);

    if (conflict) {
      throw new ConflictException('This profile is already assigned to another active team member.');
    }
  }

  async linkProfile(actor: ActorContext, memberId: string, profileId: string) {
    await this.ensureBusinessAccount(actor);
    await this.assertProfileEligible(actor.userId, profileId, memberId);

    return this.dbService.db.transaction(async (tx: any) => {
      const [member] = await tx
        .select()
        .from(schema.teamMembers)
        .where(
          and(
            eq(schema.teamMembers.id, memberId),
            eq(schema.teamMembers.businessAccountId, actor.userId),
          ),
        )
        .limit(1);

      if (!member) throw new NotFoundException('Team member not found.');

      const [updated] = await tx
        .update(schema.teamMembers)
        .set({ profileId, updatedAt: new Date() })
        .where(eq(schema.teamMembers.id, memberId))
        .returning();

      if (member.nfcCardId) {
        await tx
          .update(schema.cards)
          .set({ profileId, updatedAt: new Date() })
          .where(eq(schema.cards.id, member.nfcCardId));
      }

      return updated;
    });
  }

  async listEligibleCards(actor: ActorContext) {
    await this.ensureBusinessAccount(actor);

    const assignedRows = await this.dbService.db
      .select({ nfcCardId: schema.teamMembers.nfcCardId })
      .from(schema.teamMembers)
      .where(
        and(
          eq(schema.teamMembers.businessAccountId, actor.userId),
          eq(schema.teamMembers.status, 'ACTIVE'),
        ),
      );

    const assignedSet = new Set(
      assignedRows.map((r) => r.nfcCardId).filter((id): id is string => Boolean(id)),
    );

    const ownedCards = await this.dbService.db
      .select({
        id: schema.cards.id,
        cardCode: schema.cards.serialNumber,
        material: schema.cards.material,
        status: schema.cards.status,
        profileId: schema.cards.profileId,
      })
      .from(schema.cards)
      .where(eq(schema.cards.ownerUserId, actor.userId))
      .orderBy(desc(schema.cards.createdAt));

    const eligible = ownedCards.filter((c) => {
      const st = (c.status || '').toUpperCase();
      if (st === 'SUSPENDED' || st === 'LOST') return false;
      return !assignedSet.has(c.id);
    });

    return { items: eligible };
  }

  async assignCard(
    actor: ActorContext,
    memberId: string,
    nfcCardId: string,
    reason?: string,
  ) {
    await this.ensureBusinessAccount(actor);

    return this.dbService.db.transaction(async (tx: any) => {
      const [member] = await tx
        .select()
        .from(schema.teamMembers)
        .where(
          and(
            eq(schema.teamMembers.id, memberId),
            eq(schema.teamMembers.businessAccountId, actor.userId),
          ),
        )
        .limit(1);

      if (!member) throw new NotFoundException('Team member not found.');
      if (member.status !== 'ACTIVE') {
        throw new BadRequestException('Cannot assign a card to a deactivated team member.');
      }

      const [card] = await tx
        .select()
        .from(schema.cards)
        .where(
          and(
            eq(schema.cards.id, nfcCardId),
            eq(schema.cards.ownerUserId, actor.userId),
          ),
        )
        .limit(1);

      if (!card) {
        throw new NotFoundException('NFC card not found in your business account inventory.');
      }

      const cardStatus = (card.status || '').toUpperCase();
      if (cardStatus === 'SUSPENDED' || cardStatus === 'LOST') {
        throw new BadRequestException(`Cannot assign a ${cardStatus.toLowerCase()} NFC card.`);
      }

      const [existingHolder] = await tx
        .select({ id: schema.teamMembers.id })
        .from(schema.teamMembers)
        .where(
          and(
            eq(schema.teamMembers.nfcCardId, nfcCardId),
            eq(schema.teamMembers.status, 'ACTIVE'),
            ne(schema.teamMembers.id, memberId),
          ),
        )
        .limit(1);

      if (existingHolder) {
        throw new ConflictException('This NFC card is already assigned to another active team member.');
      }

      const previousProfileId = card.profileId ?? null;
      const newProfileId = member.profileId ?? null;

      await tx
        .update(schema.teamMembers)
        .set({ nfcCardId, updatedAt: new Date() })
        .where(eq(schema.teamMembers.id, memberId));

      await tx
        .update(schema.cards)
        .set({
          profileId: newProfileId,
          status: newProfileId ? 'active' : card.status,
          activatedAt: newProfileId ? new Date() : card.activatedAt,
          updatedAt: new Date(),
        })
        .where(eq(schema.cards.id, nfcCardId));

      await tx.insert(schema.teamCardAssignmentHistory).values({
        id: `tcah_${randomUUID()}`,
        businessAccountId: actor.userId,
        nfcCardId,
        previousMemberId: member.nfcCardId === nfcCardId ? memberId : null,
        newMemberId: memberId,
        previousProfileId,
        newProfileId,
        assignedBy: actor.userId,
        reason: reason?.trim() || 'assign',
      });

      return { assigned: true, memberId, nfcCardId, profileId: newProfileId };
    });
  }

  async unassignCard(actor: ActorContext, memberId: string, reason?: string) {
    await this.ensureBusinessAccount(actor);

    return this.dbService.db.transaction(async (tx: any) => {
      const [member] = await tx
        .select()
        .from(schema.teamMembers)
        .where(
          and(
            eq(schema.teamMembers.id, memberId),
            eq(schema.teamMembers.businessAccountId, actor.userId),
          ),
        )
        .limit(1);

      if (!member) throw new NotFoundException('Team member not found.');
      if (!member.nfcCardId) {
        throw new BadRequestException('Team member does not have an assigned NFC card.');
      }

      const cardId = member.nfcCardId;
      const [card] = await tx
        .select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId))
        .limit(1);

      await tx
        .update(schema.teamMembers)
        .set({ nfcCardId: null, updatedAt: new Date() })
        .where(eq(schema.teamMembers.id, memberId));

      if (card) {
        await tx
          .update(schema.cards)
          .set({
            profileId: null,
            status: 'unclaimed',
            updatedAt: new Date(),
          })
          .where(eq(schema.cards.id, cardId));
      }

      await tx.insert(schema.teamCardAssignmentHistory).values({
        id: `tcah_${randomUUID()}`,
        businessAccountId: actor.userId,
        nfcCardId: cardId,
        previousMemberId: memberId,
        newMemberId: null,
        previousProfileId: card?.profileId ?? member.profileId ?? null,
        newProfileId: null,
        assignedBy: actor.userId,
        reason: reason?.trim() || 'unassign',
      });

      return { unassigned: true, memberId, nfcCardId: cardId };
    });
  }
}
