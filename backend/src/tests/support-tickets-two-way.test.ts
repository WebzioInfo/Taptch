import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import * as schema from '../database/schema';
import { SupportService } from '../modules/support/support.service';
import { NotificationsService } from '../modules/notifications/notifications.service';
import { AdminService } from '../modules/admin/admin.service';
import { ActivityLogService } from '../modules/admin/activity-log.service';
import type { ActorContext } from '../common/types';

describe('Two-Way Support Ticket & Customer Communication System', () => {
  let db: any;
  let supportService: SupportService;
  let adminService: AdminService;

  const cust1: ActorContext = { userId: 'usr_sup_1', orgId: null, role: 'user', isAdmin: false };
  const cust2: ActorContext = { userId: 'usr_sup_2', orgId: null, role: 'user', isAdmin: false };
  const adminActor: ActorContext = { userId: 'adm_sup_1', orgId: null, role: 'support_admin', isAdmin: true };

  beforeAll(async () => {
    const pglite = new PGlite();
    db = drizzle(pglite, { schema });

    const migrationsDir = path.resolve(__dirname, '../database/migrations');
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      await pglite.exec(migrationSql);
    }

    const dbService = { db } as any;
    const redisStub = { get: async () => null, set: async () => undefined, del: async () => undefined } as any;
    const notifications = new NotificationsService(
      dbService,
      { sendToUserSubscriptions: async () => undefined } as any,
      { sendToUser: () => undefined } as any,
    );
    supportService = new SupportService(dbService, notifications);
    adminService = new AdminService(dbService, redisStub, new ActivityLogService(dbService),
      undefined, undefined, notifications);

    await db.insert(schema.users).values([
      { id: 'usr_sup_1', name: 'Asha Rao', email: 'asha@taptch.test', systemRole: 'user', status: 'active' },
      { id: 'usr_sup_2', name: 'Other User', email: 'other@taptch.test', systemRole: 'user', status: 'active' },
      { id: 'adm_sup_1', name: 'Support Agent', email: 'support@taptch.test', systemRole: 'support_admin', status: 'active' },
    ]);
  });

  it('allows any customer without an NFC card or order to create a ticket and complete full two-way conversation', async () => {
    // 1. Customer creates general ticket without any card or order
    const created = await supportService.createUserTicket(cust1, {
      subject: 'Need help setting up my profile',
      category: 'profile',
      priority: 'medium',
      message: 'How do I add a custom venture?',
    });
    const ticketId = created.ticket.id;
    expect(created.ticket.status).toBe('open');
    expect(created.ticket.unreadForAdmin).toBe(true);

    // Admin received notification
    const adminNotifs = await db
      .select()
      .from(schema.userNotifications)
      .where(eq(schema.userNotifications.userId, 'adm_sup_1'));
    expect(adminNotifs).toContainEqual(expect.objectContaining({ type: 'ADMIN_NEW_TICKET', resourceId: ticketId }));

    // 2. Customer 2 cannot read or reply to Customer 1's ticket
    await expect(supportService.getUserTicketById(cust2, ticketId)).rejects.toThrow(ForbiddenException);
    await expect(supportService.replyToUserTicket(cust2, ticketId, 'Intruder')).rejects.toThrow(ForbiddenException);

    // 3. Unauthorized customer cannot call admin support stats
    await expect(supportService.getDashboardStats(cust1)).rejects.toThrow(ForbiddenException);

    // 4. Admin opens ticket & replies
    const adminList = await adminService.getTickets({ status: 'open' });
    expect(adminList.items.some((t) => t.id === ticketId)).toBe(true);

    const adminDetail = await adminService.getTicketById(ticketId);
    expect(adminDetail.messages).toHaveLength(1);
    expect(adminDetail.ticket.unreadForAdmin).toBe(false);

    await adminService.replyToTicket(ticketId, 'Go to Builder -> Business Ventures and click Add.', adminActor);

    // Customer notification created & status updated to awaiting_customer
    const custNotifs = await db
      .select()
      .from(schema.userNotifications)
      .where(eq(schema.userNotifications.userId, 'usr_sup_1'));
    expect(custNotifs).toContainEqual(expect.objectContaining({ type: 'TICKET_ADMIN_REPLY', resourceId: ticketId }));

    const custList = await supportService.getUserTickets(cust1);
    expect(custList.stats.awaitingCustomer).toBe(1);
    expect(custList.items[0].unreadForCustomer).toBe(true);

    // 5. Customer opens ticket (clears unread) & sends follow-up reply
    const custDetail = await supportService.getUserTicketById(cust1, ticketId);
    expect(custDetail.messages).toHaveLength(2);
    expect(custDetail.ticket.unreadForCustomer).toBe(false);

    const custReply = await supportService.replyToUserTicket(cust1, ticketId, 'Thanks! Can I add 2 ventures?');
    expect(custReply.ticket.status).toBe('awaiting_support');
    expect(custReply.ticket.unreadForAdmin).toBe(true);

    // 6. Admin resolves -> Customer reopens -> Admin closes -> Reply rejected
    await adminService.updateTicketStatus(ticketId, 'resolved', adminActor);
    const reopened = await supportService.reopenUserTicket(cust1, ticketId, 'One more question');
    expect(reopened.ticket.status).toBe('awaiting_support');

    await adminService.updateTicketStatus(ticketId, 'closed', adminActor);
    await expect(supportService.replyToUserTicket(cust1, ticketId, 'After close')).rejects.toThrow(BadRequestException);
  });

  it('requires valid customer selection on admin ticket creation, searches customers, and preserves ownership', async () => {
    // 1. Search customers by name, email, and userId
    const byName = await adminService.searchTicketCustomers('Asha');
    expect(byName.some((u) => u.id === 'usr_sup_1')).toBe(true);

    const byEmail = await adminService.searchTicketCustomers('other@taptch.test');
    expect(byEmail.some((u) => u.id === 'usr_sup_2')).toBe(true);

    const byId = await adminService.searchTicketCustomers('usr_sup_2');
    expect(byId.some((u) => u.id === 'usr_sup_2')).toBe(true);

    // 2. Reject missing or nonexistent customer
    await expect(
      adminService.createTicket(
        {
          userId: '',
          subject: 'Missing customer',
          category: 'general',
          message: 'Should fail',
        },
        adminActor,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      adminService.createTicket(
        {
          userId: 'usr_does_not_exist',
          subject: 'Invalid customer',
          category: 'general',
          message: 'Should fail',
        },
        adminActor,
      ),
    ).rejects.toThrow(BadRequestException);

    // 3. Create ticket for cust2 without priority -> defaults to medium, owned by cust2 (NOT adminActor)
    const adminCreated = await adminService.createTicket(
      {
        userId: 'usr_sup_2',
        subject: 'Proactive onboarding check-in',
        category: 'account',
        message: 'Hi, we noticed your card is ready to activate.',
      },
      adminActor,
    );

    expect(adminCreated.userId).toBe('usr_sup_2');
    expect(adminCreated.priority).toBe('medium');

    // Cust2 sees the ticket and can reply; cust1 is blocked
    const cust2List = await supportService.getUserTickets(cust2);
    expect(cust2List.items.some((t) => t.id === adminCreated.id)).toBe(true);

    await expect(supportService.getUserTicketById(cust1, adminCreated.id)).rejects.toThrow(ForbiddenException);

    const cust2Reply = await supportService.replyToUserTicket(cust2, adminCreated.id, 'Thanks, activated now!');
    expect(cust2Reply.ticket.status).toBe('awaiting_support');
    expect(cust2Reply.ticket.unreadForAdmin).toBe(true);
  });
});
