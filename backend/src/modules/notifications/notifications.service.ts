import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { z } from 'zod/v3';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import * as crypto from 'crypto';
import { DatabaseService } from '../../database/database.service';
import * as schema from '../../database/schema';
import type { ActorContext } from '../../common/types';
import { hasRolePermission, type Permission } from '../../common/rbac/permissions';
import { WebPushService } from './web-push.service';
import { NotificationStreamService } from './notification-stream.service';

export type NotificationCategory =
  | 'orders'
  | 'payments'
  | 'support'
  | 'account'
  | 'cards'
  | 'system';

export interface EmitNotificationInput {
  userId: string;
  recipientRole?: string;
  type: string;
  category: NotificationCategory;
  title: string;
  message: string;
  resourceType?: string | null;
  resourceId?: string | null;
  actionUrl?: string | null;
  dedupeKey?: string | null;
  isCritical?: boolean;
}

const registerSubscriptionSchema = z.object({
  endpoint: z.string().url('Valid push endpoint URL is required.').max(2048),
  keys: z.object({
    p256dh: z.string().min(10, 'Invalid p256dh key.').max(512),
    auth: z.string().min(6, 'Invalid auth key.').max(256),
  }),
  deviceName: z.string().trim().max(160).optional(),
});

const updatePreferencesSchema = z.object({
  pushEnabled: z.boolean().optional(),
  inAppOrders: z.boolean().optional(),
  inAppPayments: z.boolean().optional(),
  inAppSupport: z.boolean().optional(),
  inAppAccount: z.boolean().optional(),
  pushOrders: z.boolean().optional(),
  pushPayments: z.boolean().optional(),
  pushSupport: z.boolean().optional(),
  pushAccount: z.boolean().optional(),
});

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly dbService: DatabaseService,
    private readonly webPushService: WebPushService,
    private readonly streamService: NotificationStreamService,
  ) {}

  private async getOrCreatePreferencesRow(userId: string) {
    const existing = await this.dbService.db
      .select()
      .from(schema.notificationPreferences)
      .where(eq(schema.notificationPreferences.userId, userId))
      .limit(1);

    if (existing[0]) {
      return existing[0];
    }

    const [created] = await this.dbService.db
      .insert(schema.notificationPreferences)
      .values({ userId })
      .onConflictDoNothing()
      .returning();

    if (created) return created;

    const retry = await this.dbService.db
      .select()
      .from(schema.notificationPreferences)
      .where(eq(schema.notificationPreferences.userId, userId))
      .limit(1);

    return (
      retry[0] ?? {
        userId,
        pushEnabled: true,
        inAppOrders: true,
        inAppPayments: true,
        inAppSupport: true,
        inAppAccount: true,
        pushOrders: true,
        pushPayments: true,
        pushSupport: true,
        pushAccount: true,
        updatedAt: new Date(),
      }
    );
  }

  private isChannelAllowed(
    prefs: Partial<typeof schema.notificationPreferences.$inferSelect> | null | undefined,
    category: NotificationCategory,
    channel: 'in_app' | 'push',
    isCritical?: boolean,
  ): boolean {
    if (channel === 'push' && prefs?.pushEnabled === false) {
      return false;
    }

    // Critical security or payment alerts are always delivered in-app
    if (isCritical && channel === 'in_app') {
      return true;
    }

    switch (category) {
      case 'orders':
        return (channel === 'in_app' ? prefs?.inAppOrders : prefs?.pushOrders) ?? true;
      case 'payments':
        return (channel === 'in_app' ? prefs?.inAppPayments : prefs?.pushPayments) ?? true;
      case 'support':
        return (channel === 'in_app' ? prefs?.inAppSupport : prefs?.pushSupport) ?? true;
      case 'account':
      case 'cards':
      case 'system':
      default:
        return (channel === 'in_app' ? prefs?.inAppAccount : prefs?.pushAccount) ?? true;
    }
  }

  async emitToUser(input: EmitNotificationInput) {
    if (!input.userId) return null;

    try {
      const prefs = await this.getOrCreatePreferencesRow(input.userId);
      const allowInApp = this.isChannelAllowed(prefs, input.category, 'in_app', input.isCritical);
      const allowPush = this.isChannelAllowed(prefs, input.category, 'push', input.isCritical);

      if (!allowInApp && !allowPush) {
        return null;
      }

      let createdRecord: typeof schema.userNotifications.$inferSelect | null = null;

      if (allowInApp) {
        const notificationId = `notif_${crypto.randomUUID()}`;
        const rows = await this.dbService.db
          .insert(schema.userNotifications)
          .values({
            id: notificationId,
            userId: input.userId,
            recipientRole: input.recipientRole || 'user',
            type: input.type,
            category: input.category,
            title: input.title.slice(0, 255),
            message: input.message,
            resourceType: input.resourceType ?? null,
            resourceId: input.resourceId ?? null,
            actionUrl: input.actionUrl ?? null,
            dedupeKey: input.dedupeKey ?? null,
            isRead: false,
          })
          .onConflictDoNothing()
          .returning();

        if (rows.length === 0) {
          // Deduplicated by (user_id, dedupe_key) — skip duplicate real-time & push
          return null;
        }
        createdRecord = rows[0];

        this.streamService.sendToUser(input.userId, 'notification', createdRecord);
        const { unreadCount } = await this.getUnreadCount({
          userId: input.userId,
          orgId: null,
          role: input.recipientRole || 'user',
          isAdmin: false,
        });
        this.streamService.sendToUser(input.userId, 'unread_count', { unreadCount });
      }

      if (allowPush) {
        void this.webPushService
          .sendToUserSubscriptions(input.userId, {
            notificationId: createdRecord?.id,
            title: input.title,
            body: input.message,
            url: input.actionUrl || '/notifications',
            category: input.category,
            tag: input.dedupeKey || `${input.category}-${input.resourceId || 'general'}`,
          })
          .catch((err) => {
            this.logger.warn(
              `Async push dispatch failed for user=${input.userId}: ${
                err instanceof Error ? err.message : String(err)
              }`,
            );
          });
      }

      return createdRecord;
    } catch (err) {
      this.logger.warn(
        `Notification emit failed for user=${input.userId} type=${input.type}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return null;
    }
  }

  async emitToAdminsByPermission(
    requiredPermission: Permission,
    input: Omit<EmitNotificationInput, 'userId' | 'recipientRole'>,
  ) {
    try {
      const candidateAdmins = await this.dbService.db
        .select({
          id: schema.users.id,
          systemRole: schema.users.systemRole,
          status: schema.users.status,
        })
        .from(schema.users)
        .where(
          and(
            inArray(schema.users.systemRole, ['super_admin', 'admin', 'support_admin', 'staff']),
            eq(schema.users.status, 'active'),
          ),
        );

      const recipients = candidateAdmins.filter((admin) =>
        hasRolePermission(admin.systemRole, requiredPermission),
      );

      await Promise.all(
        recipients.map((admin) =>
          this.emitToUser({
            ...input,
            userId: admin.id,
            recipientRole: admin.systemRole,
            dedupeKey: input.dedupeKey ? `${input.dedupeKey}:${admin.id}` : null,
          }),
        ),
      );
    } catch (err) {
      this.logger.warn(
        `Admin notification fan-out failed permission=${requiredPermission}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async listForActor(
    actor: ActorContext,
    options?: {
      page?: number;
      pageSize?: number;
      filter?: 'all' | 'unread';
      category?: string;
    },
  ) {
    const page = Math.max(1, Number(options?.page || 1));
    const pageSize = Math.min(50, Math.max(1, Number(options?.pageSize || 20)));
    const offset = (page - 1) * pageSize;

    const conditions = [eq(schema.userNotifications.userId, actor.userId)];
    if (options?.filter === 'unread') {
      conditions.push(eq(schema.userNotifications.isRead, false));
    }
    if (options?.category && options.category !== 'all') {
      conditions.push(eq(schema.userNotifications.category, options.category));
    }

    const whereClause = conditions.length === 1 ? conditions[0] : and(...conditions);

    const [items, countRows, unreadRows] = await Promise.all([
      this.dbService.db
        .select()
        .from(schema.userNotifications)
        .where(whereClause)
        .orderBy(desc(schema.userNotifications.createdAt))
        .limit(pageSize)
        .offset(offset),
      this.dbService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(schema.userNotifications)
        .where(whereClause),
      this.dbService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(schema.userNotifications)
        .where(
          and(
            eq(schema.userNotifications.userId, actor.userId),
            eq(schema.userNotifications.isRead, false),
          ),
        ),
    ]);

    return {
      items,
      totalCount: Number(countRows[0]?.count ?? 0),
      unreadCount: Number(unreadRows[0]?.count ?? 0),
      page,
      pageSize,
    };
  }

  async getUnreadCount(actor: ActorContext): Promise<{ unreadCount: number }> {
    const rows = await this.dbService.db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.userNotifications)
      .where(
        and(
          eq(schema.userNotifications.userId, actor.userId),
          eq(schema.userNotifications.isRead, false),
        ),
      );
    return { unreadCount: Number(rows[0]?.count ?? 0) };
  }

  async markRead(actor: ActorContext, notificationId: string) {
    const updated = await this.dbService.db
      .update(schema.userNotifications)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(
          eq(schema.userNotifications.id, notificationId),
          eq(schema.userNotifications.userId, actor.userId),
        ),
      )
      .returning({ id: schema.userNotifications.id });

    if (updated.length === 0) {
      throw new NotFoundException('Notification not found.');
    }

    const { unreadCount } = await this.getUnreadCount(actor);
    this.streamService.sendToUser(actor.userId, 'unread_count', { unreadCount });
    return { success: true, unreadCount };
  }

  async markAllRead(actor: ActorContext) {
    await this.dbService.db
      .update(schema.userNotifications)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(
          eq(schema.userNotifications.userId, actor.userId),
          eq(schema.userNotifications.isRead, false),
        ),
      );

    this.streamService.sendToUser(actor.userId, 'unread_count', { unreadCount: 0 });
    return { success: true, unreadCount: 0 };
  }

  async deleteNotification(actor: ActorContext, notificationId: string) {
    const deleted = await this.dbService.db
      .delete(schema.userNotifications)
      .where(
        and(
          eq(schema.userNotifications.id, notificationId),
          eq(schema.userNotifications.userId, actor.userId),
        ),
      )
      .returning({ id: schema.userNotifications.id });

    if (deleted.length === 0) {
      throw new NotFoundException('Notification not found.');
    }

    const { unreadCount } = await this.getUnreadCount(actor);
    this.streamService.sendToUser(actor.userId, 'unread_count', { unreadCount });
    return { success: true, unreadCount };
  }

  async getPreferences(actor: ActorContext) {
    const prefs = await this.getOrCreatePreferencesRow(actor.userId);
    return {
      ...prefs,
      pushConfigured: this.webPushService.isConfigured(),
    };
  }

  async updatePreferences(actor: ActorContext, rawBody: unknown) {
    const parsed = updatePreferencesSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues[0]?.message || 'Invalid notification preferences.',
      );
    }

    await this.getOrCreatePreferencesRow(actor.userId);
    const [updated] = await this.dbService.db
      .update(schema.notificationPreferences)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(schema.notificationPreferences.userId, actor.userId))
      .returning();

    return {
      ...updated,
      pushConfigured: this.webPushService.isConfigured(),
    };
  }

  async listSubscriptions(actor: ActorContext) {
    return this.dbService.db
      .select({
        id: schema.pushSubscriptions.id,
        deviceName: schema.pushSubscriptions.deviceName,
        userAgent: schema.pushSubscriptions.userAgent,
        isActive: schema.pushSubscriptions.isActive,
        createdAt: schema.pushSubscriptions.createdAt,
        lastUsedAt: schema.pushSubscriptions.lastUsedAt,
      })
      .from(schema.pushSubscriptions)
      .where(eq(schema.pushSubscriptions.userId, actor.userId))
      .orderBy(desc(schema.pushSubscriptions.createdAt));
  }

  async registerSubscription(
    actor: ActorContext,
    rawBody: unknown,
    userAgent?: string,
  ) {
    const parsed = registerSubscriptionSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues[0]?.message || 'Invalid push subscription payload.',
      );
    }

    const { endpoint, keys, deviceName } = parsed.data;
    const id = `push_${crypto.randomUUID()}`;

    const [record] = await this.dbService.db
      .insert(schema.pushSubscriptions)
      .values({
        id,
        userId: actor.userId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        deviceName: deviceName || null,
        userAgent: userAgent ? userAgent.slice(0, 500) : null,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [schema.pushSubscriptions.userId, schema.pushSubscriptions.endpoint],
        set: {
          p256dh: keys.p256dh,
          auth: keys.auth,
          deviceName: deviceName || null,
          userAgent: userAgent ? userAgent.slice(0, 500) : null,
          isActive: true,
          updatedAt: new Date(),
        },
      })
      .returning({
        id: schema.pushSubscriptions.id,
        deviceName: schema.pushSubscriptions.deviceName,
        isActive: schema.pushSubscriptions.isActive,
        createdAt: schema.pushSubscriptions.createdAt,
      });

    return record;
  }

  async removeSubscription(actor: ActorContext, idOrEndpoint: string) {
    const deleted = await this.dbService.db
      .delete(schema.pushSubscriptions)
      .where(
        and(
          eq(schema.pushSubscriptions.userId, actor.userId),
          eq(schema.pushSubscriptions.id, idOrEndpoint),
        ),
      )
      .returning({ id: schema.pushSubscriptions.id });

    if (deleted.length > 0) {
      return { success: true };
    }

    const deletedByEndpoint = await this.dbService.db
      .delete(schema.pushSubscriptions)
      .where(
        and(
          eq(schema.pushSubscriptions.userId, actor.userId),
          eq(schema.pushSubscriptions.endpoint, idOrEndpoint),
        ),
      )
      .returning({ id: schema.pushSubscriptions.id });

    if (deletedByEndpoint.length === 0) {
      throw new NotFoundException('Push subscription not found.');
    }

    return { success: true };
  }

  async sendTestPushForActor(actor: ActorContext) {
    const title = 'Taptch Test Notification';
    const message = 'This is a real Web Push delivery check from Taptch.';
    const notificationId = `notif_${crypto.randomUUID()}`;

    const [created] = await this.dbService.db
      .insert(schema.userNotifications)
      .values({
        id: notificationId,
        userId: actor.userId,
        recipientRole: actor.role || 'user',
        type: 'TEST_DEVICE_PUSH',
        category: 'system',
        title,
        message,
        resourceType: 'test',
        resourceId: notificationId,
        actionUrl: '/notifications',
        isRead: false,
      })
      .returning();

    if (created) {
      this.streamService.sendToUser(actor.userId, 'notification', created);
      const { unreadCount } = await this.getUnreadCount(actor);
      this.streamService.sendToUser(actor.userId, 'unread_count', { unreadCount });
    }

    const pushSummary = await this.webPushService.sendToUserSubscriptions(actor.userId, {
      notificationId: created?.id || notificationId,
      title,
      body: message,
      url: '/notifications',
      category: 'system',
      tag: `taptch-test-${Date.now()}`,
    });

    return {
      notificationId: created?.id || notificationId,
      ...pushSummary,
    };
  }
}
