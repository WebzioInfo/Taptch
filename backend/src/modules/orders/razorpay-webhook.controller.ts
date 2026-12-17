import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Logger,
  Optional,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import * as crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { Public } from '../../common/decorators/public.decorator';
import { DatabaseService } from '../../database/database.service';
import * as schema from '../../database/schema';
import {
  assertValidInrPaise,
  getRazorpayConfig,
  verifyRazorpayWebhookSignature,
} from './razorpay.client';
import { OrdersService } from './orders.service';
import { NotificationsService } from '../notifications/notifications.service';

@ApiTags('Payments')
@Controller('api/payments/razorpay')
export class RazorpayWebhookController {
  private readonly logger = new Logger(RazorpayWebhookController.name);
  private readonly processedEventIds = new Set<string>();

  constructor(
    private readonly dbService: DatabaseService,
    @Optional() private readonly ordersService?: OrdersService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) { }

  @Public()
  @Post('webhook')
  @HttpCode(200)
  @ApiOperation({ summary: 'Handle Razorpay Test Mode webhooks with HMAC-SHA256 verification' })
  async handleWebhook(
    @Req() req: any,
    @Headers('x-razorpay-signature') signature?: string,
    @Headers('x-razorpay-event-id') eventId?: string,
  ) {
    const { webhookSecret } = getRazorpayConfig();
    if (!webhookSecret) {
      throw new UnauthorizedException('Razorpay webhook secret is not configured.');
    }

    const rawBody: Buffer | string = req.rawBody || JSON.stringify(req.body || {});
    if (!signature || !verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
      if (this.notificationsService) {
        await this.notificationsService.emitToAdminsByPermission('finance.view', {
          type: 'ADMIN_PAYMENT_MISMATCH',
          category: 'payments',
          title: 'Payment Webhook Signature Mismatch',
          message: 'A Razorpay webhook failed signature verification and was rejected.',
          resourceType: 'payment',
          actionUrl: '/admin/orders',
          isCritical: true,
        });
      }
      throw new UnauthorizedException('Invalid Razorpay webhook signature.');
    }

    const payload = req.body || {};
    const event: string = payload.event || '';
    const paymentEntity = payload.payload?.payment?.entity;
    const orderEntity = payload.payload?.order?.entity;
    const refundEntity = payload.payload?.refund?.entity;

    const dedupeKey =
      eventId ||
      `${event}:${paymentEntity?.id || orderEntity?.id || refundEntity?.id || ''}`;

    if (dedupeKey && this.processedEventIds.has(dedupeKey)) {
      return { received: true, duplicate: true };
    }

    const gatewayOrderId: string | undefined =
      paymentEntity?.order_id || orderEntity?.id || undefined;
    const gatewayPaymentId: string | undefined =
      paymentEntity?.id || refundEntity?.payment_id || undefined;

    if (!gatewayOrderId && !gatewayPaymentId) {
      throw new BadRequestException('Webhook payload missing order_id and payment_id.');
    }

    const result = await this.dbService.db.transaction(async (tx: any) => {
      const [paymentRow] = gatewayOrderId
        ? await tx
          .select()
          .from(schema.payments)
          .where(eq(schema.payments.gatewayOrderId, gatewayOrderId))
          .limit(1)
        : await tx
          .select()
          .from(schema.payments)
          .where(eq(schema.payments.gatewayPaymentId, gatewayPaymentId!))
          .limit(1);

      if (!paymentRow) {
        this.logger.warn(`Webhook ${event} ignored: no matching payment record.`);
        return { received: true, matched: false };
      }

      const [orderRow] = await tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, paymentRow.orderId))
        .for('update')
        .limit(1);

      if (dedupeKey && orderRow) {
        const existingHistory = await tx
          .select({ id: schema.orderStatusHistory.id })
          .from(schema.orderStatusHistory)
          .where(eq(schema.orderStatusHistory.orderId, orderRow.id))
          .limit(50);
        // Check if this exact webhook event was already recorded
        if (existingHistory.some((h: any) => h.id === `wh_${dedupeKey.slice(0, 56)}`)) {
          return { received: true, duplicate: true };
        }
      }

      if (!orderRow) {
        return { received: true, matched: false };
      }

      if (event === 'payment.captured' || event === 'order.paid') {
        // Idempotent: do not double-process if already PAID
        if (orderRow.paymentStatus === 'PAID') {
          return { received: true, duplicate: true, orderId: orderRow.id };
        }

        if (paymentEntity) {
          const expectedPaise = assertValidInrPaise(orderRow.totalAmount);
          if (paymentEntity.amount != null && Number(paymentEntity.amount) !== expectedPaise) {
            throw new BadRequestException(
              `Webhook payment amount (${paymentEntity.amount} paise) does not match order total (${expectedPaise} paise).`,
            );
          }
          const expectedCurrency = (orderRow.currency || 'INR').toUpperCase();
          if (
            paymentEntity.currency &&
            String(paymentEntity.currency).toUpperCase() !== expectedCurrency
          ) {
            throw new BadRequestException(
              `Webhook payment currency (${paymentEntity.currency}) does not match order currency (${expectedCurrency}).`,
            );
          }
        }

        const nextOrderStatus =
          orderRow.orderStatus === 'ORDER_PLACED' || orderRow.orderStatus === 'PAYMENT_PENDING'
            ? 'ORDER_CONFIRMED'
            : orderRow.orderStatus;

        const [updatedOrder] = await tx
          .update(schema.orders)
          .set({
            paymentStatus: 'PAID',
            orderStatus: nextOrderStatus,
            paymentReference: gatewayPaymentId || orderRow.paymentReference,
            updatedAt: new Date(),
          })
          .where(eq(schema.orders.id, orderRow.id))
      .returning();

    await tx
      .update(schema.payments)
      .set({
        status: 'PAID',
        gatewayPaymentId: gatewayPaymentId || paymentRow.gatewayPaymentId,
        updatedAt: new Date(),
      })
      .where(eq(schema.payments.id, paymentRow.id));

    await tx.insert(schema.orderStatusHistory).values({
      id: crypto.randomUUID(),
      orderId: orderRow.id,
      status: nextOrderStatus,
      title: `Payment Captured (${event})`,
      description: `Razorpay webhook confirmed payment ${gatewayPaymentId || ''}.`,
      updatedBy: 'webhook:razorpay',
    });

    if (this.ordersService && updatedOrder) {
      await this.ordersService.redeemCouponForOrder(tx, updatedOrder);
      await this.ordersService.allocateCardsForOrder(tx, updatedOrder);
    }

    return { received: true, orderId: orderRow.id, status: 'PAID' };
  }

  if(event === 'payment.failed') {
  if (orderRow.paymentStatus === 'PAID') {
    return { received: true, ignored: 'already_paid', orderId: orderRow.id };
  }
  await tx
    .update(schema.orders)
    .set({ paymentStatus: 'FAILED', updatedAt: new Date() })
    .where(eq(schema.orders.id, orderRow.id));

  await tx
    .update(schema.payments)
    .set({
      status: 'FAILED',
      gatewayPaymentId: gatewayPaymentId || paymentRow.gatewayPaymentId,
      errorMessage: paymentEntity?.error_description || 'Payment failed',
      updatedAt: new Date(),
    })
    .where(eq(schema.payments.id, paymentRow.id));

  return { received: true, orderId: orderRow.id, status: 'FAILED' };
}

if (event === 'refund.created' || event === 'refund.processed' || event === 'refund.failed') {
  const refundAmountInr = refundEntity?.amount ? Number(refundEntity.amount) / 100 : orderRow.totalAmount;
  const isFullRefund = refundAmountInr >= Number(orderRow.totalAmount || 0);
  const now = new Date();
  const nextRefundStatus =
    event === 'refund.processed'
      ? 'PROCESSED'
      : event === 'refund.failed'
        ? 'FAILED'
        : 'PROCESSING';

  await tx
    .update(schema.orders)
    .set({
      refundStatus: nextRefundStatus,
      refundAmount: refundAmountInr,
      razorpayRefundId: refundEntity?.id || orderRow.razorpayRefundId,
      refundProcessedAt: event === 'refund.processed' ? now : orderRow.refundProcessedAt,
      refundFailureReason:
        event === 'refund.failed'
          ? (refundEntity?.error_description || 'Razorpay refund failed.')
          : null,
      paymentStatus:
        event === 'refund.processed' && isFullRefund ? 'REFUNDED' : orderRow.paymentStatus,
      updatedAt: now,
    })
    .where(eq(schema.orders.id, orderRow.id));

  await tx
    .update(schema.orderRefunds)
    .set({
      gatewayRefundId: refundEntity?.id || undefined,
      status: nextRefundStatus,
      speedProcessed: refundEntity?.speed_processed || undefined,
      failureReason:
        event === 'refund.failed'
          ? (refundEntity?.error_description || 'Razorpay refund failed.')
          : null,
      gatewayResponse: refundEntity || undefined,
      processedAt: event === 'refund.processed' ? now : undefined,
      updatedAt: now,
    })
    .where(eq(schema.orderRefunds.orderId, orderRow.id));

  if (event === 'refund.processed' && isFullRefund) {
    await tx
      .update(schema.payments)
      .set({ status: 'REFUNDED', updatedAt: now })
      .where(eq(schema.payments.id, paymentRow.id));
  }

  await tx.insert(schema.orderStatusHistory).values({
    id: crypto.randomUUID(),
    orderId: orderRow.id,
    status: orderRow.orderStatus,
    title: `Refund ${event.replace('refund.', '').toUpperCase()}`,
    description: `Razorpay ${event} for ₹${refundAmountInr} (Refund ID: ${refundEntity?.id || 'N/A'}).`,
    updatedBy: 'webhook:razorpay',
  });

  return { received: true, orderId: orderRow.id, event };
}

return { received: true, event };
    });

if (dedupeKey) {
  this.processedEventIds.add(dedupeKey);
}

if (this.notificationsService && result && 'orderId' in result && result.orderId) {
  const orderId = String(result.orderId);
  const [ord] = await this.dbService.db
    .select({ id: schema.orders.id, userId: schema.orders.userId, orderNumber: schema.orders.orderNumber })
    .from(schema.orders)
    .where(eq(schema.orders.id, orderId))
    .limit(1);

  if (ord) {
    const label = ord.orderNumber || ord.id;
    if ('status' in result && result.status === 'PAID') {
      await this.notificationsService.emitToUser({
        userId: ord.userId,
        type: 'PAYMENT_SUCCESS',
        category: 'payments',
        title: 'Payment Confirmed',
        message: `Payment for order ${label} has been confirmed.`,
        resourceType: 'order',
        resourceId: ord.id,
        actionUrl: `/orders/${ord.id}/track`,
        dedupeKey: `payment_success:${ord.id}`,
        isCritical: true,
      });
      await this.notificationsService.emitToAdminsByPermission('finance.view', {
        type: 'ADMIN_PAYMENT_SUCCESS',
        category: 'payments',
        title: 'Payment Received',
        message: `Payment confirmed for order ${label}.`,
        resourceType: 'order',
        resourceId: ord.id,
        actionUrl: '/admin/orders',
        dedupeKey: `admin_payment_success:${ord.id}`,
      });
    } else if ('status' in result && result.status === 'FAILED') {
      await this.notificationsService.emitToUser({
        userId: ord.userId,
        type: 'PAYMENT_FAILED',
        category: 'payments',
        title: 'Payment Failed',
        message: `Payment for order ${label} failed. You can retry from your order page.`,
        resourceType: 'order',
        resourceId: ord.id,
        actionUrl: `/orders/${ord.id}/track`,
        dedupeKey: `payment_failed:${ord.id}:${dedupeKey}`,
        isCritical: true,
      });
      await this.notificationsService.emitToAdminsByPermission('finance.view', {
        type: 'ADMIN_PAYMENT_FAILED',
        category: 'payments',
        title: 'Payment Failed',
        message: `Payment failed for order ${label} and may need attention.`,
        resourceType: 'order',
        resourceId: ord.id,
        actionUrl: '/admin/orders',
        dedupeKey: `admin_payment_failed:${ord.id}:${dedupeKey}`,
        isCritical: true,
      });
    } else if ('event' in result && result.event === 'refund.processed') {
      await this.notificationsService.emitToUser({
        userId: ord.userId,
        type: 'REFUND_COMPLETED',
        category: 'payments',
        title: 'Refund Completed',
        message: `Your refund for order ${label} has been processed.`,
        resourceType: 'order',
        resourceId: ord.id,
        actionUrl: `/orders/${ord.id}/track`,
        dedupeKey: `refund_completed:${ord.id}`,
        isCritical: true,
      });
    } else if ('event' in result && result.event === 'refund.failed') {
      await this.notificationsService.emitToUser({
        userId: ord.userId,
        type: 'REFUND_FAILED',
        category: 'payments',
        title: 'Refund Issue',
        message: `Refund for order ${label} could not be completed.`,
        resourceType: 'order',
        resourceId: ord.id,
        actionUrl: `/orders/${ord.id}/track`,
        dedupeKey: `refund_failed:${ord.id}`,
        isCritical: true,
      });
      await this.notificationsService.emitToAdminsByPermission('finance.view', {
        type: 'ADMIN_REFUND_FAILED',
        category: 'payments',
        title: 'Refund Failed',
        message: `Razorpay refund failed for order ${label}.`,
        resourceType: 'order',
        resourceId: ord.id,
        actionUrl: '/admin/orders',
        dedupeKey: `admin_refund_failed:${ord.id}`,
        isCritical: true,
      });
    }
  }
}

return result;
  }
}
