import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
  Optional,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { activeProfiles } from '../../database/scopes';
import { isReservedSlug } from '../../common/reserved-slugs';
import { buildCardUrl } from '../cards/card-serializer';
import { normalizeAccountType, resolveUserAccountType } from '../auth/account-type';
import { resolveCanonicalCardNfcUrl } from '../auth/personal-nfc';
import {
  extractOrderItemDesign,
  hasRealDesignSnapshotJson,
} from './order-design-snapshot.util';
import {
  compileProfileTemplate,
  assertValidCompiledTemplate,
} from '../templates/template-compiler';
import {
  SEEDED_TEMPLATES,
  PUBLIC_TEMPLATES_CACHE_KEYS,
} from '../templates/templates.service';
import { RedisService } from '../../database/redis.service';
import { ActivityLogService } from './activity-log.service';
import { CloudinaryStorageService } from '../uploads/cloudinary-storage.service';
import { ProductsService } from '../products/products.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  getOrderStatusLabel,
  getOrderStatusNotificationCopy,
} from '../orders/order-status.util';
import { getPermissionsForRole, hasRolePermission } from '../../common/rbac/permissions';
import * as schema from '../../database/schema';
import { eq, desc, asc, sql, or, ilike, and, inArray, ne, isNull } from 'drizzle-orm';
import type { ActorContext, PlanTier } from '../../common/types';
import * as crypto from 'crypto';
import {
  buildLegacyEntitlementRows,
  type AssignPlanDto,
  type CreatePlanDto,
  type UpdatePlanDto,
  type UpdateSubscriptionDto,
} from './plans-validation';

const UNIT_COGS_BY_MATERIAL: Record<string, number> = {
  metal: 450,
  wood: 250,
  pvc: 150,
  matte: 150,
};

const ORDER_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
  ORDER_PLACED: ['ORDER_CONFIRMED'],
  PAYMENT_PENDING: ['ORDER_CONFIRMED'],
  ON_HOLD: ['ORDER_CONFIRMED'],
  ORDER_CONFIRMED: ['CARD_PRODUCTION'],
  DESIGN_REVIEW: ['CARD_PRODUCTION'],
  CARD_PRODUCTION: ['CARD_READY'],
  CARD_READY: ['DISPATCHED'],
  DISPATCHED: ['DELIVERED'],
  IN_TRANSIT: ['DELIVERED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const DISPATCHED_OR_IN_TRANSIT_STATUSES = new Set([
  'DISPATCHED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
]);

const TERMINAL_ORDER_STATUSES = new Set(['DELIVERED', 'CANCELLED']);

const SHIPPING_REQUIRED_STATUSES = new Set(['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY']);

const PAYMENT_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
  PENDING: ['PAID', 'FAILED', 'WAIVED', 'COD_PENDING', 'COD_COLLECTED'],
  COD_PENDING: ['COD_COLLECTED', 'PAID', 'FAILED', 'WAIVED'],
  COD_COLLECTED: ['PAID', 'REFUNDED'],
  PAID: ['REFUNDED'],
  WAIVED: ['REFUNDED'],
  FAILED: ['PENDING', 'WAIVED'],
  REFUNDED: [],
};
const PRODUCTION_OR_FULFILLMENT_STATUSES = new Set([
  'ORDER_CONFIRMED',
  'DESIGN_REVIEW',
  'CARD_PRODUCTION',
  'CARD_READY',
  'DISPATCHED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]);

const ONLINE_PAYMENT_METHODS = new Set(['razorpay', 'upi']);
const COD_ELIGIBLE_PAYMENT_STATUSES = new Set(['COD_PENDING', 'COD_COLLECTED', 'PAID', 'WAIVED']);
const VERIFIED_PAYMENT_STATUSES = new Set(['PAID', 'WAIVED']);

function assertPaymentEligibleForOrderProgression(order: {
  paymentMethod?: string | null;
  paymentStatus?: string | null;
}) {
  const method = (order.paymentMethod || '').trim().toLowerCase();
  const status = (order.paymentStatus || '').trim().toUpperCase();

  if (status === 'REFUNDED' || status === 'FAILED') {
    throw new BadRequestException(
      `Cannot advance unpaid online order (paymentMethod=${method}, paymentStatus=${status}) into production or fulfillment.`,
      `Cannot advance order with terminal/reversed payment status (paymentMethod=${method || 'unknown'}, paymentStatus=${status}).`,
    );
  }

  if (method === 'cod') {
    if (!COD_ELIGIBLE_PAYMENT_STATUSES.has(status)) {
      throw new BadRequestException(
        `Cannot advance COD order with paymentStatus=${status || 'UNKNOWN'}.`,
      );
    }
    return;
  }

  if (ONLINE_PAYMENT_METHODS.has(method) || method === 'offline') {
    if (!VERIFIED_PAYMENT_STATUSES.has(status)) {
      throw new BadRequestException(
        `Cannot advance ${method} order with unverified paymentStatus=${status || 'UNKNOWN'}.`,
      );
    }
    return;
  }

  throw new BadRequestException(
    `Cannot advance order with unsupported or missing paymentMethod=${method || 'unknown'}.`,
  );
}

@Injectable()
export class AdminService {
  constructor(
    private dbService: DatabaseService,
    @Optional() private redisService?: RedisService,
    @Optional() private activityLogService?: ActivityLogService,
    @Optional() private cloudinaryStorage?: CloudinaryStorageService,
    @Optional() private productsService?: ProductsService,
    @Optional() private notificationsService?: NotificationsService,
  ) { }

  async getPlatformStats() {
    const [userCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.users);
    const [profileCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.profiles)
      .where(activeProfiles());
    const [cardCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.cards);
    const [orderCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.orders);
    const [leadCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.leads);

    const [personalCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.profiles)
      .where(and(eq(schema.profiles.profileType, 'personal'), activeProfiles()));

    const [businessCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.profiles)
      .where(and(eq(schema.profiles.profileType, 'business'), activeProfiles()));

    const [publishedCount] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.profiles)
      .where(and(eq(schema.profiles.status, 'PUBLISHED'), activeProfiles()));

    return {
      users: Number(userCount?.count || 0),
      profiles: Number(profileCount?.count || 0),
      personalProfiles: Number(personalCount?.count || 0),
      businessProfiles: Number(businessCount?.count || 0),
      publishedProfiles: Number(publishedCount?.count || 0),
      cards: Number(cardCount?.count || 0),
      orders: Number(orderCount?.count || 0),
      leads: Number(leadCount?.count || 0),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Phase 2 Admin Dashboard: single-pass aggregate queries for users & profiles,
   * recent registrations, and permission-gated recent administrative activity.
   */
  async getDashboardOverview(actor: ActorContext) {
    const [userAgg] = await this.dbService.db
      .select({
        totalUsers: sql<number>`count(*)`,
        activeUsers: sql<number>`count(*) filter (where ${schema.users.status} = 'active')`,
        suspendedUsers: sql<number>`count(*) filter (where ${schema.users.status} = 'suspended')`,
      })
      .from(schema.users);

    const [profileAgg] = await this.dbService.db
      .select({
        totalProfiles: sql<number>`count(*)`,
        publishedProfiles: sql<number>`count(*) filter (where ${schema.profiles.status} = 'PUBLISHED')`,
        unpublishedProfiles: sql<number>`count(*) filter (where ${schema.profiles.status} <> 'PUBLISHED')`,
      })
      .from(schema.profiles)
      .where(activeProfiles());

    const recentRegistrations = await this.dbService.db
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
      .limit(8);

    const canViewActivity =
      actor.role === 'super_admin' || hasRolePermission(actor.role, 'activity_logs.view');

    const recentActivity = canViewActivity
      ? await this.dbService.db
        .select({
          id: schema.auditLogs.id,
          actorId: schema.auditLogs.actorId,
          action: schema.auditLogs.action,
          resourceType: schema.auditLogs.resourceType,
          resourceId: schema.auditLogs.resourceId,
          createdAt: schema.auditLogs.createdAt,
        })
        .from(schema.auditLogs)
        .orderBy(desc(schema.auditLogs.createdAt))
        .limit(10)
      : [];

    return {
      metrics: {
        totalUsers: Number(userAgg?.totalUsers || 0),
        activeUsers: Number(userAgg?.activeUsers || 0),
        suspendedUsers: Number(userAgg?.suspendedUsers || 0),
        totalProfiles: Number(profileAgg?.totalProfiles || 0),
        publishedProfiles: Number(profileAgg?.publishedProfiles || 0),
        unpublishedProfiles: Number(profileAgg?.unpublishedProfiles || 0),
      },
      recentRegistrations,
      recentActivity,
      permissions: {
        canViewActivity,
      },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Complete Platform Financial Management & P&L
   * Uses persisted order totals and actual payment/order statuses.
   * Excludes CANCELLED orders from active sales and keeps refunds separate from collected revenue.
   */
  async getFinancialSummary() {
    const allOrders = await this.dbService.db
      .select()
      .from(schema.orders);

    let grossSales = 0;
    let refundedAmount = 0;
    let collectedRevenue = 0;
    let outstandingRevenue = 0;
    let totalCogs = 0;
    let cancelledOrderValue = 0;

    for (const ord of allOrders) {
      const orderTotal = Number(ord.totalAmount ?? 0);
      const qty = Math.max(1, Number(ord.quantity ?? 1));
      const materialKey = (ord.material || 'pvc').toLowerCase();
      const unitCogs = UNIT_COGS_BY_MATERIAL[materialKey] ?? 150;
      const orderCogs = unitCogs * qty;

      if (ord.orderStatus === 'CANCELLED') {
        cancelledOrderValue += orderTotal;
        if (ord.paymentStatus === 'REFUNDED') {
          refundedAmount += orderTotal;
        }
        continue;
      }

      if (ord.paymentStatus === 'REFUNDED') {
        grossSales += orderTotal;
        refundedAmount += orderTotal;
        continue;
      }

      if (ord.paymentStatus === 'FAILED') {
        continue;
      }

      grossSales += orderTotal;

      if (ord.paymentStatus === 'PAID' || ord.paymentStatus === 'COD_COLLECTED') {
        collectedRevenue += orderTotal;
        totalCogs += orderCogs;
      } else if (ord.paymentStatus === 'COD_PENDING' || ord.paymentStatus === 'PENDING') {
        outstandingRevenue += orderTotal;
      }
    }

    // Operating expenses from expenses table
    const allExpenses = await this.dbService.db
      .select()
      .from(schema.expenses)
      .orderBy(desc(schema.expenses.incurredAt));

    let totalExpenses = 0;
    const expenseBreakdown: Record<string, number> = {};

    for (const exp of allExpenses) {
      totalExpenses += exp.amount;
      expenseBreakdown[exp.category] = (expenseBreakdown[exp.category] || 0) + exp.amount;
    }

    const netCollectedRevenue = collectedRevenue;
    const grossProfit = netCollectedRevenue - totalCogs;
    const netProfit = grossProfit - totalExpenses;
    const profitMargin =
      netCollectedRevenue > 0 ? ((netProfit / netCollectedRevenue) * 100).toFixed(1) : '0';

    return {
      totalOrderValue: grossSales,
      grossSales,
      refundedAmount,
      cancelledOrderValue,
      collectedRevenue: netCollectedRevenue,
      outstandingRevenue,
      totalCogs,
      grossProfit,
      totalExpenses,
      netProfit,
      profitMargin: `${profitMargin}%`,
      expenseBreakdown,
      recentExpenses: allExpenses.slice(0, 10),
      currency: 'INR',
    };
  }

  async recordExpense(
    data: { category: string; title: string; amount: number; notes?: string; receiptUrl?: string },
    actor: ActorContext,
  ) {
    if (!data.title || !data.amount) {
      throw new BadRequestException('Expense title and amount are required.');
    }

    return this.dbService.db.transaction(async (tx: any) => {
      const [expense] = await tx
        .insert(schema.expenses)
        .values({
          id: crypto.randomUUID(),
          category: data.category || 'operations',
          title: data.title.trim(),
          amount: Math.round(Number(data.amount)),
          currency: 'INR',
          recordedBy: actor.userId,
          notes: data.notes || null,
          receiptUrl: data.receiptUrl || null,
          incurredAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:expense_record',
            resourceType: 'expense',
            resourceId: expense.id,
            after: {
              category: expense.category,
              title: expense.title,
              amount: expense.amount,
              currency: expense.currency,
            },
          },
          tx,
        );
      } else {
        await tx.insert(schema.auditLogs).values({
          id: crypto.randomUUID(),
          actorId: actor.userId,
          action: 'admin:expense_record',
          resourceType: 'expense',
          resourceId: expense.id,
          metadata: { actorRole: actor.role, after: { category: expense.category, amount: expense.amount } },
          createdAt: new Date(),
        });
      }

      return expense;
    });
  }

  async getAllUsers(
    search?: string,
    role?: string,
    status?: string,
    options?: {
      accountType?: string;
      fromDate?: string;
      toDate?: string;
      page?: number;
      pageSize?: number;
    },
  ) {
    const page = Math.max(1, Number(options?.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(options?.pageSize || 25)));
    const offset = (page - 1) * pageSize;

    const conditions = [];
    if (role && role !== 'ALL') conditions.push(eq(schema.users.systemRole, role));
    if (status && status !== 'ALL') conditions.push(eq(schema.users.status, status));
    const normalizedAccType = normalizeAccountType(options?.accountType);
    if (normalizedAccType === 'business') {
      conditions.push(
        sql`(lower(coalesce(${schema.users.accountType}, '')) = 'business' OR (coalesce(trim(${schema.users.accountType}), '') = '' AND (coalesce(trim(${schema.users.business}), '') <> '' OR exists (select 1 from ${schema.members} m where m.user_id = ${schema.users.id}) OR exists (select 1 from ${schema.profiles} p where p.owner_id = ${schema.users.id} and lower(p.profile_type) = 'business' and upper(coalesce(p.status, '')) <> 'DELETED' and p.deleted_at is null))))`,
      );
    } else if (normalizedAccType === 'personal') {
      conditions.push(
        sql`(lower(coalesce(${schema.users.accountType}, '')) = 'personal' OR (coalesce(trim(${schema.users.accountType}), '') = '' AND coalesce(trim(${schema.users.business}), '') = '' AND not exists (select 1 from ${schema.members} m where m.user_id = ${schema.users.id}) AND not exists (select 1 from ${schema.profiles} p where p.owner_id = ${schema.users.id} and lower(p.profile_type) = 'business' and upper(coalesce(p.status, '')) <> 'DELETED' and p.deleted_at is null)))`,
      );
    }
    if (options?.fromDate) {
      const from = new Date(options.fromDate);
      if (!Number.isNaN(from.getTime())) {
        conditions.push(sql`${schema.users.createdAt} >= ${from}`);
      }
    }
    if (options?.toDate) {
      const to = new Date(options.toDate);
      if (!Number.isNaN(to.getTime())) {
        to.setHours(23, 59, 59, 999);
        conditions.push(sql`${schema.users.createdAt} <= ${to}`);
      }
    }
    if (search && search.trim()) {
      const escapedSearch = search.trim().replace(/[\\%_]/g, '\\$&');
      const q = `%${escapedSearch}%`;
      conditions.push(
        or(
          ilike(schema.users.name, q),
          ilike(schema.users.email, q),
          ilike(schema.users.phoneNumber, q),
          sql`exists (select 1 from ${schema.profiles} p where p.owner_id = ${schema.users.id} and p.slug ilike ${q} and p.status <> 'deleted' and p.deleted_at is null)`,
        ),
      );
    }

    const whereClause = conditions.length > 0 ? sql`${sql.join(conditions, sql` AND `)}` : undefined;

    const [countRow] = await this.dbService.db
      .select({ total: sql<number>`count(*)` })
      .from(schema.users)
      .where(whereClause);

    const rawItems = await this.dbService.db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phoneNumber: schema.users.phoneNumber,
        systemRole: schema.users.systemRole,
        accountType: schema.users.accountType,
        business: schema.users.business,
        status: schema.users.status,
        emailVerified: schema.users.emailVerified,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .where(whereClause)
      .orderBy(desc(schema.users.createdAt), desc(schema.users.id))
      .limit(pageSize)
      .offset(offset);

    const unresolvedIds = rawItems
      .filter((u: any) => !normalizeAccountType(u.accountType) && !(u.business && u.business.trim()))
      .map((u: any) => u.id);

    const memberUserIds = new Set<string>();
    const profileTypesByOwner = new Map<string, Set<string>>();

    if (unresolvedIds.length > 0) {
      const [memberRows, profileRows] = await Promise.all([
        this.dbService.db
          .select({ userId: schema.members.userId })
          .from(schema.members)
          .where(inArray(schema.members.userId, unresolvedIds)),
        this.dbService.db
          .select({ ownerId: schema.profiles.ownerId, profileType: schema.profiles.profileType })
          .from(schema.profiles)
          .where(and(inArray(schema.profiles.ownerId, unresolvedIds), activeProfiles())),
      ]);

      for (const m of memberRows) {
        memberUserIds.add(m.userId);
      }
      for (const p of profileRows) {
        if (!profileTypesByOwner.has(p.ownerId)) {
          profileTypesByOwner.set(p.ownerId, new Set());
        }
        if (p.profileType) {
          profileTypesByOwner.get(p.ownerId)!.add(p.profileType.toLowerCase());
        }
      }
    }

    const items = rawItems.map((u: any) => {
      const explicit = normalizeAccountType(u.accountType);
      let resolved: 'personal' | 'business' | null = explicit;
      if (!resolved) {
        if (u.business && u.business.trim() !== '') {
          resolved = 'business';
        } else if (memberUserIds.has(u.id)) {
          resolved = 'business';
        } else {
          const types = profileTypesByOwner.get(u.id);
          if (types?.has('business')) resolved = 'business';
          else if (types && types.size > 0) resolved = 'personal';
          else resolved = null;
        }
      }
      return {
        ...u,
        accountType: resolved,
      };
    });

    return {
      items,
      total: Number(countRow?.total || 0),
      page,
      pageSize,
    };
  }

  async getUserDetails(userId: string) {
    const [rawUser] = await this.dbService.db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phoneNumber: schema.users.phoneNumber,
        systemRole: schema.users.systemRole,
        accountType: schema.users.accountType,
        business: schema.users.business,
        status: schema.users.status,
        emailVerified: schema.users.emailVerified,
        createdAt: schema.users.createdAt,
        updatedAt: schema.users.updatedAt,
      })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    if (!rawUser) {
      throw new NotFoundException(`User ${userId} not found.`);
    }

    const user = {
      ...rawUser,
      accountType: await resolveUserAccountType(this.dbService.db, rawUser),
    };

    const profiles = await this.dbService.db
      .select({
        id: schema.profiles.id,
        slug: schema.profiles.slug,
        displayName: schema.profiles.displayName,
        profileType: schema.profiles.profileType,
        status: schema.profiles.status,
        createdAt: schema.profiles.createdAt,
        updatedAt: schema.profiles.updatedAt,
      })
      .from(schema.profiles)
      .where(and(eq(schema.profiles.ownerId, userId), activeProfiles()))
      .orderBy(desc(schema.profiles.createdAt));

    const activityLogs = await this.dbService.db
      .select({
        id: schema.auditLogs.id,
        actorId: schema.auditLogs.actorId,
        action: schema.auditLogs.action,
        resourceType: schema.auditLogs.resourceType,
        resourceId: schema.auditLogs.resourceId,
        createdAt: schema.auditLogs.createdAt,
      })
      .from(schema.auditLogs)
      .where(or(eq(schema.auditLogs.resourceId, userId), eq(schema.auditLogs.actorId, userId)))
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(20);

    return {
      user,
      profiles,
      activityLogs,
    };
  }

  async updateUserStatus(userId: string, newStatus: string, actor: ActorContext) {
    const ALLOWED_USER_STATUSES = new Set(['active', 'suspended', 'deactivated']);
    if (!ALLOWED_USER_STATUSES.has(newStatus)) {
      throw new BadRequestException(
        `Invalid user status "${newStatus}". Must be one of: active, suspended, deactivated.`,
      );
    }

    if (userId === actor.userId && (newStatus === 'suspended' || newStatus === 'deactivated')) {
      throw new BadRequestException('Administrators cannot suspend or deactivate their own account.');
    }

    const result = await this.dbService.db.transaction(async (tx: any) => {
      const [user] = await tx
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .for('update')
        .limit(1);

      if (!user) throw new NotFoundException(`User ${userId} not found.`);

      const isBlocking = newStatus === 'suspended' || newStatus === 'deactivated';
      const PROTECTED_ADMIN_ROLES = new Set(['super_admin', 'admin', 'support_admin']);

      if (isBlocking && PROTECTED_ADMIN_ROLES.has((user.systemRole || '').toLowerCase())) {
        if (user.systemRole === 'super_admin') {
          const activeSuperAdmins = await tx
            .select({ id: schema.users.id })
            .from(schema.users)
            .where(
              and(
                eq(schema.users.systemRole, 'super_admin'),
                eq(schema.users.status, 'active'),
              ),
            )
            .for('update');
          if (activeSuperAdmins.length <= 1 && user.status === 'active') {
            throw new BadRequestException('Cannot suspend or deactivate the last active super administrator.');
          }
        }
        throw new ForbiddenException("Admin accounts can't be blocked from this page.");
      }

      if (user.status === newStatus) {
        return {
          unchanged: true,
          userProfiles: [] as Array<{ slug: string | null }>,
        };
      }

      await tx
        .update(schema.users)
        .set({ status: newStatus, updatedAt: new Date() })
        .where(eq(schema.users.id, userId));

      if (newStatus === 'suspended' || newStatus === 'deactivated') {
        await tx
          .delete(schema.sessions)
          .where(eq(schema.sessions.userId, userId));
      }

      const userProfiles = await tx
        .select({ slug: schema.profiles.slug })
        .from(schema.profiles)
        .where(and(eq(schema.profiles.ownerId, userId), activeProfiles()));

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: `admin:user_status_${newStatus}`,
            resourceType: 'user',
            resourceId: userId,
            before: { status: user.status },
            after: { status: newStatus },
          },
          tx,
        );
      } else {
        await tx.insert(schema.auditLogs).values({
          id: crypto.randomUUID(),
          actorId: actor.userId,
          action: `admin:user_status_${newStatus}`,
          resourceType: 'user',
          resourceId: userId,
          metadata: { previousStatus: user.status, newStatus },
          createdAt: new Date(),
        });
      }

      return { userProfiles };
    });

    if (this.redisService) {
      for (const p of result.userProfiles) {
        if (p?.slug) {
          const cleanSlug = p.slug.toLowerCase();
          await Promise.all([
            this.redisService.del(`profile:slug:${cleanSlug}`),
            this.redisService.del(`profile:notfound:${cleanSlug}`),
          ]);
        }
      }
    }

    return {
      success: true,
      userId,
      status: newStatus,
      ...(result.unchanged
        ? {
          unchanged: true,
          message:
            newStatus === 'active'
              ? 'User account is already active.'
              : 'User account is already blocked.',
        }
        : {}),
    };
  }

  async getAllOrders(filters?: {
    q?: string;
    orderStatus?: string;
    paymentStatus?: string;
    paymentMethod?: string;
    profileAssistanceStatus?: string;
    fromDate?: string;
    toDate?: string;
    page?: number;
    pageSize?: number;
  }) {
    const paginated = filters?.page !== undefined || filters?.pageSize !== undefined;
    const page = Math.max(1, Number(filters?.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(filters?.pageSize || 25)));
    const offset = (page - 1) * pageSize;

    const conditions = [];

    if (filters?.orderStatus && filters.orderStatus !== 'ALL') {
      conditions.push(eq(schema.orders.orderStatus, filters.orderStatus));
    }
    if (filters?.paymentStatus && filters.paymentStatus !== 'ALL') {
      conditions.push(eq(schema.orders.paymentStatus, filters.paymentStatus as any));
    }
    if (filters?.paymentMethod && filters.paymentMethod !== 'ALL') {
      conditions.push(eq(schema.orders.paymentMethod, filters.paymentMethod as any));
    }
    if (filters?.profileAssistanceStatus && filters.profileAssistanceStatus !== 'ALL') {
      conditions.push(eq(schema.orders.profileAssistanceStatus, filters.profileAssistanceStatus as any));
    }
    if (filters?.fromDate) {
      const from = new Date(filters.fromDate);
      if (!Number.isNaN(from.getTime())) {
        conditions.push(sql`${schema.orders.createdAt} >= ${from}`);
      }
    }
    if (filters?.toDate) {
      const to = new Date(filters.toDate);
      if (!Number.isNaN(to.getTime())) {
        to.setHours(23, 59, 59, 999);
        conditions.push(sql`${schema.orders.createdAt} <= ${to}`);
      }
    }
    if (filters?.q && filters.q.trim()) {
      const searchTerm = `%${filters.q.trim()}%`;
      conditions.push(
        or(
          ilike(schema.orders.id, searchTerm),
          ilike(schema.orders.orderNumber, searchTerm),
          ilike(schema.orders.trackingNumber, searchTerm),
          ilike(schema.orders.paymentReference, searchTerm),
          sql`exists (select 1 from ${schema.users} u where u.id = ${schema.orders.userId} and (u.name ilike ${searchTerm} or u.email ilike ${searchTerm} or u.phone_number ilike ${searchTerm}))`,
        ),
      );
    }

    const whereClause = conditions.length > 0
      ? conditions.length === 1
        ? conditions[0]
        : sql`${sql.join(conditions, sql` and `)}`
      : undefined;

    const [countRow] = await this.dbService.db
      .select({ total: sql<number>`count(*)` })
      .from(schema.orders)
      .where(whereClause);

    const query = whereClause
      ? this.dbService.db.select().from(schema.orders).where(whereClause).orderBy(desc(schema.orders.createdAt))
      : this.dbService.db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt));

    const rawOrders = paginated
      ? await query.limit(pageSize).offset(offset)
      : await query.limit(100);

    const enrichedOrders = [];
    for (const ord of rawOrders) {
      // 1. Fetch user
      const [user] = await this.dbService.db
        .select({
          id: schema.users.id,
          name: schema.users.name,
          email: schema.users.email,
          phoneNumber: schema.users.phoneNumber,
        })
        .from(schema.users)
        .where(eq(schema.users.id, ord.userId))
        .limit(1);

      const assignedCards = await this.dbService.db
        .select({
          id: schema.purchasedCards.id,
          cardCode: schema.purchasedCards.cardCode,
          status: schema.purchasedCards.status,
        })
        .from(schema.purchasedCards)
        .where(eq(schema.purchasedCards.orderId, ord.id));

      // 2. Fetch items
      const items = await this.dbService.db
        .select()
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, ord.id));

      // 3. Fetch profile if attached
      let attachedProfile = null;
      if (ord.profileId) {
        const [prof] = await this.dbService.db
          .select({
            id: schema.profiles.id,
            name: schema.profiles.displayName,
            slug: schema.profiles.slug,
            profileType: schema.profiles.profileType,
          })
          .from(schema.profiles)
          .where(and(eq(schema.profiles.id, ord.profileId), activeProfiles()))
          .limit(1);
        attachedProfile = prof || null;
      }

      // 4. Fetch latest payment
      const [latestPayment] = await this.dbService.db
        .select()
        .from(schema.payments)
        .where(eq(schema.payments.orderId, ord.id))
        .orderBy(desc(schema.payments.createdAt))
        .limit(1);

      enrichedOrders.push({
        ...ord,
        user: user || { id: ord.userId, name: 'Unknown User', email: '', phoneNumber: null },
        items,
        assignedCards,
        attachedProfile,
        payment: latestPayment || null,
      });
    }

    return paginated
      ? {
        items: enrichedOrders,
        total: Number(countRow?.total || 0),
        page,
        pageSize,
      }
      : enrichedOrders;
  }

  async getOrderById(orderId: string) {
    const [order] = await this.dbService.db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found.`);
    }

    const [user] = await this.dbService.db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phoneNumber: schema.users.phoneNumber,
        accountType: schema.users.accountType,
        business: schema.users.business,
        place: schema.users.place,
      })
      .from(schema.users)
      .where(eq(schema.users.id, order.userId))
      .limit(1);

    const rawItems = await this.dbService.db
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, order.id));

    const rawCards = await this.dbService.db
      .select()
      .from(schema.purchasedCards)
      .where(eq(schema.purchasedCards.orderId, order.id));

    // Batch-fetch referenced products without N+1 queries
    const productIds = Array.from(
      new Set(
        [
          ...rawItems.map((it) => it.productId),
          ...rawCards.map((c) => c.productId).filter((id): id is string => Boolean(id)),
        ].filter(Boolean),
      ),
    );
    const productsMap = new Map<
      string,
      {
        id: string;
        name: string;
        material: string;
        colorName: string | null;
        color: string | null;
        finish: string | null;
        imageUrl: string | null;
      }
    >();
    if (productIds.length > 0) {
      const products = await this.dbService.db
        .select({
          id: schema.cardProducts.id,
          name: schema.cardProducts.name,
          material: schema.cardProducts.material,
          colorName: schema.cardProducts.colorName,
          color: schema.cardProducts.color,
          finish: schema.cardProducts.finish,
          imageUrl: schema.cardProducts.imageUrl,
        })
        .from(schema.cardProducts)
        .where(inArray(schema.cardProducts.id, productIds));
      for (const p of products) {
        productsMap.set(p.id, p);
      }
    }

    // Batch-fetch referenced profiles (order-level, item-level, and card-level)
    const profileIds = Array.from(
      new Set(
        [
          order.profileId,
          ...rawItems.map((it) => it.profileId),
          ...rawCards.map((c) => c.profileId),
        ].filter((id): id is string => Boolean(id)),
      ),
    );
    const profilesMap = new Map<
      string,
      {
        id: string;
        name: string;
        displayName: string;
        slug: string;
        profileType: string;
        avatarUrl: string | null;
      }
    >();
    if (profileIds.length > 0) {
      const profs = await this.dbService.db
        .select({
          id: schema.profiles.id,
          name: schema.profiles.displayName,
          displayName: schema.profiles.displayName,
          slug: schema.profiles.slug,
          profileType: schema.profiles.profileType,
          avatarUrl: schema.profiles.avatarUrl,
        })
        .from(schema.profiles)
        .where(and(inArray(schema.profiles.id, profileIds), activeProfiles()));
      for (const prof of profs) {
        profilesMap.set(prof.id, prof);
      }
    }

    const orderCanonicalNfc = await resolveCanonicalCardNfcUrl(this.dbService.db, {
      userId: order.userId,
      organizationId: null,
    });

    const assignedCards = rawCards
      .slice()
      .sort((a, b) => (a.unitIndex ?? 1) - (b.unitIndex ?? 1))
      .map((c) => {
        const prod = c.productId ? productsMap.get(c.productId) : undefined;
        const identifier = c.cardCode || c.redirectToken || null;
        const resolvedPersonalUrl =
          orderCanonicalNfc.isPersonal && !c.organizationId ? orderCanonicalNfc.url : null;
        return {
          id: c.id,
          orderItemId: c.orderItemId,
          unitIndex: c.unitIndex,
          productId: c.productId,
          productName: c.productName || prod?.name || null,
          variantName: c.variantName || null,
          material: c.material || prod?.material || order.material,
          colorName: c.colorName || prod?.colorName || null,
          color: c.color || prod?.color || null,
          cardCode: c.cardCode,
          status: c.status,
          profileAssignmentStatus: c.profileAssignmentStatus,
          profileId: c.profileId,
          profile: c.profileId ? profilesMap.get(c.profileId) || null : null,
          redirectToken: c.redirectToken,
          nfcUrl: resolvedPersonalUrl || c.nfcUrl,
          cardUrl: resolvedPersonalUrl || (identifier ? buildCardUrl(identifier) : null),
          profileUsername: c.profileUsername,
          previewFrontUrl: c.previewFrontUrl,
          previewBackUrl: c.previewBackUrl,
          tapCount: c.tapCount,
          assignedAt: c.assignedAt,
          issuedAt: c.issuedAt,
          note: c.note,
        };
      });

    // Batch-fetch linked card_designs ONLY for legacy items missing a real snapshot
    const fallbackDesignIds = Array.from(
      new Set(
        rawItems
          .filter((it) => it.designId && !hasRealDesignSnapshotJson(it.designSnapshotJson))
          .map((it) => it.designId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const fallbackDesignsMap = new Map<string, typeof schema.cardDesigns.$inferSelect>();
    if (fallbackDesignIds.length > 0) {
      const designs = await this.dbService.db
        .select()
        .from(schema.cardDesigns)
        .where(inArray(schema.cardDesigns.id, fallbackDesignIds));
      for (const d of designs) {
        fallbackDesignsMap.set(d.id, d);
      }
    }

    const items = rawItems.map((it) => {
      const prod = productsMap.get(it.productId) || null;
      const linkedDesign = it.designId ? fallbackDesignsMap.get(it.designId) || null : null;
      const extracted = extractOrderItemDesign({
        orderItem: it,
        linkedDesign,
        product: prod,
        orderMaterial: order.material,
      });

      let parsedSnapshot: Record<string, unknown> | null = null;
      if (it.designSnapshotJson) {
        try {
          const parsed = JSON.parse(it.designSnapshotJson);
          if (parsed && typeof parsed === 'object') {
            parsedSnapshot = parsed as Record<string, unknown>;
          }
        } catch {
          parsedSnapshot = null;
        }
      }
      const itemCards = assignedCards.filter((c) => c.orderItemId === it.id);
      return {
        ...it,
        product: prod,
        material: prod?.material || order.material,
        colorName: prod?.colorName || null,
        color: prod?.color || null,
        finish: prod?.finish || null,
        imageUrl: it.previewFrontUrl || it.designPreviewUrl || prod?.imageUrl || null,
        attachedProfile: it.profileId ? profilesMap.get(it.profileId) || null : null,
        cards: itemCards,
        hasSavedDesign: extracted.hasSavedDesign,
        designSnapshot: extracted.designSnapshot,
        enteredFields: extracted.enteredFields,
        assets: extracted.assets,
        customization: parsedSnapshot
          ? {
            cardName: typeof parsedSnapshot.cardName === 'string' ? parsedSnapshot.cardName : null,
            cardTitle: typeof parsedSnapshot.cardTitle === 'string' ? parsedSnapshot.cardTitle : null,
            customText: typeof parsedSnapshot.customText === 'string' ? parsedSnapshot.customText : null,
            finish: typeof parsedSnapshot.finish === 'string' ? parsedSnapshot.finish : null,
            color: typeof parsedSnapshot.color === 'string' ? parsedSnapshot.color : null,
          }
          : null,
      };
    });

    const attachedProfile = order.profileId ? profilesMap.get(order.profileId) || null : null;

    const statusHistory = await this.dbService.db
      .select()
      .from(schema.orderStatusHistory)
      .where(eq(schema.orderStatusHistory.orderId, order.id))
      .orderBy(desc(schema.orderStatusHistory.createdAt));

    const rawPaymentsList = await this.dbService.db
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.orderId, order.id))
      .orderBy(desc(schema.payments.createdAt));

    const paymentsList = rawPaymentsList.map(({ gatewaySignature: _sig, ...safePayment }) => safePayment);

    const resolvedAccountType = user
      ? user.accountType
        ? normalizeAccountType(user.accountType)
        : user.business
          ? 'business'
          : null
      : null;

    const itemsSum = items.reduce((sum, it) => sum + Number(it.total || 0), 0);
    const subtotalNum = Number(order.subtotal || itemsSum || 0);
    const legacyDiscount = itemsSum > subtotalNum ? Number((itemsSum - subtotalNum).toFixed(2)) : 0;
    const discountAmount = Number(order.discountAmount || 0) || legacyDiscount;

    return {
      ...order,
      subtotal: subtotalNum,
      discountAmount,
      couponCode: order.couponCode || null,
      shippingCost: Number(order.shippingCost || 0),
      taxAmount: Number(order.taxAmount || 0),
      totalAmount: Number(order.totalAmount || 0),
      user: user
        ? {
          id: user.id,
          name: user.name,
          email: user.email,
          phoneNumber: user.phoneNumber,
          accountType: resolvedAccountType,
          business: user.business,
          place: user.place,
        }
        : {
          id: order.userId,
          name: 'Unknown User',
          email: '',
          phoneNumber: null,
          accountType: null,
          business: null,
          place: null,
        },
      items,
      assignedCards,
      attachedProfile,
      statusHistory,
      payment: paymentsList[0] || null,
      allPayments: paymentsList,
    };
  }

  async updateOrderFulfillment(
    orderId: string,
    data: {
      orderStatus?: string;
      expectedCurrentStatus?: string;
      courierName?: string;
      trackingNumber?: string;
      trackingUrl?: string;
      internalNotes?: string;
      title?: string;
      description?: string;
    },
    actor: ActorContext,
  ) {
    return this.dbService.db.transaction(async (tx: any) => {
      const [order] = await tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .for('update')
        .limit(1);

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }

      if (data.expectedCurrentStatus && data.expectedCurrentStatus !== order.orderStatus) {
        throw new ConflictException({
          message:
            "This order was updated elsewhere. We've refreshed the latest order status. Please review and try again.",
          code: 'ORDER_STATUS_CONFLICT',
          currentOrderStatus: order.orderStatus,
          order,
        });
      }

      const nextStatus = data.orderStatus || order.orderStatus;
      if (data.orderStatus) {
        if (data.orderStatus === 'CANCELLED') {
          throw new BadRequestException(
            'Order cancellation must use the dedicated cancellation workflow with a reason.',
          );
        }
        if (TERMINAL_ORDER_STATUSES.has(order.orderStatus)) {
          throw new BadRequestException(
            `Order is already ${getOrderStatusLabel(order.orderStatus)} and cannot be updated.`,
          );
        }
        if (data.orderStatus === order.orderStatus) {
          throw new BadRequestException(
            `Order is already ${getOrderStatusLabel(order.orderStatus)}.`,
          );
        }
        const allowed = ORDER_STATUS_TRANSITIONS[order.orderStatus] || [];
        if (!allowed.includes(data.orderStatus)) {
          const expectedNext = allowed[0];
          throw new BadRequestException(
            expectedNext
              ? `Cannot move order from ${getOrderStatusLabel(order.orderStatus)} to ${getOrderStatusLabel(data.orderStatus)}. Next permitted stage is ${getOrderStatusLabel(expectedNext)}.`
              : `Cannot move order from ${getOrderStatusLabel(order.orderStatus)} to ${getOrderStatusLabel(data.orderStatus)}.`,
          );
        }
        if (PRODUCTION_OR_FULFILLMENT_STATUSES.has(data.orderStatus)) {
          assertPaymentEligibleForOrderProgression(order);
        }
      }

      const effectiveCourier = data.courierName !== undefined ? data.courierName : order.courierName;
      const effectiveTracking = data.trackingNumber !== undefined ? data.trackingNumber : order.trackingNumber;
      if (
        SHIPPING_REQUIRED_STATUSES.has(nextStatus) &&
        (!effectiveCourier?.trim() || !effectiveTracking?.trim())
      ) {
        throw new BadRequestException(
          `Courier name and tracking number are required when setting status to ${nextStatus}.`,
        );
      }

      const updateFields: any = {
        updatedAt: new Date(),
      };

      if (data.orderStatus) updateFields.orderStatus = data.orderStatus;
      if (data.courierName !== undefined) updateFields.courierName = data.courierName;
      if (data.trackingNumber !== undefined) updateFields.trackingNumber = data.trackingNumber;
      if (data.trackingUrl !== undefined) updateFields.trackingUrl = data.trackingUrl;
      if (data.internalNotes !== undefined) updateFields.internalNotes = data.internalNotes;

      const updatedRows = await tx
        .update(schema.orders)
        .set(updateFields)
        .where(and(eq(schema.orders.id, orderId), eq(schema.orders.orderStatus, order.orderStatus)))
        .returning();

      if (!updatedRows || updatedRows.length === 0) {
        throw new ConflictException(
          'Order status was modified concurrently by another administrator. Please refresh and try again.',
        );
      }
      const [updatedOrder] = updatedRows;

      const historyTitle = data.title || `Status updated to ${getOrderStatusLabel(nextStatus)}`;
      let historyDesc = data.description || '';
      if (!historyDesc) {
        if (effectiveTracking) {
          historyDesc = `Dispatched with ${effectiveCourier || 'Courier'}. Tracking #${effectiveTracking}${data.trackingUrl ? ` (${data.trackingUrl})` : ''}.`;
        } else {
          historyDesc = `Fulfillment status changed from ${getOrderStatusLabel(order.orderStatus)} to ${getOrderStatusLabel(nextStatus)}.`;
        }
      }

      await tx.insert(schema.orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId,
        status: nextStatus,
        title: historyTitle,
        description: historyDesc,
        updatedBy: actor.userId,
      });

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:order_fulfillment_update',
            resourceType: 'order',
            resourceId: orderId,
            before: {
              orderStatus: order.orderStatus,
              courierName: order.courierName,
              trackingNumber: order.trackingNumber,
            },
            after: {
              orderStatus: nextStatus,
              courierName: effectiveCourier,
              trackingNumber: effectiveTracking,
            },
          },
          tx,
        );
      } else {
        await tx.insert(schema.auditLogs).values({
          id: crypto.randomUUID(),
          actorId: actor.userId,
          action: 'admin:order_fulfillment_update',
          resourceType: 'order',
          resourceId: orderId,
          metadata: {
            actorRole: actor.role,
            before: { orderStatus: order.orderStatus },
            after: { orderStatus: nextStatus, courierName: effectiveCourier, trackingNumber: effectiveTracking },
          },
          createdAt: new Date(),
        });
      }

      return updatedOrder;
    }).then(async (updatedOrder) => {
      if (this.notificationsService && updatedOrder?.userId) {
        const label = updatedOrder.orderNumber || updatedOrder.id;
        const statusStr = String(updatedOrder.orderStatus || '');
        const copy = getOrderStatusNotificationCopy(statusStr, label);
        await this.notificationsService.emitToUser({
          userId: updatedOrder.userId,
          type: `ORDER_${statusStr}`,
          category: 'orders',
          title: copy.title,
          message: copy.message,
          resourceType: 'order',
          resourceId: updatedOrder.id,
          actionUrl: `/orders/${updatedOrder.id}/track`,
          dedupeKey: `order_fulfillment:${updatedOrder.id}:${statusStr}`,
        });
      }
      return updatedOrder;
    });
  }

  async updateOrderProfileAssistance(
    orderId: string,
    data: {
      profileAssistanceStatus: 'NOT_REQUIRED' | 'REQUESTED' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED';
      profileAssistanceNotes?: string;
    },
    actor: ActorContext,
  ) {
    const [order] = await this.dbService.db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found.`);
    }

    const [updatedOrder] = await this.dbService.db
      .update(schema.orders)
      .set({
        profileAssistanceStatus: data.profileAssistanceStatus,
        profileAssistanceNotes: data.profileAssistanceNotes !== undefined ? data.profileAssistanceNotes : order.profileAssistanceNotes,
        updatedAt: new Date(),
      })
      .where(eq(schema.orders.id, orderId))
      .returning();

    await this.dbService.db.insert(schema.orderStatusHistory).values({
      id: crypto.randomUUID(),
      orderId,
      status: order.orderStatus,
      title: `Profile Assistance: ${data.profileAssistanceStatus}`,
      description: data.profileAssistanceNotes
        ? `Support note: ${data.profileAssistanceNotes}`
        : `Customer profile assistance status set to ${data.profileAssistanceStatus}.`,
      updatedBy: actor.userId,
    });

    return updatedOrder;
  }

  async updateOrderPayment(
    orderId: string,
    data: {
      paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'WAIVED' | 'COD_PENDING' | 'COD_COLLECTED';
      paymentReference?: string;
      notes?: string;
    },
    actor: ActorContext,
  ) {
    return this.dbService.db.transaction(async (tx: any) => {
      const [order] = await tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .for('update')
        .limit(1);

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }

      if (order.paymentStatus === data.paymentStatus) {
        return order;
      }

      const allowed = PAYMENT_STATUS_TRANSITIONS[order.paymentStatus] || [];
      if (!allowed.includes(data.paymentStatus)) {
        throw new BadRequestException(
          `Invalid payment status transition from ${order.paymentStatus} to ${data.paymentStatus}.`,
        );
      }

      const [updatedOrder] = await tx
        .update(schema.orders)
        .set({
          paymentStatus: data.paymentStatus,
          paymentReference: data.paymentReference || order.paymentReference,
          updatedAt: new Date(),
        })
        .where(eq(schema.orders.id, orderId))
        .returning();

      // Check if payment record exists
      const [existingPayment] = await tx
        .select()
        .from(schema.payments)
        .where(eq(schema.payments.orderId, orderId))
        .orderBy(desc(schema.payments.createdAt))
        .limit(1);

      if (existingPayment) {
        await tx
          .update(schema.payments)
          .set({
            status: data.paymentStatus,
            gatewayPaymentId: data.paymentReference || existingPayment.gatewayPaymentId,
            updatedAt: new Date(),
          })
          .where(eq(schema.payments.id, existingPayment.id));
      } else {
        await tx.insert(schema.payments).values({
          id: crypto.randomUUID(),
          orderId,
          userId: order.userId,
          paymentMethod: order.paymentMethod,
          amount: order.totalAmount,
          currency: 'INR',
          status: data.paymentStatus,
          gatewayPaymentId: data.paymentReference || null,
        });
      }

      await tx.insert(schema.orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId,
        status: order.orderStatus,
        title: `Payment Updated: ${data.paymentStatus}`,
        description: data.notes || `Admin marked payment status as ${data.paymentStatus} (Ref: ${data.paymentReference || 'N/A'}).`,
        updatedBy: actor.userId,
      });
      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:order_payment_update',
            resourceType: 'order',
            resourceId: orderId,
            before: { paymentStatus: order.paymentStatus },
            after: { paymentStatus: data.paymentStatus, paymentReference: data.paymentReference || null },
          },
          tx,
        );
      } else {
        await tx.insert(schema.auditLogs).values({
          id: crypto.randomUUID(),
          actorId: actor.userId,
          action: 'admin:order_payment_update',
          resourceType: 'order',
          resourceId: orderId,
          metadata: { actorRole: actor.role, before: { paymentStatus: order.paymentStatus }, after: { paymentStatus: data.paymentStatus } },
          createdAt: new Date(),
        });
      }

      // If refunded pre-fulfillment, safely revoke associated purchased_cards without deleting history.
      // Post-fulfillment (DISPATCHED / IN_TRANSIT / OUT_FOR_DELIVERY / DELIVERED) cards are NOT auto-revoked
      // because the physical card is already in the customer's possession.
      const POST_FULFILLMENT_STATUSES = new Set([
        'DISPATCHED',
        'IN_TRANSIT',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
      ]);
      if (data.paymentStatus === 'REFUNDED' && !POST_FULFILLMENT_STATUSES.has(order.orderStatus)) {
        await this.dbService.db
        await tx
          .update(schema.purchasedCards)
          .set({
            profileId: null,
            destinationType: null,
            profileAssignmentStatus: 'REVOKED',
            updatedAt: new Date(),
          })
          .where(eq(schema.purchasedCards.orderId, orderId));
      }

      return updatedOrder;
    }).then(async (updatedOrder) => {
      if (this.notificationsService && updatedOrder?.userId && data.paymentStatus === 'PAID') {
        const label = updatedOrder.orderNumber || updatedOrder.id;
        await this.notificationsService.emitToUser({
          userId: updatedOrder.userId,
          type: 'PAYMENT_SUCCESS',
          category: 'payments',
          title: 'Payment Confirmed',
          message: `Payment for order ${label} has been confirmed.`,
          resourceType: 'order',
          resourceId: updatedOrder.id,
          actionUrl: `/orders/${updatedOrder.id}/track`,
          dedupeKey: `payment_success:${updatedOrder.id}`,
          isCritical: true,
        });
      }
      return updatedOrder;
    });
  }

  async updateOrderStatus(
    orderId: string,
    status: string,
    actor?: ActorContext,
  ) {
    const ALLOWED_ORDER_STATUSES = new Set([
      'ORDER_PLACED',
      'PAYMENT_PENDING',
      'ORDER_CONFIRMED',
      'DESIGN_REVIEW',
      'CARD_PRODUCTION',
      'CARD_READY',
      'DISPATCHED',
      'IN_TRANSIT',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'CANCELLED',
      'shipped',
    ]);
    const ALLOWED_PAYMENT_STATUSES = new Set([
      'PENDING',
      'PAID',
      'FAILED',
      'REFUNDED',
      'WAIVED',
      'COD_PENDING',
      'COD_COLLECTED',
      'paid_offline',
    ]);

    if (!ALLOWED_ORDER_STATUSES.has(status)) {
      throw new BadRequestException(`Unsupported order status: ${status}`);
    }

    return this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .for('update')
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }

      if (status === 'CANCELLED') {
        throw new BadRequestException(
          'Order cancellation must use the dedicated cancellation workflow with a reason.',
        );
      }

      if (TERMINAL_ORDER_STATUSES.has(existing.orderStatus)) {
        throw new BadRequestException(
          `Order is in terminal status ${existing.orderStatus} and cannot be updated.`,
        );
      }

      if (status === existing.orderStatus) {
        throw new BadRequestException(`Order is already in status ${existing.orderStatus}.`);
      }

      const allowed = ORDER_STATUS_TRANSITIONS[existing.orderStatus] || [];
      if (!allowed.includes(status)) {
        const expectedNext = allowed[0];
        throw new BadRequestException(
          expectedNext
            ? `Invalid order status transition from ${existing.orderStatus} to ${status}. Next permitted stage is ${expectedNext}.`
            : `Invalid order status transition from ${existing.orderStatus} to ${status}.`,
        );
      }
      if (PRODUCTION_OR_FULFILLMENT_STATUSES.has(status)) {
        assertPaymentEligibleForOrderProgression(existing);
      }

      const updatedRows = await tx
        .update(schema.orders)
        .set({
          orderStatus: status,
          updatedAt: new Date(),
        })
        .where(and(eq(schema.orders.id, orderId), eq(schema.orders.orderStatus, existing.orderStatus)))
        .returning();

      if (!updatedRows || updatedRows.length === 0) {
        throw new ConflictException(
          'Order status was modified concurrently by another administrator. Please refresh and try again.',
        );
      }
      const [updated] = updatedRows;

      if (actor) {
        await tx.insert(schema.orderStatusHistory).values({
          id: crypto.randomUUID(),
          orderId,
          status,
          title: `Order status updated to ${getOrderStatusLabel(status)}`,
          description: `Status changed from ${getOrderStatusLabel(existing.orderStatus)} to ${getOrderStatusLabel(status)}.`,
          updatedBy: actor.userId,
        });

        if (this.activityLogService) {
          await this.activityLogService.record(
            {
              actorId: actor.userId,
              actorRole: actor.role,
              action: 'admin:order_status_update',
              resourceType: 'order',
              resourceId: orderId,
              before: { orderStatus: existing.orderStatus },
              after: { orderStatus: status },
            },
            tx,
          );
        } else {
          await tx.insert(schema.auditLogs).values({
            id: crypto.randomUUID(),
            actorId: actor.userId,
            action: 'admin:order_status_update',
            resourceType: 'order',
            resourceId: orderId,
            metadata: { orderStatus: status },
            createdAt: new Date(),
          });
        }
      }

      return updated;
    }).then(async (updated) => {
      if (this.notificationsService && updated?.userId) {
        const label = updated.orderNumber || updated.id;
        const copy = getOrderStatusNotificationCopy(status, label);
        await this.notificationsService.emitToUser({
          userId: updated.userId,
          type: `ORDER_${status}`,
          category: 'orders',
          title: copy.title,
          message: copy.message,
          resourceType: 'order',
          resourceId: updated.id,
          actionUrl: `/orders/${updated.id}/track`,
          dedupeKey: `order_status:${updated.id}:${status}`,
        });
      }
      return updated;
    });
  }

  async cancelOrderByAdmin(
    orderId: string,
    data: {
      reason: string;
      confirmDispatchedReturn?: boolean;
      expectedCurrentStatus?: string;
    },
    actor: ActorContext,
  ) {
    const trimmedReason = (data.reason || '').trim();
    if (!trimmedReason) {
      throw new BadRequestException('Cancellation reason is required.');
    }

    return this.dbService.db.transaction(async (tx: any) => {
      const [order] = await tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .for('update')
        .limit(1);

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }

      if (data.expectedCurrentStatus && data.expectedCurrentStatus !== order.orderStatus) {
        throw new ConflictException({
          message:
            "This order was updated elsewhere. We've refreshed the latest order status. Please review and try again.",
          code: 'ORDER_STATUS_CONFLICT',
          currentOrderStatus: order.orderStatus,
          order,
        });
      }

      if (order.orderStatus === 'CANCELLED') {
        throw new BadRequestException('Order is already cancelled.');
      }

      if (order.orderStatus === 'DELIVERED') {
        throw new BadRequestException('Delivered orders cannot be cancelled.');
      }

      const isDispatched = DISPATCHED_OR_IN_TRANSIT_STATUSES.has(order.orderStatus);
      if (isDispatched && !data.confirmDispatchedReturn) {
        throw new BadRequestException(
          `Order has already been ${order.orderStatus}. Confirm return/RTO handling before cancelling.`,
        );
      }

      const previousStatus = order.orderStatus;
      const updatedRows = await tx
        .update(schema.orders)
        .set({
          orderStatus: 'CANCELLED',
          internalNotes: order.internalNotes
            ? `${order.internalNotes}\n[Cancelled from ${previousStatus}] ${trimmedReason}`
            : `[Cancelled from ${previousStatus}] ${trimmedReason}`,
          updatedAt: new Date(),
        })
        .where(and(eq(schema.orders.id, orderId), eq(schema.orders.orderStatus, previousStatus)))
        .returning();

      if (!updatedRows || updatedRows.length === 0) {
        throw new ConflictException(
          'Order status was modified concurrently by another administrator. Please refresh and try again.',
        );
      }
      const [cancelledOrder] = updatedRows;

      // Revoke allocated purchased_cards without deleting historical records
      await tx
        .update(schema.purchasedCards)
        .set({
          profileId: null,
          destinationType: null,
          profileAssignmentStatus: 'REVOKED',
          updatedAt: new Date(),
        })
        .where(eq(schema.purchasedCards.orderId, orderId));

      const paymentNote =
        order.paymentStatus === 'PAID' || order.paymentStatus === 'COD_COLLECTED'
          ? ' Payment was already collected; initiate refund in Finance if applicable.'
          : order.paymentMethod === 'cod'
            ? ' COD order cancelled prior to collection.'
            : '';

      const returnNote = isDispatched ? ' [Return/RTO confirmed]' : '';

      await tx.insert(schema.orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId,
        status: 'CANCELLED',
        title: 'Order Cancelled by Admin',
        description: `Cancelled from ${previousStatus}. Reason: ${trimmedReason}.${returnNote}${paymentNote}`,
        updatedBy: actor.userId,
      });

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:order_cancel',
            resourceType: 'order',
            resourceId: orderId,
            before: {
              orderStatus: previousStatus,
              paymentStatus: order.paymentStatus,
            },
            after: {
              orderStatus: 'CANCELLED',
              reason: trimmedReason,
              confirmDispatchedReturn: Boolean(data.confirmDispatchedReturn),
            },
          },
          tx,
        );
      } else {
        await tx.insert(schema.auditLogs).values({
          id: crypto.randomUUID(),
          actorId: actor.userId,
          action: 'admin:order_cancel',
          resourceType: 'order',
          resourceId: orderId,
          metadata: {
            actorRole: actor.role,
            previousStatus,
            reason: trimmedReason,
            confirmDispatchedReturn: Boolean(data.confirmDispatchedReturn),
          },
          createdAt: new Date(),
        });
      }

      return cancelledOrder;
    }).then(async (cancelledOrder) => {
      if (this.notificationsService && cancelledOrder?.userId) {
        const label = cancelledOrder.orderNumber || cancelledOrder.id;
        await this.notificationsService.emitToUser({
          userId: cancelledOrder.userId,
          type: 'ORDER_CANCELLED',
          category: 'orders',
          title: 'Order Cancelled',
          message: `Your order ${label} was cancelled by our team.`,
          resourceType: 'order',
          resourceId: cancelledOrder.id,
          actionUrl: `/orders/${cancelledOrder.id}/track`,
          dedupeKey: `order_cancelled:${cancelledOrder.id}`,
        });
      }
      return cancelledOrder;
    });
  }

  private isAccountTypeCompatible(planAccountType: string, userAccountType: 'personal' | 'business'): boolean {
    const pType = (planAccountType || 'BOTH').toUpperCase();
    if (pType === 'BOTH') return true;
    return pType === userAccountType.toUpperCase();
  }

  private computeDefaultValidUntil(startDate: Date, billingType: string, billingDuration?: number | null): Date | null {
    const bt = (billingType || 'FREE').toUpperCase();
    if (bt === 'FREE' || bt === 'LIFETIME') return null;
    const months = billingDuration && billingDuration > 0 ? billingDuration : bt === 'YEARLY' ? 12 : 1;
    const end = new Date(startDate);
    end.setMonth(end.getMonth() + months);
    return end;
  }

  private buildPlanSnapshot(plan: any) {
    return {
      planId: plan.id,
      code: plan.code,
      name: plan.name,
      accountType: plan.accountType,
      price: plan.price,
      currency: plan.currency,
      billingType: plan.billingType,
      billingDuration: plan.billingDuration,
      limits: plan.limits,
      features: plan.features,
      settings: plan.settings,
    };
  }

  async assignSubscription(
    userIdOrDto: string | AssignPlanDto,
    planTierOrActor: PlanTier | ActorContext,
    maybeActor?: ActorContext,
  ) {
    const dto: AssignPlanDto =
      typeof userIdOrDto === 'string'
        ? {
          userId: userIdOrDto,
          planId: planTierOrActor as string,
          status: 'active',
          assignmentType: 'MANUAL',
        }
        : userIdOrDto;
    const assignedBy: ActorContext =
      typeof userIdOrDto === 'string' ? maybeActor! : (planTierOrActor as ActorContext);

    const requestedPlanId = (dto.planId || dto.planTier || '').trim();

    return this.dbService.db.transaction(async (tx: any) => {
      const [user] = await tx
        .select({
          id: schema.users.id,
          name: schema.users.name,
          email: schema.users.email,
          accountType: schema.users.accountType,
          business: schema.users.business,
        })
        .from(schema.users)
        .where(eq(schema.users.id, dto.userId))
        .limit(1);

      if (!user) {
        throw new NotFoundException(`User ${dto.userId} not found.`);
      }

      const [plan] = await tx
        .select()
        .from(schema.plans)
        .where(
          or(
            eq(schema.plans.id, requestedPlanId),
            eq(schema.plans.code, requestedPlanId.toUpperCase()),
          ),
        )
        .limit(1);

      if (!plan) {
        throw new NotFoundException(`Plan ${requestedPlanId} not found.`);
      }

      if (!plan.isActive && !dto.adminOverride) {
        throw new BadRequestException(`Plan "${plan.name}" is inactive and cannot be assigned without override.`);
      }

      const userAccountType = await resolveUserAccountType(tx, user);
      if (!this.isAccountTypeCompatible(plan.accountType, userAccountType)) {
        throw new BadRequestException(
          `Plan "${plan.name}" (${plan.accountType}) is not compatible with ${userAccountType} accounts.`,
        );
      }

      const startDate = dto.startDate ? new Date(dto.startDate) : new Date();
      if (Number.isNaN(startDate.getTime())) {
        throw new BadRequestException('Invalid start date.');
      }

      let validUntil: Date | null = null;
      if (dto.validUntil) {
        validUntil = new Date(dto.validUntil);
        if (Number.isNaN(validUntil.getTime())) {
          throw new BadRequestException('Invalid expiry date.');
        }
        if (validUntil <= startDate) {
          throw new BadRequestException('Expiry date must be after start date.');
        }
      } else {
        validUntil = this.computeDefaultValidUntil(startDate, plan.billingType, plan.billingDuration);
      }

      // Supersede any existing active subscription for this user to avoid duplicate active rows
      const existingActive = await tx
        .select({ id: schema.tenantSubscriptions.id, planId: schema.tenantSubscriptions.planId })
        .from(schema.tenantSubscriptions)
        .where(
          and(
            eq(schema.tenantSubscriptions.userId, user.id),
            eq(schema.tenantSubscriptions.status, 'active'),
          ),
        );

      const previousPlanId = existingActive[0]?.planId || null;
      const now = new Date();
      if (existingActive.length > 0 && dto.status === 'active') {
        await tx
          .update(schema.tenantSubscriptions)
          .set({ status: 'inactive', updatedAt: now })
          .where(
            and(
              eq(schema.tenantSubscriptions.userId, user.id),
              eq(schema.tenantSubscriptions.status, 'active'),
            ),
          );
      }

      const isFreePlan = (plan.billingType || '').toUpperCase() === 'FREE' || Number(plan.price || 0) === 0;
      const resolvedPaymentStatus =
        dto.paymentStatus ||
        (isFreePlan || dto.assignmentType === 'FREE' ? 'WAIVED' : dto.assignmentType === 'PAID' ? 'PAID' : 'NOT_RECORDED');
      const resolvedAmountInr =
        dto.amountInr ?? (isFreePlan ? '0' : String(plan.price ?? 0));
      const resolvedRenewal =
        dto.renewalEnabled ?? Boolean((plan.settings as any)?.renewalEnabled);

      const subscriptionId = crypto.randomUUID();
      const [created] = await tx
        .insert(schema.tenantSubscriptions)
        .values({
          id: subscriptionId,
          userId: user.id,
          planId: plan.id,
          assignedBy: assignedBy.userId,
          status: dto.status || 'active',
          paymentStatus: resolvedPaymentStatus,
          amountInr: resolvedAmountInr,
          startDate,
          validUntil,
          renewalEnabled: resolvedRenewal,
          assignmentType: dto.assignmentType || 'MANUAL',
          assignmentReason: dto.assignmentReason || null,
          planSnapshot: this.buildPlanSnapshot(plan),
          notes: dto.notes || 'Manual Admin Assignment',
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx.insert(schema.planAssignmentHistory).values({
        id: crypto.randomUUID(),
        subscriptionId,
        userId: user.id,
        fromPlanId: previousPlanId,
        toPlanId: plan.id,
        assignedBy: assignedBy.userId,
        action: previousPlanId ? 'REASSIGN' : 'ASSIGN',
        paymentStatus: resolvedPaymentStatus,
        amountInr: resolvedAmountInr,
        validUntil,
        notes: dto.assignmentReason || dto.notes || 'Admin plan assignment',
        createdAt: now,
      });

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: assignedBy.userId,
            actorRole: assignedBy.role,
            action: 'admin:subscription_assign',
            resourceType: 'user',
            resourceId: user.id,
            after: { planId: plan.id, subscriptionId, previousPlanId },
          },
          tx,
        );
      }

      return { success: true, userId: user.id, planId: plan.id, planTier: plan.id, subscription: created };
    });
  }

  async updateSubscriptionLifecycle(
    subscriptionId: string,
    dto: UpdateSubscriptionDto,
    actor: ActorContext,
  ) {
    return this.dbService.db.transaction(async (tx: any) => {
      const [sub] = await tx
        .select()
        .from(schema.tenantSubscriptions)
        .where(eq(schema.tenantSubscriptions.id, subscriptionId))
        .limit(1);

      if (!sub) {
        throw new NotFoundException(`Subscription ${subscriptionId} not found.`);
      }

      const now = new Date();
      let updates: Record<string, any> = { updatedAt: now };
      let toPlanId = sub.planId;
      let actionName = dto.action.toUpperCase();

      if (dto.action === 'suspend') {
        updates.status = 'suspended';
      } else if (dto.action === 'reactivate') {
        updates.status = 'active';
        updates.cancelledAt = null;
      } else if (dto.action === 'cancel') {
        updates.status = 'cancelled';
        updates.renewalEnabled = false;
        updates.cancelledAt = now;
      } else if (dto.action === 'expire') {
        updates.status = 'expired';
        updates.validUntil = now;
      } else if (dto.action === 'extend') {
        let nextExpiry: Date;
        if (dto.validUntil) {
          nextExpiry = new Date(dto.validUntil);
          if (Number.isNaN(nextExpiry.getTime())) {
            throw new BadRequestException('Invalid expiry date.');
          }
        } else {
          const days = dto.extendDays || 30;
          const baseDate = sub.validUntil && new Date(sub.validUntil) > now ? new Date(sub.validUntil) : now;
          nextExpiry = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
        }
        updates.validUntil = nextExpiry;
        if (sub.status === 'expired') {
          updates.status = 'active';
        }
      } else if (dto.action === 'change_plan') {
        if (!dto.newPlanId) {
          throw new BadRequestException('newPlanId is required for change_plan.');
        }
        const [newPlan] = await tx
          .select()
          .from(schema.plans)
          .where(eq(schema.plans.id, dto.newPlanId))
          .limit(1);
        if (!newPlan) {
          throw new NotFoundException(`Plan ${dto.newPlanId} not found.`);
        }
        if (!newPlan.isActive) {
          throw new BadRequestException(`Plan "${newPlan.name}" is inactive.`);
        }
        if (sub.userId) {
          const [user] = await tx
            .select({ id: schema.users.id, accountType: schema.users.accountType, business: schema.users.business })
            .from(schema.users)
            .where(eq(schema.users.id, sub.userId))
            .limit(1);
          if (user) {
            const uType = await resolveUserAccountType(tx, user);
            if (!this.isAccountTypeCompatible(newPlan.accountType, uType)) {
              throw new BadRequestException(
                `Plan "${newPlan.name}" (${newPlan.accountType}) is not compatible with ${uType} accounts.`,
              );
            }
          }
        }
        toPlanId = newPlan.id;
        updates.planId = newPlan.id;
        updates.planSnapshot = this.buildPlanSnapshot(newPlan);
        updates.validUntil = dto.validUntil
          ? new Date(dto.validUntil)
          : this.computeDefaultValidUntil(now, newPlan.billingType, newPlan.billingDuration);
      }

      if (dto.renewalEnabled !== undefined) {
        updates.renewalEnabled = dto.renewalEnabled;
      }
      const effectiveNotes = dto.reason?.trim() || dto.notes?.trim();
      if (effectiveNotes !== undefined) {
        updates.notes = effectiveNotes || null;
      }

      const [updated] = await tx
        .update(schema.tenantSubscriptions)
        .set(updates)
        .where(eq(schema.tenantSubscriptions.id, subscriptionId))
        .returning();

      await tx.insert(schema.planAssignmentHistory).values({
        id: crypto.randomUUID(),
        subscriptionId,
        userId: sub.userId,
        fromPlanId: sub.planId,
        toPlanId,
        assignedBy: actor.userId,
        action: actionName,
        paymentStatus: updated.paymentStatus,
        amountInr: updated.amountInr,
        validUntil: updated.validUntil,
        notes: effectiveNotes || `Subscription ${dto.action} by admin`,
        createdAt: now,
      });

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: `admin:subscription_${dto.action}`,
            resourceType: 'subscription',
            resourceId: subscriptionId,
            before: { status: sub.status, planId: sub.planId, validUntil: sub.validUntil },
            after: { status: updated.status, planId: updated.planId, validUntil: updated.validUntil },
          },
          tx,
        );
      }

      return updated;
    });
  }

  async lookupUsersForSubscription(q?: string) {
    const clean = (q || '').trim();
    const whereClause = clean
      ? or(
        ilike(schema.users.name, `%${clean}%`),
        ilike(schema.users.email, `%${clean}%`),
        eq(schema.users.id, clean),
      )
      : undefined;

    const rows = await this.dbService.db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        accountType: schema.users.accountType,
        business: schema.users.business,
      })
      .from(schema.users)
      .where(whereClause)
      .orderBy(desc(schema.users.createdAt))
      .limit(20);

    const enriched = [];
    for (const u of rows) {
      const resolvedType = await resolveUserAccountType(this.dbService.db, u);
      enriched.push({
        id: u.id,
        name: u.name,
        email: u.email,
        accountType: resolvedType,
      });
    }
    return enriched;
  }

  async getAdminAccounts() {
    const rows = await this.dbService.db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        systemRole: schema.users.systemRole,
        status: schema.users.status,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .where(inArray(schema.users.systemRole, ['super_admin', 'admin', 'support_admin', 'staff']))
      .orderBy(desc(schema.users.createdAt));

    return rows.map((u) => ({
      ...u,
      permissions: getPermissionsForRole(u.systemRole),
    }));
  }

  async updateAdminRole(targetUserId: string, newRole: string, actor: ActorContext) {
    const ALLOWED_ROLES = new Set(['super_admin', 'admin', 'support_admin', 'staff', 'user']);
    if (!ALLOWED_ROLES.has(newRole)) {
      throw new BadRequestException(`Invalid role "${newRole}".`);
    }

    if (targetUserId === actor.userId) {
      throw new BadRequestException('Administrators cannot modify their own role.');
    }

    return this.dbService.db.transaction(async (tx: any) => {
      const [target] = await tx
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, targetUserId))
        .for('update')
        .limit(1);

      if (!target) {
        throw new NotFoundException(`User ${targetUserId} not found.`);
      }

      if ((newRole === 'super_admin' || target.systemRole === 'super_admin') && actor.role !== 'super_admin') {
        throw new ForbiddenException('Only a super_admin can assign or modify the super_admin role.');
      }

      if (target.systemRole === 'super_admin' && newRole !== 'super_admin') {
        const activeSuperAdmins = await tx
          .select({ id: schema.users.id })
          .from(schema.users)
          .where(
            and(
              eq(schema.users.systemRole, 'super_admin'),
              eq(schema.users.status, 'active'),
            ),
          )
          .for('update');
        if (activeSuperAdmins.length <= 1 && target.status === 'active') {
          throw new BadRequestException('Cannot demote the last active super administrator.');
        }
      }

      const previousRole = target.systemRole;
      await tx
        .update(schema.users)
        .set({ systemRole: newRole, updatedAt: new Date() })
        .where(eq(schema.users.id, targetUserId));

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:role_change',
            resourceType: 'user',
            resourceId: targetUserId,
            before: { systemRole: previousRole },
            after: { systemRole: newRole },
          },
          tx,
        );
      } else {
        await tx.insert(schema.auditLogs).values({
          id: crypto.randomUUID(),
          actorId: actor.userId,
          action: 'admin:role_change',
          resourceType: 'user',
          resourceId: targetUserId,
          metadata: { actorRole: actor.role, before: { systemRole: previousRole }, after: { systemRole: newRole } },
          createdAt: new Date(),
        });
      }

      return {
        success: true,
        userId: targetUserId,
        previousRole,
        systemRole: newRole,
        permissions: getPermissionsForRole(newRole),
      };
    });
  }

  async getAllProfiles(options?: {
    q?: string;
    status?: string;
    type?: string;
    template?: string;
    plan?: string;
    hasCard?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, Number(options?.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(options?.pageSize || 25)));
    const offset = (page - 1) * pageSize;

    const conditions: any[] = [activeProfiles()];
    if (options?.status && options.status !== 'ALL') {
      conditions.push(eq(schema.profiles.status, options.status));
    }
    if (options?.type && options.type !== 'ALL') {
      conditions.push(eq(schema.profiles.profileType, options.type));
    }
    if (options?.template && options.template !== 'ALL') {
      conditions.push(eq(schema.profiles.templateId, options.template));
    }
    if (options?.q && options.q.trim()) {
      const q = `%${options.q.trim()}%`;
      conditions.push(
        or(
          ilike(schema.profiles.displayName, q),
          ilike(schema.profiles.slug, q),
          ilike(schema.users.name, q),
          ilike(schema.users.email, q),
          sql`exists (select 1 from purchased_cards pc left join orders o on o.id = pc.order_id where pc.profile_id = ${schema.profiles.id} and (pc.card_code ilike ${q} or o.order_number ilike ${q} or pc.order_id ilike ${q}))`,
        ),
      );
    }
    if (options?.hasCard === 'yes') {
      conditions.push(
        sql`exists (select 1 from purchased_cards pc where pc.profile_id = ${schema.profiles.id})`,
      );
    } else if (options?.hasCard === 'no') {
      conditions.push(
        sql`not exists (select 1 from purchased_cards pc where pc.profile_id = ${schema.profiles.id})`,
      );
    }
    if (options?.plan && options.plan !== 'ALL') {
      conditions.push(
        sql`exists (select 1 from tenant_subscriptions ts where ts.user_id = ${schema.profiles.ownerId} and ts.status = 'active' and ts.plan_id = ${options.plan})`,
      );
    }

    const whereClause = conditions.length > 0 ? sql`${sql.join(conditions, sql` AND `)}` : undefined;

    const [countRow] = await this.dbService.db
      .select({ total: sql<number>`count(*)` })
      .from(schema.profiles)
      .leftJoin(schema.users, eq(schema.profiles.ownerId, schema.users.id))
      .where(whereClause);

    const rows = await this.dbService.db
      .select({
        id: schema.profiles.id,
        slug: schema.profiles.slug,
        displayName: schema.profiles.displayName,
        avatarUrl: schema.profiles.avatarUrl,
        profileType: schema.profiles.profileType,
        businessProfileType: schema.profiles.businessProfileType,
        status: schema.profiles.status,
        templateId: schema.profiles.templateId,
        createdAt: schema.profiles.createdAt,
        updatedAt: schema.profiles.updatedAt,
        ownerId: schema.profiles.ownerId,
        ownerName: schema.users.name,
        ownerEmail: schema.users.email,
        ownerPhone: schema.users.phoneNumber,
        ownerStatus: schema.users.status,
        ownerAccountType: schema.users.accountType,
        designation: schema.profiles.designation,
        department: schema.profiles.department,
        companyId: schema.profiles.companyId,
        companyName: schema.companies.name,
        assignedTeamMemberId: schema.profiles.assignedTeamMemberId,
        assignedTeamMemberName: schema.teamMembers.fullName,
        assignedTeamMemberEmail: schema.teamMembers.email,
      })
      .from(schema.profiles)
      .leftJoin(schema.users, eq(schema.profiles.ownerId, schema.users.id))
      .leftJoin(schema.companies, eq(schema.profiles.companyId, schema.companies.id))
      .leftJoin(schema.teamMembers, eq(schema.profiles.assignedTeamMemberId, schema.teamMembers.id))
      .where(whereClause)
      .orderBy(desc(schema.profiles.createdAt))
      .limit(pageSize)
      .offset(offset);

    const profileIds = rows.map((r: any) => r.id);
    const ownerIds = [...new Set(rows.map((r: any) => r.ownerId).filter(Boolean))];

    const attachedCards =
      profileIds.length > 0
        ? await this.dbService.db
          .select({
            id: schema.purchasedCards.id,
            profileId: schema.purchasedCards.profileId,
            cardCode: schema.purchasedCards.cardCode,
            status: schema.purchasedCards.status,
            tapCount: schema.purchasedCards.tapCount,
            orderId: schema.purchasedCards.orderId,
            orderNumber: schema.orders.orderNumber,
          })
          .from(schema.purchasedCards)
          .leftJoin(schema.orders, eq(schema.purchasedCards.orderId, schema.orders.id))
          .where(inArray(schema.purchasedCards.profileId, profileIds))
        : [];

    const subs =
      ownerIds.length > 0
        ? await this.dbService.db
          .select({
            userId: schema.tenantSubscriptions.userId,
            planId: schema.tenantSubscriptions.planId,
          })
          .from(schema.tenantSubscriptions)
          .where(
            and(
              inArray(schema.tenantSubscriptions.userId, ownerIds),
              eq(schema.tenantSubscriptions.status, 'active'),
            ),
          )
        : [];

    const eventStats =
      profileIds.length > 0
        ? await this.dbService.db
          .select({
            profileId: schema.cardEvents.profileId,
            views: sql<number>`count(*) filter (where ${schema.cardEvents.eventType} = 'profile_view')`,
            taps: sql<number>`count(*) filter (where ${schema.cardEvents.eventType} in ('nfc_open', 'qr_scan'))`,
          })
          .from(schema.cardEvents)
          .where(inArray(schema.cardEvents.profileId, profileIds))
          .groupBy(schema.cardEvents.profileId)
        : [];

    const items = rows.map((r: any) => {
      const cards = attachedCards.filter((c: any) => c.profileId === r.id);
      const sub = subs.find((s: any) => s.userId === r.ownerId);
      const evt = eventStats.find((e: any) => e.profileId === r.id);
      const cardTapSum = cards.reduce((sum: number, c: any) => sum + Number(c.tapCount || 0), 0);
      return {
        ...r,
        designation: r.designation || null,
        companyName: r.companyName || null,
        assignedTeamMember: r.assignedTeamMemberId
          ? {
            id: r.assignedTeamMemberId,
            fullName: r.assignedTeamMemberName || null,
            email: r.assignedTeamMemberEmail || null,
          }
          : null,
        plan: sub?.planId || 'nano',
        attachedCards: cards,
        views: Number(evt?.views || 0),
        taps: Math.max(Number(evt?.taps || 0), cardTapSum),
      };
    });

    return {
      items,
      total: Number(countRow?.total || 0),
      page,
      pageSize,
    };
  }

  async getProfileDetails(profileId: string) {
    const [row] = await this.dbService.db
      .select({
        id: schema.profiles.id,
        slug: schema.profiles.slug,
        displayName: schema.profiles.displayName,
        headline: schema.profiles.headline,
        bio: schema.profiles.bio,
        profileType: schema.profiles.profileType,
        businessProfileType: schema.profiles.businessProfileType,
        customFields: schema.profiles.customFields,
        status: schema.profiles.status,
        templateId: schema.profiles.templateId,
        socialLinks: schema.profiles.socialLinks,
        createdAt: schema.profiles.createdAt,
        updatedAt: schema.profiles.updatedAt,
        ownerId: schema.profiles.ownerId,
        ownerName: schema.users.name,
        ownerEmail: schema.users.email,
        ownerStatus: schema.users.status,
        ownerRole: schema.users.systemRole,
        designation: schema.profiles.designation,
        department: schema.profiles.department,
        companyId: schema.profiles.companyId,
        companyName: schema.companies.name,
        assignedTeamMemberId: schema.profiles.assignedTeamMemberId,
        assignedTeamMemberName: schema.teamMembers.fullName,
        assignedTeamMemberEmail: schema.teamMembers.email,
      })
      .from(schema.profiles)
      .leftJoin(schema.users, eq(schema.profiles.ownerId, schema.users.id))
      .leftJoin(schema.companies, eq(schema.profiles.companyId, schema.companies.id))
      .leftJoin(schema.teamMembers, eq(schema.profiles.assignedTeamMemberId, schema.teamMembers.id))
      .where(eq(schema.profiles.id, profileId))
      .limit(1);

    if (!row) {
      throw new NotFoundException(`Profile ${profileId} not found.`);
    }

    const businesses = await this.dbService.db
      .select({
        id: schema.profileBusinesses.id,
        name: schema.profileBusinesses.name,
        category: schema.profileBusinesses.tagline,
        website: schema.profileBusinesses.website,
      })
      .from(schema.profileBusinesses)
      .where(eq(schema.profileBusinesses.profileId, profileId));

    const cards = await this.dbService.db
      .select({
        id: schema.cards.id,
        serialNumber: schema.cards.serialNumber,
        status: schema.cards.status,
        createdAt: schema.cards.createdAt,
      })
      .from(schema.cards)
      .where(eq(schema.cards.profileId, profileId));

    const activityLogs = await this.dbService.db
      .select({
        id: schema.auditLogs.id,
        actorId: schema.auditLogs.actorId,
        action: schema.auditLogs.action,
        resourceType: schema.auditLogs.resourceType,
        resourceId: schema.auditLogs.resourceId,
        createdAt: schema.auditLogs.createdAt,
      })
      .from(schema.auditLogs)
      .where(eq(schema.auditLogs.resourceId, profileId))
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(20);

    const companyContactsRows = row.companyId
      ? await this.dbService.db
          .select({
            id: schema.companyContacts.id,
            type: schema.companyContacts.type,
            label: schema.companyContacts.label,
            phone: schema.companyContacts.phone,
            email: schema.companyContacts.email,
            isWhatsapp: schema.companyContacts.isWhatsapp,
            isPublic: schema.companyContacts.isPublic,
          })
          .from(schema.companyContacts)
          .where(
            and(
              eq(schema.companyContacts.companyId, row.companyId),
              isNull(schema.companyContacts.deletedAt),
            ),
          )
          .orderBy(asc(schema.companyContacts.sortOrder), asc(schema.companyContacts.createdAt))
      : [];

    const companyPeopleRows = row.companyId
      ? await this.dbService.db
          .select({
            id: schema.companyPeople.id,
            position: schema.companyPeople.position,
            name: schema.companyPeople.name,
            phone: schema.companyPeople.phone,
            email: schema.companyPeople.email,
            isPublic: schema.companyPeople.isPublic,
          })
          .from(schema.companyPeople)
          .where(
            and(
              eq(schema.companyPeople.companyId, row.companyId),
              isNull(schema.companyPeople.deletedAt),
            ),
          )
          .orderBy(asc(schema.companyPeople.sortOrder), asc(schema.companyPeople.createdAt))
      : [];

    const cf = (row.customFields && typeof row.customFields === 'object' ? row.customFields : {}) as Record<string, any>;
    const override = cf.companyOverride && typeof cf.companyOverride === 'object' ? cf.companyOverride : null;
    const effectiveContacts = Array.isArray(override?.contacts) ? override.contacts : companyContactsRows;
    const effectivePeople = Array.isArray(override?.people) ? override.people : companyPeopleRows;

    return {
      profile: {
        id: row.id,
        slug: row.slug,
        displayName: row.displayName,
        headline: row.headline,
        bio: row.bio,
        profileType: row.profileType,
        businessProfileType: row.businessProfileType || 'business_person',
        status: row.status,
        templateId: row.templateId,
        socialLinks: row.socialLinks,
        designation: row.designation || null,
        department: row.department || null,
        companyName: row.companyName || null,
        companyContacts: effectiveContacts,
        companyPeople: effectivePeople,
        assignedTeamMember: row.assignedTeamMemberId
          ? {
            id: row.assignedTeamMemberId,
            fullName: row.assignedTeamMemberName || null,
            email: row.assignedTeamMemberEmail || null,
          }
          : null,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
      owner: {
        id: row.ownerId,
        name: row.ownerName,
        email: row.ownerEmail,
        status: row.ownerStatus,
        systemRole: row.ownerRole,
      },
      businesses,
      cards,
      activityLogs,
    };
  }

  async updateProfileStatus(
    profileId: string,
    newStatus: 'PUBLISHED' | 'DRAFT' | 'SUSPENDED',
    actor: ActorContext,
  ) {
    const result = await this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.profiles)
        .where(eq(schema.profiles.id, profileId))
        .for('update')
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Profile ${profileId} not found.`);
      }

      const [updated] = await tx
        .update(schema.profiles)
        .set({ status: newStatus, updatedAt: new Date() })
        .where(eq(schema.profiles.id, profileId))
        .returning();

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:profile_status_update',
            resourceType: 'profile',
            resourceId: profileId,
            before: { status: existing.status },
            after: { status: newStatus },
          },
          tx,
        );
      } else {
        await tx.insert(schema.auditLogs).values({
          id: crypto.randomUUID(),
          actorId: actor.userId,
          action: 'admin:profile_status_update',
          resourceType: 'profile',
          resourceId: profileId,
          metadata: { actorRole: actor.role, before: { status: existing.status }, after: { status: newStatus } },
          createdAt: new Date(),
        });
      }

      return updated;
    });

    if (this.redisService && result?.slug) {
      const cleanSlug = String(result.slug).toLowerCase();
      await Promise.all([
        this.redisService.del(`profile:slug:${cleanSlug}`),
        this.redisService.del(`profile:notfound:${cleanSlug}`),
      ]);
    }

    return {
      success: true,
      profileId,
      status: result.status,
    };
  }

  async getAllCards(options?: {
    q?: string;
    status?: string;
    productId?: string;
    assigned?: string;
    orderId?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, Number(options?.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(options?.pageSize || 25)));
    const offset = (page - 1) * pageSize;

    const conditions: any[] = [];
    if (options?.status && options.status !== 'ALL') {
      conditions.push(eq(schema.purchasedCards.status, options.status.toUpperCase()));
    }
    if (options?.productId && options.productId !== 'ALL') {
      conditions.push(eq(schema.purchasedCards.productId, options.productId));
    }
    if (options?.assigned === 'assigned') {
      conditions.push(
        sql`(
          (${schema.purchasedCards.organizationId} is null AND coalesce(${schema.users.accountType}, 'personal') <> 'business' AND ${schema.users.activeProfileId} is not null)
          OR
          ((${schema.purchasedCards.organizationId} is not null OR coalesce(${schema.users.accountType}, 'personal') = 'business') AND ${schema.purchasedCards.profileId} is not null)
        )`,
      );
    } else if (options?.assigned === 'unassigned') {
      conditions.push(
        sql`(
          (${schema.purchasedCards.organizationId} is null AND coalesce(${schema.users.accountType}, 'personal') <> 'business' AND ${schema.users.activeProfileId} is null)
          OR
          ((${schema.purchasedCards.organizationId} is not null OR coalesce(${schema.users.accountType}, 'personal') = 'business') AND ${schema.purchasedCards.profileId} is null)
        )`,
      );
    }
    if (options?.orderId && options.orderId.trim()) {
      const oq = `%${options.orderId.trim()}%`;
      conditions.push(or(ilike(schema.purchasedCards.orderId, oq), ilike(schema.orders.orderNumber, oq)));
    }
    if (options?.q && options.q.trim()) {
      const q = `%${options.q.trim()}%`;
      conditions.push(
        or(
          ilike(schema.purchasedCards.cardCode, q),
          ilike(schema.purchasedCards.id, q),
          ilike(schema.profiles.displayName, q),
          ilike(schema.profiles.slug, q),
          ilike(schema.users.name, q),
          ilike(schema.users.email, q),
          ilike(schema.users.personalNfcToken, q),
          ilike(schema.orders.orderNumber, q),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? sql`${sql.join(conditions, sql` AND `)}` : undefined;
    const [countRow] = await this.dbService.db
      .select({ total: sql<number>`count(*)` })
      .from(schema.purchasedCards)
      .leftJoin(
        schema.profiles,
        and(eq(schema.purchasedCards.profileId, schema.profiles.id), activeProfiles()),
      )
      .leftJoin(schema.users, eq(schema.purchasedCards.userId, schema.users.id))
      .leftJoin(schema.orders, eq(schema.purchasedCards.orderId, schema.orders.id))
      .where(whereClause);

    const rawItems = await this.dbService.db
      .select({
        id: schema.purchasedCards.id,
        cardCode: schema.purchasedCards.cardCode,
        productId: schema.purchasedCards.productId,
        productName: schema.purchasedCards.productName,
        variantName: schema.purchasedCards.variantName,
        material: schema.purchasedCards.material,
        status: schema.purchasedCards.status,
        statusChangedAt: schema.purchasedCards.statusChangedAt,
        statusReason: schema.purchasedCards.statusReason,
        profileId: schema.purchasedCards.profileId,
        profileName: schema.profiles.displayName,
        profileSlug: schema.profiles.slug,
        profileType: schema.profiles.profileType,
        ownerId: sql<string | null>`coalesce(${schema.purchasedCards.userId}, ${schema.orders.userId})`,
        ownerName: schema.users.name,
        ownerEmail: schema.users.email,
        ownerPhone: schema.users.phoneNumber,
        orderId: schema.purchasedCards.orderId,
        orderNumber: schema.orders.orderNumber,
        nfcUrl: schema.purchasedCards.nfcUrl,
        organizationId: schema.purchasedCards.organizationId,
        ownerPersonalNfcToken: schema.users.personalNfcToken,
        ownerNfcUrlCode: schema.users.personalNfcToken,
        ownerAccountType: schema.users.accountType,
        ownerActiveProfileId: schema.users.activeProfileId,
        redirectToken: schema.purchasedCards.redirectToken,
        tapCount: schema.purchasedCards.tapCount,
        lastTappedAt: schema.purchasedCards.lastTappedAt,
        issuedAt: schema.purchasedCards.issuedAt,
        assignedAt: schema.purchasedCards.assignedAt,
        createdAt: schema.purchasedCards.createdAt,
      })
      .from(schema.purchasedCards)
      .leftJoin(
        schema.profiles,
        and(eq(schema.purchasedCards.profileId, schema.profiles.id), activeProfiles()),
      )
      .leftJoin(schema.orders, eq(schema.purchasedCards.orderId, schema.orders.id))
      .leftJoin(
        schema.users,
        eq(
          sql`coalesce(${schema.purchasedCards.userId}, ${schema.orders.userId})`,
          schema.users.id,
        ),
      )
      .where(whereClause)
      .orderBy(desc(schema.purchasedCards.createdAt))
      .limit(pageSize)
      .offset(offset);

    const activeProfileIds = Array.from(
      new Set(
        rawItems
          .map((row: any) => row.ownerActiveProfileId)
          .filter((val: any): val is string => typeof val === 'string' && val.length > 0),
      ),
    );

    const activeProfileMap = new Map<
      string,
      { id: string; name: string | null; slug: string; type: string; status: string }
    >();
    if (activeProfileIds.length > 0) {
      const activeProfileRows = await this.dbService.db
        .select({
          id: schema.profiles.id,
          name: schema.profiles.displayName,
          slug: schema.profiles.slug,
          type: schema.profiles.profileType,
          status: schema.profiles.status,
        })
        .from(schema.profiles)
        .where(and(inArray(schema.profiles.id, activeProfileIds), activeProfiles()));
      for (const p of activeProfileRows) {
        activeProfileMap.set(p.id, p);
      }
    }

    const items = rawItems.map((row: any) => {
      const isPersonalAccount =
        !row.organizationId && (row.ownerAccountType || 'personal').toLowerCase() !== 'business';
      const ownerActiveProfile = row.ownerActiveProfileId
        ? activeProfileMap.get(row.ownerActiveProfileId) || null
        : null;
      const ownerNfcUrlCode = row.ownerPersonalNfcToken || null;

      return {
        ...row,
        ownerNfcUrlCode,
        ownerActiveProfile,
        nfcUrl:
          isPersonalAccount && ownerNfcUrlCode
            ? buildCardUrl(ownerNfcUrlCode)
            : row.nfcUrl,
        status: isPersonalAccount
          ? this.derivePersonalCardStatus(row.status, ownerActiveProfile)
          : this.deriveCardStatus(row.status, row.profileId),
      };
    });

    return { items, total: Number(countRow?.total || 0), page, pageSize };
  }

  private derivePersonalCardStatus(
    rawStatus: string | null | undefined,
    ownerActiveProfile: { status: string } | null,
  ): string {
    const upper = (rawStatus || '').toUpperCase();
    if (upper === 'SUSPENDED' || upper === 'LOST') {
      return upper;
    }
    if (ownerActiveProfile && ownerActiveProfile.status === 'PUBLISHED') {
      return 'ACTIVE';
    }
    return 'NO_ACTIVE_PROFILE';
  }

  private deriveCardStatus(rawStatus: string | null | undefined, profileId: string | null | undefined): string {
    const upper = (rawStatus || '').toUpperCase();
    if (upper === 'ACTIVE' || upper === 'SUSPENDED' || upper === 'LOST') {
      return upper;
    }
    return profileId ? 'ASSIGNED' : 'UNASSIGNED';
  }

  private generateShortCardCode(): string {
    return `TPZ${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    const bytes = crypto.randomBytes(7);
    let code = 'TPZ';
    for (let i = 0; i < 7; i++) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    return code;
  }

  private generatePermanentUrlId(): string {
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';
    const bytes = crypto.randomBytes(10);
    let out = '';
    for (let i = 0; i < 10; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  }

  private generateRandomCardId(): string {
    const alphabet = '23456789abcdefghjkmnpqrstuvwxyz';
    const bytes = crypto.randomBytes(10);
    let out = '';
    for (let i = 0; i < 10; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  }

  private async generateUniqueCardIdentifiers(tx: any): Promise<{ cardCode: string; urlId: string }> {
    const reserved = new Set([
      'admin', 'api', 'dashboard', 'login', 'register', 'signup', 'logout', 'orders',
      'p', 'b', 'c', 'cards', 'profiles', 'analytics', 'leads', 'settings', 'billing',
      'pricing', 'templates', 'studio', 'checkout', 'support', 'help', 'about', 'terms',
      'privacy', 'nfc', 'qr', 'app', 'static', 'assets', 'health', 'metrics',
    ]);
    for (let attempt = 0; attempt < 12; attempt++) {
      const cardCode = this.generateRandomCardId();
      if (reserved.has(cardCode)) continue;
      const [collision] = await tx
        .select({ id: schema.purchasedCards.id })
        .from(schema.purchasedCards)
        .where(sql`lower(${schema.purchasedCards.cardCode}) = ${cardCode}`)
        .limit(1);
      if (!collision) {
        return { cardCode, urlId: cardCode };
      }
    }
    throw new BadRequestException('Could not generate unique card identifier. Please retry.');
  }

  private validateChipUidFormat(chipUid: string): string {
    const trimmed = chipUid.trim().toUpperCase();
    if (!/^([0-9A-F]{2}:){3,9}[0-9A-F]{2}$/.test(trimmed)) {
      throw new BadRequestException(
        `Invalid Chip UID "${chipUid}". Expected hex pairs separated by colons (e.g. 04:A1:B2:C3:D4:E5:F6).`,
      );
    }
    return trimmed;
  }

  async getIssueCardContext(userId: string) {
    const [customer] = await this.dbService.db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phoneNumber: schema.users.phoneNumber,
        status: schema.users.status,
      })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    if (!customer) {
      throw new NotFoundException(`Customer ${userId} not found.`);
    }

    const [orders, profiles] = await Promise.all([
      this.dbService.db
        .select({
          id: schema.orders.id,
          orderNumber: schema.orders.orderNumber,
          orderType: schema.orders.orderType,
          orderStatus: schema.orders.orderStatus,
          quantity: schema.orders.quantity,
          createdAt: schema.orders.createdAt,
        })
        .from(schema.orders)
        .where(eq(schema.orders.userId, userId))
        .orderBy(desc(schema.orders.createdAt))
        .limit(30),
      this.dbService.db
        .select({
          id: schema.profiles.id,
          displayName: schema.profiles.displayName,
          slug: schema.profiles.slug,
          profileType: schema.profiles.profileType,
          status: schema.profiles.status,
        })
        .from(schema.profiles)
        .where(and(eq(schema.profiles.ownerId, userId), activeProfiles()))
        .orderBy(desc(schema.profiles.createdAt)),
    ]);

    return { customer, orders, profiles };
  }

  private async resolveOrCreateIssueOrder(
    tx: any,
    customer: { id: string; name: string; phoneNumber: string | null },
    orderId?: string | null,
    quantity = 1,
    material = 'pvc',
    profileId?: string | null,
  ) {
    if (orderId) {
      const [existingOrder] = await tx
        .select({
          id: schema.orders.id,
          orderNumber: schema.orders.orderNumber,
          userId: schema.orders.userId,
        })
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .limit(1);

      if (!existingOrder) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }
      if (existingOrder.userId !== customer.id) {
        throw new UnprocessableEntityException('Selected order does not belong to this customer.');
      }
      return existingOrder;
    }

    const newOrderId = `ord-${crypto.randomUUID().slice(0, 12)}`;
    const orderNumber = `ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const [createdOrder] = await tx
      .insert(schema.orders)
      .values({
        id: newOrderId,
        orderNumber,
        orderType: 'admin_issued',
        userId: customer.id,
        profileId: profileId || null,
        material,
        quantity,
        shippingAddress: {
          recipientName: customer.name || 'Customer',
          phone: customer.phoneNumber || 'N/A',
          street: 'Admin Issued',
          city: 'N/A',
          state: 'N/A',
          postalCode: '000000',
          country: 'IN',
        },
        orderStatus: 'ORDER_CONFIRMED',
        paymentStatus: 'not_applicable',
        paymentMethod: 'offline',
        subtotal: 0,
        shippingCost: 0,
        taxAmount: 0,
        totalAmount: 0,
        currency: 'INR',
      })
      .returning({
        id: schema.orders.id,
        orderNumber: schema.orders.orderNumber,
      });

    return createdOrder;
  }

  async registerCard(
    body: {
      userId: string;
      productId: string;
      quantity?: number;
      orderId?: string | null;
      chipUid?: string | null;
      profileId?: string | null;
      note?: string | null;
    },
    actor: ActorContext,
  ) {
    const quantity = Math.min(50, Math.max(1, Number(body.quantity || 1)));
    if (quantity > 1 && body.chipUid?.trim()) {
      throw new BadRequestException('Chip UID can only be specified when issuing a single card.');
    }

    const cleanChipUid = body.chipUid?.trim()
      ? this.validateChipUidFormat(body.chipUid)
      : null;

    return this.dbService.db.transaction(async (tx: any) => {
      const [customer] = await tx
        .select({
          id: schema.users.id,
          name: schema.users.name,
          email: schema.users.email,
          phoneNumber: schema.users.phoneNumber,
          status: schema.users.status,
        })
        .from(schema.users)
        .where(eq(schema.users.id, body.userId))
        .limit(1);

      if (!customer) {
        throw new NotFoundException(`Customer ${body.userId} not found.`);
      }
      if ((customer.status || '').toLowerCase() !== 'active') {
        throw new UnprocessableEntityException('Cards can only be issued to active customers.');
      }

      const [product] = await tx
        .select()
        .from(schema.cardProducts)
        .where(eq(schema.cardProducts.id, body.productId))
        .limit(1);

      if (!product || !product.isActive) {
        throw new UnprocessableEntityException('Selected product is not active.');
      }

      const id = `card-${crypto.randomUUID().slice(0, 12)}`;
      const cardCode = this.generateShortCardCode();
      const redirectToken = crypto.randomBytes(8).toString('hex');
      const nfcUrl = `https://taptch.com/c/${cardCode}`;
      if (body.profileId) {
        const [profile] = await tx
          .select({
            id: schema.profiles.id,
            ownerId: schema.profiles.ownerId,
            status: schema.profiles.status,
            deletedAt: schema.profiles.deletedAt,
          })
          .from(schema.profiles)
          .where(eq(schema.profiles.id, body.profileId))
          .limit(1);

        if (!profile || profile.status?.toUpperCase() === 'DELETED' || profile.deletedAt) {
          throw new NotFoundException(`Profile ${body.profileId} not found.`);
        }
        if (profile.ownerId !== customer.id) {
          throw new UnprocessableEntityException(
            'This profile belongs to a different user than the card owner.',
          );
        }
      }

      const order = await this.resolveOrCreateIssueOrder(
        tx,
        customer,
        body.orderId,
        quantity,
        product.material || 'pvc',
        body.profileId,
      );

      const now = new Date();
      const isAssigned = Boolean(body.profileId);
      const createdItems: any[] = [];

      const canonicalNfc = await resolveCanonicalCardNfcUrl(tx, {
        userId: customer.id,
        organizationId: null,
      });

      for (let i = 0; i < quantity; i++) {
        const id = `card-${crypto.randomUUID().slice(0, 12)}`;
        const { cardCode } = await this.generateUniqueCardIdentifiers(tx);
        const nfcUrl = canonicalNfc.isPersonal && canonicalNfc.url ? canonicalNfc.url : buildCardUrl(cardCode);

        const [created] = await tx
          .insert(schema.purchasedCards)
          .values({
            id,
            userId: customer.id,
            orderId: order.id,
            unitIndex: i + 1,
            cardCode,
            urlId: cardCode,
            redirectToken: cardCode,
            nfcUrl,
            chipUid: i === 0 ? cleanChipUid : null,
            productId: product.id,
            productName: product.name,
            variantName: product.colorName || 'Standard',
            material: product.material || 'pvc',
            colorName: product.colorName || 'Black',
            color: product.color || '#000000',
            status: isAssigned ? 'ASSIGNED' : 'UNASSIGNED',
            profileId: body.profileId || null,
            profileAssignmentStatus: isAssigned ? 'PROFILE_ATTACHED' : 'AWAITING_PROFILE',
            assignedAt: isAssigned ? now : null,
            issuedBy: actor.userId,
            issuedAt: now,
            note: body.note?.trim() || null,
            createdAt: now,
            updatedAt: now,
          })
          .returning();

        createdItems.push(created);
      }

      const codesLabel = createdItems.map((c) => c.cardCode).join(', ');
      const noteSuffix = body.note?.trim() ? ` Note: ${body.note.trim()}` : '';
      await tx.insert(schema.userNotifications).values({
        id: crypto.randomUUID(),
        userId: customer.id,
        type: 'card_issued',
        title: `A new NFC card ${createdItems[0].cardCode} has been added to your account`,
        message: `${createdItems.length > 1 ? `${createdItems.length} NFC cards (${codesLabel}) have` : `NFC card ${codesLabel} has`} been issued to your account.${noteSuffix}`,
        resourceType: 'purchased_card',
        resourceId: createdItems[0].id,
        isRead: false,
      });

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:card_issue',
            resourceType: 'purchased_card',
            resourceId: createdItems[0].id,
            after: {
              customerId: customer.id,
              customerEmail: customer.email,
              orderId: order.id,
              cardCodes: createdItems.map((c) => c.cardCode),
              quantity,
            },
          },
          tx,
        );
      }

      return {
        count: createdItems.length,
        orderId: order.id,
        orderNumber: order.orderNumber,
        customer: { id: customer.id, name: customer.name, email: customer.email },
        items: createdItems,
      };
    });
  }

  async bulkRegisterCards(
    body: {
      userId: string;
      productId: string;
      orderId?: string | null;
      note?: string | null;
      rows: Array<{ chipUid?: string; profileUsername?: string }>;
    },
    actor: ActorContext,
  ) {
    const rows = body.rows || [];
    if (rows.length === 0 || rows.length > 50) {
      throw new BadRequestException('Bulk issue requires between 1 and 50 rows.');
    }

    return this.dbService.db.transaction(async (tx: any) => {
      const [customer] = await tx
        .select({
          id: schema.users.id,
          name: schema.users.name,
          email: schema.users.email,
          phoneNumber: schema.users.phoneNumber,
          status: schema.users.status,
        })
        .from(schema.users)
        .where(eq(schema.users.id, body.userId))
        .limit(1);

      if (!customer) {
        throw new NotFoundException(`Customer ${body.userId} not found.`);
      }
      if ((customer.status || '').toLowerCase() !== 'active') {
        throw new UnprocessableEntityException('Cards can only be issued to active customers.');
      }

      const [product] = await tx
        .select()
        .from(schema.cardProducts)
        .where(eq(schema.cardProducts.id, body.productId))
        .limit(1);

      if (!product || !product.isActive) {
        throw new UnprocessableEntityException('Selected product is not active.');
      }

      const customerProfiles = await tx
        .select({
          id: schema.profiles.id,
          slug: schema.profiles.slug,
        })
        .from(schema.profiles)
        .where(and(eq(schema.profiles.ownerId, customer.id), activeProfiles()));
      const profileBySlug = new Map<string, string>(
        customerProfiles.map((p: any) => [String(p.slug).toLowerCase(), p.id]),
      );

      const rowErrors: string[] = [];
      const preparedRows: Array<{ profileId: string | null }> = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowNum = i + 1;
        let profileId: string | null = null;

        if (row.profileUsername && row.profileUsername.trim()) {
          const slug = row.profileUsername.trim().replace(/^@/, '').toLowerCase();
          const matchedProfileId = profileBySlug.get(slug);
          if (!matchedProfileId) {
            rowErrors.push(
              `Row ${rowNum}: Profile "@${slug}" does not exist or does not belong to ${customer.name}.`,
            );
          } else {
            profileId = matchedProfileId;
          }
        }

        preparedRows.push({ profileId });
      }

      if (rowErrors.length > 0) {
        throw new BadRequestException(rowErrors.join(' '));
      }

      const order = await this.resolveOrCreateIssueOrder(
        tx,
        customer,
        body.orderId,
        preparedRows.length,
        product.material || 'pvc',
        null,
      );

      const now = new Date();
      const createdItems: any[] = [];

      const canonicalNfc = await resolveCanonicalCardNfcUrl(tx, {
        userId: customer.id,
        organizationId: null,
      });

      for (let i = 0; i < preparedRows.length; i++) {
        const id = `card-${crypto.randomUUID().slice(0, 12)}`;
        const { cardCode } = await this.generateUniqueCardIdentifiers(tx);
        const nfcUrl =
          canonicalNfc.isPersonal && canonicalNfc.url
            ? canonicalNfc.url
            : buildCardUrl(cardCode);
        const prep = preparedRows[i];
        const isAssigned = Boolean(prep.profileId);

        const [created] = await tx
          .insert(schema.purchasedCards)
          .values({
            id,
            userId: customer.id,
            orderId: order.id,
            unitIndex: i + 1,
            cardCode,
            redirectToken: cardCode,
            nfcUrl,
            productId: product.id,
            productName: product.name,
            variantName: product.colorName || 'Standard',
            material: product.material || 'pvc',
            colorName: product.colorName || 'Black',
            color: product.color || '#000000',
            status: isAssigned ? 'ASSIGNED' : 'UNASSIGNED',
            profileId: prep.profileId,
            profileAssignmentStatus: isAssigned ? 'PROFILE_ATTACHED' : 'AWAITING_PROFILE',
            assignedAt: isAssigned ? now : null,
            issuedBy: actor.userId,
            issuedAt: now,
            note: body.note?.trim() || null,
            createdAt: now,
            updatedAt: now,
          })
          .returning();

        createdItems.push(created);
      }

      const codesLabel = createdItems.map((c) => c.cardCode).join(', ');
      await tx.insert(schema.userNotifications).values({
        id: crypto.randomUUID(),
        userId: customer.id,
        type: 'card_issued',
        title: `A new NFC card ${createdItems[0].cardCode} has been added to your account`,
        message: `${createdItems.length} NFC cards (${codesLabel}) have been issued to your account.`,
        resourceType: 'purchased_card',
        resourceId: createdItems[0].id,
        isRead: false,
      });

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:card_bulk_issue',
            resourceType: 'purchased_card',
            resourceId: `bulk-${createdItems.length}`,
            after: {
              customerId: customer.id,
              orderId: order.id,
              cardCodes: createdItems.map((c) => c.cardCode),
              count: createdItems.length,
            },
          },
          tx,
        );
      }

      return {
        count: createdItems.length,
        orderId: order.id,
        orderNumber: order.orderNumber,
        customer: { id: customer.id, name: customer.name, email: customer.email },
        items: createdItems,
      };
    });
  }

  async getCardDetails(cardId: string) {
    const [rawCard] = await this.dbService.db
      .select({
        id: schema.purchasedCards.id,
        cardCode: schema.purchasedCards.cardCode,
        productId: schema.purchasedCards.productId,
        productName: schema.purchasedCards.productName,
        variantName: schema.purchasedCards.variantName,
        material: schema.purchasedCards.material,
        status: schema.purchasedCards.status,
        statusChangedAt: schema.purchasedCards.statusChangedAt,
        statusChangedBy: schema.purchasedCards.statusChangedBy,
        statusReason: schema.purchasedCards.statusReason,
        profileId: schema.purchasedCards.profileId,
        profileName: schema.profiles.displayName,
        profileSlug: schema.profiles.slug,
        profileType: schema.profiles.profileType,
        ownerId: sql<string | null>`coalesce(${schema.purchasedCards.userId}, ${schema.orders.userId})`,
        ownerName: schema.users.name,
        ownerEmail: schema.users.email,
        ownerPhone: schema.users.phoneNumber,
        orderId: schema.purchasedCards.orderId,
        orderNumber: schema.orders.orderNumber,
        nfcUrl: schema.purchasedCards.nfcUrl,
        organizationId: schema.purchasedCards.organizationId,
        ownerPersonalNfcToken: schema.users.personalNfcToken,
        ownerNfcUrlCode: schema.users.personalNfcToken,
        ownerAccountType: schema.users.accountType,
        ownerActiveProfileId: schema.users.activeProfileId,
        redirectToken: schema.purchasedCards.redirectToken,
        tapCount: schema.purchasedCards.tapCount,
        lastTappedAt: schema.purchasedCards.lastTappedAt,
        issuedAt: schema.purchasedCards.issuedAt,
        assignedAt: schema.purchasedCards.assignedAt,
        createdAt: schema.purchasedCards.createdAt,
      })
      .from(schema.purchasedCards)
      .leftJoin(
        schema.profiles,
        and(eq(schema.purchasedCards.profileId, schema.profiles.id), activeProfiles()),
      )
      .leftJoin(schema.orders, eq(schema.purchasedCards.orderId, schema.orders.id))
      .leftJoin(
        schema.users,
        eq(
          sql`coalesce(${schema.purchasedCards.userId}, ${schema.orders.userId})`,
          schema.users.id,
        ),
      )
      .where(eq(schema.purchasedCards.id, cardId))
      .limit(1);

    if (!rawCard) {
      throw new NotFoundException(`Card ${cardId} not found.`);
    }

    let ownerActiveProfile: {
      id: string;
      name: string | null;
      slug: string;
      type: string;
      status: string;
    } | null = null;
    if (rawCard.ownerActiveProfileId) {
      const [activeProf] = await this.dbService.db
        .select({
          id: schema.profiles.id,
          name: schema.profiles.displayName,
          slug: schema.profiles.slug,
          type: schema.profiles.profileType,
          status: schema.profiles.status,
        })
        .from(schema.profiles)
        .where(and(eq(schema.profiles.id, rawCard.ownerActiveProfileId), activeProfiles()))
        .limit(1);
      ownerActiveProfile = activeProf || null;
    }

    const isPersonalAccount =
      !rawCard.organizationId &&
      (rawCard.ownerAccountType || 'personal').toLowerCase() !== 'business';
    const ownerNfcUrlCode = rawCard.ownerPersonalNfcToken || null;

    const card = {
      ...rawCard,
      ownerNfcUrlCode,
      ownerActiveProfile,
      nfcUrl:
        isPersonalAccount && ownerNfcUrlCode
          ? buildCardUrl(ownerNfcUrlCode)
          : rawCard.nfcUrl,
      status: isPersonalAccount
        ? this.derivePersonalCardStatus(rawCard.status, ownerActiveProfile)
        : this.deriveCardStatus(rawCard.status, rawCard.profileId),
    };

    const now = Date.now();
    const d7 = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const d30 = new Date(now - 30 * 24 * 60 * 60 * 1000);
    const d14 = new Date(now - 14 * 24 * 60 * 60 * 1000);

    const statsProfileId = isPersonalAccount
      ? ownerActiveProfile?.id || card.profileId
      : card.profileId;

    const allEvents = statsProfileId
      ? await this.dbService.db
        .select({
          id: schema.cardEvents.id,
          eventType: schema.cardEvents.eventType,
          deviceCategory: schema.cardEvents.deviceCategory,
          browser: schema.cardEvents.browser,
          os: schema.cardEvents.os,
          country: schema.cardEvents.country,
          city: schema.cardEvents.city,
          createdAt: schema.cardEvents.createdAt,
        })
        .from(schema.cardEvents)
        .where(eq(schema.cardEvents.profileId, statsProfileId))
        .orderBy(desc(schema.cardEvents.createdAt))
        .limit(500)
      : [];

    const tapHistory = allEvents.slice(0, 20);
    const taps7d = allEvents.filter((e: any) => new Date(e.createdAt) >= d7).length;
    const taps30d = allEvents.filter((e: any) => new Date(e.createdAt) >= d30).length;
    const firstEv = allEvents.length > 0 ? allEvents[allEvents.length - 1] : null;
    const lastEv = allEvents.length > 0 ? allEvents[0] : null;

    const dailyMap = new Map<string, number>();
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(now - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      dailyMap.set(dt, 0);
    }
    for (const ev of allEvents) {
      const dt = new Date(ev.createdAt);
      if (dt >= d14) {
        const key = dt.toISOString().slice(0, 10);
        if (dailyMap.has(key)) {
          dailyMap.set(key, (dailyMap.get(key) || 0) + 1);
        }
      }
    }
    const dailyTaps14d = Array.from(dailyMap.entries()).map(([date, count]) => ({ date, count }));

    const tapStats = {
      totalTaps: Math.max(Number(card.tapCount || 0), allEvents.length),
      taps7d,
      taps30d,
      firstTapAt: firstEv?.createdAt || null,
      lastTapAt: lastEv?.createdAt || card.lastTappedAt || null,
      lastTapLocation: lastEv ? lastEv.city || lastEv.country || null : null,
      lastTapDevice: lastEv ? [lastEv.deviceCategory, lastEv.os].filter(Boolean).join(' · ') || null : null,
      dailyTaps14d,
    };

    const blockedScans = await this.dbService.db
      .select({
        id: schema.blockedCardScans.id,
        cardStatus: schema.blockedCardScans.cardStatus,
        deviceCategory: schema.blockedCardScans.deviceCategory,
        country: schema.blockedCardScans.country,
        city: schema.blockedCardScans.city,
        createdAt: schema.blockedCardScans.createdAt,
      })
      .from(schema.blockedCardScans)
      .where(eq(schema.blockedCardScans.cardId, cardId))
      .orderBy(desc(schema.blockedCardScans.createdAt))
      .limit(50);

    return { card, tapHistory, tapStats, blockedScans };
  }

  async getAssignableProfilesForCard(cardId: string, search?: string) {
    const [card] = await this.dbService.db
      .select({
        id: schema.purchasedCards.id,
        userId: schema.purchasedCards.userId,
        orderUserId: schema.orders.userId,
      })
      .from(schema.purchasedCards)
      .leftJoin(schema.orders, eq(schema.purchasedCards.orderId, schema.orders.id))
      .where(eq(schema.purchasedCards.id, cardId))
      .limit(1);

    if (!card) {
      throw new NotFoundException(`Card ${cardId} not found.`);
    }

    const ownerId = card.userId || card.orderUserId;
    if (!ownerId) {
      return { owner: null, allowsMultipleCards: false, profiles: [] };
    }

    const [owner] = await this.dbService.db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
      })
      .from(schema.users)
      .where(eq(schema.users.id, ownerId))
      .limit(1);

    if (!owner) {
      return { owner: null, allowsMultipleCards: false, profiles: [] };
    }

    const [sub] = await this.dbService.db
      .select({ planId: schema.tenantSubscriptions.planId })
      .from(schema.tenantSubscriptions)
      .where(
        and(
          eq(schema.tenantSubscriptions.userId, ownerId),
          eq(schema.tenantSubscriptions.status, 'active'),
        ),
      )
      .limit(1);

    const plan = sub?.planId || 'nano';
    const allowsMultipleCards = plan === 'mini' || plan === 'max';

    const conditions: any[] = [eq(schema.profiles.ownerId, ownerId), activeProfiles()];
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push(or(ilike(schema.profiles.displayName, q), ilike(schema.profiles.slug, q)));
    }

    const profiles = await this.dbService.db
      .select({
        id: schema.profiles.id,
        displayName: schema.profiles.displayName,
        slug: schema.profiles.slug,
        profileType: schema.profiles.profileType,
        templateId: schema.profiles.templateId,
        status: schema.profiles.status,
      })
      .from(schema.profiles)
      .where(and(...conditions))
      .orderBy(desc(schema.profiles.createdAt));

    const profileIds = profiles.map((p: any) => p.id);
    const otherCards =
      profileIds.length > 0
        ? await this.dbService.db
          .select({
            id: schema.purchasedCards.id,
            profileId: schema.purchasedCards.profileId,
            cardCode: schema.purchasedCards.cardCode,
          })
          .from(schema.purchasedCards)
          .where(
            and(
              inArray(schema.purchasedCards.profileId, profileIds),
              ne(schema.purchasedCards.id, cardId),
            ),
          )
        : [];

    return {
      owner: { ...owner, plan },
      allowsMultipleCards,
      profiles: profiles.map((p: any) => {
        const attached = otherCards.find((c: any) => c.profileId === p.id);
        return {
          ...p,
          hasCard: Boolean(attached),
          attachedCardCode: attached?.cardCode || attached?.id || null,
        };
      }),
    };
  }

  async updateCardAdmin(
    cardId: string,
    body: {
      userId?: string | null;
      profileId?: string | null;
      status?: 'UNASSIGNED' | 'ASSIGNED' | 'ACTIVE' | 'SUSPENDED' | 'LOST';
      statusReason?: string | null;
      customDestinationUrl?: string | null;
      featureFlags?: Record<string, unknown>;
    },
    actor: ActorContext,
  ) {
    return this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.purchasedCards)
        .where(eq(schema.purchasedCards.id, cardId))
        .for('update')
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Card ${cardId} not found.`);
      }

      let orderOwnerId: string | null = null;
      if (existing.orderId) {
        const [ord] = await tx
          .select({ userId: schema.orders.userId })
          .from(schema.orders)
          .where(eq(schema.orders.id, existing.orderId))
          .limit(1);
        orderOwnerId = ord?.userId || null;
      }

      const nextOwnerId =
        body.userId !== undefined ? body.userId : existing.userId || orderOwnerId;

      if (body.userId !== undefined && body.userId) {
        const [ownerExists] = await tx
          .select({ id: schema.users.id })
          .from(schema.users)
          .where(eq(schema.users.id, body.userId))
          .limit(1);
        if (!ownerExists) {
          throw new NotFoundException(`User ${body.userId} not found.`);
        }
      }

      const ownerChanged =
        body.userId !== undefined && body.userId !== (existing.userId || orderOwnerId);

      let nextProfileId =
        body.profileId !== undefined
          ? body.profileId
          : ownerChanged
            ? null
            : existing.profileId;

      if (nextProfileId) {
        const [profile] = await tx
          .select({
            id: schema.profiles.id,
            ownerId: schema.profiles.ownerId,
            status: schema.profiles.status,
            deletedAt: schema.profiles.deletedAt,
          })
          .from(schema.profiles)
          .where(eq(schema.profiles.id, nextProfileId))
          .limit(1);

        if (!profile) {
          throw new NotFoundException(`Profile ${nextProfileId} not found.`);
        }

        if (profile.status?.toUpperCase() === 'DELETED' || profile.deletedAt) {
          throw new UnprocessableEntityException('Cannot assign a card to a deleted profile.');
        }

        if (!nextOwnerId || profile.ownerId !== nextOwnerId) {
          throw new UnprocessableEntityException(
            'This profile belongs to a different user than the card owner.',
          );
        }

        const [otherCard] = await tx
          .select({ id: schema.purchasedCards.id })
          .from(schema.purchasedCards)
          .where(
            and(
              eq(schema.purchasedCards.profileId, nextProfileId),
              ne(schema.purchasedCards.id, cardId),
            ),
          )
          .limit(1);

        if (otherCard) {
          const [sub] = await tx
            .select({ planId: schema.tenantSubscriptions.planId })
            .from(schema.tenantSubscriptions)
            .where(
              and(
                eq(schema.tenantSubscriptions.userId, nextOwnerId),
                eq(schema.tenantSubscriptions.status, 'active'),
              ),
            )
            .limit(1);
          const plan = sub?.planId || 'nano';
          if (plan !== 'mini' && plan !== 'max') {
            throw new UnprocessableEntityException(
              "This profile already has a card attached and the user's plan allows one card per profile.",
            );
          }
        }
      }

      const nextStatus = body.status
        ? body.status
        : ownerChanged || body.profileId !== undefined
          ? this.deriveCardStatus(
            body.profileId === null || ownerChanged ? 'UNASSIGNED' : existing.status,
            nextProfileId,
          )
          : this.deriveCardStatus(existing.status, nextProfileId);

      const statusChanged = nextStatus !== existing.status;

      const [updated] = await tx
        .update(schema.purchasedCards)
        .set({
          userId: nextOwnerId,
          profileId: nextProfileId,
          status: nextStatus,
          statusChangedAt: statusChanged ? new Date() : existing.statusChangedAt,
          statusChangedBy: statusChanged ? actor.userId : existing.statusChangedBy,
          statusReason:
            body.statusReason !== undefined
              ? body.statusReason || null
              : statusChanged && nextStatus === 'ACTIVE'
                ? null
                : existing.statusReason,
          assignedAt:
            nextProfileId && !existing.assignedAt
              ? new Date()
              : nextProfileId
                ? existing.assignedAt
                : null,
          customDestinationUrl:
            body.customDestinationUrl !== undefined
              ? body.customDestinationUrl || null
              : existing.customDestinationUrl,
          featureFlags: body.featureFlags
            ? { ...(existing.featureFlags || {}), ...body.featureFlags }
            : existing.featureFlags,
          updatedAt: new Date(),
        })
        .where(eq(schema.purchasedCards.id, cardId))
        .returning();

      if (statusChanged && nextOwnerId && (nextStatus === 'SUSPENDED' || nextStatus === 'LOST')) {
        const cardCodeLabel = updated.cardCode || updated.id;
        const notifTitle =
          nextStatus === 'LOST'
            ? `Your card ${cardCodeLabel} has been marked as lost`
            : `Your card ${cardCodeLabel} has been suspended`;
        const notifMessage =
          nextStatus === 'LOST'
            ? `Your NFC card (${cardCodeLabel}) was marked as lost and has been disabled. Contact support if you need a replacement.`
            : `Your NFC card (${cardCodeLabel}) has been suspended and cannot be used until reactivated.${body.statusReason ? ` Reason: ${body.statusReason}` : ''}`;

        await tx.insert(schema.userNotifications).values({
          id: crypto.randomUUID(),
          userId: nextOwnerId,
          type: 'card_status_changed',
          title: notifTitle,
          message: notifMessage,
          resourceType: 'purchased_card',
          resourceId: cardId,
          isRead: false,
        });
      }

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:card_update',
            resourceType: 'purchased_card',
            resourceId: cardId,
            before: {
              userId: existing.userId,
              status: existing.status,
              profileId: existing.profileId,
            },
            after: {
              userId: updated.userId,
              status: updated.status,
              profileId: updated.profileId,
            },
          },
          tx,
        );
      }

      return updated;
    });
  }

  async regenerateCardUrl(cardId: string, actor: ActorContext) {
    if (actor.role !== 'super_admin') {
      throw new ForbiddenException('Only super_admin can regenerate a permanent card URL.');
    }
    return this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.purchasedCards)
        .where(eq(schema.purchasedCards.id, cardId))
        .for('update')
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Card ${cardId} not found.`);
      }

      const { cardCode } = await this.generateUniqueCardIdentifiers(tx);
      const newUrl = buildCardUrl(cardCode);

      const [updated] = await tx
        .update(schema.purchasedCards)
        .set({
          cardCode,
          urlId: cardCode,
          redirectToken: cardCode,
          nfcUrl: newUrl,
          updatedAt: new Date(),
        })
        .where(eq(schema.purchasedCards.id, cardId))
        .returning();

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:card_url_regenerate',
            resourceType: 'purchased_card',
            resourceId: cardId,
            before: { cardCode: existing.cardCode, urlId: existing.urlId, nfcUrl: existing.nfcUrl },
            after: { cardCode, nfcUrl: newUrl },
          },
          tx,
        );
      }

      return updated;
    });
  }

  async getAllProductsAdmin(options?: { q?: string; material?: string; sort?: string }) {
    const conditions: any[] = [];
    if (options?.material && options.material !== 'ALL') {
      conditions.push(eq(schema.cardProducts.material, options.material.toLowerCase()));
    }
    if (options?.q?.trim()) {
      const q = `%${options.q.trim()}%`;
      conditions.push(
        or(
          ilike(schema.cardProducts.name, q),
          ilike(schema.cardProducts.colorName, q),
          ilike(schema.cardProducts.description, q),
        ),
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    let orderByClause: any = desc(schema.cardProducts.createdAt);
    if (options?.sort === 'price-asc') orderByClause = schema.cardProducts.basePrice;
    else if (options?.sort === 'price-desc') orderByClause = desc(schema.cardProducts.basePrice);
    else if (options?.sort === 'name-asc') orderByClause = schema.cardProducts.name;

    const rows = await this.dbService.db
      .select()
      .from(schema.cardProducts)
      .where(whereClause)
      .orderBy(orderByClause);

    const productIds = rows.map((p) => p.id);
    const imagesByProduct = new Map<
      string,
      Array<{ id: string; url: string; storageKey: string | null; position: number; isPrimary: boolean }>
    >();
    if (productIds.length > 0) {
      const allImgs = await this.dbService.db
        .select()
        .from(schema.productImages)
        .where(inArray(schema.productImages.productId, productIds))
        .orderBy(asc(schema.productImages.position));
      for (const img of allImgs) {
        const list = imagesByProduct.get(img.productId) || [];
        list.push({
          id: img.id,
          url: img.url,
          storageKey: img.storageKey ?? null,
          position: img.position,
          isPrimary: img.isPrimary,
        });
        imagesByProduct.set(img.productId, list);
      }
    }

    const items = rows.map((p) => {
      const imgs = imagesByProduct.get(p.id) || [];
      return {
        ...p,
        imageUrl: imgs[0]?.url || p.imageUrl || null,
        images: imgs,
      };
    });

    return { items, total: items.length };
  }

  private async validateProductImageOwnership(
    tx: any,
    images: Array<{ url: string; storageKey?: string | null }>,
    actor: ActorContext,
    existingProductImages: Array<{ storageKey: string | null }> = [],
  ) {
    const existingKeys = new Set(
      existingProductImages.map((img) => img.storageKey).filter((k): k is string => Boolean(k)),
    );
    const keysToVerify = Array.from(
      new Set(
        images
          .map((img) => img.storageKey)
          .filter((k): k is string => Boolean(k) && !existingKeys.has(k)),
      ),
    );
    if (keysToVerify.length === 0) return;

    const assets = await tx
      .select({
        storageKey: schema.mediaAssets.storageKey,
        ownerId: schema.mediaAssets.ownerId,
      })
      .from(schema.mediaAssets)
      .where(inArray(schema.mediaAssets.storageKey, keysToVerify));

    const assetMap = new Map<string, string>();
    for (const a of assets) {
      if (a.storageKey) assetMap.set(a.storageKey, a.ownerId);
    }

    for (const key of keysToVerify) {
      const ownerId = assetMap.get(key);
      if (ownerId && ownerId !== actor.userId && actor.role !== 'super_admin' && actor.role !== 'admin') {
        throw new ForbiddenException('You do not own one or more uploaded image keys.');
      }
    }
  }

  private async cleanupUnreferencedProductImages(storageKeys: string[]) {
    if (!this.cloudinaryStorage || storageKeys.length === 0) return;
    for (const key of Array.from(new Set(storageKeys))) {
      if (!key) continue;
      try {
        const [stillUsedInProductImages] = await this.dbService.db
          .select({ id: schema.productImages.id })
          .from(schema.productImages)
          .where(eq(schema.productImages.storageKey, key))
          .limit(1);
        if (stillUsedInProductImages) continue;

        await this.cloudinaryStorage.deleteByPublicId(key);
      } catch {
        // Best-effort cleanup only
      }
    }
  }

  async createProductAdmin(
    body: {
      name: string;
      material: 'pvc' | 'metal';
      finish?: string;
      colorName?: string | null;
      color?: string | null;
      basePrice: number;
      description: string;
      imageUrl?: string | null;
      images?: Array<{ id?: string; url: string; storageKey?: string | null }>;
      stockStatus?: 'IN_STOCK' | 'OUT_OF_STOCK';
      isActive?: boolean;
    },
    actor: ActorContext,
  ) {
      const result = await this.dbService.db.transaction(async (tx: any) => {
        const id = `prod_${crypto.randomUUID().slice(0, 8)}`;
        const slug = `${body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${id.slice(-4)}`;

        const normalizedImages =
          Array.isArray(body.images) && body.images.length > 0
            ? body.images.slice(0, 8).map((img, idx) => ({
              id: img.id || `pimg_${crypto.randomUUID().slice(0, 12)}`,
              productId: id,
              url: img.url.trim(),
              storageKey: img.storageKey?.trim() || null,
              position: idx,
              isPrimary: idx === 0,
            }))
            : body.imageUrl?.trim()
              ? [
                {
                  id: `pimg_${crypto.randomUUID().slice(0, 12)}`,
                  productId: id,
                  url: body.imageUrl.trim(),
                  storageKey: null,
                  position: 0,
                  isPrimary: true,
                },
              ]
              : [];

        await this.validateProductImageOwnership(tx, normalizedImages, actor);

        const primaryImageUrl = normalizedImages[0]?.url || null;
        const fallbackVariantName =
          body.colorName?.trim() || body.finish?.trim() || body.name.trim();

        const [created] = await tx
          .insert(schema.cardProducts)
          .values({
            id,
            name: body.name.trim(),
            slug,
            description: body.description.trim(),
            basePrice: body.basePrice,
            material: body.material,
            finish: body.finish || 'solid-matte',
            colorName: body.colorName?.trim() || null,
            color: body.color?.trim() || null,
            imageUrl: primaryImageUrl,
            stockStatus: body.stockStatus || 'IN_STOCK',
            isActive: body.isActive !== undefined ? body.isActive : true,
            createdAt: new Date(),
            updatedAt: new Date(),
          })
          .returning();

        if (normalizedImages.length > 0) {
          await tx.insert(schema.productImages).values(normalizedImages);
        }

        // Auto-create a default 1:1 variant so newly created products work seamlessly in variant-aware flows
        await tx.insert(schema.cardProductVariants).values({
          id: `var_${id.replace(/^prod_/, '')}`,
          productId: id,
          name: fallbackVariantName,
          color: body.color?.trim() || null,
          finish: body.finish || 'solid-matte',
          price: body.basePrice,
          imageUrl: primaryImageUrl,
          createdAt: new Date(),
        }).onConflictDoNothing();

        if (this.activityLogService) {
          await this.activityLogService.record(
            {
              actorId: actor.userId,
              actorRole: actor.role,
              action: 'admin:product_create',
              resourceType: 'card_product',
              resourceId: id,
              after: { ...created, images: normalizedImages },
            },
            tx,
          );
        }

        return { ...created, images: normalizedImages };
      });

      this.productsService?.invalidateCache();
      return result;
    }

  async updateProductAdmin(
      productId: string,
      body: {
      name?: string;
      material?: 'pvc' | 'metal';
      finish?: string;
      colorName?: string | null;
      color?: string | null;
      basePrice?: number;
      description?: string;
      imageUrl?: string | null;
      images?: Array<{ id?: string; url: string; storageKey?: string | null }>;
      stockStatus?: 'IN_STOCK' | 'OUT_OF_STOCK';
      isActive?: boolean;
    },
      actor: ActorContext,
    ) {
        let removedStorageKeys: string[] = [];
        const result = await this.dbService.db.transaction(async (tx: any) => {
          const [existing] = await tx
            .select()
            .from(schema.cardProducts)
            .where(eq(schema.cardProducts.id, productId))
            .limit(1);

          if (!existing) {
            throw new NotFoundException(`Product ${productId} not found.`);
          }

          const existingImages = await tx
            .select()
            .from(schema.productImages)
            .where(eq(schema.productImages.productId, productId))
            .orderBy(asc(schema.productImages.position));

          let finalImages = existingImages.map((img: any) => ({
            id: img.id,
            productId: img.productId,
            url: img.url,
            storageKey: img.storageKey ?? null,
            position: img.position,
            isPrimary: img.isPrimary,
          }));

          let nextImageUrl: string | null = existing.imageUrl;

          if (body.images !== undefined) {
            const nextList = body.images.slice(0, 8).map((img, idx) => ({
              id: img.id || `pimg_${crypto.randomUUID().slice(0, 12)}`,
              productId,
              url: img.url.trim(),
              storageKey: img.storageKey?.trim() || null,
              position: idx,
              isPrimary: idx === 0,
            }));

            await this.validateProductImageOwnership(tx, nextList, actor, existingImages);

            const nextKeys = new Set(
              nextList.map((img) => img.storageKey).filter((k): k is string => Boolean(k)),
            );
            removedStorageKeys = existingImages
              .map((img: any) => img.storageKey)
              .filter((k: unknown): k is string => typeof k === 'string' && Boolean(k) && !nextKeys.has(k));

            await tx.delete(schema.productImages).where(eq(schema.productImages.productId, productId));
            if (nextList.length > 0) {
              await tx.insert(schema.productImages).values(nextList);
            }

            finalImages = nextList;
            nextImageUrl = nextList[0]?.url || null;
          } else if (body.imageUrl !== undefined) {
            nextImageUrl = body.imageUrl;
          }

          const [updated] = await tx
            .update(schema.cardProducts)
            .set({
              name: body.name !== undefined ? body.name.trim() : existing.name,
              material: body.material ?? existing.material,
              finish: body.finish ?? existing.finish,
              colorName:
                body.colorName !== undefined
                  ? (body.colorName ? body.colorName.trim() : null)
                  : existing.colorName,
              color:
                body.color !== undefined
                  ? (body.color ? body.color.trim() : null)
                  : existing.color,
              basePrice: body.basePrice !== undefined ? body.basePrice : existing.basePrice,
              description: body.description !== undefined ? body.description.trim() : existing.description,
              imageUrl: nextImageUrl,
              stockStatus: body.stockStatus ?? existing.stockStatus,
              isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
              updatedAt: new Date(),
            })
            .where(eq(schema.cardProducts.id, productId))
            .returning();

          if (this.activityLogService) {
            await this.activityLogService.record(
              {
                actorId: actor.userId,
                actorRole: actor.role,
                action: 'admin:product_update',
                resourceType: 'card_product',
                resourceId: productId,
                after: { ...updated, images: finalImages },
              },
              tx,
            );
          }

          return { ...updated, images: finalImages };
        });

        await this.cleanupUnreferencedProductImages(removedStorageKeys);
        this.productsService?.invalidateCache();
        return result;
      }

  async getProductByIdAdmin(productId: string) {
        const [existing] = await this.dbService.db
          .select()
          .from(schema.cardProducts)
          .where(eq(schema.cardProducts.id, productId))
          .limit(1);

        if(!existing) {
          throw new NotFoundException(`Product ${productId} not found.`);
        }

        const imgs = await this.dbService.db
          .select()
          .from(schema.productImages)
          .where(eq(schema.productImages.productId, productId))
          .orderBy(asc(schema.productImages.position));

        return {
          ...existing,
          imageUrl: imgs[0]?.url || existing.imageUrl || null,
          images: imgs.map((img) => ({
            id: img.id,
            url: img.url,
            storageKey: img.storageKey ?? null,
            position: img.position,
            isPrimary: img.isPrimary,
          })),
        };
      }

  async deleteProductAdmin(productId: string, actor: ActorContext) {
          let removedStorageKeys: string[] = [];
          const result = await this.dbService.db.transaction(async (tx: any) => {
            const [existing] = await tx
              .select()
              .from(schema.cardProducts)
              .where(eq(schema.cardProducts.id, productId))
              .limit(1);

            if (!existing) {
              throw new NotFoundException(`Product ${productId} not found.`);
            }

            const [linkedOrderItem] = await tx
              .select({ id: schema.orderItems.id })
              .from(schema.orderItems)
              .where(eq(schema.orderItems.productId, productId))
              .limit(1);

            const [linkedCard] = await tx
              .select({ id: schema.cards.id })
              .from(schema.cards)
              .where(eq(schema.cards.id, productId))
              .limit(1);

            if (linkedOrderItem || linkedCard) {
              throw new ConflictException(
                'Cannot delete product because it has existing orders or issued NFC cards. Hide it from the shop instead.',
              );
            }

            const existingImages = await tx
              .select({ storageKey: schema.productImages.storageKey })
              .from(schema.productImages)
              .where(eq(schema.productImages.productId, productId));
            removedStorageKeys = existingImages
              .map((img: any) => img.storageKey)
              .filter((k: unknown): k is string => typeof k === 'string' && Boolean(k));

            await tx.delete(schema.cardProducts).where(eq(schema.cardProducts.id, productId));

            if (this.activityLogService) {
              await this.activityLogService.record(
                {
                  actorId: actor.userId,
                  actorRole: actor.role,
                  action: 'admin:product_delete',
                  resourceType: 'card_product',
                  resourceId: productId,
                  before: { name: existing.name },
                },
                tx,
              );
            }

            return { success: true, id: productId };
          });

          await this.cleanupUnreferencedProductImages(removedStorageKeys);
          this.productsService?.invalidateCache();
          return result;
        }

  async getAllPaymentsAdmin(options ?: { status?: string; page?: number; pageSize?: number }) {
          const page = Math.max(1, Number(options?.page || 1));
          const pageSize = Math.min(100, Math.max(1, Number(options?.pageSize || 25)));
          const offset = (page - 1) * pageSize;

          const conditions = [];
          if(options?.status && options.status !== 'ALL') {
        conditions.push(eq(schema.payments.status, options.status as any));
      }
    const whereClause = conditions.length > 0 ? sql`${sql.join(conditions, sql` AND `)}` : undefined;

      const [countRow] = await this.dbService.db
        .select({ total: sql<number>`count(*)` })
        .from(schema.payments)
        .where(whereClause);

      const items = await this.dbService.db
        .select({
          id: schema.payments.id,
          orderId: schema.payments.orderId,
          userId: schema.payments.userId,
          paymentMethod: schema.payments.paymentMethod,
          amount: schema.payments.amount,
          currency: schema.payments.currency,
          status: schema.payments.status,
          gatewayOrderId: schema.payments.gatewayOrderId,
          gatewayPaymentId: schema.payments.gatewayPaymentId,
          createdAt: schema.payments.createdAt,
        })
        .from(schema.payments)
        .where(whereClause)
        .orderBy(desc(schema.payments.createdAt))
        .limit(pageSize)
        .offset(offset);

      return {
        items: items.map((p) => ({
          ...p,
          isSimulated: Boolean(p.gatewayPaymentId?.startsWith('SIM_TEST_')),
        })),
        total: Number(countRow?.total || 0),
        page,
        pageSize,
      };
    }

  async resellerLimit(userId: string) {
    const [row] = await this.dbService.db.select({
      quota: sql<number>`quota`, used: sql<number>`used`, expiresAt: sql<string>`expires_at`,
      enabled: sql<boolean>`enabled`,
      status: sql<string>`case when not enabled then 'paused' when expires_at <= now() then 'expired'
        when used >= quota then 'exhausted' when expires_at <= now() + interval '7 days'
        or used >= quota * 0.9 then 'warning' else 'active' end`,
    }).from(schema.resellerLimits).where(sql`user_id = ${userId}`);
    return row ?? { status: 'unassigned' };
  }

  async saveResellerLimit(userId: string, actor: ActorContext,
    input: { quota: number; expiresAt: string; enabled: boolean; reset?: boolean }) {
    await this.dbService.db.execute(sql`
      INSERT INTO reseller_limits(user_id,quota,expires_at,enabled,updated_by)
      VALUES (${userId},${input.quota},${input.expiresAt},${input.enabled},${actor.userId})
      ON CONFLICT (user_id) DO UPDATE SET quota = excluded.quota, expires_at = excluded.expires_at,
        enabled = excluded.enabled, updated_by = excluded.updated_by, updated_at = now(),
        used = CASE WHEN ${input.reset === true} THEN 0 ELSE reseller_limits.used END
    `);
    return this.resellerLimit(userId);
  }

  async getAnalyticsOverview() {
      const [orderAgg] = await this.dbService.db
        .select({
          totalOrders: sql<number>`count(*)`,
          paidOrders: sql<number>`count(*) filter (where ${schema.orders.paymentStatus} = 'PAID' and (${schema.orders.paymentReference} is null or ${schema.orders.paymentReference} not like 'SIM_TEST_%'))`,
          simulatedOrders: sql<number>`count(*) filter (where ${schema.orders.paymentReference} like 'SIM_TEST_%')`,
          realRevenue: sql<number>`coalesce(sum(${schema.orders.totalAmount}) filter (where ${schema.orders.paymentStatus} = 'PAID' and ${schema.orders.orderStatus} <> 'CANCELLED' and (${schema.orders.paymentReference} is null or ${schema.orders.paymentReference} not like 'SIM_TEST_%')), 0)`,
        })
        .from(schema.orders);

      return {
        totalOrders: Number(orderAgg?.totalOrders || 0),
        paidOrders: Number(orderAgg?.paidOrders || 0),
        simulatedOrders: Number(orderAgg?.simulatedOrders || 0),
        realRevenue: Number(orderAgg?.realRevenue || 0),
        timestamp: new Date().toISOString(),
      };
    }

  async getPlatformSettings() {
      const [row] = await this.dbService.db
        .select()
        .from(schema.systemSettings)
        .where(eq(schema.systemSettings.id, 'default'))
        .limit(1);

      return {
        paymentSimulatorEnabled:
          process.env.NODE_ENV !== 'production' || process.env.ALLOW_PAYMENT_SIMULATOR === 'true',
        environment: process.env.NODE_ENV || 'development',
        razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        brandName: row?.brandName ?? 'TAPTCH',
        brandTagline: row?.brandTagline ?? 'Intelligent Digital Identity & Smart Networking',
        contactEmail: row?.contactEmail ?? 'support@taptch.com',
        customDomainCname: row?.customDomainCname ?? 'domains.taptch.com',
        featuresEnabled: row?.featuresEnabled ?? {
          enablePublicRegistration: true,
          enableGoogleAuth: false,
          enablePhoneOtp: true,
          enableWalletPasses: false,
          enableCustomDomains: true,
        },
      };
    }

  async updatePlatformSettings(
      body: {
      brandName?: string;
      brandTagline?: string;
      contactEmail?: string;
      customDomainCname?: string;
      featuresEnabled?: {
        enablePublicRegistration: boolean;
        enableGoogleAuth: boolean;
        enablePhoneOtp: boolean;
        enableWalletPasses: boolean;
        enableCustomDomains: boolean;
      };
    },
      actor: ActorContext,
    ) {
      return this.dbService.db.transaction(async (tx: any) => {
        const [existing] = await tx
          .select()
          .from(schema.systemSettings)
          .where(eq(schema.systemSettings.id, 'default'))
          .limit(1);

        const nextValues = {
          brandName: body.brandName ?? existing?.brandName ?? 'TAPTCH',
          brandTagline: body.brandTagline ?? existing?.brandTagline ?? 'Intelligent Digital Identity & Smart Networking',
          contactEmail: body.contactEmail ?? existing?.contactEmail ?? 'support@taptch.com',
          customDomainCname: body.customDomainCname ?? existing?.customDomainCname ?? 'domains.taptch.com',
          featuresEnabled: body.featuresEnabled ?? existing?.featuresEnabled ?? {
            enablePublicRegistration: true,
            enableGoogleAuth: false,
            enablePhoneOtp: true,
            enableWalletPasses: false,
            enableCustomDomains: true,
          },
          updatedAt: new Date(),
        };

        if (existing) {
          await tx
            .update(schema.systemSettings)
            .set(nextValues)
            .where(eq(schema.systemSettings.id, 'default'));
        } else {
          await tx.insert(schema.systemSettings).values({
            id: 'default',
            ...nextValues,
          });
        }

        if (this.activityLogService) {
          await this.activityLogService.record(
            {
              actorId: actor.userId,
              actorRole: actor.role,
              action: 'admin:settings_update',
              resourceType: 'system_settings',
              resourceId: 'default',
              after: nextValues,
            },
            tx,
          );
        }

        return this.getPlatformSettings();
      });
    }

  async getOverviewStats() {
      const [userAgg] = await this.dbService.db
        .select({
          total: sql<number>`count(*)`,
          active: sql<number>`count(*) filter (where ${schema.users.status} = 'active')`,
        })
        .from(schema.users);

      const [orderAgg] = await this.dbService.db
        .select({
          total: sql<number>`count(*)`,
          pending: sql<number>`count(*) filter (where ${schema.orders.orderStatus} in ('ORDER_PLACED', 'PAYMENT_PENDING', 'ORDER_CONFIRMED', 'DESIGN_REVIEW', 'CARD_PRODUCTION', 'CARD_READY'))`,
          revenue: sql<number>`coalesce(sum(${schema.orders.totalAmount}) filter (where ${schema.orders.paymentStatus} in ('PAID', 'COD_COLLECTED') and ${schema.orders.orderStatus} <> 'CANCELLED' and (${schema.orders.paymentReference} is null or ${schema.orders.paymentReference} not like 'SIM_TEST_%')), 0)`,
        })
        .from(schema.orders);

      const [cardAgg] = await this.dbService.db
        .select({
          total: sql<number>`count(*)`,
          active: sql<number>`count(*) filter (where upper(${schema.purchasedCards.status}) = 'ACTIVE')`,
        })
        .from(schema.purchasedCards);

      const [ticketAgg] = await this.dbService.db
        .select({
          open: sql<number>`count(*) filter (where ${schema.supportTickets.status} in ('open', 'in_progress'))`,
        })
        .from(schema.supportTickets)
        .catch(() => [{ open: 0 }]);

      const recentOrders = await this.dbService.db
        .select({
          id: schema.orders.id,
          orderNumber: schema.orders.orderNumber,
          orderStatus: schema.orders.orderStatus,
          paymentStatus: schema.orders.paymentStatus,
          totalAmount: schema.orders.totalAmount,
          createdAt: schema.orders.createdAt,
          userName: schema.users.name,
          userEmail: schema.users.email,
        })
        .from(schema.orders)
        .leftJoin(schema.users, eq(schema.orders.userId, schema.users.id))
        .orderBy(desc(schema.orders.createdAt))
        .limit(5);

      const recentUsers = await this.dbService.db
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
        .limit(5);

      return {
        users: Number(userAgg?.total || 0),
        activeUsers: Number(userAgg?.active || 0),
        orders: Number(orderAgg?.total || 0),
        pendingOrders: Number(orderAgg?.pending || 0),
        cards: Number(cardAgg?.total || 0),
        activeCards: Number(cardAgg?.active || 0),
        revenue: Number(orderAgg?.revenue || 0),
        openTickets: Number(ticketAgg?.open || 0),
        recentOrders,
        recentUsers,
        timestamp: new Date().toISOString(),
      };
    }

  async getBatches(options ?: { q?: string; material?: string; page?: number; pageSize?: number }) {
      const page = Math.max(1, options?.page || 1);
      const pageSize = Math.min(100, Math.max(1, options?.pageSize || 20));
      const offset = (page - 1) * pageSize;

      const conditions: any[] = [];
      if(options?.q?.trim()) {
      const q = `%${options.q.trim()}%`;
      conditions.push(ilike(schema.cardBatches.batchCode, q));
    }
    if (options?.material && options.material !== 'ALL') {
      conditions.push(eq(schema.cardBatches.material, options.material.toLowerCase()));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const items = await this.dbService.db
      .select()
      .from(schema.cardBatches)
      .where(whereClause)
      .orderBy(desc(schema.cardBatches.createdAt))
      .limit(pageSize)
      .offset(offset);

    const [countRow] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.cardBatches)
      .where(whereClause);

    return {
      items,
      total: Number(countRow?.count || 0),
      page,
      pageSize,
    };
  }

  async createBatch(
    body: { batchCode: string; quantity: number; material: string; chipType: string },
    actor: ActorContext,
  ) {
    return this.dbService.db.transaction(async (tx: any) => {
      const id = `batch-${crypto.randomUUID().slice(0, 8)}`;
      const [created] = await tx
        .insert(schema.cardBatches)
        .values({
          id,
          batchCode: body.batchCode.trim().toUpperCase(),
          quantity: body.quantity,
          material: body.material,
          chipType: body.chipType,
          createdAt: new Date(),
        })
        .returning();

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:batch_create',
            resourceType: 'card_batch',
            resourceId: id,
            after: created,
          },
          tx,
        );
      }

      return created;
    });
  }

  private async invalidatePublicPlansCache() {
    if (this.redisService) {
      await this.redisService.del('public_plans:v1').catch(() => { });
    }
  }

  async getPlansAndSubscriptionsStats() {
    const [planStats] = await this.dbService.db
      .select({
        totalPlans: sql<number>`count(*)`,
        activePlans: sql<number>`count(*) filter (where ${schema.plans.isActive} = true)`,
      })
      .from(schema.plans);

    const [subStats] = await this.dbService.db
      .select({
        activeSubscribers: sql<number>`count(*) filter (where ${schema.tenantSubscriptions.status} = 'active')`,
        totalSubscribers: sql<number>`count(*)`,
        annualRevenueInr: sql<number>`coalesce(sum(
          case
            when ${schema.tenantSubscriptions.status} = 'active' then
              case
                when ${schema.plans.billingType} = 'MONTHLY' then coalesce(${schema.plans.price}, 0) * 12
                when ${schema.plans.billingType} = 'YEARLY' then coalesce(${schema.plans.price}, 0)
                when ${schema.plans.billingType} = 'LIFETIME' then coalesce(${schema.plans.price}, 0)
                else 0
              end
            else 0
          end
        ), 0)`,
      })
      .from(schema.tenantSubscriptions)
      .leftJoin(schema.plans, eq(schema.tenantSubscriptions.planId, schema.plans.id));

    return {
      totalPlans: Number(planStats?.totalPlans || 0),
      activePlans: Number(planStats?.activePlans || 0),
      activeSubscribers: Number(subStats?.activeSubscribers || 0),
      totalSubscribers: Number(subStats?.totalSubscribers || 0),
      annualRevenueInr: Math.round(Number(subStats?.annualRevenueInr || 0)),
    };
  }

  async checkPlanCodeAvailability(rawCode: string, excludeId?: string) {
    const clean = (rawCode || '').trim().toUpperCase();
    if (!clean || !/^[A-Z0-9_-]{2,64}$/.test(clean)) {
      return {
        valid: false,
        available: false,
        message: 'Plan code must be uppercase alphanumeric (2-64 chars, _ or -)',
      };
    }

    const conditions: any[] = [eq(schema.plans.code, clean)];
    if (excludeId) {
      conditions.push(ne(schema.plans.id, excludeId));
    }

    const [existing] = await this.dbService.db
      .select({ id: schema.plans.id })
      .from(schema.plans)
      .where(and(...conditions))
      .limit(1);

    if (existing) {
      return { valid: true, available: false, message: 'Code already in use' };
    }
    return { valid: true, available: true };
  }

  async getPlansAndSubscriptions(options?: {
    q?: string;
    status?: string;
    planType?: string;
    planId?: string;
    accountType?: string;
    planAccountType?: string;
    planStatus?: string;
    page?: number;
    pageSize?: number;
  }) {
    const planConditions: any[] = [];
    if (options?.planAccountType && options.planAccountType !== 'ALL') {
      planConditions.push(eq(schema.plans.accountType, options.planAccountType.toUpperCase()));
    }
    if (options?.planStatus === 'active') {
      planConditions.push(eq(schema.plans.isActive, true));
    } else if (options?.planStatus === 'inactive') {
      planConditions.push(eq(schema.plans.isActive, false));
    }

    const allPlans = await this.dbService.db
      .select()
      .from(schema.plans)
      .where(planConditions.length > 0 ? and(...planConditions) : undefined)
      .orderBy(schema.plans.displayOrder, schema.plans.createdAt);

    const allEntitlements = await this.dbService.db.select().from(schema.planEntitlements);
    const activeCountsRows = await this.dbService.db
      .select({
        planId: schema.tenantSubscriptions.planId,
        count: sql<number>`count(*)`,
      })
      .from(schema.tenantSubscriptions)
      .where(eq(schema.tenantSubscriptions.status, 'active'))
      .groupBy(schema.tenantSubscriptions.planId);

    const activeCountMap = new Map(
      activeCountsRows.map((r: any) => [r.planId, Number(r.count || 0)]),
    );

    const plansWithEntitlements = allPlans.map((p: any) => {
      const subCount = activeCountMap.get(p.id) || 0;
      const annualMultiplier = p.billingType === 'MONTHLY' ? 12 : p.billingType === 'FREE' ? 0 : 1;
      return {
        ...p,
        subscriberCount: subCount,
        annualRevenue: Math.round(Number(p.price || 0) * annualMultiplier * subCount),
        entitlements: allEntitlements.filter((e: any) => e.planId === p.id),
      };
    });

    const page = Math.max(1, options?.page || 1);
    const pageSize = Math.min(100, Math.max(1, options?.pageSize || 10));
    const offset = (page - 1) * pageSize;

    const conditions: any[] = [];
    if (options?.status && options.status !== 'ALL' && options.status !== 'all') {
      if (options.status === 'expiring') {
        const now = new Date();
        const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        conditions.push(eq(schema.tenantSubscriptions.status, 'active'));
        conditions.push(sql`${schema.tenantSubscriptions.validUntil} IS NOT NULL AND ${schema.tenantSubscriptions.validUntil} > ${now} AND ${schema.tenantSubscriptions.validUntil} <= ${in30Days}`);
      } else {
        conditions.push(eq(schema.tenantSubscriptions.status, options.status));
      }
      if (options?.planType === 'free') {
        conditions.push(eq(schema.plans.billingType, 'FREE'));
      } else if (options?.planType === 'paid') {
        conditions.push(ne(schema.plans.billingType, 'FREE'));
      }
      if (options?.accountType && options.accountType !== 'ALL') {
        conditions.push(eq(schema.users.accountType, options.accountType.toLowerCase()));
      }
      if (options?.q?.trim()) {
        const q = `%${options.q.trim()}%`;
        conditions.push(
          or(
            ilike(schema.users.name, q),
            ilike(schema.users.email, q),
            ilike(schema.plans.name, q),
            ilike(schema.plans.code, q),
            ilike(schema.tenantSubscriptions.planId, q),
          ),
        );
      }
      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    }
    if (options?.planId && options.planId !== 'ALL' && options.planId !== 'all') {
      conditions.push(eq(schema.tenantSubscriptions.planId, options.planId));
    }
    if (options?.planType === 'free') {
      conditions.push(eq(schema.plans.billingType, 'FREE'));
    } else if (options?.planType === 'paid') {
      conditions.push(ne(schema.plans.billingType, 'FREE'));
    }
    if (options?.accountType && options.accountType !== 'ALL' && options.accountType !== 'all') {
      conditions.push(eq(schema.users.accountType, options.accountType.toLowerCase()));
    }
    if (options?.q?.trim()) {
      const q = `%${options.q.trim()}%`;
      conditions.push(
        or(
          ilike(schema.users.name, q),
          ilike(schema.users.email, q),
          ilike(schema.plans.name, q),
          ilike(schema.plans.code, q),
          ilike(schema.tenantSubscriptions.planId, q),
          ilike(schema.tenantSubscriptions.id, q),
        ),
      );
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const subscriptions = await this.dbService.db
      .select({
        id: schema.tenantSubscriptions.id,
        userId: schema.tenantSubscriptions.userId,
        organizationId: schema.tenantSubscriptions.organizationId,
        planId: schema.tenantSubscriptions.planId,
        status: schema.tenantSubscriptions.status,
        paymentStatus: schema.tenantSubscriptions.paymentStatus,
        amountInr: schema.tenantSubscriptions.amountInr,
        startDate: schema.tenantSubscriptions.startDate,
        validUntil: schema.tenantSubscriptions.validUntil,
        renewalEnabled: schema.tenantSubscriptions.renewalEnabled,
        assignmentType: schema.tenantSubscriptions.assignmentType,
        assignmentReason: schema.tenantSubscriptions.assignmentReason,
        planSnapshot: schema.tenantSubscriptions.planSnapshot,
        notes: schema.tenantSubscriptions.notes,
        createdAt: schema.tenantSubscriptions.createdAt,
        userName: schema.users.name,
        userEmail: schema.users.email,
        userAccountType: schema.users.accountType,
        planName: schema.plans.name,
        planCode: schema.plans.code,
        planPrice: schema.plans.price,
        planCurrency: schema.plans.currency,
        planBillingType: schema.plans.billingType,
      })
      .from(schema.tenantSubscriptions)
      .leftJoin(schema.users, eq(schema.tenantSubscriptions.userId, schema.users.id))
      .leftJoin(schema.plans, eq(schema.tenantSubscriptions.planId, schema.plans.id))
      .where(whereClause)
      .orderBy(desc(schema.tenantSubscriptions.createdAt))
      .limit(pageSize)
      .offset(offset);

    const [countRow] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.tenantSubscriptions)
      .leftJoin(schema.users, eq(schema.tenantSubscriptions.userId, schema.users.id))
      .leftJoin(schema.plans, eq(schema.tenantSubscriptions.planId, schema.plans.id))
      .where(whereClause);

    const stats = await this.getPlansAndSubscriptionsStats();

    return {
      stats,
      plans: plansWithEntitlements,
      subscriptions: {
        items: subscriptions,
        total: Number(countRow?.count || 0),
        page,
        pageSize,
      },
    };
  }

  async createPlan(dto: CreatePlanDto, actor: ActorContext) {
    const result = await this.dbService.db.transaction(async (tx: any) => {
      const [existingByCode] = await tx
        .select({ id: schema.plans.id })
        .from(schema.plans)
        .where(eq(schema.plans.code, dto.code))
        .limit(1);

      if (existingByCode) {
        throw new ConflictException(`A plan with code "${dto.code}" already exists.`);
      }

      if (dto.isFeatured) {
        const [existingFeatured] = await tx
          .select({ id: schema.plans.id, name: schema.plans.name })
          .from(schema.plans)
          .where(and(eq(schema.plans.accountType, dto.accountType), eq(schema.plans.isFeatured, true)))
          .limit(1);
        if (existingFeatured) {
          if (dto.replaceFeatured) {
            await tx
              .update(schema.plans)
              .set({ isFeatured: false, updatedAt: new Date() })
              .where(eq(schema.plans.id, existingFeatured.id));
          } else {
            throw new ConflictException({
              code: 'FEATURED_CONFLICT',
              existingPlanId: existingFeatured.id,
              existingPlanName: existingFeatured.name,
              message: `"${existingFeatured.name}" is already featured for ${dto.accountType}. Confirm to replace it.`,
            });
          }
        }
      }

      const planId = dto.code.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 48);
      const [existingById] = await tx
        .select({ id: schema.plans.id })
        .from(schema.plans)
        .where(eq(schema.plans.id, planId))
        .limit(1);
      const finalPlanId = existingById ? `${planId}-${crypto.randomUUID().slice(0, 6)}` : planId;
      const now = new Date();

      const [created] = await tx
        .insert(schema.plans)
        .values({
          id: finalPlanId,
          code: dto.code,
          name: dto.name,
          description: dto.description,
          detailedDescription: dto.detailedDescription || null,
          accountType: dto.accountType,
          price: dto.price,
          currency: dto.currency,
          billingType: dto.billingType,
          billingDuration: dto.billingDuration ?? null,
          trialDays: dto.trialDays,
          isActive: dto.isActive,
          isPublic: dto.isPublic,
          isFeatured: dto.isFeatured,
          displayOrder: dto.displayOrder,
          limits: dto.limits,
          features: dto.features,
          settings: dto.settings,
          adminNotes: dto.adminNotes || null,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      const entitlementRows = buildLegacyEntitlementRows(finalPlanId, dto.limits, dto.features);
      await tx.insert(schema.planEntitlements).values(entitlementRows);

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:plan_create',
            resourceType: 'plan',
            resourceId: finalPlanId,
            after: created,
          },
          tx,
        );
      }

      return { ...created, subscriberCount: 0, entitlements: entitlementRows };
    });
    await this.invalidatePublicPlansCache();
    return result;
  }

  async updatePlan(planId: string, dto: UpdatePlanDto, actor: ActorContext) {
    const result = await this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.plans)
        .where(eq(schema.plans.id, planId))
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Plan ${planId} not found.`);
      }

      if (existing.code && dto.code !== existing.code) {
        const [subCountRow] = await tx
          .select({ count: sql<number>`count(*)` })
          .from(schema.tenantSubscriptions)
          .where(eq(schema.tenantSubscriptions.planId, planId));
        if (Number(subCountRow?.count || 0) > 0) {
          throw new BadRequestException('Plan code cannot be changed while subscribers exist.');
        }
      }

      const [codeConflict] = await tx
        .select({ id: schema.plans.id })
        .from(schema.plans)
        .where(and(eq(schema.plans.code, dto.code), ne(schema.plans.id, planId)))
        .limit(1);

      if (codeConflict) {
        throw new ConflictException(`A plan with code "${dto.code}" already exists.`);
      }

      if (dto.isFeatured) {
        const [existingFeatured] = await tx
          .select({ id: schema.plans.id, name: schema.plans.name })
          .from(schema.plans)
          .where(
            and(
              eq(schema.plans.accountType, dto.accountType),
              eq(schema.plans.isFeatured, true),
              ne(schema.plans.id, planId),
            ),
          )
          .limit(1);
        if (existingFeatured) {
          if (dto.replaceFeatured) {
            await tx
              .update(schema.plans)
              .set({ isFeatured: false, updatedAt: new Date() })
              .where(eq(schema.plans.id, existingFeatured.id));
          } else {
            throw new ConflictException({
              code: 'FEATURED_CONFLICT',
              existingPlanId: existingFeatured.id,
              existingPlanName: existingFeatured.name,
              message: `"${existingFeatured.name}" is already featured for ${dto.accountType}. Confirm to replace it.`,
            });
          }
        }
      }

      const now = new Date();
      const [updated] = await tx
        .update(schema.plans)
        .set({
          code: dto.code,
          name: dto.name,
          description: dto.description,
          detailedDescription: dto.detailedDescription || null,
          accountType: dto.accountType,
          price: dto.price,
          currency: dto.currency,
          billingType: dto.billingType,
          billingDuration: dto.billingDuration ?? null,
          trialDays: dto.trialDays,
          isActive: dto.isActive,
          isPublic: dto.isPublic,
          isFeatured: dto.isFeatured,
          displayOrder: dto.displayOrder,
          limits: dto.limits,
          features: dto.features,
          settings: dto.settings,
          adminNotes: dto.adminNotes || null,
          updatedAt: now,
        })
        .where(eq(schema.plans.id, planId))
        .returning();

      await tx.delete(schema.planEntitlements).where(eq(schema.planEntitlements.planId, planId));
      const entitlementRows = buildLegacyEntitlementRows(planId, dto.limits, dto.features);
      await tx.insert(schema.planEntitlements).values(entitlementRows);

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:plan_update',
            resourceType: 'plan',
            resourceId: planId,
            before: existing,
            after: updated,
          },
          tx,
        );
      }

      return { ...updated, entitlements: entitlementRows };
    });
    await this.invalidatePublicPlansCache();
    return result;
  }

  async updatePlanStatus(planId: string, isActive: boolean, actor: ActorContext) {
    const result = await this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.plans)
        .where(eq(schema.plans.id, planId))
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Plan ${planId} not found.`);
      }

      const [updated] = await tx
        .update(schema.plans)
        .set({ isActive, updatedAt: new Date() })
        .where(eq(schema.plans.id, planId))
        .returning();

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: isActive ? 'admin:plan_activate' : 'admin:plan_deactivate',
            resourceType: 'plan',
            resourceId: planId,
            before: { isActive: existing.isActive },
            after: { isActive: updated.isActive },
          },
          tx,
        );
      }

      return updated;
    });
    await this.invalidatePublicPlansCache();
    return result;
  }

  async deletePlan(planId: string, actor: ActorContext) {
    const res = await this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.plans)
        .where(eq(schema.plans.id, planId))
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Plan ${planId} not found.`);
      }

      const [subCountRow] = await tx
        .select({ count: sql<number>`count(*)` })
        .from(schema.tenantSubscriptions)
        .where(eq(schema.tenantSubscriptions.planId, planId));

      if (Number(subCountRow?.count || 0) > 0) {
        throw new BadRequestException('Cannot delete a plan that has subscribers; deactivate it instead.');
      }

      await tx.delete(schema.plans).where(eq(schema.plans.id, planId));

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:plan_delete',
            resourceType: 'plan',
            resourceId: planId,
            before: existing,
          },
          tx,
        );
      }
      return { deleted: true, id: planId };
    });
    await this.invalidatePublicPlansCache();
    return res;
  }

  async duplicatePlan(planId: string, actor: ActorContext) {
    return this.dbService.db.transaction(async (tx: any) => {
      const [source] = await tx
        .select()
        .from(schema.plans)
        .where(eq(schema.plans.id, planId))
        .limit(1);

      if (!source) {
        throw new NotFoundException(`Plan ${planId} not found.`);
      }

      const suffix = crypto.randomUUID().slice(0, 4).toUpperCase();
      const newCode = `${source.code || source.id.toUpperCase()}_COPY_${suffix}`.slice(0, 64);
      const newId = `${source.id}-copy-${suffix.toLowerCase()}`.slice(0, 64);
      const now = new Date();

      const [created] = await tx
        .insert(schema.plans)
        .values({
          id: newId,
          code: newCode,
          name: `${source.name} (Copy)`,
          description: source.description,
          detailedDescription: source.detailedDescription,
          accountType: source.accountType,
          price: source.price,
          currency: source.currency,
          billingType: source.billingType,
          billingDuration: source.billingDuration,
          trialDays: source.trialDays,
          isActive: false,
          isPublic: false,
          isFeatured: false,
          displayOrder: (source.displayOrder || 0) + 1,
          limits: source.limits,
          features: source.features,
          settings: source.settings,
          adminNotes: source.adminNotes,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      if (source.limits && source.features) {
        const entitlementRows = buildLegacyEntitlementRows(newId, source.limits, source.features);
        await tx.insert(schema.planEntitlements).values(entitlementRows);
      }

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:plan_duplicate',
            resourceType: 'plan',
            resourceId: newId,
            after: { sourcePlanId: planId, newCode },
          },
          tx,
        );
      }

      return created;
    });
  }

  private async invalidatePublicTemplatesCache(): Promise<void> {
    if (!this.redisService) return;
    await Promise.all(
      PUBLIC_TEMPLATES_CACHE_KEYS.map((key) => this.redisService!.del(key).catch(() => { })),
    );
  }

  async getTemplates(options?: {
    q?: string;
    category?: string;
    accountType?: string;
    status?: string;
    sort?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, options?.page || 1);
    const pageSize = Math.min(100, Math.max(1, options?.pageSize || 20));
    const offset = (page - 1) * pageSize;

    const dbRows = await this.dbService.db
      .select()
      .from(schema.templates)
      .where(isNull(schema.templates.deletedAt))
      .orderBy(desc(schema.templates.updatedAt));

    // Count profile usage per templateId (only active/non-deleted profiles)
    const usageRows = await this.dbService.db
      .select({
        templateId: schema.profiles.templateId,
        count: sql<number>`count(*)`,
      })
      .from(schema.profiles)
      .where(activeProfiles())
      .groupBy(schema.profiles.templateId);

    const usageMap = new Map<string, number>();
    for (const u of usageRows) {
      if (u.templateId) {
        usageMap.set(u.templateId, Number(u.count || 0));
      }
    }

    const dbIds = new Set(dbRows.map((r) => r.id));
    const builtinRows = SEEDED_TEMPLATES.filter((t) => !dbIds.has(t.id)).map((t) => ({
      id: t.id,
      name: t.name,
      slug: t.slug,
      description: t.description,
      category: t.category,
      thumbnailUrl: t.thumbnailUrl,
      supportedProfileTypes: t.supportedProfileTypes,
      requiredPlanId: t.premiumTier,
      defaultThemeConfig: t.defaultColors,
      status: 'PUBLISHED' as const,
      templateSource: 'builtin' as const,
      templateType: t.templateType,
      tags: t.features,
      htmlContent: null,
      cssContent: null,
      compiledPackage: null,
      currentVersion: 1,
      publishedVersion: 1,
      isFeatured: false,
      isActive: true,
      displayOrder: 0,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    }));

    const allTemplates = [...dbRows, ...builtinRows].map((row) => {
      const supported = Array.isArray(row.supportedProfileTypes)
        ? row.supportedProfileTypes
        : ['personal'];
      const tplType =
        row.templateType ||
        (supported.includes('personal') && supported.includes('business')
          ? 'BOTH'
          : supported.includes('business')
            ? 'BUSINESS'
            : 'PERSONAL');
      const statusNorm =
        row.status || (row.isActive ? 'PUBLISHED' : 'INACTIVE');
      return {
        ...row,
        templateType: tplType,
        supportedProfileTypes: supported,
        status: statusNorm,
        usageCount:
          (usageMap.get(row.id) || 0) +
          (row.slug && row.slug !== row.id ? usageMap.get(row.slug) || 0 : 0),
      };
    });

    const stats = {
      total: allTemplates.length,
      active: allTemplates.filter((t) => t.status === 'PUBLISHED' && t.isActive).length,
      inactive: allTemplates.filter((t) => t.status === 'INACTIVE' || (t.status !== 'DRAFT' && !t.isActive)).length,
      draft: allTemplates.filter((t) => t.status === 'DRAFT').length,
      personal: allTemplates.filter(
        (t) =>
          t.templateType === 'PERSONAL' ||
          t.templateType === 'BOTH' ||
          t.supportedProfileTypes.includes('personal'),
      ).length,
      business: allTemplates.filter(
        (t) =>
          t.templateType === 'BUSINESS' ||
          t.templateType === 'BOTH' ||
          t.supportedProfileTypes.includes('business'),
      ).length,
    };

    let filtered = allTemplates;
    if (options?.q?.trim()) {
      const needle = options.q.trim().toLowerCase();
      filtered = filtered.filter(
        (t) =>
          t.name.toLowerCase().includes(needle) ||
          t.slug.toLowerCase().includes(needle) ||
          (t.description || '').toLowerCase().includes(needle) ||
          (t.category || '').toLowerCase().includes(needle),
      );
    }
    if (options?.category && options.category !== 'ALL') {
      filtered = filtered.filter(
        (t) => t.category.toLowerCase() === options.category!.toLowerCase(),
      );
    }
    if (options?.accountType && options.accountType !== 'ALL') {
      const target = options.accountType.toLowerCase();
      filtered = filtered.filter(
        (t) =>
          t.templateType === 'BOTH' ||
          t.templateType.toLowerCase() === target ||
          t.supportedProfileTypes.map((s) => s.toLowerCase()).includes(target),
      );
    }
    if (options?.status && options.status !== 'ALL') {
      const st = options.status.toUpperCase();
      filtered = filtered.filter((t) => t.status.toUpperCase() === st);
    }

    if (options?.sort === 'name_asc') {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    } else if (options?.sort === 'most_used') {
      filtered.sort((a, b) => (b.usageCount || 0) - (a.usageCount || 0));
    }

    const total = filtered.length;
    const items = filtered.slice(offset, offset + pageSize);

    return {
      items,
      total,
      page,
      pageSize,
      stats,
    };
  }

  async checkTemplateName(name: string, excludeId?: string) {
    const trimmed = (name || '').trim();
    const normalizedSlug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);

    if (!trimmed) {
      return { available: false, normalizedSlug, reason: 'Template name is required.' };
    }

    const builtinConflict = SEEDED_TEMPLATES.some(
      (t) => t.id !== excludeId && t.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (builtinConflict) {
      return { available: false, normalizedSlug, reason: 'A built-in template already uses this name.' };
    }

    const existing = await this.dbService.db
      .select({ id: schema.templates.id, name: schema.templates.name })
      .from(schema.templates)
      .where(
        and(
          isNull(schema.templates.deletedAt),
          ilike(schema.templates.name, trimmed),
          excludeId ? ne(schema.templates.id, excludeId) : undefined,
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      return { available: false, normalizedSlug, reason: 'Another template already uses this name.' };
    }

    return { available: true, normalizedSlug };
  }

  validateTemplateUpload(input: { fileName: string; content: string; target?: 'html' | 'css' }) {
    const lowerName = (input.fileName || '').toLowerCase();
    const isHtml = lowerName.endsWith('.html') || lowerName.endsWith('.htm');
    const isCss = lowerName.endsWith('.css');
    if (!isHtml && !isCss) {
      throw new BadRequestException('Only .html or .css files are allowed.');
    }

    const byteLength = Buffer.byteLength(input.content || '', 'utf8');
    const maxBytes = 2 * 1024 * 1024;
    if (byteLength > maxBytes) {
      throw new BadRequestException('Upload failed: file exceeds 2MB limit.');
    }

    const resolvedTarget: 'html' | 'css' = input.target || (isCss ? 'css' : 'html');
    const compiled = compileProfileTemplate({
      html: resolvedTarget === 'html' ? input.content : '<div></div>',
      css: resolvedTarget === 'css' ? input.content : '',
      strictRejectScripts: false,
    });

    return {
      target: resolvedTarget,
      sanitizedContent:
        resolvedTarget === 'html'
          ? compiled.compiledPackage.sanitizedHtml
          : compiled.compiledPackage.rawCss,
      warnings: compiled.warnings,
      errors: resolvedTarget === 'html' ? compiled.errors : [],
      errorLine: resolvedTarget === 'html' ? compiled.errorLine : null,
      bytes: byteLength,
    };
  }

  async getTemplatePreviewContext() {
    const [sampleRow] = await this.dbService.db
      .select({
        displayName: schema.profiles.displayName,
        headline: schema.profiles.headline,
        bio: schema.profiles.bio,
        avatarUrl: schema.profiles.avatarUrl,
        phone: schema.profiles.phone,
        whatsapp: schema.profiles.whatsapp,
        email: schema.profiles.email,
        website: schema.profiles.website,
        location: schema.profiles.location,
        socialLinks: schema.profiles.socialLinks,
        profileType: schema.profiles.profileType,
      })
      .from(schema.profiles)
      .where(activeProfiles())
      .orderBy(desc(schema.profiles.updatedAt))
      .limit(1);

    const personal = sampleRow
      ? {
        displayName: sampleRow.displayName || 'Preview Profile',
        headline: sampleRow.headline || 'Digital Identity',
        bio: sampleRow.bio || 'Interactive NFC digital profile preview rendered with live data.',
        avatarUrl: sampleRow.avatarUrl || '',
        phone: sampleRow.phone || '+91 90000 00000',
        whatsappUrl: sampleRow.whatsapp ? `https://wa.me/${sampleRow.whatsapp.replace(/[^0-9]/g, '')}` : 'https://wa.me/919000000000',
        telUrl: `tel:${sampleRow.phone || '+919000000000'}`,
        mailtoUrl: `mailto:${sampleRow.email || 'contact@example.com'}`,
        email: sampleRow.email || 'contact@example.com',
        website: sampleRow.website || 'https://example.com',
        location: sampleRow.location || 'India',
        socialLinks: Array.isArray(sampleRow.socialLinks) && sampleRow.socialLinks.length > 0
          ? sampleRow.socialLinks.map((s) => ({ label: s.platform, url: s.url }))
          : [
            { label: 'LinkedIn', url: 'https://linkedin.com' },
            { label: 'Website', url: 'https://example.com' },
          ],
        ventures: [],
        products: [],
      }
      : {
        displayName: 'Preview Member',
        headline: 'Creative Director',
        bio: 'Interactive NFC digital profile preview rendered from API.',
        avatarUrl: '',
        phone: '+91 90000 00000',
        whatsappUrl: 'https://wa.me/919000000000',
        telUrl: 'tel:+919000000000',
        mailtoUrl: 'mailto:preview@example.com',
        email: 'preview@example.com',
        website: 'https://example.com',
        location: 'Bengaluru, India',
        socialLinks: [
          { label: 'LinkedIn', url: 'https://linkedin.com' },
          { label: 'Instagram', url: 'https://instagram.com' },
        ],
        ventures: [],
        products: [],
      };

    return {
      personal,
      business: {
        ...personal,
        ventures: [
          {
            companyName: 'Studio Division',
            roleTitle: 'Primary Branch',
            description: 'Flagship studio & client operations.',
            address: personal.location,
          },
        ],
        products: [
          {
            title: 'Signature Consultation',
            price: '₹2,500',
            description: 'One-on-one brand & identity session.',
          },
        ],
      },
    };
  }

  async getTemplateById(id: string) {
    const [row] = await this.dbService.db
      .select()
      .from(schema.templates)
      .where(
        and(
          isNull(schema.templates.deletedAt),
          or(eq(schema.templates.id, id), eq(schema.templates.slug, id)),
        ),
      )
      .limit(1);

    if (!row) {
      const builtin = SEEDED_TEMPLATES.find((t) => t.id === id || t.slug === id);
      if (builtin) {
        return {
          ...builtin,
          status: 'PUBLISHED',
          isActive: true,
          templateSource: 'builtin',
          currentVersion: 1,
          publishedVersion: 1,
          htmlContent: null,
          cssContent: null,
          compiledPackage: null,
          versions: [],
          usageCount: 0,
        };
      }
      throw new NotFoundException(`Template ${id} not found.`);
    }

    const versions = await this.dbService.db
      .select()
      .from(schema.templateVersions)
      .where(eq(schema.templateVersions.templateId, row.id))
      .orderBy(desc(schema.templateVersions.versionNumber));

    const [usageRow] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.profiles)
      .where(
        and(
          activeProfiles(),
          or(
            eq(schema.profiles.templateId, row.id),
            eq(schema.profiles.templateId, row.slug),
          ),
        ),
      );

    return {
      ...row,
      versions,
      usageCount: Number(usageRow?.count || 0),
    };
  }

  previewTemplateCompilation(input: { html: string; css: string }) {
    return compileProfileTemplate({
      html: input.html,
      css: input.css,
      strictRejectScripts: false,
    });
  }

  async createTemplate(
    body: {
      name: string;
      description?: string;
      category: string;
      templateType: 'PERSONAL' | 'BUSINESS' | 'BOTH';
      thumbnailUrl?: string;
      tags?: string[];
      requiredPlanId?: string;
      htmlContent: string;
      cssContent?: string;
      publishImmediately?: boolean;
    },
    actor: ActorContext,
  ) {
    const nameCheck = await this.checkTemplateName(body.name);
    if (!nameCheck.available) {
      throw new ConflictException(nameCheck.reason || 'A template with this name already exists.');
    }

    const compiled = assertValidCompiledTemplate({
      html: body.htmlContent,
      css: body.cssContent || '',
      strictRejectScripts: true,
    });

    const baseSlug = body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'custom-template';
    const uniqueSuffix = crypto.randomUUID().slice(0, 6);
    const id = `tpl-${baseSlug}-${uniqueSuffix}`;
    const slug = `${baseSlug}-${uniqueSuffix}`;

    const supportedProfileTypes =
      body.templateType === 'BOTH'
        ? ['personal', 'business']
        : body.templateType === 'BUSINESS'
          ? ['business']
          : ['personal'];

    const publishNow = Boolean(body.publishImmediately);
    const status = publishNow ? 'PUBLISHED' : 'DRAFT';

    const result = await this.dbService.db.transaction(async (tx: any) => {
      const [created] = await tx
        .insert(schema.templates)
        .values({
          id,
          name: body.name.trim(),
          slug,
          description: (body.description || '').trim() || `${body.name.trim()} profile template`,
          category: body.category.trim().toLowerCase(),
          thumbnailUrl: (body.thumbnailUrl || '').trim() || '',
          supportedProfileTypes,
          requiredPlanId: body.requiredPlanId || 'nano',
          defaultThemeConfig: {},
          status,
          templateSource: 'custom_html',
          templateType: body.templateType,
          tags: body.tags || [],
          htmlContent: body.htmlContent,
          cssContent: body.cssContent || '',
          compiledPackage: compiled,
          currentVersion: 1,
          publishedVersion: publishNow ? 1 : null,
          createdBy: actor.userId,
          updatedBy: actor.userId,
          isActive: publishNow,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      await tx.insert(schema.templateVersions).values({
        id: `tplv-${crypto.randomUUID().slice(0, 10)}`,
        templateId: id,
        versionNumber: 1,
        status: publishNow ? 'PUBLISHED' : 'DRAFT',
        htmlContent: body.htmlContent,
        cssContent: body.cssContent || '',
        compiledPackage: compiled,
        changeNotes: publishNow ? 'Initial published version' : 'Initial draft version',
        createdBy: actor.userId,
        publishedAt: publishNow ? new Date() : null,
      });

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:template_create',
            resourceType: 'profile_template',
            resourceId: id,
            after: { name: created.name, status: created.status, templateType: created.templateType },
          },
          tx,
        );
      }

      return created;
    });
    if (publishNow) {
      await this.invalidatePublicTemplatesCache();
    }
    return result;
  }

  async updateTemplate(
    id: string,
    body: {
      isGlobal?: boolean;
      isActive?: boolean;
      name?: string;
      description?: string;
      category?: string;
      templateType?: 'PERSONAL' | 'BUSINESS' | 'BOTH';
      thumbnailUrl?: string;
      tags?: string[];
      htmlContent?: string;
      cssContent?: string;
      changeNotes?: string;
    },
    actor: ActorContext,
  ) {
    const result = await this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.templates)
        .where(and(eq(schema.templates.id, id), isNull(schema.templates.deletedAt)))
        .limit(1);

      if (!existing) {
        // Allow toggling availability on a built-in template by materializing its override row
        const builtin = SEEDED_TEMPLATES.find((t) => t.id === id || t.slug === id);
        if (!builtin) {
          throw new NotFoundException(`Template ${id} not found.`);
        }
        const nextActive =
          body.isActive !== undefined
            ? body.isActive
            : body.isGlobal !== undefined
              ? body.isGlobal
              : true;
        const [insertedBuiltin] = await tx
          .insert(schema.templates)
          .values({
            id: builtin.id,
            name: body.name ?? builtin.name,
            slug: builtin.slug,
            description: body.description ?? builtin.description,
            category: body.category ?? builtin.category,
            thumbnailUrl: body.thumbnailUrl ?? builtin.thumbnailUrl,
            supportedProfileTypes: builtin.supportedProfileTypes,
            requiredPlanId: builtin.premiumTier,
            defaultThemeConfig: builtin.defaultColors,
            status: nextActive ? 'PUBLISHED' : 'INACTIVE',
            templateSource: 'builtin',
            templateType: builtin.templateType,
            tags: builtin.features,
            isActive: nextActive,
            currentVersion: 1,
            publishedVersion: 1,
            updatedBy: actor.userId,
          })
          .returning();
        return insertedBuiltin;
      }

      const nextTemplateType = (body.templateType || existing.templateType || 'PERSONAL') as
        | 'PERSONAL'
        | 'BUSINESS'
        | 'BOTH';
      const supportedProfileTypes =
        nextTemplateType === 'BOTH'
          ? ['personal', 'business']
          : nextTemplateType === 'BUSINESS'
            ? ['business']
            : ['personal'];

      const htmlChanged =
        body.htmlContent !== undefined &&
        body.htmlContent !== (existing.htmlContent ?? '');
      const cssChanged =
        body.cssContent !== undefined &&
        body.cssContent !== (existing.cssContent ?? '');
      const hasCodeEdit = htmlChanged || cssChanged;
      let nextVersionNumber = existing.currentVersion || 1;
      let compiledForDraft = existing.compiledPackage;

      if (hasCodeEdit && existing.templateSource !== 'builtin') {
        const nextHtml =
          body.htmlContent !== undefined ? body.htmlContent : existing.htmlContent || '';
        const nextCss =
          body.cssContent !== undefined ? body.cssContent : existing.cssContent || '';
        compiledForDraft = assertValidCompiledTemplate({
          html: nextHtml,
          css: nextCss,
          strictRejectScripts: true,
        });
        nextVersionNumber = (existing.currentVersion || 1) + 1;

        await tx.insert(schema.templateVersions).values({
          id: `tplv-${crypto.randomUUID().slice(0, 10)}`,
          templateId: existing.id,
          versionNumber: nextVersionNumber,
          status: 'DRAFT',
          htmlContent: nextHtml,
          cssContent: nextCss,
          compiledPackage: compiledForDraft,
          changeNotes: body.changeNotes || `Draft v${nextVersionNumber}`,
          createdBy: actor.userId,
        });
      }

      // Preserve the published compiledPackage if already published & editing a new draft version
      const shouldKeepPublishedPackage =
        hasCodeEdit && existing.publishedVersion !== null && existing.compiledPackage !== null;

      let nextStatus = existing.status;
      let nextIsActive = existing.isActive;
      const requestedActive =
        body.isActive !== undefined
          ? body.isActive
          : body.isGlobal !== undefined
            ? body.isGlobal
            : undefined;
      if (requestedActive !== undefined) {
        if (requestedActive && !existing.publishedVersion && existing.templateSource !== 'builtin') {
          throw new BadRequestException(
            'Template must be published before it can be enabled.',
          );
        }
        nextIsActive = requestedActive;
        nextStatus = requestedActive ? 'PUBLISHED' : 'INACTIVE';
      }

      const [updated] = await tx
        .update(schema.templates)
        .set({
          name: body.name ?? existing.name,
          description: body.description ?? existing.description,
          category: body.category ?? existing.category,
          templateType: nextTemplateType,
          supportedProfileTypes,
          thumbnailUrl: body.thumbnailUrl !== undefined ? body.thumbnailUrl : existing.thumbnailUrl,
          tags: body.tags ?? existing.tags,
          htmlContent: hasCodeEdit && body.htmlContent !== undefined ? body.htmlContent : existing.htmlContent,
          cssContent: hasCodeEdit && body.cssContent !== undefined ? body.cssContent : existing.cssContent,
          compiledPackage: shouldKeepPublishedPackage ? existing.compiledPackage : compiledForDraft,
          currentVersion: nextVersionNumber,
          status: nextStatus,
          isActive: nextIsActive,
          updatedBy: actor.userId,
          updatedAt: new Date(),
        })
        .where(eq(schema.templates.id, id))
        .returning();

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:template_update',
            resourceType: 'profile_template',
            resourceId: id,
            before: { status: existing.status, isActive: existing.isActive, currentVersion: existing.currentVersion },
            after: { status: updated.status, isActive: updated.isActive, currentVersion: updated.currentVersion },
          },
          tx,
        );
      }

      return updated;
    });
    await this.invalidatePublicTemplatesCache();
    return result;
  }

  async publishTemplate(id: string, versionNumber: number | undefined, actor: ActorContext) {
    const result = await this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.templates)
        .where(and(eq(schema.templates.id, id), isNull(schema.templates.deletedAt)))
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Template ${id} not found.`);
      }
      if (!existing.name?.trim() || !existing.category?.trim()) {
        throw new BadRequestException('Template name and category are required before publishing.');
      }

      let targetVersion: any = null;
      if (versionNumber !== undefined) {
        const [v] = await tx
          .select()
          .from(schema.templateVersions)
          .where(
            and(
              eq(schema.templateVersions.templateId, id),
              eq(schema.templateVersions.versionNumber, versionNumber),
            ),
          )
          .limit(1);
        targetVersion = v || null;
      } else {
        const [v] = await tx
          .select()
          .from(schema.templateVersions)
          .where(eq(schema.templateVersions.templateId, id))
          .orderBy(desc(schema.templateVersions.versionNumber))
          .limit(1);
        targetVersion = v || null;
      }

      const htmlToValidate = targetVersion?.htmlContent ?? existing.htmlContent ?? '';
      const cssToValidate = targetVersion?.cssContent ?? existing.cssContent ?? '';
      const compiled = assertValidCompiledTemplate({
        html: htmlToValidate,
        css: cssToValidate,
        strictRejectScripts: true,
      });

      const verNum = targetVersion?.versionNumber ?? existing.currentVersion ?? 1;

      // Archive previously published versions
      await tx
        .update(schema.templateVersions)
        .set({ status: 'ARCHIVED' })
        .where(
          and(
            eq(schema.templateVersions.templateId, id),
            eq(schema.templateVersions.status, 'PUBLISHED'),
          ),
        );

      if (targetVersion) {
        await tx
          .update(schema.templateVersions)
          .set({
            status: 'PUBLISHED',
            compiledPackage: compiled,
            publishedAt: new Date(),
          })
          .where(eq(schema.templateVersions.id, targetVersion.id));
      }

      const [published] = await tx
        .update(schema.templates)
        .set({
          status: 'PUBLISHED',
          isActive: true,
          htmlContent: htmlToValidate,
          cssContent: cssToValidate,
          compiledPackage: compiled,
          publishedVersion: verNum,
          updatedBy: actor.userId,
          updatedAt: new Date(),
        })
        .where(eq(schema.templates.id, id))
        .returning();

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:template_publish',
            resourceType: 'profile_template',
            resourceId: id,
            after: { publishedVersion: verNum, status: 'PUBLISHED' },
          },
          tx,
        );
      }

      return published;
    });
    await this.invalidatePublicTemplatesCache();
    return result;
  }

  async rollbackTemplate(
    id: string,
    versionNumber: number,
    changeNotes: string | undefined,
    actor: ActorContext,
  ) {
    const rolledBack = await this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.templates)
        .where(and(eq(schema.templates.id, id), isNull(schema.templates.deletedAt)))
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Template ${id} not found.`);
      }

      const [targetVersion] = await tx
        .select()
        .from(schema.templateVersions)
        .where(
          and(
            eq(schema.templateVersions.templateId, id),
            eq(schema.templateVersions.versionNumber, versionNumber),
          ),
        )
        .limit(1);

      if (!targetVersion) {
        throw new NotFoundException(`Version v${versionNumber} not found for template ${id}.`);
      }

      const compiled = assertValidCompiledTemplate({
        html: targetVersion.htmlContent,
        css: targetVersion.cssContent || '',
        strictRejectScripts: true,
      });

      const nextVersionNumber = (existing.currentVersion || 1) + 1;
      const shouldPublish = existing.status === 'PUBLISHED' && existing.isActive;

      if (shouldPublish) {
        await tx
          .update(schema.templateVersions)
          .set({ status: 'ARCHIVED' })
          .where(
            and(
              eq(schema.templateVersions.templateId, id),
              eq(schema.templateVersions.status, 'PUBLISHED'),
            ),
          );
      }

      await tx.insert(schema.templateVersions).values({
        id: `tplv-${crypto.randomUUID().slice(0, 10)}`,
        templateId: id,
        versionNumber: nextVersionNumber,
        status: shouldPublish ? 'PUBLISHED' : 'DRAFT',
        htmlContent: targetVersion.htmlContent,
        cssContent: targetVersion.cssContent || '',
        compiledPackage: compiled,
        changeNotes: changeNotes?.trim() || `Rolled back to v${versionNumber}`,
        createdBy: actor.userId,
        publishedAt: shouldPublish ? new Date() : null,
      });

      const [updated] = await tx
        .update(schema.templates)
        .set({
          htmlContent: targetVersion.htmlContent,
          cssContent: targetVersion.cssContent || '',
          compiledPackage: shouldPublish ? compiled : existing.compiledPackage,
          currentVersion: nextVersionNumber,
          publishedVersion: shouldPublish ? nextVersionNumber : existing.publishedVersion,
          updatedBy: actor.userId,
          updatedAt: new Date(),
        })
        .where(eq(schema.templates.id, id))
        .returning();

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:template_rollback',
            resourceType: 'profile_template',
            resourceId: id,
            after: {
              rolledBackFrom: versionNumber,
              newVersion: nextVersionNumber,
              published: shouldPublish,
            },
          },
          tx,
        );
      }

      return updated;
    });
    await this.invalidatePublicTemplatesCache();
    return rolledBack;
  }

  async duplicateTemplate(id: string, actor: ActorContext) {
    return this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.templates)
        .where(eq(schema.templates.id, id))
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Template ${id} not found.`);
      }

      const suffix = crypto.randomUUID().slice(0, 6);
      const newId = `tpl-${existing.slug.slice(0, 40)}-copy-${suffix}`;
      const newSlug = `${existing.slug.slice(0, 40)}-copy-${suffix}`;
      const newName = `${existing.name} (Copy)`;

      const [duplicated] = await tx
        .insert(schema.templates)
        .values({
          id: newId,
          name: newName,
          slug: newSlug,
          description: existing.description,
          category: existing.category,
          thumbnailUrl: existing.thumbnailUrl,
          supportedProfileTypes: existing.supportedProfileTypes,
          requiredPlanId: existing.requiredPlanId,
          defaultThemeConfig: existing.defaultThemeConfig,
          status: 'DRAFT',
          templateSource: existing.templateSource,
          templateType: existing.templateType,
          tags: existing.tags,
          htmlContent: existing.htmlContent,
          cssContent: existing.cssContent,
          compiledPackage: existing.compiledPackage,
          currentVersion: 1,
          publishedVersion: null,
          createdBy: actor.userId,
          updatedBy: actor.userId,
          isActive: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      if (existing.htmlContent && existing.compiledPackage) {
        await tx.insert(schema.templateVersions).values({
          id: `tplv-${crypto.randomUUID().slice(0, 10)}`,
          templateId: newId,
          versionNumber: 1,
          status: 'DRAFT',
          htmlContent: existing.htmlContent,
          cssContent: existing.cssContent || '',
          compiledPackage: existing.compiledPackage,
          changeNotes: `Duplicated from ${existing.name}`,
          createdBy: actor.userId,
        });
      }

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:template_duplicate',
            resourceType: 'profile_template',
            resourceId: newId,
            after: { sourceTemplateId: id, name: newName },
          },
          tx,
        );
      }

      return duplicated;
    });
  }

  async deleteTemplate(id: string, actor: ActorContext) {
    const result = await this.dbService.db.transaction(async (tx: any) => {
      const [existing] = await tx
        .select()
        .from(schema.templates)
        .where(and(eq(schema.templates.id, id), isNull(schema.templates.deletedAt)))
        .limit(1);

      if (!existing) {
        throw new NotFoundException(`Template ${id} not found.`);
      }
      if (existing.templateSource === 'builtin') {
        throw new BadRequestException(
          'Built-in system templates cannot be deleted. You can disable them instead.',
        );
      }

      const [usageRow] = await tx
        .select({ count: sql<number>`count(*)` })
        .from(schema.profiles)
        .where(
          and(
            activeProfiles(),
            or(
              eq(schema.profiles.templateId, existing.id),
              eq(schema.profiles.templateId, existing.slug),
            ),
          ),
        );

      const usageCount = Number(usageRow?.count || 0);
      if (usageCount > 0) {
        throw new ConflictException(
          `Cannot delete template "${existing.name}": ${usageCount} active profile(s) currently use it. Disable it instead to keep existing profiles working.`,
        );
      }

      await tx
        .update(schema.templates)
        .set({
          deletedAt: new Date(),
          isActive: false,
          status: 'INACTIVE',
          updatedBy: actor.userId,
          updatedAt: new Date(),
        })
        .where(eq(schema.templates.id, id));

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:template_delete',
            resourceType: 'profile_template',
            resourceId: id,
            before: { name: existing.name, slug: existing.slug },
          },
          tx,
        );
      }

      return { deleted: true, id };
    });
    await this.invalidatePublicTemplatesCache();
    return result;
  }

  async getTickets(options?: {
    q?: string;
    status?: string;
    category?: string;
    priority?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, options?.page || 1);
    const pageSize = Math.min(100, Math.max(1, options?.pageSize || 20));
    const offset = (page - 1) * pageSize;

    const conditions: any[] = [];
    if (options?.status && options.status !== 'ALL') {
      conditions.push(eq(schema.supportTickets.status, options.status));
    }
    if (options?.category && options.category !== 'ALL') {
      conditions.push(eq(schema.supportTickets.category, options.category));
    }
    if (options?.priority && options.priority !== 'ALL') {
      conditions.push(eq(schema.supportTickets.priority, options.priority));
    }
    if (options?.q?.trim()) {
      const q = `%${options.q.trim()}%`;
      conditions.push(
        or(
          ilike(schema.supportTickets.subject, q),
          ilike(schema.supportTickets.ticketNumber, q),
          ilike(schema.users.email, q),
          ilike(schema.users.name, q),
        ),
      );
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const items = await this.dbService.db
      .select({
        id: schema.supportTickets.id,
        ticketNumber: schema.supportTickets.ticketNumber,
        userId: schema.supportTickets.userId,
        orderId: schema.supportTickets.orderId,
        cardId: schema.supportTickets.cardId,
        subject: schema.supportTickets.subject,
        category: schema.supportTickets.category,
        priority: schema.supportTickets.priority,
        status: schema.supportTickets.status,
        unreadForAdmin: schema.supportTickets.unreadForAdmin,
        lastMessageAt: schema.supportTickets.lastMessageAt,
        lastMessageByRole: schema.supportTickets.lastMessageByRole,
        createdAt: schema.supportTickets.createdAt,
        updatedAt: schema.supportTickets.updatedAt,
        userName: schema.users.name,
        userEmail: schema.users.email,
      })
      .from(schema.supportTickets)
      .leftJoin(schema.users, eq(schema.supportTickets.userId, schema.users.id))
      .where(whereClause)
      .orderBy(desc(schema.supportTickets.lastMessageAt))
      .limit(pageSize)
      .offset(offset);

    const [countRow] = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.supportTickets)
      .leftJoin(schema.users, eq(schema.supportTickets.userId, schema.users.id))
      .where(whereClause);

    const allStatusRows = await this.dbService.db
      .select({
        status: schema.supportTickets.status,
        unreadForAdmin: schema.supportTickets.unreadForAdmin,
      })
      .from(schema.supportTickets);

    const stats = {
      total: allStatusRows.length,
      open: allStatusRows.filter((r) => r.status === 'open').length,
      inProgress: allStatusRows.filter((r) => r.status === 'in_progress').length,
      awaitingCustomer: allStatusRows.filter((r) => r.status === 'awaiting_customer').length,
      awaitingSupport: allStatusRows.filter((r) => r.status === 'awaiting_support' || r.status === 'open').length,
      resolved: allStatusRows.filter((r) => r.status === 'resolved').length,
      unreadAdminCount: allStatusRows.filter((r) => r.unreadForAdmin).length,
    };

    return {
      items,
      total: Number(countRow?.count || 0),
      page,
      pageSize,
      stats,
    };
  }

  async getTicketById(ticketId: string) {
    const [ticket] = await this.dbService.db
      .select({
        id: schema.supportTickets.id,
        ticketNumber: schema.supportTickets.ticketNumber,
        userId: schema.supportTickets.userId,
        orderId: schema.supportTickets.orderId,
        cardId: schema.supportTickets.cardId,
        subject: schema.supportTickets.subject,
        category: schema.supportTickets.category,
        priority: schema.supportTickets.priority,
        status: schema.supportTickets.status,
        unreadForAdmin: schema.supportTickets.unreadForAdmin,
        lastMessageAt: schema.supportTickets.lastMessageAt,
        createdAt: schema.supportTickets.createdAt,
        updatedAt: schema.supportTickets.updatedAt,
        userName: schema.users.name,
        userEmail: schema.users.email,
        userPhone: schema.users.phoneNumber,
        accountType: schema.users.accountType,
      })
      .from(schema.supportTickets)
      .leftJoin(schema.users, eq(schema.supportTickets.userId, schema.users.id))
      .where(eq(schema.supportTickets.id, ticketId))
      .limit(1);

    if (!ticket) {
      throw new NotFoundException(`Support ticket ${ticketId} not found.`);
    }

    if (ticket.unreadForAdmin) {
      await this.dbService.db
        .update(schema.supportTickets)
        .set({ unreadForAdmin: false })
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
      .orderBy(schema.supportTicketMessages.createdAt);

    let relatedOrder = null;
    if (ticket.orderId) {
      const [ord] = await this.dbService.db
        .select({
          id: schema.orders.id,
          orderNumber: schema.orders.orderNumber,
          orderStatus: schema.orders.orderStatus,
          paymentStatus: schema.orders.paymentStatus,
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

    return { ticket: { ...ticket, unreadForAdmin: false }, messages, relatedOrder, relatedCard };
  }

  async searchTicketCustomers(query?: string) {
    const trimmed = query?.trim();
    const q = trimmed ? `%${trimmed}%` : null;

    return this.dbService.db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phoneNumber: schema.users.phoneNumber,
        accountType: schema.users.accountType,
        systemRole: schema.users.systemRole,
        status: schema.users.status,
      })
      .from(schema.users)
      .where(
        q
          ? or(
            ilike(schema.users.name, q),
            ilike(schema.users.email, q),
            ilike(schema.users.phoneNumber, q),
            ilike(schema.users.id, q),
          )
          : undefined,
      )
      .orderBy(desc(schema.users.createdAt))
      .limit(20);
  }

  async getTicketCustomerContext(userId: string) {
    const [customer] = await this.dbService.db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    if (!customer) {
      throw new NotFoundException('Selected customer account was not found.');
    }

    const [orders, cards] = await Promise.all([
      this.dbService.db
        .select({
          id: schema.orders.id,
          orderNumber: schema.orders.orderNumber,
          orderStatus: schema.orders.orderStatus,
        })
        .from(schema.orders)
        .where(eq(schema.orders.userId, userId))
        .orderBy(desc(schema.orders.createdAt))
        .limit(25),
      this.dbService.db
        .select({
          id: schema.purchasedCards.id,
          cardCode: schema.purchasedCards.cardCode,
          productName: schema.purchasedCards.productName,
          status: schema.purchasedCards.status,
        })
        .from(schema.purchasedCards)
        .where(eq(schema.purchasedCards.userId, userId))
        .orderBy(desc(schema.purchasedCards.createdAt))
        .limit(25),
    ]);

    return { orders, cards };
  }

  async createTicket(
    body: {
      userId: string;
      subject: string;
      category: string;
      priority?: string;
      message: string;
      orderId?: string;
      cardId?: string;
    },
    actor: ActorContext,
  ) {
    const targetUserId = body.userId?.trim();
    if (!targetUserId) {
      throw new BadRequestException('Customer selection is required.');
    }

    return this.dbService.db.transaction(async (tx: any) => {
      const [customer] = await tx
        .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email })
        .from(schema.users)
        .where(eq(schema.users.id, targetUserId))
        .limit(1);

      if (!customer) {
        throw new BadRequestException('Selected customer account was not found.');
      }

      if (body.orderId) {
        const [order] = await tx
          .select({ id: schema.orders.id, userId: schema.orders.userId })
          .from(schema.orders)
          .where(eq(schema.orders.id, body.orderId))
          .limit(1);
        if (!order || order.userId !== customer.id) {
          throw new BadRequestException('Selected order does not belong to the chosen customer.');
        }
      }

      if (body.cardId) {
        const [card] = await tx
          .select({ id: schema.purchasedCards.id, userId: schema.purchasedCards.userId })
          .from(schema.purchasedCards)
          .where(eq(schema.purchasedCards.id, body.cardId))
          .limit(1);
        if (!card || card.userId !== customer.id) {
          throw new BadRequestException('Selected NFC card does not belong to the chosen customer.');
        }
      }

      const now = new Date();
      const id = `tkt-${crypto.randomUUID().slice(0, 8)}`;
      const ticketNumber = `TKT-${Date.now().toString().slice(-6)}`;

      const [ticket] = await tx
        .insert(schema.supportTickets)
        .values({
          id,
          ticketNumber,
          userId: customer.id,
          subject: body.subject.trim(),
          category: body.category || 'general',
          priority: body.priority || 'medium',
          status: 'open',
          orderId: body.orderId || null,
          cardId: body.cardId || null,
          lastMessageAt: now,
          lastMessageByRole: 'admin',
          unreadForCustomer: true,
          unreadForAdmin: false,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx.insert(schema.supportTicketMessages).values({
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        ticketId: id,
        senderId: actor.userId,
        senderRole: actor.role || 'admin',
        message: body.message.trim(),
        createdAt: now,
      });

      await tx.insert(schema.userNotifications).values({
        id: crypto.randomUUID(),
        userId: customer.id,
        type: 'support_ticket_created',
        title: `Support ticket ${ticketNumber} opened`,
        message: body.subject.trim().slice(0, 140),
        resourceType: 'support_ticket',
        resourceId: id,
        isRead: false,
        createdAt: now,
      });

      return ticket;
    });
  }

  async replyToTicket(ticketId: string, message: string, actor: ActorContext) {
    return this.dbService.db.transaction(async (tx: any) => {
      const [ticket] = await tx
        .select()
        .from(schema.supportTickets)
        .where(eq(schema.supportTickets.id, ticketId))
        .limit(1);

      if (!ticket) {
        throw new NotFoundException(`Support ticket ${ticketId} not found.`);
      }

      const now = new Date();
      const [msg] = await tx
        .insert(schema.supportTicketMessages)
        .values({
          id: `msg-${crypto.randomUUID().slice(0, 8)}`,
          ticketId,
          senderId: actor.userId,
          senderRole: actor.role || 'support_admin',
          message: message.trim(),
          createdAt: now,
        })
        .returning();

      const nextStatus =
        ticket.status === 'open' || ticket.status === 'awaiting_support'
          ? 'awaiting_customer'
          : ticket.status;

      await tx
        .update(schema.supportTickets)
        .set({
          status: nextStatus,
          lastMessageAt: now,
          lastMessageByRole: 'admin',
          unreadForCustomer: true,
          unreadForAdmin: false,
          updatedAt: now,
        })
        .where(eq(schema.supportTickets.id, ticketId));

      return { msg, ticket };
    }).then(async ({ msg, ticket }) => {
      if (this.notificationsService && ticket?.userId) {
        await this.notificationsService.emitToUser({
          userId: ticket.userId,
          type: 'TICKET_ADMIN_REPLY',
          category: 'support',
          title: `Support replied to ${ticket.ticketNumber}`,
          message: message.trim().slice(0, 140),
          resourceType: 'support_ticket',
          resourceId: ticketId,
          actionUrl: `/support/${ticketId}`,
          dedupeKey: `ticket_admin_reply:${msg.id}`,
        });
      }
      return msg;
    });
  }

  async updateTicketStatus(
    ticketId: string,
    status: 'open' | 'in_progress' | 'awaiting_customer' | 'awaiting_support' | 'resolved' | 'closed',
    actor: ActorContext,
  ) {
    return this.dbService.db.transaction(async (tx: any) => {
      const [ticket] = await tx
        .select()
        .from(schema.supportTickets)
        .where(eq(schema.supportTickets.id, ticketId))
        .limit(1);

      if (!ticket) {
        throw new NotFoundException(`Support ticket ${ticketId} not found.`);
      }

      const [updated] = await tx
        .update(schema.supportTickets)
        .set({ status, updatedAt: new Date() })
        .where(eq(schema.supportTickets.id, ticketId))
        .returning();

      if (this.activityLogService) {
        await this.activityLogService.record(
          {
            actorId: actor.userId,
            actorRole: actor.role,
            action: 'admin:ticket_status_update',
            resourceType: 'support_ticket',
            resourceId: ticketId,
            before: { status: ticket.status },
            after: { status },
          },
          tx,
        );
      }

      return updated;
    }).then(async (updated) => {
      if (this.notificationsService && updated?.userId) {
        const titleMap: Record<string, string> = {
          awaiting_customer: `Action needed on ${updated.ticketNumber}`,
          resolved: `Ticket ${updated.ticketNumber} resolved`,
          closed: `Ticket ${updated.ticketNumber} closed`,
        };
        await this.notificationsService.emitToUser({
          userId: updated.userId,
          type: `TICKET_${status.toUpperCase()}`,
          category: 'support',
          title: titleMap[status] || `Ticket ${updated.ticketNumber} updated`,
          message:
            status === 'awaiting_customer'
              ? `Support requested additional information on "${updated.subject}".`
              : `Your support ticket "${updated.subject}" status is now ${status.replace(/_/g, ' ')}.`,
          resourceType: 'support_ticket',
          resourceId: ticketId,
          actionUrl: `/support/${ticketId}`,
          dedupeKey: `ticket_status:${ticketId}:${status}`,
        });
      }
      return updated;
    });
  }
}
