import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { NotificationsService } from '../modules/notifications/notifications.service';
import { NotificationStreamService } from '../modules/notifications/notification-stream.service';

describe('NotificationsService & Real-Time Stream', () => {
  const customerActor = {
    userId: 'cust_1',
    orgId: null,
    role: 'user',
    isAdmin: false,
  };

  let mockDb: any;
  let mockWebPush: any;
  let streamService: NotificationStreamService;
  let service: NotificationsService;

  beforeEach(() => {
    mockDb = {
      select: vi.fn(),
      insert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    };

    mockWebPush = {
      isConfigured: vi.fn().mockReturnValue(true),
      getPublicConfig: vi.fn().mockReturnValue({ configured: true, publicKey: 'test_pub' }),
      sendToUserSubscriptions: vi.fn().mockResolvedValue({ sent: 1, removed: 0, failed: 0 }),
    };

    streamService = new NotificationStreamService();
    service = new NotificationsService(
      { db: mockDb } as any,
      mockWebPush,
      streamService,
    );
  });

  it('persists notification, sends real-time SSE event, and dispatches Web Push', async () => {
    const defaultPrefs = {
      userId: 'cust_1',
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
    };

    // select 1: preferences; select 2: unreadCount
    let selectCall = 0;
    mockDb.select.mockImplementation(() => {
      selectCall += 1;
      if (selectCall === 1) {
        return {
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([defaultPrefs]),
            }),
          }),
        };
      }
      return {
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([{ count: 1 }]),
        }),
      };
    });

    const createdRow = {
      id: 'notif_1',
      userId: 'cust_1',
      recipientRole: 'user',
      type: 'ORDER_PLACED',
      category: 'orders',
      title: 'Order Placed',
      message: 'Your order TAP-2026-0001 has been placed.',
      actionUrl: '/orders/ord_1/track',
      isRead: false,
      createdAt: new Date(),
    };

    mockDb.insert.mockReturnValue({
      values: vi.fn().mockReturnValue({
        onConflictDoNothing: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([createdRow]),
        }),
      }),
    });

    const sseWrites: string[] = [];
    const unregister = streamService.registerClient('cust_1', {
      write: (chunk: string) => sseWrites.push(chunk),
    } as any);

    const result = await service.emitToUser({
      userId: 'cust_1',
      type: 'ORDER_PLACED',
      category: 'orders',
      title: 'Order Placed',
      message: 'Your order TAP-2026-0001 has been placed.',
      actionUrl: '/orders/ord_1/track',
      dedupeKey: 'order_placed:ord_1',
    });

    unregister();

    expect(result?.id).toBe('notif_1');
    expect(sseWrites.some((w) => w.includes('event: notification') && w.includes('Order Placed'))).toBe(true);
    expect(sseWrites.some((w) => w.includes('event: unread_count'))).toBe(true);
    expect(mockWebPush.sendToUserSubscriptions).toHaveBeenCalledWith(
      'cust_1',
      expect.objectContaining({
        title: 'Order Placed',
        url: '/orders/ord_1/track',
      }),
    );
  });

  it('prevents duplicate notifications when dedupe_key conflicts', async () => {
    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([
            {
              userId: 'cust_1',
              pushEnabled: true,
              inAppPayments: true,
              pushPayments: true,
            },
          ]),
        }),
      }),
    });

    mockDb.insert.mockReturnValue({
      values: vi.fn().mockReturnValue({
        onConflictDoNothing: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([]),
        }),
      }),
    });

    const result = await service.emitToUser({
      userId: 'cust_1',
      type: 'PAYMENT_SUCCESS',
      category: 'payments',
      title: 'Payment Confirmed',
      message: 'Confirmed',
      dedupeKey: 'payment_success:ord_1',
      isCritical: true,
    });

    expect(result).toBeNull();
    expect(mockWebPush.sendToUserSubscriptions).not.toHaveBeenCalled();
  });

  it('emitToAdminsByPermission targets only roles with the required permission', async () => {
    const emitSpy = vi.spyOn(service, 'emitToUser').mockResolvedValue(null);

    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([
          { id: 'adm_super', systemRole: 'super_admin', status: 'active' },
          { id: 'adm_main', systemRole: 'admin', status: 'active' },
          { id: 'adm_support', systemRole: 'support_admin', status: 'active' },
          { id: 'adm_staff', systemRole: 'staff', status: 'active' },
        ]),
      }),
    });

    await service.emitToAdminsByPermission('finance.view', {
      type: 'ADMIN_PAYMENT_FAILED',
      category: 'payments',
      title: 'Payment Failed',
      message: 'Attention required',
      actionUrl: '/admin/orders',
      dedupeKey: 'admin_payment_failed:ord_1',
    });

    const notifiedIds = emitSpy.mock.calls.map((c) => c[0].userId);
    expect(notifiedIds).toEqual(['adm_super', 'adm_main']);
    expect(notifiedIds).not.toContain('adm_support');
    expect(notifiedIds).not.toContain('adm_staff');
  });

  it('enforces user ownership on markRead and deleteNotification', async () => {
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([]),
        }),
      }),
    });
    mockDb.delete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([]),
      }),
    });

    await expect(service.markRead(customerActor, 'other_user_notif')).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.deleteNotification(customerActor, 'other_user_notif')).rejects.toThrow(
      NotFoundException,
    );
  });
});
