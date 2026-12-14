import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { activeProfiles } from '../../database/scopes';
import * as schema from '../../database/schema';
import { eq, desc, or, ilike, sql, and, inArray, asc } from 'drizzle-orm';
import type { ActorContext } from '../../common/types';
import * as crypto from 'crypto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class SupportService {
  constructor(
    private dbService: DatabaseService,
    @Optional() private notificationsService?: NotificationsService,
  ) { }

  async getDashboardStats(actor: ActorContext) {
    this.assertSupportAccess(actor);

    const [userCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.users);
    const [profileCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.profiles)
      .where(activeProfiles());
    const [orderCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.orders);
    const [leadCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.leads);

    const pendingOrders = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.orders)
      .where(eq(schema.orders.orderStatus, 'requested'));

    return {
      totalUsers: Number(userCount?.count || 0),
      totalProfiles: Number(profileCount?.count || 0),
      totalOrders: Number(orderCount?.count || 0),
      pendingOrders: Number(pendingOrders[0]?.count || 0),
      totalLeadsCaptured: Number(leadCount?.count || 0),
      timestamp: new Date().toISOString(),
    };
  }

  async searchUsers(query: string, actor: ActorContext) {
    this.assertSupportAccess(actor);

    if (!query || !query.trim()) {
      return this.dbService.db
        .select({
          id: schema.users.id,
          name: schema.users.name,
          email: schema.users.email,
          systemRole: schema.users.systemRole,
          status: schema.users.status,
          createdAt: schema.users.createdAt,
        })
        .from(schema.users)
        .orderBy(desc(schema.users.createdAt))
        .limit(25);
    }

    const q = `%${query.trim()}%`;
    return this.dbService.db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        systemRole: schema.users.systemRole,
        status: schema.users.status,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .where(
        or(
          ilike(schema.users.name, q),
          ilike(schema.users.email, q),
          ilike(schema.users.phoneNumber, q),
        ),
      )
      .limit(50);
  }

  async getProfilesForAudit(actor: ActorContext) {
    this.assertSupportAccess(actor);

    return this.dbService.db
      .select({
        id: schema.profiles.id,
        slug: schema.profiles.slug,
        displayName: schema.profiles.displayName,
        profileType: schema.profiles.profileType,
        status: schema.profiles.status,
        ownerId: schema.profiles.ownerId,
        templateId: schema.profiles.templateId,
        createdAt: schema.profiles.createdAt,
        updatedAt: schema.profiles.updatedAt,
      })
      .from(schema.profiles)
      .where(activeProfiles())
      .orderBy(desc(schema.profiles.updatedAt))
      .limit(50);
  }

  async reviewProfile(
    profileId: string,
    action: 'approve' | 'flag' | 'suspend',
    reason: string,
    actor: ActorContext,
  ) {
    this.assertSupportAccess(actor);

    const [profile] = await this.dbService.db
      .select()
      .from(schema.profiles)
      .where(and(eq(schema.profiles.id, profileId), activeProfiles()))
      .limit(1);

    if (!profile) {
      throw new NotFoundException(`Profile ${profileId} not found.`);
    }

    let newStatus = profile.status;
    if (action === 'approve') newStatus = 'PUBLISHED';
    if (action === 'suspend') newStatus = 'SUSPENDED';
    if (action === 'flag') newStatus = 'UNDER_REVIEW';

    await this.dbService.db
      .update(schema.profiles)
      .set({ status: newStatus, updatedAt: new Date() })
      .where(eq(schema.profiles.id, profileId));

    // Write immutable audit log
    await this.dbService.db.insert(schema.auditLogs).values({
      id: crypto.randomUUID(),
      actorId: actor.userId,
      action: `support:profile_${action}`,
      resourceType: 'profile',
      resourceId: profileId,
      metadata: {
        reason: reason || 'Routine operational moderation review',
        previousStatus: profile.status,
        newStatus,
      },
      createdAt: new Date(),
    });

    return { success: true, profileId, newStatus };
  }

  async getAuditTrail(actor: ActorContext) {
    this.assertSupportAccess(actor);

    return this.dbService.db
      .select({
        id: schema.auditLogs.id,
        actorId: schema.auditLogs.actorId,
        actorName: schema.users.name,
        actorEmail: schema.users.email,
        action: schema.auditLogs.action,
        resourceType: schema.auditLogs.resourceType,
        resourceId: schema.auditLogs.resourceId,
        metadata: schema.auditLogs.metadata,
        createdAt: schema.auditLogs.createdAt,
      })
      .from(schema.auditLogs)
      .leftJoin(schema.users, eq(schema.auditLogs.actorId, schema.users.id))
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(50);
  }

  async createUserTicket(
    actor: ActorContext,
    input: {
      subject: string;
      category?: string;
      priority?: string;
      message: string;
      orderId?: string;
      cardId?: string;
    },
  ) {
    return this.dbService.db.transaction(async (tx: any) => {
      // Validate optional order/card ownership if supplied
      let verifiedOrderId: string | null = null;
      if (input.orderId) {
        const [ord] = await tx
          .select({ id: schema.orders.id, userId: schema.orders.userId })
          .from(schema.orders)
          .where(eq(schema.orders.id, input.orderId))
          .limit(1);
        if (!ord || ord.userId !== actor.userId) {
          throw new ForbiddenException('You can only link your own orders to a support ticket.');
        }
        verifiedOrderId = ord.id;
      }

      let verifiedCardId: string | null = null;
      if (input.cardId) {
        const [card] = await tx
          .select({ id: schema.purchasedCards.id, userId: schema.purchasedCards.userId })
          .from(schema.purchasedCards)
          .where(eq(schema.purchasedCards.id, input.cardId))
          .limit(1);
        if (!card || card.userId !== actor.userId) {
          throw new ForbiddenException('You can only link your own NFC cards to a support ticket.');
        }
        verifiedCardId = card.id;
      }

      const ticketId = crypto.randomUUID();
      const ticketNumber = `TKT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const now = new Date();

      const [ticket] = await tx
        .insert(schema.supportTickets)
        .values({
          id: ticketId,
          ticketNumber,
          userId: actor.userId,
          orderId: verifiedOrderId,
          cardId: verifiedCardId,
          subject: input.subject.trim(),
          category: input.category || 'general',
          priority: input.priority || 'medium',
          status: 'open',
          lastMessageAt: now,
          lastMessageByRole: 'user',
          unreadForCustomer: false,
          unreadForAdmin: true,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx.insert(schema.supportTicketMessages).values({
        id: crypto.randomUUID(),
        ticketId,
        senderId: actor.userId,
        senderRole: 'user',
        message: input.message.trim(),
        createdAt: now,
      });

      return { ticket };
    }).then(async (res) => {
      if (this.notificationsService && res?.ticket) {
        const t = res.ticket;
        await this.notificationsService.emitToUser({
          userId: actor.userId,
          type: 'TICKET_CREATED',
          category: 'support',
          title: 'Support Ticket Created',
          message: `Ticket ${t.ticketNumber} has been received by our support team.`,
          resourceType: 'support_ticket',
          resourceId: t.id,
          actionUrl: `/support/${t.id}`,
          dedupeKey: `ticket_created:${t.id}`,
        });
        await this.notificationsService.emitToAdminsByPermission('tickets.view', {
          type: 'ADMIN_NEW_TICKET',
          category: 'support',
          title: `New Support Ticket ${t.ticketNumber}`,
          message: input.subject.trim(),
          resourceType: 'support_ticket',
          resourceId: t.id,
          actionUrl: '/admin/tickets',
          dedupeKey: `admin_new_ticket:${t.id}`,
        });
      }
      return res;
    });
  }

  async getUserTickets(
    actor: ActorContext,
    filters?: { q?: string; status?: string },
  ) {
    const allRows = await this.dbService.db
      .select()
      .from(schema.supportTickets)
      .where(eq(schema.supportTickets.userId, actor.userId))
      .orderBy(desc(schema.supportTickets.lastMessageAt));

    const stats = {
      total: allRows.length,
      open: allRows.filter((t) => t.status === 'open' || t.status === 'in_progress').length,
      awaitingSupport: allRows.filter((t) => t.status === 'awaiting_support' || t.status === 'open').length,
      awaitingCustomer: allRows.filter((t) => t.status === 'awaiting_customer').length,
      resolved: allRows.filter((t) => t.status === 'resolved').length,
      closed: allRows.filter((t) => t.status === 'closed').length,
      unreadCount: allRows.filter((t) => t.unreadForCustomer).length,
    };

    let filtered = allRows;
    if (filters?.status && filters.status !== 'ALL') {
      filtered = filtered.filter((t) => t.status === filters.status);
    }
    if (filters?.q?.trim()) {
      const needle = filters.q.trim().toLowerCase();
      filtered = filtered.filter(
        (t) =>
          t.ticketNumber.toLowerCase().includes(needle) ||
          t.subject.toLowerCase().includes(needle),
      );
    }

    // Fetch latest message preview for each ticket in one query
    const ticketIds = filtered.map((t) => t.id);
    const lastMessageMap = new Map<string, { message: string; senderRole: string; createdAt: Date }>();
    if (ticketIds.length > 0) {
      const msgs = await this.dbService.db
        .select()
        .from(schema.supportTicketMessages)
        .where(inArray(schema.supportTicketMessages.ticketId, ticketIds))
        .orderBy(desc(schema.supportTicketMessages.createdAt));
      for (const m of msgs) {
        if (!lastMessageMap.has(m.ticketId)) {
          lastMessageMap.set(m.ticketId, {
            message: m.message,
            senderRole: m.senderRole,
            createdAt: m.createdAt,
          });
        }
      }
    }

    const items = filtered.map((t) => ({
      ...t,
      latestMessage: lastMessageMap.get(t.id) || null,
    }));

    return { items, stats };
  }

  async getUserTicketById(actor: ActorContext, ticketId: string) {
    const [ticket] = await this.dbService.db
      .select()
          .from(schema.supportTickets)
          .where(eq(schema.supportTickets.id, ticketId))
          .limit(1);

        if(!ticket) {
          throw new NotFoundException(`Support ticket ${ticketId} not found.`);
        }
    if(ticket.userId !== actor.userId) {
        throw new ForbiddenException('You do not have access to this support ticket.');
  }

  if(ticket.unreadForCustomer) {
    await this.dbService.db
      .update(schema.supportTickets)
      .set({ unreadForCustomer: false })
      .where(eq(schema.supportTickets.id, ticketId));
  }

  const messages = await this.dbService.db
    .select({
      id: schema.supportTicketMessages.id,
      ticketId: schema.supportTicketMessages.ticketId,
      senderId: schema.supportTicketMessages.senderId,
      senderRole: schema.supportTicketMessages.senderRole,
      message: schema.supportTicketMessages.message,
      createdAt: schema.supportTicketMessages.createdAt,
      senderName: schema.users.name,
    })
      .from(schema.supportTicketMessages)
      .leftJoin(schema.users, eq(schema.supportTicketMessages.senderId, schema.users.id))
      .where(eq(schema.supportTicketMessages.ticketId, ticketId))
  .orderBy(asc(schema.supportTicketMessages.createdAt));

  let relatedOrder = null;
  if(ticket.orderId) {
  const [ord] = await this.dbService.db
    .select({
      id: schema.orders.id,
      orderNumber: schema.orders.orderNumber,
      orderStatus: schema.orders.orderStatus,
      totalAmount: schema.orders.totalAmount,
    })
    .from(schema.orders)
    .where(eq(schema.orders.id, ticket.orderId))
    .limit(1);
  relatedOrder = ord || null;
}

let relatedCard = null;
if (ticket.cardId) {
  const [card] = await this.dbService.db
    .select({
      id: schema.purchasedCards.id,
      cardCode: schema.purchasedCards.cardCode,
      productName: schema.purchasedCards.productName,
      status: schema.purchasedCards.status,
    })
    .from(schema.purchasedCards)
    .where(eq(schema.purchasedCards.id, ticket.cardId))
    .limit(1);
  relatedCard = card || null;
}

return {
  ticket: { ...ticket, unreadForCustomer: false },
  messages,
  relatedOrder,
  relatedCard,
};
  }

  async replyToUserTicket(actor: ActorContext, ticketId: string, message: string) {
  const trimmed = (message || '').trim();
  if (trimmed.length < 2) {
    throw new BadRequestException('Reply message must be at least 2 characters.');
  }

  return this.dbService.db.transaction(async (tx: any) => {
    const [ticket] = await tx
      .select()
      .from(schema.supportTickets)
      .where(eq(schema.supportTickets.id, ticketId))
      .limit(1);

    if (!ticket) {
      throw new NotFoundException(`Support ticket ${ticketId} not found.`);
    }
    if (ticket.userId !== actor.userId) {
      throw new ForbiddenException('You can only reply to your own support tickets.');
    }
    if (ticket.status === 'closed') {
      throw new BadRequestException(
        'This ticket is closed and cannot receive new replies. Please create a new ticket.',
      );
    }

    const now = new Date();
    const [msg] = await tx
      .insert(schema.supportTicketMessages)
      .values({
        id: crypto.randomUUID(),
        ticketId,
        senderId: actor.userId,
        senderRole: 'user',
        message: trimmed,
        createdAt: now,
      })
      .returning();

    const [updatedTicket] = await tx
      .update(schema.supportTickets)
      .set({
        status: 'awaiting_support',
        lastMessageAt: now,
        lastMessageByRole: 'user',
        unreadForAdmin: true,
        unreadForCustomer: false,
        updatedAt: now,
      })
      .where(eq(schema.supportTickets.id, ticketId))
      .returning();

    return { message: msg, ticket: updatedTicket };
  }).then(async (res) => {
    if (this.notificationsService && res?.ticket && res?.message) {
      const t = res.ticket;
      if (t.assignedTo) {
        await this.notificationsService.emitToUser({
          userId: t.assignedTo,
          recipientRole: 'support_admin',
          type: 'ADMIN_TICKET_REPLY',
          category: 'support',
          title: `Customer replied on ${t.ticketNumber}`,
          message: res.message.message.slice(0, 140),
          resourceType: 'support_ticket',
          resourceId: t.id,
          actionUrl: '/admin/tickets',
          dedupeKey: `admin_ticket_reply:${res.message.id}`,
        });
      } else {
        await this.notificationsService.emitToAdminsByPermission('tickets.manage', {
          type: 'ADMIN_TICKET_REPLY',
          category: 'support',
          title: `Customer replied on ${t.ticketNumber}`,
          message: res.message.message.slice(0, 140),
          resourceType: 'support_ticket',
          resourceId: t.id,
          actionUrl: '/admin/tickets',
          dedupeKey: `admin_ticket_reply:${res.message.id}`,
        });
      }
    }
    return res;
  });
}

  async reopenUserTicket(actor: ActorContext, ticketId: string, reason ?: string) {
  return this.dbService.db.transaction(async (tx: any) => {
    const [ticket] = await tx
      .select()
      .from(schema.supportTickets)
      .where(eq(schema.supportTickets.id, ticketId))
      .limit(1);

    if (!ticket) {
      throw new NotFoundException(`Support ticket ${ticketId} not found.`);
    }
    if (ticket.userId !== actor.userId) {
      throw new ForbiddenException('You can only reopen your own support tickets.');
    }
    if (ticket.status === 'closed') {
      throw new BadRequestException('Closed tickets cannot be reopened. Please create a new ticket.');
    }
    if (ticket.status !== 'resolved') {
      return { ticket };
    }

    const now = new Date();
    const [updated] = await tx
      .update(schema.supportTickets)
      .set({
        status: 'awaiting_support',
        unreadForAdmin: true,
        unreadForCustomer: false,
        lastMessageAt: now,
        lastMessageByRole: 'user',
        updatedAt: now,
      })
      .where(eq(schema.supportTickets.id, ticketId))
      .returning();

    if (reason?.trim()) {
      await tx.insert(schema.supportTicketMessages).values({
        id: crypto.randomUUID(),
        ticketId,
        senderId: actor.userId,
        senderRole: 'user',
        message: reason.trim(),
        createdAt: now,
      });
    }

    return { ticket: updated };
  });
}

  async getNotificationsForActor(actor: ActorContext) {
  return this.dbService.db
    .select()
    .from(schema.userNotifications)
    .where(eq(schema.userNotifications.userId, actor.userId))
    .orderBy(desc(schema.userNotifications.createdAt))
    .limit(30);
}

  async markNotificationRead(actor: ActorContext, notificationId: string) {
  await this.dbService.db
    .update(schema.userNotifications)
    .set({ isRead: true })
    .where(
      and(
        eq(schema.userNotifications.id, notificationId),
        eq(schema.userNotifications.userId, actor.userId),
      ),
    );
  return { success: true };
}

  async markAllNotificationsRead(actor: ActorContext) {
  await this.dbService.db
    .update(schema.userNotifications)
    .set({ isRead: true })
    .where(eq(schema.userNotifications.userId, actor.userId));
  return { success: true };
}

  private assertSupportAccess(actor: ActorContext) {
  if (!actor.isAdmin && actor.role !== 'support_admin') {
    throw new ForbiddenException('Access restricted to Support and Administrator staff.');
  }
}
}

