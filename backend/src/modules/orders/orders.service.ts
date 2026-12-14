import {
  Injectable,
  Optional,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ServiceUnavailableException,
  InternalServerErrorException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import {
  amountToIndianWords,
  buildInvoiceHtml,
  formatInvoiceDate,
  renderInvoicePdfBuffer,
  type OrderInvoiceData,
} from './order-invoice';
import { buildCardUrl, serializePurchasedCardForUser } from '../cards/card-serializer';
import { resolveCanonicalCardNfcUrl } from '../auth/personal-nfc';
import { CouponsService, calculateDiscountedOrderPricing } from '../coupons/coupons.service';
import { DEFAULT_SHIPPING_SETTINGS, ShippingService } from '../shipping/shipping.service';
import { DEFAULT_TAX_SETTINGS, TaxService } from '../tax/tax.service';
import { NotificationsService } from '../notifications/notifications.service';
import * as schema from '../../database/schema';
import { eq, and, desc, asc, or, sql, inArray } from 'drizzle-orm';
import type { ActorContext } from '../../common/types';
import * as crypto from 'crypto';
import {
  assertValidInrPaise,
  createRazorpayClient,
  getRazorpayConfig,
  verifyRazorpayCheckoutSignature,
} from './razorpay.client';

export interface CreateOrderDto {
  designId?: string;
  designSnapshot?: any;
  productId?: string;
  variantId?: string;
  quantity?: number;
  cardMaterial?: 'pvc' | 'metal' | 'wood' | 'matte';
  designTier?: 'standard' | 'premium';
  shippingAddress: {
    fullName: string;
    phone: string;
    email?: string;
    whatsappNumber?: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    deliveryInstructions?: string;
  };
  paymentMethod?: 'razorpay' | 'upi' | 'cod' | 'offline';
  couponCode?: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface VerifyPaymentDto {
  paymentMethod: 'razorpay' | 'upi' | 'cod' | 'offline';
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
  upiRef?: string;
  simulationStatus?: 'SUCCESS' | 'FAILED' | 'CANCELLED';
}

@Injectable()
export class OrdersService {
  constructor(
    private dbService: DatabaseService,
    @Optional() private couponsService?: CouponsService,
    @Optional() private shippingService?: ShippingService,
    @Optional() private taxService?: TaxService,
    @Optional() private notificationsService?: NotificationsService,
  ) { }

  /**
   * List all orders placed by the authenticated actor
   */
  async findAllForActor(actor: ActorContext) {
    return this.dbService.withActor(actor, async (tx) => {
      const userOrders = await tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.userId, actor.userId))
        .orderBy(desc(schema.orders.createdAt));

      const enrichedOrders = [];
      for (const ord of userOrders) {
        // 1. Fetch order items (including frozen design snapshot)
        const items = await tx
          .select()
          .from(schema.orderItems)
          .where(eq(schema.orderItems.orderId, ord.id));

        // 2. Fetch attached profile if any
        let attachedProfile = null;
        if (ord.profileId) {
          try {
            const [prof] = await tx
              .select({
                id: schema.profiles.id,
                name: schema.profiles.displayName,
                slug: schema.profiles.slug,
                profileType: schema.profiles.profileType,
                avatarUrl: schema.profiles.avatarUrl,
                status: schema.profiles.status,
              })
              .from(schema.profiles)
              .where(eq(schema.profiles.id, ord.profileId));
            attachedProfile = prof || null;
          } catch (e) {
            // ignore
          }
        }

        // 3. Fetch latest payment record & purchased card allocations
        const [paymentRecords, purchasedCards] = await Promise.all([
          tx
            .select()
            .from(schema.payments)
            .where(eq(schema.payments.orderId, ord.id))
            .orderBy(desc(schema.payments.createdAt))
            .limit(1),
          tx
            .select()
            .from(schema.purchasedCards)
            .where(eq(schema.purchasedCards.orderId, ord.id))
            .orderBy(asc(schema.purchasedCards.unitIndex)),
        ]);

        const canonicalNfc = await resolveCanonicalCardNfcUrl(tx, {
          userId: ord.userId,
          organizationId: null,
        });

        enrichedOrders.push({
          ...ord,
          items,
          attachedProfile,
          payment: paymentRecords[0] || null,
          purchasedCards: purchasedCards.map((pc: any) =>
            serializePurchasedCardForUser(pc, {
              order: { id: ord.id, orderNumber: ord.orderNumber },
              permanentNfcUrl:
                canonicalNfc.isPersonal && !pc.organizationId
                  ? canonicalNfc.url
                  : pc.nfcUrl || null,
            }),
          ),
        });
      }

      return enrichedOrders;
    });
  }

  /**
   * Get single order by ID with items, design snapshot, attached profile, and tracking timeline
   */
  async findOneForActor(orderId: string, actor: ActorContext) {
    return this.dbService.withActor(actor, async (tx) => {
      const [order] = await tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .limit(1);

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }

      // Authorization: must be order owner or admin/support
      const isOwner = order.userId === actor.userId;
      const isAdminOrSupport = actor.role === 'admin' || actor.role === 'super_admin' || actor.role === 'support_admin';

      if (!isOwner && !isAdminOrSupport) {
        throw new ForbiddenException('You do not have permission to view this order.');
      }

      // Fetch items
      const items = await tx
        .select()
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, order.id));

      // Fetch attached profile
      let attachedProfile = null;
      if (order.profileId) {
        try {
          const [prof] = await tx
            .select({
              id: schema.profiles.id,
              name: schema.profiles.displayName,
              slug: schema.profiles.slug,
              profileType: schema.profiles.profileType,
              avatarUrl: schema.profiles.avatarUrl,
              status: schema.profiles.status,
            })
            .from(schema.profiles)
            .where(eq(schema.profiles.id, order.profileId));
          attachedProfile = prof || null;
        } catch (e) { }
      }

      // Fetch status timeline
      const statusHistory = await tx
        .select()
        .from(schema.orderStatusHistory)
        .where(eq(schema.orderStatusHistory.orderId, order.id))
        .orderBy(asc(schema.orderStatusHistory.createdAt));

      // Fetch payment records, refund records & purchased card allocations
      const [paymentRecords, refundRecords, purchasedCards] = await Promise.all([
        tx
          .select()
          .from(schema.payments)
          .where(eq(schema.payments.orderId, order.id))
          .orderBy(desc(schema.payments.createdAt)),
        tx
          .select()
          .from(schema.orderRefunds)
          .where(eq(schema.orderRefunds.orderId, order.id))
          .orderBy(desc(schema.orderRefunds.createdAt))
          .catch(() => []),
        tx
          .select()
          .from(schema.purchasedCards)
          .where(eq(schema.purchasedCards.orderId, order.id))
          .orderBy(asc(schema.purchasedCards.unitIndex)),
      ]);

      const canonicalNfc = await resolveCanonicalCardNfcUrl(tx, {
        userId: order.userId,
        organizationId: null,
      });

      // Attach profile summary for each purchased card if linked
      const enrichedPurchasedCards = [];
      for (const pc of purchasedCards) {
        let linkedProfile = null;
        if (pc.profileId) {
          const [prof] = await tx
            .select({
              id: schema.profiles.id,
              displayName: schema.profiles.displayName,
              slug: schema.profiles.slug,
              profileType: schema.profiles.profileType,
              status: schema.profiles.status,
              templateId: schema.profiles.templateId,
            })
            .from(schema.profiles)
            .where(eq(schema.profiles.id, pc.profileId))
            .limit(1);
          linkedProfile = prof || null;
        }
        enrichedPurchasedCards.push(
          serializePurchasedCardForUser(pc, {
            order: { id: order.id, orderNumber: order.orderNumber },
            profile: linkedProfile,
            permanentNfcUrl:
              canonicalNfc.isPersonal && !pc.organizationId
                ? canonicalNfc.url
                : pc.nfcUrl || null,
          }),
        );
      }

      return {
        ...order,
        items,
        attachedProfile,
        statusHistory,
        payment: paymentRecords[0] || null,
        allPayments: paymentRecords,
        refund: refundRecords[0] || null,
        refunds: refundRecords,
        purchasedCards: enrichedPurchasedCards,
      };
    });
  }

  /**
   * Create a new NFC Card Order with backend pricing, immutable design snapshot, and idempotency protection
   */
  async createOrder(actor: ActorContext, data: CreateOrderDto) {
    if (!data.shippingAddress) {
      throw new BadRequestException('Shipping address is required.');
    }
    if (!data.shippingAddress.fullName || !data.shippingAddress.phone || !data.shippingAddress.addressLine1) {
      throw new BadRequestException('Recipient name, phone number, and address are required.');
    }

    return this.dbService.withActor(actor, async (tx) => {
      // 1. Idempotency Check: prevent duplicate orders on double click
      if (data.idempotencyKey) {
        const [existingOrder] = await tx
          .select()
          .from(schema.orders)
          .where(
            and(
              eq(schema.orders.userId, actor.userId),
              eq(schema.orders.idempotencyKey, data.idempotencyKey)
            )
          )
          .limit(1);

        if (existingOrder) {
          const items = await tx
            .select()
            .from(schema.orderItems)
            .where(eq(schema.orderItems.orderId, existingOrder.id));
          return { ...existingOrder, items, isDuplicate: true };
        }
      }

      // 2. Physical Card Order is strictly decoupled from Digital Profile Setup
      const attachedProfileId: string | null = null;
      const profileAssistanceStatus = 'NOT_REQUIRED';

      // 3. Resolve Product & Pricing on Backend (Never trust client-side prices)
      if (!data.productId) {
        throw new BadRequestException('Product ID is required.');
      }
      const productId = data.productId;
      const isDevDiagnostic = process.env.NODE_ENV !== 'production';
      let product: any = null;
      let productResolutionSource: 'database' | 'seeded' | 'none' = 'none';
      let hasDbCatalog = false;
      let matchedVariant: any = null;
      try {
        const [p] = await tx
          .select()
          .from(schema.cardProducts)
          .where(or(eq(schema.cardProducts.id, productId), eq(schema.cardProducts.slug, productId)))
          .limit(1);
        if (p) {
          product = p;
          productResolutionSource = 'database';
          hasDbCatalog = true;
        } else {
          const anyRows = await tx
            .select({ id: schema.cardProducts.id })
            .from(schema.cardProducts)
            .limit(1);
          hasDbCatalog = anyRows.length > 0;
        }
      } catch (e) {
        hasDbCatalog = false;
      }

      if (data.productId && !product) {
        const { SEEDED_CARD_PRODUCTS } = await import('../products/products.service');
        const seededMatch = !hasDbCatalog
          ? SEEDED_CARD_PRODUCTS.find((p) => p.id === data.productId || p.slug === data.productId)
          : null;
        if (seededMatch) {
          product = seededMatch;
          productResolutionSource = 'seeded';
        } else {
          if (isDevDiagnostic) {
            console.debug('[OrdersService Diagnostic] Product resolution failed', {
              receivedProductId: data.productId,
              receivedVariantId: data.variantId ?? null,
              productResolutionSource,
              hasDbCatalog,
              failureReason: hasDbCatalog
                ? 'Product not found in authoritative database catalog'
                : 'Product not found in database or seeded catalog',
            });
          }
          throw new BadRequestException(`Selected NFC card product "${data.productId}" was not found.`);
        }
      }

      if (product && (product.isActive === false || product.stockStatus === 'OUT_OF_STOCK')) {
        if (isDevDiagnostic) {
          console.debug('[OrdersService Diagnostic] Product unavailable', {
            receivedProductId: data.productId,
            receivedVariantId: data.variantId ?? null,
            productResolutionSource,
            resolvedProductId: product.id,
            failureReason: product.stockStatus === 'OUT_OF_STOCK' ? 'Product is out of stock' : 'Product is inactive',
          });
        }
        throw new BadRequestException(
          product.stockStatus === 'OUT_OF_STOCK'
            ? 'The selected NFC card product is currently out of stock.'
            : 'The selected NFC card product is currently unavailable.',
        );
      }

      if (product && data.variantId) {
        try {
          const [v] = await tx
            .select()
            .from(schema.cardProductVariants)
            .where(
              and(
                eq(schema.cardProductVariants.id, data.variantId),
                eq(schema.cardProductVariants.productId, product.id),
              ),
            )
            .limit(1);
          const seededVariant =
            !v && Array.isArray(product.variants)
              ? product.variants.find((sv: any) => sv.id === data.variantId)
              : null;
          const resolvedVariant = v || seededVariant;
          if (!resolvedVariant) {
            if (isDevDiagnostic) {
              const [anyVariant] = await tx
                .select({
                  id: schema.cardProductVariants.id,
                  productId: schema.cardProductVariants.productId,
                })
                .from(schema.cardProductVariants)
                .where(eq(schema.cardProductVariants.id, data.variantId))
                .limit(1);
              console.debug('[OrdersService Diagnostic] Variant validation failed', {
                receivedProductId: data.productId,
                receivedVariantId: data.variantId,
                productResolutionSource,
                resolvedProductId: product.id,
                resolvedVariantId: anyVariant?.id ?? null,
                resolvedVariantParentProductId: anyVariant?.productId ?? null,
                variantActive: null,
                failureReason: anyVariant
                  ? `Variant "${anyVariant.id}" belongs to "${anyVariant.productId}", not "${product.id}"`
                  : `Variant "${data.variantId}" does not exist for product "${product.id}"`,
              });
            }
            throw new BadRequestException('Selected variant does not belong to the chosen product.');
          }
          if (resolvedVariant.isActive === false) {
            if (isDevDiagnostic) {
              console.debug('[OrdersService Diagnostic] Variant inactive', {
                receivedProductId: data.productId,
                receivedVariantId: data.variantId,
                productResolutionSource,
                resolvedProductId: product.id,
                resolvedVariantId: resolvedVariant.id,
                resolvedVariantParentProductId: resolvedVariant.productId ?? product.id,
                variantActive: false,
                failureReason: 'Variant is inactive',
              });
            }
            throw new BadRequestException('The selected variant is currently unavailable.');
          }
          if (isDevDiagnostic) {
            console.debug('[OrdersService Diagnostic] Product & variant resolved', {
              receivedProductId: data.productId,
              receivedVariantId: data.variantId,
              productResolutionSource,
              resolvedProductId: product.id,
              resolvedVariantId: resolvedVariant.id,
              resolvedVariantParentProductId: resolvedVariant.productId ?? product.id,
              variantActive: resolvedVariant.isActive !== false,
            });
          }
          matchedVariant = resolvedVariant;
        } catch (err) {
          if (err instanceof BadRequestException) throw err;
        }
      }

      // 3. Resolve Product & Pricing on Backend (Variant/Product price -> Material Rate fallback)
      const materialRates: Record<string, number> = {
        pvc: 1099,
        matte: 1099,
        wood: 1499,
        metal: 1999,
      };
      const defaultDesignRates: Record<string, number> = {
        pvc: 400,
        matte: 400,
        wood: 500,
        metal: 500,
      };

      const selectedMaterial = data.cardMaterial || 'pvc';
      const materialRate = materialRates[selectedMaterial] ?? 1099;
      const designRate = defaultDesignRates[selectedMaterial] ?? 400;
      const fallbackUnitPrice = materialRate + designRate;
      const unitPrice =
        matchedVariant?.price ??
        product?.discountPrice ??
        product?.basePrice ??
        fallbackUnitPrice;
      const quantity = Math.max(1, data.quantity || 1);

      const subtotal = unitPrice * quantity;
      let validatedCoupon: any = null;
      if (data.couponCode && data.couponCode.trim()) {
        if (!this.couponsService) {
          throw new BadRequestException('Coupon validation service is unavailable.');
        }
        const validation = await this.couponsService.validateCouponForSubtotal(
          data.couponCode,
          subtotal,
          tx,
        );
        validatedCoupon = validation.coupon;
      }

      const activeShippingSettings = this.shippingService
        ? await this.shippingService.getSettings(tx)
        : DEFAULT_SHIPPING_SETTINGS;
      const activeTaxSettings = this.taxService
        ? await this.taxService.getSettings(tx)
        : DEFAULT_TAX_SETTINGS;
      const pricing = calculateDiscountedOrderPricing(
        subtotal,
        validatedCoupon,
        activeShippingSettings,
        { enforceOrderBounds: true },
        activeTaxSettings,
      );
      const discountAmount = pricing.discountAmount;
      const shippingCost = pricing.shippingCost;
      const taxAmount = pricing.taxAmount;
      const taxRate = pricing.taxRate;
      const taxMethod = pricing.taxMethod;
      const taxLabel = pricing.taxLabel;
      const totalAmount = pricing.totalAmount;
      const originalTotalAmount = pricing.originalTotalAmount;
      if (totalAmount < 1 && !validatedCoupon) {
        throw new BadRequestException('Order total must be at least ₹1.');
      }

      // 4. Generate Unique Order ID and User-Facing Order Number
      const orderId = crypto.randomUUID();
      const orderYear = new Date().getFullYear();
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const orderNumber = `TAP-${orderYear}-${randomSuffix}`;

      const paymentMethod = data.paymentMethod || 'razorpay';
      let orderStatus = 'ORDER_PLACED';
      let paymentStatus = 'PENDING';

      if (totalAmount <= 0) {
        orderStatus = 'ORDER_CONFIRMED';
        paymentStatus = 'PAID';
      } else if (paymentMethod === 'cod') {
        orderStatus = 'ORDER_CONFIRMED';
        paymentStatus = 'COD_PENDING';
      } else if (paymentMethod === 'razorpay' || paymentMethod === 'upi') {
        orderStatus = 'PAYMENT_PENDING';
        paymentStatus = 'PENDING';
      }

      // 5. Insert Primary Order Record
      const [newOrder] = await tx
        .insert(schema.orders)
        .values({
          id: orderId,
          orderNumber,
          userId: actor.userId,
          profileId: attachedProfileId,
          material: data.cardMaterial || 'pvc',
          quantity,
          shippingAddress: {
            recipientName: data.shippingAddress.fullName,
            phone: data.shippingAddress.phone,
            email: data.shippingAddress.email || '',
            whatsappNumber: data.shippingAddress.whatsappNumber || data.shippingAddress.phone,
            street: data.shippingAddress.addressLine1,
            addressLine2: data.shippingAddress.addressLine2 || '',
            city: data.shippingAddress.city,
            state: data.shippingAddress.state,
            postalCode: data.shippingAddress.postalCode,
            country: data.shippingAddress.country || 'India',
            deliveryInstructions: data.shippingAddress.deliveryInstructions || '',
          },
          orderStatus,
          paymentStatus,
          paymentMethod,
          profileAssistanceStatus,
          profileAssistanceNotes: null,
          subtotal,
          discountAmount,
          couponId: validatedCoupon?.id || null,
          couponCode: validatedCoupon?.code || null,
          originalTotalAmount,
          shippingCost,
          taxAmount,
          taxRate,
          taxMethod,
          taxLabel,
          totalAmount,
          currency: 'INR',
          notes: data.notes || null,
          idempotencyKey: data.idempotencyKey || null,
        })
        .returning();

      // 6. Freeze Immutable Manufacturing Snapshot in Order Items
      let designSnapshotPayload = '';
      let designPreviewUrl = '/branding/cards/default-card-preview.png';
      let backPreviewUrl = '';

      if (data.designId) {
        try {
          const [design] = await tx
            .select()
            .from(schema.cardDesigns)
            .where(
              and(
                eq(schema.cardDesigns.id, data.designId),
                eq(schema.cardDesigns.customerId, actor.userId)
              )
            )
            .limit(1);

          if (design) {
            designSnapshotPayload = JSON.stringify({
              designId: design.id,
              name: design.name,
              cardType: data.cardMaterial || 'pvc',
              productId: design.productId,
              templateId: design.templateId,
              variantId: design.variantId,
              frontCanvasJson: design.frontCanvasJson,
              backCanvasJson: design.backCanvasJson,
              previewUrl: design.previewUrl,
              backPreviewUrl: design.backPreviewUrl,
              capturedAt: new Date().toISOString(),
              version: '1.0-immutable',
            });
            designPreviewUrl = (design as any).previewFrontUrl || design.previewUrl || designPreviewUrl;
            backPreviewUrl = (design as any).previewBackUrl || design.backPreviewUrl || '';
          }
        } catch (err) {
          console.warn('[OrdersService] Could not resolve design from database, using fallback:', err);
        }
      } else if (data.designSnapshot) {
        designSnapshotPayload = JSON.stringify({
          ...data.designSnapshot,
          capturedAt: new Date().toISOString(),
          version: '1.0-immutable-direct',
        });
        designPreviewUrl = (data.designSnapshot as any).previewFrontUrl || data.designSnapshot.previewUrl || designPreviewUrl;
        backPreviewUrl = (data.designSnapshot as any).previewBackUrl || data.designSnapshot.backPreviewUrl || '';
      }

      const [insertedItem] = await tx
        .insert(schema.orderItems)
        .values({
          id: crypto.randomUUID(),
          orderId,
          productId: product?.id || productId,
          productName: product?.name || 'Custom Contactless NFC Card',
          variantName:
            matchedVariant?.name ||
            product?.colorName ||
            (data.cardMaterial === 'metal'
              ? 'Metal NFC Card'
              : data.cardMaterial === 'wood'
                ? 'Wood NFC Card'
                : data.cardMaterial === 'matte'
                  ? 'Matte NFC Card'
                  : 'PVC NFC Card'),
          unitPrice,
          quantity,
          total: subtotal,
          designSnapshotJson: designSnapshotPayload || JSON.stringify({ capturedAt: new Date().toISOString() }),
          designPreviewUrl: designPreviewUrl || matchedVariant?.imageUrl || product?.imageUrl || null,
          backPreviewUrl,
          previewFrontUrl: designPreviewUrl || matchedVariant?.imageUrl || product?.imageUrl || null,
          previewBackUrl: backPreviewUrl,
          profileId: attachedProfileId,
          designId: data.designId || null,
        })
        .returning();

      // 6b. If COD (immediately confirmed), allocate purchased cards idempotently
      if (paymentMethod === 'cod') {
        await this.allocatePurchasedCards(tx, newOrder, insertedItem);
      }

      // 7. Initial Status History Timeline Event
      const initialHistoryTitle =
        paymentMethod === 'cod'
          ? 'Order Placed (Cash on Delivery)'
          : paymentMethod === 'upi'
            ? 'Order Placed (Awaiting UPI Payment)'
            : 'Order Placed (Awaiting Razorpay Payment)';

      const initialHistoryDesc =
        paymentMethod === 'cod'
          ? `Order #${orderNumber} confirmed. Total amount ₹${totalAmount} to be collected upon delivery.`
          : `Order #${orderNumber} created. Awaiting payment authorization of ₹${totalAmount}.`;

      await tx.insert(schema.orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId,
        status: orderStatus,
        title: initialHistoryTitle,
        description: initialHistoryDesc,
        updatedBy: actor.userId,
      });

      // 8. Payment Record Creation
      let gatewayOrderId = '';
      let razorpayKeyId: string | undefined;
      let amountInPaise: number | undefined;
      if (paymentMethod === 'razorpay' && totalAmount > 0) {
        const cfg = getRazorpayConfig();
        const rzp = createRazorpayClient();
        amountInPaise = assertValidInrPaise(totalAmount);
        try {
          const rzpOrder = await rzp.orders.create({
            amount: amountInPaise,
            currency: 'INR',
            receipt: orderNumber,
            notes: {
              taptchOrderId: orderId,
              userId: actor.userId,
            },
          });
          gatewayOrderId = rzpOrder.id;
          razorpayKeyId = cfg.keyId;
        } catch (err: any) {
          console.error('[OrdersService] Razorpay order creation failed', {
            orderId,
            orderNumber,
            amountInPaise,
            mode: cfg.mode,
            razorpayError: err?.error || err?.description || err?.message || 'Unknown Razorpay error',
          });
          throw err;
        }
      } else if (paymentMethod === 'upi' && totalAmount > 0) {
        gatewayOrderId = `upi_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      }

      if (validatedCoupon && (paymentMethod === 'cod' || totalAmount <= 0)) {
        await this.redeemCouponForOrder(tx, newOrder);
      }

      if (totalAmount <= 0) {
        await this.allocateCardsForOrder(tx, newOrder);
      }

      await tx.insert(schema.payments).values({
        id: crypto.randomUUID(),
        orderId,
        userId: actor.userId,
        paymentMethod,
        amount: totalAmount,
        currency: 'INR',
        status: paymentStatus,
        gatewayOrderId: gatewayOrderId || null,
        metadata: {
          subtotal,
          discountAmount,
          couponCode: validatedCoupon?.code || null,
          shippingCost,
          taxAmount,
          itemQuantity: quantity,
        },
      });

      // 9. Clean Cart Items
      try {
        await tx.delete(schema.cartItems).where(eq(schema.cartItems.customerId, actor.userId));
      } catch (e) { }

      return {
        ...newOrder,
        gatewayOrderId,
        razorpayOrderId: paymentMethod === 'razorpay' ? gatewayOrderId : undefined,
        keyId: razorpayKeyId,
        amountInPaise,
        currency: 'INR',
        amount: totalAmount,
        isDuplicate: false,
      };
    }).then(async (createdOrder) => {
      if (createdOrder && !createdOrder.isDuplicate && this.notificationsService) {
        const orderLabel = createdOrder.orderNumber || createdOrder.id;
        await this.notificationsService.emitToUser({
          userId: actor.userId,
          type: 'ORDER_PLACED',
          category: 'orders',
          title: 'Order Placed',
          message: `Your order ${orderLabel} has been placed successfully.`,
          resourceType: 'order',
          resourceId: createdOrder.id,
          actionUrl: `/orders/${createdOrder.id}/track`,
          dedupeKey: `order_placed:${createdOrder.id}`,
        });
        await this.notificationsService.emitToAdminsByPermission('orders.view', {
          type: 'ADMIN_NEW_ORDER',
          category: 'orders',
          title: 'New Customer Order',
          message: `Order ${orderLabel} was placed (${String(createdOrder.paymentMethod || 'online').toUpperCase()}).`,
          resourceType: 'order',
          resourceId: createdOrder.id,
          actionUrl: '/admin/orders',
          dedupeKey: `admin_new_order:${createdOrder.id}`,
        });
      }
      return createdOrder;
    });
  }

  async redeemCouponForOrder(tx: any, order: any) {
    if (this.couponsService && order?.couponId) {
      await this.couponsService.redeemCouponForOrder(tx, order);
    }
  }

  async allocateCardsForOrder(tx: any, order: any) {
    const items = await tx
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, order.id));
    if (Array.isArray(items)) {
      for (const it of items) {
        await this.allocatePurchasedCards(tx, order, it);
      }
    }
  }

  async getAuthoritativePaymentStatus(orderId: string, actor: ActorContext) {
    const [order] = await this.dbService.db
      .select({
        id: schema.orders.id,
        userId: schema.orders.userId,
        orderNumber: schema.orders.orderNumber,
        paymentMethod: schema.orders.paymentMethod,
        paymentStatus: schema.orders.paymentStatus,
        orderStatus: schema.orders.orderStatus,
      })
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found.`);
    }
    if (order.userId !== actor.userId && actor.role !== 'admin' && actor.role !== 'super_admin') {
      throw new ForbiddenException('Unauthorized access to order payment status.');
    }

    const authoritativeState =
      order.paymentMethod === 'cod'
        ? 'COD_PENDING'
        : order.paymentStatus === 'PAID'
          ? 'CAPTURED'
          : order.paymentStatus === 'FAILED'
            ? 'FAILED'
            : order.paymentStatus === 'CANCELLED'
              ? 'ABANDONED'
              : order.paymentStatus === 'REFUNDED'
                ? 'REFUNDED'
                : 'PROCESSING';

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      authoritativeState,
    };
  }

  /**
   * Legacy placeholder kept only to preserve line anchors if needed
   */
  private async _unusedLegacyPaymentStatusTail(orderId: string, actor: ActorContext) {
    const [order] = await this.dbService.db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);
    const [paymentRow] = await this.dbService.db
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.orderId, orderId))
      .limit(1);

    if (order.paymentMethod === 'cod') {
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        paymentMethod: 'cod',
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        authoritativeState:
          order.paymentStatus === 'COD_COLLECTED' || order.paymentStatus === 'PAID'
            ? 'CAPTURED'
            : 'COD_PENDING',
      };
    }

    if (order.paymentStatus === 'PAID') {
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        razorpayOrderId: paymentRow?.gatewayOrderId || null,
        razorpayPaymentId: paymentRow?.gatewayPaymentId || order.paymentReference || null,
        authoritativeState: 'CAPTURED' as const,
      };
    }

    if (order.paymentStatus === 'REFUNDED') {
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        authoritativeState: 'REFUNDED' as const,
      };
    }

    // Active reconciliation against Razorpay API when uncertain / pending
    if (order.paymentMethod === 'razorpay' && paymentRow?.gatewayOrderId) {
      try {
        const rzp = createRazorpayClient();
        const rzpPaymentsResp = await rzp.orders.fetchPayments(paymentRow.gatewayOrderId);
        const rzpPayments: any[] = Array.isArray(rzpPaymentsResp?.items)
          ? rzpPaymentsResp.items
          : [];

        const expectedPaise = assertValidInrPaise(order.totalAmount);
        const expectedCurrency = (order.currency || 'INR').toUpperCase();
        const captured = rzpPayments.find(
          (p) =>
            p.status === 'captured' &&
            Number(p.amount) === expectedPaise &&
            String(p.currency || '').toUpperCase() === expectedCurrency,
        );
        if (captured) {
          const reconciled = await this.dbService.db.transaction(async (tx: any) => {
            const [lockedOrder] = await tx
              .select()
              .from(schema.orders)
              .where(eq(schema.orders.id, orderId))
              .for('update')
              .limit(1);
            if (!lockedOrder) return order;
            if (lockedOrder.paymentStatus === 'PAID') return lockedOrder;

            const nextOrderStatus =
              lockedOrder.orderStatus === 'ORDER_PLACED' ||
                lockedOrder.orderStatus === 'PAYMENT_PENDING'
                ? 'ORDER_CONFIRMED'
                : lockedOrder.orderStatus;

            const [updatedOrder] = await tx
              .update(schema.orders)
              .set({
                paymentStatus: 'PAID',
                orderStatus: nextOrderStatus,
                paymentReference: captured.id,
                updatedAt: new Date(),
              })
              .where(eq(schema.orders.id, orderId))
              .returning();

            await tx
              .update(schema.payments)
              .set({
                status: 'PAID',
                gatewayPaymentId: captured.id,
                updatedAt: new Date(),
              })
              .where(eq(schema.payments.orderId, orderId));

            await tx.insert(schema.orderStatusHistory).values({
              id: crypto.randomUUID(),
              orderId,
              status: nextOrderStatus,
              title: 'Payment Confirmed (Razorpay Reconciled)',
              description: `Payment ${captured.id} confirmed via Razorpay reconciliation.`,
              updatedBy: 'system:razorpay_reconcile',
            });

            await this.redeemCouponForOrder(tx, updatedOrder);
            await this.allocateCardsForOrder(tx, updatedOrder);
            return updatedOrder;
          });

          return {
            orderId: reconciled.id,
            orderNumber: reconciled.orderNumber,
            paymentMethod: reconciled.paymentMethod,
            paymentStatus: reconciled.paymentStatus,
            orderStatus: reconciled.orderStatus,
            razorpayOrderId: paymentRow.gatewayOrderId,
            razorpayPaymentId: captured.id,
            authoritativeState: 'CAPTURED' as const,
          };
        }

        const inProgress = rzpPayments.find(
          (p) => p.status === 'authorized' || p.status === 'created',
        );
        if (inProgress) {
          return {
            orderId: order.id,
            orderNumber: order.orderNumber,
            paymentMethod: order.paymentMethod,
            paymentStatus: order.paymentStatus,
            orderStatus: order.orderStatus,
            razorpayOrderId: paymentRow.gatewayOrderId,
            authoritativeState: 'PROCESSING' as const,
          };
        }

        const failed = rzpPayments.find((p) => p.status === 'failed');
        if (failed) {
          if (order.paymentStatus !== 'FAILED') {
            await this.dbService.db
              .update(schema.orders)
              .set({ paymentStatus: 'FAILED', updatedAt: new Date() })
              .where(eq(schema.orders.id, orderId));
            await this.dbService.db
              .update(schema.payments)
              .set({
                status: 'FAILED',
                gatewayPaymentId: failed.id,
                errorMessage: failed.error_description || 'Payment failed',
                updatedAt: new Date(),
              })
              .where(eq(schema.payments.orderId, orderId));
          }
          return {
            orderId: order.id,
            orderNumber: order.orderNumber,
            paymentMethod: order.paymentMethod,
            paymentStatus: 'FAILED',
            orderStatus: order.orderStatus,
            razorpayOrderId: paymentRow.gatewayOrderId,
            failureReason: failed.error_description || 'Payment failed.',
            authoritativeState: 'FAILED' as const,
          };
        }

        // No payment attempts recorded yet on this Razorpay order
        return {
          orderId: order.id,
          orderNumber: order.orderNumber,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          orderStatus: order.orderStatus,
          razorpayOrderId: paymentRow.gatewayOrderId,
          authoritativeState: 'ABANDONED' as const,
        };
      } catch {
        // Temporary Razorpay API or network failure: do NOT mark failed
        return {
          orderId: order.id,
          orderNumber: order.orderNumber,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          orderStatus: order.orderStatus,
          razorpayOrderId: paymentRow.gatewayOrderId,
          authoritativeState:
            order.paymentStatus === 'FAILED' ? ('FAILED' as const) : ('PROCESSING' as const),
        };
      }
    }

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      authoritativeState:
        order.paymentStatus === 'FAILED' ? ('FAILED' as const) : ('PROCESSING' as const),
    };
  }

  async retryRazorpayOrder(orderId: string, actor: ActorContext) {
    const statusCheck = await this.getAuthoritativePaymentStatus(orderId, actor);
    if (statusCheck.authoritativeState === 'CAPTURED') {
      return {
        alreadyPaid: true,
        ...statusCheck,
      };
    }

    const [order] = await this.dbService.db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1);

    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found.`);
    }
    if (order.orderStatus === 'CANCELLED') {
      throw new BadRequestException('Cancelled orders cannot be retried.');
    }
    if (order.paymentMethod === 'cod') {
      throw new BadRequestException('Cash on Delivery orders do not use Razorpay checkout.');
    }

    const cfg = getRazorpayConfig();
    const rzp = createRazorpayClient();
    const amountInPaise = assertValidInrPaise(order.totalAmount);

    const [paymentRow] = await this.dbService.db
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.orderId, orderId))
      .limit(1);

    let reusableOrderId: string | null = null;
    if (paymentRow?.gatewayOrderId) {
      try {
        const existingRzpOrder = await rzp.orders.fetch(paymentRow.gatewayOrderId);
        if (
          existingRzpOrder &&
          (existingRzpOrder.status === 'created' || existingRzpOrder.status === 'attempted') &&
          Number(existingRzpOrder.amount) === amountInPaise
        ) {
          reusableOrderId = existingRzpOrder.id;
        }
      } catch {
        reusableOrderId = null;
      }
    }

    const razorpayOrderId =
      reusableOrderId ||
      (
        await rzp.orders.create({
          amount: amountInPaise,
          currency: 'INR',
          receipt: order.orderNumber,
          notes: { taptchOrderId: order.id, userId: actor.userId, retry: 'true' },
        })
      ).id;

    if (paymentRow) {
      await this.dbService.db
        .update(schema.payments)
        .set({
          gatewayOrderId: razorpayOrderId,
          status: 'PENDING',
          errorMessage: null,
          updatedAt: new Date(),
        })
        .where(eq(schema.payments.id, paymentRow.id));
    }

    await this.dbService.db
      .update(schema.orders)
      .set({ paymentStatus: 'PENDING', updatedAt: new Date() })
      .where(eq(schema.orders.id, order.id));

    return {
      alreadyPaid: false,
      orderId: order.id,
      orderNumber: order.orderNumber,
      razorpayOrderId,
      amountInPaise,
      currency: 'INR',
      keyId: cfg.keyId,
    };
  }

  private generateCardCode(): string {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let out = '';
    const bytes = crypto.randomBytes(10);
    for (let i = 0; i < 10; i++) {
      out += chars[bytes[i] % chars.length];
    }
    return out;
  }

  private async allocatePurchasedCards(tx: any, order: any, orderItem: any) {
    if (!order || !orderItem) return;
    const qty = Math.max(1, orderItem.quantity || order.quantity || 1);
    const hasProfile = Boolean(orderItem.profileId || order.profileId);
    const resolvedProfileId = orderItem.profileId || order.profileId || null;
    const canonicalNfc = await resolveCanonicalCardNfcUrl(tx, {
      userId: order.userId,
      organizationId: null,
    });

    for (let unit = 1; unit <= qty; unit++) {
      let allocated = false;
      const MAX_ATTEMPTS = 5;

      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        // Minimum 128 bits of cryptographically secure randomness (32 hex chars)
        const redirectToken = crypto.randomBytes(16).toString('hex');
        const cardCode = this.generateCardCode();

        const [existingPhysical, existingPurchased] = await Promise.all([
          tx
            .select({ id: schema.cards.id })
            .from(schema.cards)
            .where(eq(schema.cards.redirectToken, redirectToken))
            .limit(1),
          tx
            .select({ id: schema.purchasedCards.id })
            .from(schema.purchasedCards)
            .where(
              or(
                eq(schema.purchasedCards.redirectToken, redirectToken),
                eq(schema.purchasedCards.cardCode, cardCode),
              ),
            )
            .limit(1),
        ]);

        if (existingPhysical?.length > 0 || existingPurchased?.length > 0) {
          continue;
        }

        try {
          await tx
            .insert(schema.purchasedCards)
            .values({
              id: crypto.randomUUID(),
              orderId: order.id,
              orderItemId: orderItem.id,
              unitIndex: unit,
              userId: order.userId,
              organizationId: null,
              productId: orderItem.productId,
              productName: orderItem.productName,
              variantName: orderItem.variantName,
              material: order.material || 'pvc',
              colorName: orderItem.variantName || null,
              designId: orderItem.designId || null,
              previewFrontUrl: orderItem.previewFrontUrl || orderItem.designPreviewUrl || null,
              previewBackUrl: orderItem.previewBackUrl || orderItem.backPreviewUrl || null,
              cardCode,
              urlId: cardCode,
              redirectToken,
              nfcUrl: canonicalNfc.isPersonal && canonicalNfc.url ? canonicalNfc.url : buildCardUrl(cardCode),
              destinationType: hasProfile ? 'profile' : null,
              customDestinationUrl: null,
              profileId: resolvedProfileId,
              status: hasProfile ? 'ASSIGNED' : 'UNASSIGNED',
              profileAssignmentStatus: hasProfile ? 'PROFILE_ATTACHED' : 'AWAITING_PROFILE',
            });
          allocated = true;
          break;
        } catch (err: any) {
          // Retry only on unique constraint violation (23505)
          if (err?.code === '23505') {
            continue;
          }
          throw err;
        }
      }

      if (!allocated) {
        throw new InternalServerErrorException(
          `Failed to allocate a unique NFC token for unit ${unit} of order ${order.id}.`,
        );
      }
    }
  }

  /**
   * Verify online payment (Razorpay HMAC signature verification & dev-only UPI simulator)
   */
  async verifyPayment(orderId: string, actor: ActorContext, data: VerifyPaymentDto) {
    return this.dbService.withActor(actor, async (tx) => {
      // Acquire row-level lock (SELECT ... FOR UPDATE) when supported by the DB driver
      const orderQuery: any = tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId));
      const lockedRows =
        typeof orderQuery.for === 'function'
          ? await orderQuery.for('update').limit(1)
          : await orderQuery.limit(1);
      const [order] = lockedRows;

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }

      if (order.userId !== actor.userId && actor.role !== 'admin' && actor.role !== 'super_admin') {
        throw new ForbiddenException('Unauthorized to verify this order.');
      }

      if (order.orderStatus === 'CANCELLED') {
        throw new BadRequestException('Cannot verify payment for a cancelled order.');
      }

      if (order.paymentStatus === 'REFUNDED') {
        throw new BadRequestException('Cannot verify payment for a refunded order.');
      }

      // Idempotency guard: if already PAID, return without duplicating payments or history
      if (order.paymentStatus === 'PAID') {
        return order;
      }

      if (!order.totalAmount || Number(order.totalAmount) <= 0) {
        throw new BadRequestException('Order total amount is invalid for payment verification.');
      }

      const isRazorpay = data.paymentMethod === 'razorpay';
      const isUpi = data.paymentMethod === 'upi';

      if (isRazorpay) {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = data;

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
          throw new BadRequestException(
            'Razorpay order ID, payment ID, and signature are required.',
          );
        }

        const { keySecret } = getRazorpayConfig();

        const [existingPayment] = await tx
          .select()
          .from(schema.payments)
          .where(eq(schema.payments.orderId, orderId))
          .limit(1);

        const storedOrderId = existingPayment?.gatewayOrderId || razorpay_order_id;
        if (existingPayment?.gatewayOrderId && existingPayment.gatewayOrderId !== razorpay_order_id) {
          throw new BadRequestException('Razorpay order ID does not match the stored order.');
        }

        if (!verifyRazorpayCheckoutSignature(storedOrderId, razorpay_payment_id, razorpay_signature, keySecret)) {
          throw new BadRequestException('Invalid Razorpay payment signature.');
        }

        // Verify captured status, amount, and currency directly with Razorpay API
        const rzp = createRazorpayClient();
        const rzpPayment = await rzp.payments.fetch(razorpay_payment_id);
        if (rzpPayment.order_id && rzpPayment.order_id !== storedOrderId) {
          throw new BadRequestException('Razorpay payment does not belong to this order.');
        }
        if (rzpPayment.status !== 'captured') {
          throw new BadRequestException(
            `Payment is in "${rzpPayment.status}" state and has not been captured yet.`,
          );
        }
        const expectedPaise = assertValidInrPaise(order.totalAmount);
        if (Number(rzpPayment.amount) !== expectedPaise) {
          throw new BadRequestException(
            `Razorpay payment amount (${rzpPayment.amount} paise) does not match order total (${expectedPaise} paise).`,
          );
        }
        const expectedCurrency = (order.currency || 'INR').toUpperCase();
        if (String(rzpPayment.currency || '').toUpperCase() !== expectedCurrency) {
          throw new BadRequestException(
            `Razorpay payment currency (${rzpPayment.currency}) does not match order currency (${expectedCurrency}).`,
          );
        }

        // Update Order to Confirmed and Paid
        const [updatedOrder] = await tx
          .update(schema.orders)
          .set({
            paymentStatus: 'PAID',
            orderStatus: 'ORDER_CONFIRMED',
            paymentReference: razorpay_payment_id,
            updatedAt: new Date(),
          })
          .where(eq(schema.orders.id, orderId))
          .returning();

        // Update existing Payment Record (prevent duplicate payment rows)
        await tx
          .update(schema.payments)
          .set({
            status: 'PAID',
            gatewayOrderId: razorpay_order_id,
            gatewayPaymentId: razorpay_payment_id,
            gatewaySignature: razorpay_signature,
            updatedAt: new Date(),
          })
          .where(eq(schema.payments.orderId, orderId));

        // Add to Timeline History
        await tx.insert(schema.orderStatusHistory).values({
          id: crypto.randomUUID(),
          orderId,
          status: 'ORDER_CONFIRMED',
          title: 'Payment Confirmed (Razorpay)',
          description: `Payment of ₹${order.totalAmount} verified via Razorpay ID: ${razorpay_payment_id}. Order sent to production preparation.`,
          updatedBy: 'system:razorpay',
        });

        await this.redeemCouponForOrder(tx, updatedOrder);

        const items = await tx
          .select()
          .from(schema.orderItems)
          .where(eq(schema.orderItems.orderId, orderId));
        if (Array.isArray(items)) {
          for (const it of items) {
            await this.allocatePurchasedCards(tx, updatedOrder, it);
          }
        }

        return updatedOrder;
      }

      if (isUpi) {
        const isDevSimulatorAllowed =
          process.env.NODE_ENV !== 'production' &&
          process.env.ALLOW_UPI_TEST_SIMULATOR === 'true';

        if (!isDevSimulatorAllowed) {
          throw new BadRequestException(
            'UPI test payment verification is disabled in this environment.',
          );
        }

        const isSuccess = data.simulationStatus === 'SUCCESS';
        const upiRef = data.upiRef || `UPI-${Date.now()}`;

        if (isSuccess) {
          const [updatedOrder] = await tx
            .update(schema.orders)
            .set({
              paymentStatus: 'PAID',
              orderStatus: 'ORDER_CONFIRMED',
              paymentReference: upiRef,
              updatedAt: new Date(),
            })
            .where(eq(schema.orders.id, orderId))
            .returning();

          await tx
            .update(schema.payments)
            .set({
              status: 'PAID',
              gatewayPaymentId: upiRef,
              updatedAt: new Date(),
            })
            .where(eq(schema.payments.orderId, orderId));

          await tx.insert(schema.orderStatusHistory).values({
            id: crypto.randomUUID(),
            orderId,
            status: 'ORDER_CONFIRMED',
            title: 'Payment Confirmed (UPI Simulator)',
            description: `UPI Test Payment ₹${order.totalAmount} approved. Reference: ${upiRef}.`,
            updatedBy: 'system:upi_simulator',
          });

          await this.redeemCouponForOrder(tx, updatedOrder);

          const items = await tx
            .select()
            .from(schema.orderItems)
            .where(eq(schema.orderItems.orderId, orderId));
          if (Array.isArray(items)) {
            for (const it of items) {
              await this.allocatePurchasedCards(tx, updatedOrder, it);
            }
          }

          return updatedOrder;
        } else {
          // Failed or Cancelled Simulation
          const [updatedOrder] = await tx
            .update(schema.orders)
            .set({
              paymentStatus: 'FAILED',
              orderStatus: 'PAYMENT_PENDING',
              updatedAt: new Date(),
            })
            .where(eq(schema.orders.id, orderId))
            .returning();

          await tx
            .update(schema.payments)
            .set({
              status: 'FAILED',
              errorMessage: `UPI simulation ended with status ${data.simulationStatus}`,
              updatedAt: new Date(),
            })
            .where(eq(schema.payments.orderId, orderId));

          await tx.insert(schema.orderStatusHistory).values({
            id: crypto.randomUUID(),
            orderId,
            status: 'PAYMENT_PENDING',
            title: 'Payment Failed (UPI)',
            description: `Payment authorization attempt failed or cancelled. Customer may retry checkout.`,
            updatedBy: 'system:upi_simulator',
          });

          return updatedOrder;
        }
      }

      throw new BadRequestException('Unsupported payment method for verification.');
    }).then(async (updatedOrder) => {
      if (this.notificationsService && updatedOrder) {
        const label = updatedOrder.orderNumber || updatedOrder.id;
        if (updatedOrder.paymentStatus === 'PAID') {
          await this.notificationsService.emitToUser({
            userId: updatedOrder.userId,
            type: 'PAYMENT_SUCCESS',
            category: 'payments',
            title: 'Payment Confirmed',
            message: `Payment for order ${label} is confirmed.`,
            resourceType: 'order',
            resourceId: updatedOrder.id,
            actionUrl: `/orders/${updatedOrder.id}/track`,
            dedupeKey: `payment_success:${updatedOrder.id}`,
            isCritical: true,
          });
          await this.notificationsService.emitToAdminsByPermission('finance.view', {
            type: 'ADMIN_PAYMENT_SUCCESS',
            category: 'payments',
            title: 'Payment Received',
            message: `Payment confirmed for order ${label}.`,
            resourceType: 'order',
            resourceId: updatedOrder.id,
            actionUrl: '/admin/orders',
            dedupeKey: `admin_payment_success:${updatedOrder.id}`,
          });
        } else if (updatedOrder.paymentStatus === 'FAILED') {
          await this.notificationsService.emitToUser({
            userId: updatedOrder.userId,
            type: 'PAYMENT_FAILED',
            category: 'payments',
            title: 'Payment Failed',
            message: `Payment for order ${label} could not be completed.`,
            resourceType: 'order',
            resourceId: updatedOrder.id,
            actionUrl: `/orders/${updatedOrder.id}/track`,
            dedupeKey: `payment_failed:${updatedOrder.id}:${Date.now()}`,
            isCritical: true,
          });
        }
      }
      return updatedOrder;
    });
  }

  async cancelPayment(orderId: string, actor: ActorContext) {
    return this.dbService.withActor(actor, async (tx) => {
      const [order] = await tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .limit(1);

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }
      if (order.userId !== actor.userId && !actor.isAdmin) {
        throw new ForbiddenException('You are not authorized to modify this order.');
      }

      if (order.paymentStatus === 'PAID') {
        return {
          orderId: order.id,
          status: 'PAID',
          cancelled: false,
          message: 'Payment already captured.',
        };
      }

      if (order.paymentStatus === 'CANCELLED') {
        return {
          orderId: order.id,
          status: 'CANCELLED',
          cancelled: true,
          message: 'Payment cancelled, you were not charged.',
        };
      }

      const [latestPayment] = await tx
        .select()
        .from(schema.payments)
        .where(eq(schema.payments.orderId, orderId))
        .orderBy(desc(schema.payments.createdAt))
        .limit(1);

      if (latestPayment?.gatewayOrderId && order.paymentMethod === 'razorpay') {
        try {
          const rzp = createRazorpayClient();
          const paymentsList = await rzp.orders.fetchPayments(latestPayment.gatewayOrderId);
          const items: any[] = Array.isArray(paymentsList?.items) ? paymentsList.items : [];
          const captured = items.find((p) => p.status === 'captured');
          if (captured) {
            return {
              orderId: order.id,
              status: 'PAID',
              cancelled: false,
              message: 'Payment was already captured by Razorpay.',
            };
          }
          const authorized = items.find((p) => p.status === 'authorized');
          if (authorized) {
            return {
              orderId: order.id,
              status: 'AUTHORIZED',
              cancelled: false,
              message: 'Payment is authorized and processing.',
            };
          }
        } catch {
          // If Razorpay fetch fails, proceed to mark local attempt cancelled; webhook remains source of truth
        }
      }

      await tx
        .update(schema.orders)
        .set({
          paymentStatus: 'CANCELLED',
          updatedAt: new Date(),
        })
        .where(eq(schema.orders.id, orderId));

      if (latestPayment) {
        await tx
          .update(schema.payments)
          .set({
            status: 'CANCELLED',
            updatedAt: new Date(),
          })
          .where(eq(schema.payments.id, latestPayment.id));
      }

      await tx.insert(schema.orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId,
        status: order.orderStatus || 'ORDER_PLACED',
        title: 'Payment Cancelled',
        description: 'Customer cancelled payment before completion. No charge was made.',
        updatedBy: actor.userId,
      });

      return {
        orderId: order.id,
        status: 'CANCELLED',
        cancelled: true,
        message: 'Payment cancelled, you were not charged.',
      };
    });
  }

  /**
   * Cancel an order if it is still in an eligible pre-production / pre-shipment stage,
   * and automatically initiate a Razorpay refund for captured online payments.
   */
  async cancelOrder(orderId: string, actor: ActorContext, reason?: string, note?: string) {
    const cleanReason = (reason || '').trim();
    const cleanNote = (note || '').trim();

    if (!cleanReason) {
      throw new BadRequestException('Please select a cancellation reason.');
    }
    if ((cleanReason === 'Other.' || cleanReason === 'Other') && !cleanNote) {
      throw new BadRequestException('Please provide an explanation for cancelling this order.');
    }

    const ELIGIBLE_STATUSES = new Set([
      'ORDER_PLACED',
      'PAYMENT_PENDING',
      'ORDER_CONFIRMED',
      'DESIGN_REVIEW',
      'ON_HOLD',
      'PACKED',
    ]);

    const SHIPPED_OR_DELIVERED_STATUSES = new Set([
      'SHIPPED',
      'DISPATCHED',
      'IN_TRANSIT',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
    ]);

    const prep = await this.dbService.withActor(actor, async (tx) => {
      const orderQuery: any = tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId));
      const [order] =
        typeof orderQuery.for === 'function'
          ? await orderQuery.for('update').limit(1)
          : await orderQuery.limit(1);

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }

      if (order.userId !== actor.userId && actor.role !== 'admin' && actor.role !== 'super_admin') {
        throw new ForbiddenException('Unauthorized to cancel this order.');
      }

      const currentStatus = String(order.orderStatus || '').toUpperCase();
      if (currentStatus === 'CANCELLED') {
        throw new BadRequestException('Order is already cancelled.');
      }

      if (SHIPPED_OR_DELIVERED_STATUSES.has(currentStatus)) {
        throw new BadRequestException(
          'Order cancellation is no longer available because this order has been shipped.',
        );
      }

      const historyRows = await tx
        .select({ status: schema.orderStatusHistory.status })
        .from(schema.orderStatusHistory)
        .where(eq(schema.orderStatusHistory.orderId, order.id));
      const hasShippedHistory = (historyRows || []).some((h: any) =>
        SHIPPED_OR_DELIVERED_STATUSES.has(String(h.status || '').toUpperCase()),
      );
      if (hasShippedHistory) {
        throw new BadRequestException(
          'Order cancellation is no longer available because this order has been shipped.',
        );
      }

      if (!ELIGIBLE_STATUSES.has(currentStatus)) {
        throw new BadRequestException(
          'Order cannot be cancelled once manufacturing or shipment has commenced.',
        );
      }

      const paymentRows = await tx
        .select()
        .from(schema.payments)
        .where(eq(schema.payments.orderId, order.id))
        .orderBy(desc(schema.payments.createdAt));

      const latestPayment = paymentRows[0] || null;
      const paidPaymentRow =
        paymentRows.find((p: any) => String(p.status || '').toUpperCase() === 'PAID') || null;
      const paymentMethod = String(
        order.paymentMethod || latestPayment?.paymentMethod || '',
      ).toLowerCase();
      const orderPayStatus = String(order.paymentStatus || '').toUpperCase();
      const isPaidRazorpay = paymentMethod === 'razorpay' && orderPayStatus === 'PAID';
      const gatewayPaymentId =
        paidPaymentRow?.gatewayPaymentId || (isPaidRazorpay ? order.paymentReference : null);
      const refundableAmount = isPaidRazorpay
        ? Math.max(0, Number(paidPaymentRow?.amount ?? order.totalAmount ?? 0))
        : 0;

      const now = new Date();
      const requiresAutoRefund = Boolean(isPaidRazorpay && gatewayPaymentId && refundableAmount > 0);
      const refundIdempotencyKey = `refund:${order.id}`;

      let existingRefund: any = null;
      if (requiresAutoRefund) {
        const [foundRefund] = await tx
          .select()
          .from(schema.orderRefunds)
          .where(eq(schema.orderRefunds.idempotencyKey, refundIdempotencyKey))
          .limit(1);
        existingRefund = foundRefund || null;
      }

      const [cancelledOrder] = await tx
        .update(schema.orders)
        .set({
          orderStatus: 'CANCELLED',
          cancellationReason: cleanReason,
          cancellationNote: cleanNote || null,
          cancelledAt: now,
          cancelledBy: actor.userId,
          refundStatus: requiresAutoRefund ? (existingRefund?.status || 'PENDING') : 'NOT_REQUIRED',
          refundAmount: requiresAutoRefund ? refundableAmount : 0,
          refundMethod: requiresAutoRefund ? 'Original payment method' : null,
          refundInitiatedAt: requiresAutoRefund ? (existingRefund?.initiatedAt || now) : null,
          updatedAt: now,
        })
        .where(
          and(
            eq(schema.orders.id, orderId),
            inArray(schema.orders.orderStatus, Array.from(ELIGIBLE_STATUSES)),
          ),
        )
        .returning();

      if (!cancelledOrder) {
        throw new BadRequestException(
          'Order cancellation is no longer available because this order has been shipped.',
        );
      }

      const refundRowId = existingRefund?.id || crypto.randomUUID();
      if (requiresAutoRefund && !existingRefund) {
        await tx.insert(schema.orderRefunds).values({
          id: refundRowId,
          orderId: order.id,
          paymentId: paidPaymentRow?.id || null,
          userId: order.userId,
          gateway: 'razorpay',
          gatewayPaymentId,
          idempotencyKey: refundIdempotencyKey,
          amount: refundableAmount,
          currency: order.currency || 'INR',
          status: 'PENDING',
          initiatedAt: now,
          createdAt: now,
          updatedAt: now,
        });
      }

      // Safely revoke pre-fulfillment purchased cards without deleting historical records
      await tx
        .update(schema.purchasedCards)
        .set({
          profileId: null,
          destinationType: null,
          profileAssignmentStatus: 'REVOKED',
          updatedAt: now,
        })
        .where(eq(schema.purchasedCards.orderId, orderId));

      const historyDesc = cleanNote ? `${cleanReason} — ${cleanNote}` : cleanReason;
      await tx.insert(schema.orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId,
        status: 'CANCELLED',
        title: 'Order Cancelled',
        description: historyDesc,
        updatedBy: actor.userId,
      });

      return {
        cancelledOrder,
        requiresAutoRefund,
        existingRefund,
        refundRowId,
        paidPaymentRow,
        gatewayPaymentId,
        refundableAmount,
      };
    });

    if (
      prep.requiresAutoRefund &&
      prep.gatewayPaymentId &&
      (!prep.existingRefund || prep.existingRefund.status === 'PENDING' || prep.existingRefund.status === 'FAILED') &&
      !prep.existingRefund?.gatewayRefundId
    ) {
      await this.executeRazorpayRefund(actor, {
        order: prep.cancelledOrder,
        paidPaymentRow: prep.paidPaymentRow,
        refundRowId: prep.refundRowId,
        gatewayPaymentId: prep.gatewayPaymentId,
        refundableAmount: prep.refundableAmount,
        reason: cleanReason,
      });
    }

    if (this.notificationsService) {
      await this.notificationsService.emitToUser({
        userId: actor.userId,
        type: 'ORDER_CANCELLED',
        category: 'orders',
        title: 'Order Cancelled',
        message: `Order ${prep.cancelledOrder.orderNumber || orderId} has been cancelled.`,
        resourceType: 'order',
        resourceId: orderId,
        actionUrl: `/orders/${orderId}/track`,
        dedupeKey: `order_cancelled:${orderId}`,
      });
      await this.notificationsService.emitToAdminsByPermission('orders.manage', {
        type: 'ADMIN_ORDER_CANCELLED',
        category: 'orders',
        title: 'Order Cancelled by Customer',
        message: `Order ${prep.cancelledOrder.orderNumber || orderId} was cancelled.${prep.requiresAutoRefund ? ' Refund initiated.' : ''}`,
        resourceType: 'order',
        resourceId: orderId,
        actionUrl: '/admin/orders',
        dedupeKey: `admin_order_cancelled:${orderId}`,
      });
    }

    return this.findOneForActor(orderId, actor);
  }

  private async withGatewayTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<T>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Razorpay request timed out')), ms);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private mapRazorpayRefundStatus(rawStatus?: string | null): 'PROCESSING' | 'PROCESSED' | 'FAILED' {
    const s = String(rawStatus || '').toLowerCase();
    if (s === 'processed') return 'PROCESSED';
    if (s === 'failed') return 'FAILED';
    return 'PROCESSING';
  }

  private async executeRazorpayRefund(
    actor: ActorContext,
    params: {
      order: any;
      paidPaymentRow: any;
      refundRowId: string;
      gatewayPaymentId: string;
      refundableAmount: number;
      reason: string;
    },
  ) {
    const { order, paidPaymentRow, refundRowId, gatewayPaymentId, refundableAmount, reason } = params;
    const expectedPaise = Math.round(refundableAmount * 100);
    const now = new Date();

    let rzp: any;
    try {
      rzp = createRazorpayClient();
    } catch (err: any) {
      await this.recordRefundFailure(actor, {
        orderId: order.id,
        refundRowId,
        failureReason: err?.message || 'Razorpay client is not configured.',
      });
      return;
    }

    try {
      // 1. Verify payment capture status, order ownership, and existing refunds on Razorpay
      const rzpPayment: any = await this.withGatewayTimeout(rzp.payments.fetch(gatewayPaymentId), 15000);
      if (!rzpPayment || rzpPayment.status !== 'captured') {
        await this.recordRefundFailure(actor, {
          orderId: order.id,
          refundRowId,
          failureReason: `Original payment is not captured on Razorpay (status: ${rzpPayment?.status || 'unknown'}).`,
        });
        return;
      }

      if (paidPaymentRow?.gatewayOrderId && rzpPayment.order_id && rzpPayment.order_id !== paidPaymentRow.gatewayOrderId) {
        await this.recordRefundFailure(actor, {
          orderId: order.id,
          refundRowId,
          failureReason: 'Payment gateway order ID mismatch.',
        });
        return;
      }

      // If Razorpay already shows refunded amount >= expectedPaise, reconcile instead of duplicating
      if (Number(rzpPayment.amount_refunded || 0) >= expectedPaise) {
        const reconciled = await this.reconcileExistingRazorpayRefund(rzp, gatewayPaymentId);
        if (reconciled) {
          await this.recordRefundSuccess(actor, {
            orderId: order.id,
            paymentId: paidPaymentRow?.id || null,
            refundRowId,
            rzpRefund: reconciled,
            refundableAmount,
          });
          return;
        }
      }

      // 2. Initiate Razorpay refund
      const rzpRefund: any = await this.withGatewayTimeout(
        rzp.payments.refund(gatewayPaymentId, {
          amount: expectedPaise,
          speed: 'normal',
          notes: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            reason,
          },
        }),
        15000,
      );

      await this.recordRefundSuccess(actor, {
        orderId: order.id,
        paymentId: paidPaymentRow?.id || null,
        refundRowId,
        rzpRefund,
        refundableAmount,
      });
    } catch (err: any) {
      // Reconcile uncertain timeout/network failures before marking as FAILED
      try {
        const reconciled = await this.reconcileExistingRazorpayRefund(rzp, gatewayPaymentId);
        if (reconciled) {
          await this.recordRefundSuccess(actor, {
            orderId: order.id,
            paymentId: paidPaymentRow?.id || null,
            refundRowId,
            rzpRefund: reconciled,
            refundableAmount,
          });
          return;
        }
      } catch {
        // ignore reconciliation lookup errors
      }

      const msg =
        err?.error?.description ||
        err?.description ||
        err?.message ||
        'Razorpay refund API request failed.';
      await this.recordRefundFailure(actor, {
        orderId: order.id,
        refundRowId,
        failureReason: msg,
        now,
      });
    }
  }

  private async reconcileExistingRazorpayRefund(rzp: any, gatewayPaymentId: string): Promise<any | null> {
    if (!rzp?.payments) return null;
    const fetcher = rzp.payments.fetchMultipleRefund || rzp.payments.fetchRefund;
    if (typeof fetcher !== 'function') return null;
    const res: any = await this.withGatewayTimeout(fetcher.call(rzp.payments, gatewayPaymentId), 10000);
    const items: any[] = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
    return items.find((r) => r && r.id && r.status !== 'failed') || items[0] || null;
  }

  private async recordRefundSuccess(
    actor: ActorContext,
    params: {
      orderId: string;
      paymentId: string | null;
      refundRowId: string;
      rzpRefund: any;
      refundableAmount: number;
    },
  ) {
    const mappedStatus = this.mapRazorpayRefundStatus(params.rzpRefund?.status);
    const now = new Date();
    const refundId = params.rzpRefund?.id || null;

    await this.dbService.withActor(actor, async (tx) => {
      await tx
        .update(schema.orderRefunds)
        .set({
          gatewayRefundId: refundId,
          status: mappedStatus,
          speedProcessed: params.rzpRefund?.speed_processed || params.rzpRefund?.speed_requested || null,
          gatewayResponse: params.rzpRefund || null,
          processedAt: mappedStatus === 'PROCESSED' ? now : null,
          updatedAt: now,
        })
        .where(eq(schema.orderRefunds.id, params.refundRowId));

      await tx
        .update(schema.orders)
        .set({
          refundStatus: mappedStatus,
          refundAmount: params.refundableAmount,
          razorpayRefundId: refundId,
          refundProcessedAt: mappedStatus === 'PROCESSED' ? now : null,
          refundFailureReason: null,
          paymentStatus: mappedStatus === 'PROCESSED' ? 'REFUNDED' : 'PAID',
          updatedAt: now,
        })
        .where(eq(schema.orders.id, params.orderId));

      if (mappedStatus === 'PROCESSED' && params.paymentId) {
        await tx
          .update(schema.payments)
          .set({ status: 'REFUNDED', updatedAt: now })
          .where(eq(schema.payments.id, params.paymentId));
      }

      await tx.insert(schema.orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId: params.orderId,
        status: 'CANCELLED',
        title: mappedStatus === 'PROCESSED' ? 'Refund Processed' : 'Refund Initiated',
        description: `Razorpay refund ${refundId || ''} (${mappedStatus}) for ₹${params.refundableAmount}.`,
        updatedBy: 'system:razorpay-refund',
      });
    });

    if (this.notificationsService) {
      const isDone = mappedStatus === 'PROCESSED';
      await this.notificationsService.emitToUser({
        userId: actor.userId,
        type: isDone ? 'REFUND_COMPLETED' : 'REFUND_INITIATED',
        category: 'payments',
        title: isDone ? 'Refund Completed' : 'Refund Initiated',
        message: isDone
          ? `Your refund for order ${params.orderId} has been processed.`
          : `Your refund for order ${params.orderId} has been initiated.`,
        resourceType: 'order',
        resourceId: params.orderId,
        actionUrl: `/orders/${params.orderId}/track`,
        dedupeKey: `${isDone ? 'refund_completed' : 'refund_initiated'}:${params.orderId}`,
        isCritical: true,
      });
    }
  }

  private async recordRefundFailure(
    actor: ActorContext,
    params: {
      orderId: string;
      refundRowId: string;
      failureReason: string;
      now?: Date;
    },
  ) {
    const now = params.now || new Date();
    await this.dbService.withActor(actor, async (tx) => {
      await tx
        .update(schema.orderRefunds)
        .set({
          status: 'FAILED',
          failureReason: params.failureReason,
          updatedAt: now,
        })
        .where(eq(schema.orderRefunds.id, params.refundRowId));

      await tx
        .update(schema.orders)
        .set({
          refundStatus: 'FAILED',
          refundFailureReason: params.failureReason,
          updatedAt: now,
        })
        .where(eq(schema.orders.id, params.orderId));

      await tx.insert(schema.orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId: params.orderId,
        status: 'CANCELLED',
        title: 'Refund Failed',
        description: params.failureReason,
        updatedBy: 'system:razorpay-refund',
      });
    });

    if (this.notificationsService) {
      await this.notificationsService.emitToUser({
        userId: actor.userId,
        type: 'REFUND_FAILED',
        category: 'payments',
        title: 'Refund Issue',
        message: `We could not complete the refund for order ${params.orderId}. Support has been notified.`,
        resourceType: 'order',
        resourceId: params.orderId,
        actionUrl: `/orders/${params.orderId}/track`,
        dedupeKey: `refund_failed:${params.orderId}`,
        isCritical: true,
      });
      await this.notificationsService.emitToAdminsByPermission('finance.view', {
        type: 'ADMIN_REFUND_FAILED',
        category: 'payments',
        title: 'Refund Failed',
        message: `Refund failed for order ${params.orderId}: ${params.failureReason}`,
        resourceType: 'order',
        resourceId: params.orderId,
        actionUrl: '/admin/orders',
        dedupeKey: `admin_refund_failed:${params.orderId}`,
        isCritical: true,
      });
    }
  }

  /**
   * Backend-controlled payment simulator for development/testing.
   * Disabled in production unless ALLOW_PAYMENT_SIMULATOR === 'true'.
   */
  async simulatePayment(
    orderId: string,
    actor: ActorContext,
    outcome: 'success' | 'failed' | 'cancelled' | 'pending',
  ) {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.ALLOW_PAYMENT_SIMULATOR !== 'true'
    ) {
      throw new ForbiddenException('Payment simulator is disabled in production.');
    }

    const ALLOWED_OUTCOMES = new Set(['success', 'failed', 'cancelled', 'pending']);
    if (!ALLOWED_OUTCOMES.has(outcome)) {
      throw new BadRequestException(`Invalid simulation outcome: ${outcome}`);
    }

    return this.dbService.withActor(actor, async (tx) => {
      const orderQuery: any = tx
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId));
      const [order] =
        typeof orderQuery.for === 'function'
          ? await orderQuery.for('update').limit(1)
          : await orderQuery.limit(1);

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }
      if (order.userId !== actor.userId && actor.role !== 'admin' && actor.role !== 'super_admin') {
        throw new ForbiddenException('Unauthorized to simulate payment for this order.');
      }
      if (order.orderStatus === 'CANCELLED') {
        throw new BadRequestException('Cannot simulate payment for a cancelled order.');
      }
      if (order.paymentStatus === 'REFUNDED') {
        throw new BadRequestException('Cannot simulate payment for a refunded order.');
      }
      if (order.paymentStatus === 'PAID') {
        return {
          simulated: true,
          testMode: true,
          outcome: 'success',
          order,
        };
      }

      const simPaymentId = `SIM_TEST_${crypto.randomUUID().slice(0, 12)}`;
      const simOrderId = `SIM_ORD_${crypto.randomUUID().slice(0, 12)}`;

      const nextPaymentStatus =
        outcome === 'success'
          ? 'PAID'
          : outcome === 'failed'
            ? 'FAILED'
            : 'PENDING';

      const nextOrderStatus =
        outcome === 'success'
          ? 'ORDER_CONFIRMED'
          : outcome === 'cancelled'
            ? 'CANCELLED'
            : 'PAYMENT_PENDING';

      const [updatedOrder] = await tx
        .update(schema.orders)
        .set({
          paymentStatus: nextPaymentStatus as any,
          orderStatus: nextOrderStatus,
          paymentReference: simPaymentId,
          updatedAt: new Date(),
        })
        .where(eq(schema.orders.id, orderId))
        .returning();

      await tx
        .update(schema.payments)
        .set({
          status: nextPaymentStatus as any,
          gatewayOrderId: simOrderId,
          gatewayPaymentId: simPaymentId,
          gatewaySignature: 'SIMULATED_TEST_SIGNATURE',
          updatedAt: new Date(),
        })
        .where(eq(schema.payments.orderId, orderId));

      await tx.insert(schema.orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId,
        status: nextOrderStatus,
        title: `[TEST/SIMULATED] Payment ${outcome.toUpperCase()}`,
        description: `Simulated payment outcome=${outcome} (Ref: ${simPaymentId}). Not a real financial transaction.`,
        updatedBy: actor.userId,
      });

      return {
        simulated: true,
        testMode: true,
        outcome,
        paymentReference: simPaymentId,
        order: updatedOrder,
      };
    }).then(async (simRes) => {
      if (this.notificationsService && simRes?.order) {
        const ord = simRes.order;
        const label = ord.orderNumber || ord.id;
        if (outcome === 'success') {
          await this.notificationsService.emitToUser({
            userId: ord.userId,
            type: 'PAYMENT_SUCCESS',
            category: 'payments',
            title: 'Payment Confirmed',
            message: `Payment for order ${label} is confirmed.`,
            resourceType: 'order',
            resourceId: ord.id,
            actionUrl: `/orders/${ord.id}/track`,
            dedupeKey: `payment_success:${ord.id}`,
            isCritical: true,
          });
        } else if (outcome === 'failed') {
          await this.notificationsService.emitToUser({
            userId: ord.userId,
            type: 'PAYMENT_FAILED',
            category: 'payments',
            title: 'Payment Failed',
            message: `Payment for order ${label} failed. You can retry checkout.`,
            resourceType: 'order',
            resourceId: ord.id,
            actionUrl: `/orders/${ord.id}/track`,
            dedupeKey: `payment_failed:${ord.id}:${simRes.paymentReference}`,
            isCritical: true,
          });
        }
      }
      return simRes;
    });
  }

  async getOrderInvoiceForActor(
    orderId: string,
    actor: ActorContext,
  ): Promise<{ invoice: OrderInvoiceData; html: string }> {
    return this.dbService.withActor(actor, async (tx) => {
      const [order] = await tx
        .select()
        .from(schema.orders)
        .where(
          or(
            eq(schema.orders.id, orderId),
            eq(schema.orders.orderNumber, orderId),
          ),
        )
        .limit(1);

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found.`);
      }
      if (order.userId !== actor.userId && !actor.isAdmin) {
        throw new ForbiddenException('You do not have permission to access this invoice.');
      }

      if (
        String(order.orderStatus || '').toUpperCase() === 'CANCELLED' &&
        !order.invoiceNumber
      ) {
        throw new BadRequestException('Invoice not available for cancelled orders');
      }

      const addr = (order.shippingAddress || {}) as Record<string, any>;
      const buyerAddressParts = [
        addr.addressLine1,
        addr.addressLine2,
        addr.city,
      ]
        .filter(Boolean)
        .join(', ');
      if (!buyerAddressParts && !addr.state && !addr.pincode) {
        throw new BadRequestException('Order delivery address is incomplete for invoicing.');
      }

      let invoiceNumber = order.invoiceNumber;
      let invoiceIssuedAt = order.invoiceIssuedAt;
      if (!invoiceNumber) {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1;
        const fyStart = month >= 4 ? year : year - 1;
        const fyPrefix = `INV/${fyStart}-${String((fyStart + 1) % 100).padStart(2, '0')}/`;

        const countRows = await tx
          .select({ count: sql<number>`count(*)` })
          .from(schema.orders)
          .where(sql`${schema.orders.invoiceNumber} LIKE ${fyPrefix + '%'}`);
        const nextSeq = Number(countRows[0]?.count || 0) + 1;
        invoiceNumber = `${fyPrefix}${String(nextSeq).padStart(5, '0')}`;
        invoiceIssuedAt = now;

        await tx
          .update(schema.orders)
          .set({
            invoiceNumber,
            invoiceIssuedAt,
            updatedAt: now,
          })
          .where(eq(schema.orders.id, order.id));
      }

      const [taxRow] = await tx.select().from(schema.taxSettings).limit(1);
      const taxMeta = (taxRow || {}) as Record<string, any>;
      const sellerState = String(taxMeta.state || '').trim();
      const buyerState = String(addr.state || '').trim();
      const isIntraState =
        Boolean(sellerState && buyerState) &&
        sellerState.toLowerCase() === buyerState.toLowerCase();

      const rawItems = await tx
        .select()
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, order.id));

      const gstRate = Number((order as any).taxRatePercent ?? taxRow?.gstRate ?? 18);
      const items = rawItems.map((it: any, idx: number) => {
        const qty = Number(it.quantity || 1);
        const unitPrice = Number(it.unitPrice || 0);
        const taxableValue = Number((unitPrice * qty).toFixed(2));
        const gstAmt = Number(((taxableValue * gstRate) / 100).toFixed(2));
        return {
          index: idx + 1,
          description: [it.productName || 'NFC Card', it.variantName].filter(Boolean).join(' — '),
          hsnSac: String(taxMeta.hsnCode || '852352'),
          quantity: qty,
          unitPriceInr: unitPrice,
          taxableValueInr: taxableValue,
          gstRatePercent: gstRate,
          gstAmountInr: gstAmt,
          lineTotalInr: Number((taxableValue + gstAmt).toFixed(2)),
        };
      });

      const subtotalInr = Number(order.subtotal ?? order.totalAmount ?? 0);
      const discountInr = Number(order.discountAmount ?? 0);
      const shippingInr = Number((order as any).shippingFee ?? 0);
      const totalTaxInr = Number(order.taxAmount ?? 0);
      const grandTotalInr = Number(order.totalAmount ?? 0);
      const computedSum = Number(
        (subtotalInr - discountInr + shippingInr + totalTaxInr).toFixed(2),
      );
      const roundOffInr = Number((grandTotalInr - computedSum).toFixed(2));

      const cgstInr = isIntraState ? Number((totalTaxInr / 2).toFixed(2)) : 0;
      const sgstInr = isIntraState ? Number((totalTaxInr - cgstInr).toFixed(2)) : 0;
      const igstInr = isIntraState ? 0 : totalTaxInr;

      const missingConfig = !taxRow?.gstin || !taxMeta.legalName
        ? 'Seller GSTIN or legal name is not configured in Admin Tax & GST Settings.'
        : null;

      const invoice: OrderInvoiceData = {
        invoiceNumber,
        invoiceDate: formatInvoiceDate(invoiceIssuedAt || order.createdAt),
        orderNumber: order.orderNumber,
        orderDate: formatInvoiceDate(order.createdAt),
        paymentMode:
          String(order.paymentMethod || '').toUpperCase() === 'COD'
            ? 'COD'
            : 'Online',
        paymentStatus: (() => {
          const raw = String(order.paymentStatus || 'PENDING').toUpperCase();
          if (raw === 'COD_PENDING') return 'Pay on delivery';
          if (raw === 'PAID') return 'Paid';
          if (raw === 'PENDING') return 'Pending';
          if (raw === 'FAILED') return 'Failed';
          if (raw === 'REFUNDED') return 'Refunded';
          return raw;
        })(),
        seller: {
          legalName: String(taxMeta.legalName || ''),
          address: String(taxMeta.registeredAddress || ''),
          gstin: taxRow?.gstin || '',
          state: sellerState,
          stateCode: String(taxMeta.stateCode || ''),
          email: String(taxMeta.supportEmail || ''),
          phone: String(taxMeta.supportPhone || ''),
          terms: String(taxMeta.invoiceTerms || ''),
          missingConfigWarning: missingConfig,
        },
        buyer: {
          name: String(addr.fullName || 'Customer'),
          phone: String(addr.phone || ''),
          email: String(addr.email || ''),
          address: buyerAddressParts || String(addr.city || ''),
          state: buyerState,
          pincode: String(addr.pincode || addr.postalCode || addr.zip || ''),
          stateCode: String(addr.stateCode || ''),
        },
        items,
        isIntraState,
        gstRatePercent: gstRate,
        subtotalInr,
        discountInr,
        couponCode: order.couponCode || null,
        shippingInr,
        cgstInr,
        sgstInr,
        igstInr,
        totalTaxInr,
        roundOffInr,
        grandTotalInr,
        amountInWords: amountToIndianWords(grandTotalInr),
      };

      return { invoice, html: buildInvoiceHtml(invoice) };
    });
  }

  async getOrderInvoicePdfForActor(
    orderId: string,
    actor: ActorContext,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const { invoice } = await this.getOrderInvoiceForActor(orderId, actor);
    const buffer = await renderInvoicePdfBuffer(invoice);
    const safeOrderNum = (invoice.orderNumber || orderId).replace(/[^A-Za-z0-9_-]/g, '');
    return { buffer, filename: `${safeOrderNum}.pdf` };
  }
}
