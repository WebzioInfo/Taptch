import React from 'react';
import {
  User,
  CreditCard,
  Package,
  MapPin,
  Receipt,
  Truck,
  ExternalLink,
  AlertCircle,
  Clock,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { Modal } from '../ui/modal';
import { Button } from '../ui/button';
import { ModalContentSkeleton } from '../ui/loading';
import { StatusBadge } from '../ui/status-badge';
import { CARD_STATUS_LABELS, normalizeCardStatus } from '../../lib/card-status';
import { NfcCardArtwork } from '../cards/NfcCardArtwork';
import { parseOrderSnapshotToCardDesign } from '../../types/cardDesign';

export interface OrderDetailItemCard {
  id: string;
  orderItemId?: string | null;
  unitIndex?: number | null;
  productId?: string | null;
  productName?: string | null;
  variantName?: string | null;
  material?: string | null;
  colorName?: string | null;
  color?: string | null;
  cardCode: string | null;
  status: string;
  profileAssignmentStatus?: string | null;
  profileId?: string | null;
  profile?: {
    id: string;
    name?: string;
    displayName?: string;
    slug: string;
    profileType: string;
    avatarUrl?: string | null;
  } | null;
  redirectToken?: string | null;
  nfcUrl?: string | null;
  cardUrl?: string | null;
  profileUsername?: string | null;
  previewFrontUrl?: string | null;
  previewBackUrl?: string | null;
  tapCount?: number | null;
}

export interface OrderDetailItem {
  id: string;
  productId?: string;
  productName?: string;
  variantName?: string | null;
  material?: string | null;
  colorName?: string | null;
  color?: string | null;
  finish?: string | null;
  imageUrl?: string | null;
  designPreviewUrl?: string | null;
  previewFrontUrl?: string | null;
  unitPrice?: number;
  quantity: number;
  total?: number;
  product?: {
    id: string;
    name: string;
    material: string;
    colorName?: string | null;
    color?: string | null;
    finish?: string | null;
    imageUrl?: string | null;
  } | null;
  attachedProfile?: {
    id: string;
    name?: string;
    displayName?: string;
    slug: string;
    profileType: string;
  } | null;
  cards?: OrderDetailItemCard[];
  customization?: {
    cardName?: string | null;
    cardTitle?: string | null;
    customText?: string | null;
    finish?: string | null;
    color?: string | null;
  } | null;
}

export interface OrderDetailPayment {
  id: string;
  paymentMethod: string;
  amount: number;
  currency?: string;
  status: string;
  gatewayOrderId?: string | null;
  gatewayPaymentId?: string | null;
  errorMessage?: string | null;
  metadata?: {
    refundStatus?: string;
    refundId?: string;
    refundAmountInr?: number;
    razorpayMethod?: string;
  } | null;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderDetailsData {
  id: string;
  orderNumber: string;
  orderType?: string;
  material: string;
  quantity: number;
  subtotal?: number;
  discountAmount?: number;
  couponCode?: string | null;
  shippingCost?: number;
  taxAmount?: number;
  taxRate?: number | null;
  taxMethod?: string | null;
  taxLabel?: string | null;
  totalAmount: number;
  currency: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod?: string;
  paymentReference?: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  notes?: string | null;
  internalNotes: string | null;
  createdAt: string;
  updatedAt?: string;
  user?: {
    id: string;
    name: string;
    email: string;
    phoneNumber?: string | null;
    accountType?: 'personal' | 'business' | string | null;
    business?: string | null;
    place?: string | null;
  } | null;
  shippingAddress?: {
    recipientName?: string;
    phone?: string;
    email?: string;
    whatsappNumber?: string;
    street?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
    deliveryInstructions?: string;
  } | null;
  items?: OrderDetailItem[];
  assignedCards?: OrderDetailItemCard[];
  attachedProfile?: {
    id: string;
    name?: string;
    displayName?: string;
    slug: string;
    profileType: string;
  } | null;
  payment?: OrderDetailPayment | null;
  allPayments?: OrderDetailPayment[];
  cancellationReason?: string | null;
  cancellationNote?: string | null;
  cancelledAt?: string | null;
  refundStatus?: string | null;
  refundAmount?: number | null;
  razorpayRefundId?: string | null;
  refundInitiatedAt?: string | null;
  refundProcessedAt?: string | null;
  refundFailureReason?: string | null;
  statusHistory?: Array<{
    id: string;
    status: string;
    title: string;
    description: string | null;
    createdAt: string;
  }>;
}

interface OrderDetailsModalProps {
  open: boolean;
  onClose: () => void;
  order: OrderDetailsData | undefined;
  isLoading: boolean;
  isError?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onViewCustomer: (user: { id: string; email: string }) => void;
  onViewCard: (query: string) => void;
  onOpenFulfillment?: () => void;
}

function formatINR(value: number | undefined | null): string {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

function formatDateTime(value: string | undefined | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatPaymentMethod(method: string | undefined | null): string {
  switch ((method || '').toLowerCase()) {
    case 'cod':
      return 'Cash on Delivery (COD)';
    case 'razorpay':
      return 'Razorpay';
    case 'upi':
      return 'UPI';
    case 'offline':
      return 'Offline / Admin Issued';
    default:
      return method ? method.toUpperCase() : 'Not specified';
  }
}

function formatAssignmentStatus(status: string | undefined | null): string {
  switch (status) {
    case 'ACTIVE':
      return 'Active';
    case 'ACTIVATION_PENDING':
      return 'Awaiting Activation';
    case 'PROFILE_ATTACHED':
      return 'Profile Attached';
    case 'PROFILE_SETUP_IN_PROGRESS':
      return 'Setup In Progress';
    case 'AWAITING_PROFILE':
      return 'Awaiting Profile';
    default:
      return status ? status.replace(/_/g, ' ') : 'Unassigned';
  }
}

export function OrderDetailsModal({
  open,
  onClose,
  order,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  onViewCustomer,
  onViewCard,
  onOpenFulfillment,
}: OrderDetailsModalProps) {
  const isCod = (order?.paymentMethod || order?.payment?.paymentMethod || '').toLowerCase() === 'cod';
  const isPaid = order?.paymentStatus === 'PAID' || order?.paymentStatus === 'COD_COLLECTED';
  const isRefunded = order?.paymentStatus === 'REFUNDED';
  const transactionId =
    !isCod
      ? order?.payment?.gatewayPaymentId || order?.paymentReference || null
      : null;

  const items = order?.items ?? [];
  const allAssignedCards = order?.assignedCards ?? [];
  // Cards already shown under a specific item vs unlinked cards
  const itemIds = new Set(items.map((it) => it.id));
  const unlinkedCards = allAssignedCards.filter(
    (c) => !c.orderItemId || !itemIds.has(c.orderItemId),
  );

  const subtotal =
    order?.subtotal !== undefined && order.subtotal > 0
      ? order.subtotal
      : items.reduce((sum, it) => sum + Number(it.total ?? (it.unitPrice || 0) * it.quantity), 0);
  const discountAmount = Number(order?.discountAmount || 0);
  const shippingCost = Number(order?.shippingCost || 0);
  const taxAmount = Number(order?.taxAmount || 0);
  const totalAmount = Number(order?.totalAmount || 0);

  const addr = order?.shippingAddress;
  const addressLines = addr
    ? [
      addr.street,
      addr.addressLine2,
      [addr.city, addr.state].filter(Boolean).join(', '),
      [addr.postalCode, addr.country].filter(Boolean).join(' · '),
    ].filter(Boolean)
    : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="sm:max-w-[960px]"
      title={order ? `Order #${order.orderNumber}` : 'Order Details'}
      subtitle={order ? `Placed on ${formatDateTime(order.createdAt)}` : undefined}
      headerBadge={
        order ? (
          <div className="flex items-center gap-1.5">
            <StatusBadge status={order.orderStatus} />
            <StatusBadge status={order.paymentStatus} />
          </div>
        ) : undefined
      }
      footer={
        <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="text-[11px] text-[var(--ink-muted)]">
            {order ? `Order ID: ${order.id}` : ''}
          </div>
          <div className="flex items-center justify-end gap-2">
            {order && onOpenFulfillment && (
              <Button variant="accent" size="sm" onClick={onOpenFulfillment}>
                <Truck className="w-3.5 h-3.5 mr-1.5" />
                Update Fulfillment
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      {isLoading ? (
        <ModalContentSkeleton rows={6} />
      ) : isError || !order ? (
        <div className="p-4 rounded-[12px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage || 'Unable to load order details.'}</span>
          </div>
          {onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-5 text-xs">
          {/* Section A: Order Header Summary Strip */}
          <section
            aria-label="Order Header"
            className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-[12px] bg-[var(--bg-raised)] border border-[var(--border)]"
          >
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Order Number</div>
              <div className="font-mono font-semibold text-[var(--ink)] mt-0.5 break-all">
                #{order.orderNumber}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Created</div>
              <div className="font-medium text-[var(--ink)] mt-0.5">
                {formatDateTime(order.createdAt)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Order &amp; Payment</div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <StatusBadge status={order.orderStatus} />
                <StatusBadge status={order.paymentStatus} />
              </div>
            </div>
            <div className="sm:text-right">
              <div className="text-[11px] text-[var(--ink-muted)]">Total Amount</div>
              <div className="text-base font-bold text-[var(--ink)] tabular-nums mt-0.5">
                {formatINR(totalAmount)}
              </div>
            </div>
          </section>

          {/* Two-column responsive grid for Customer, Payment, Shipping, Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left / Main column: Items & NFC Cards + Timeline */}
            <div className="lg:col-span-7 space-y-5">
              {/* Section C: Order Items & NFC Card Details */}
              <section
                aria-label="Order Items and NFC Cards"
                className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-raised)] flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                    <Package className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>Order Items &amp; NFC Card Details</span>
                  </div>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    {items.length > 0 ? `${items.length} item${items.length > 1 ? 's' : ''}` : `${order.quantity} unit${order.quantity > 1 ? 's' : ''}`}
                    {allAssignedCards.length > 0 ? ` · ${allAssignedCards.length} card${allAssignedCards.length > 1 ? 's' : ''}` : ''}
                  </span>
                </div>

                <div className="divide-y divide-[var(--border)]">
                  {items.length > 0 ? (
                    items.map((item) => {
                      const imgSrc =
                        item.imageUrl ||
                        item.previewFrontUrl ||
                        item.designPreviewUrl ||
                        item.product?.imageUrl ||
                        null;
                      const materialLabel = (
                        item.material ||
                        item.product?.material ||
                        order.material ||
                        'pvc'
                      ).toUpperCase();
                      const finishLabel = item.finish || item.product?.finish || null;
                      const colorName = item.colorName || item.product?.colorName || null;
                      const colorHex = item.color || item.product?.color || null;
                      const itemUnitPrice =
                        item.unitPrice !== undefined
                          ? item.unitPrice
                          : item.total && item.quantity
                            ? item.total / item.quantity
                            : 0;
                      const itemSubtotal =
                        item.total !== undefined
                          ? item.total
                          : itemUnitPrice * item.quantity;
                      const itemCards = item.cards ?? [];
                      const itemDesign = parseOrderSnapshotToCardDesign(item);

                      return (
                        <div key={item.id} className="p-4 space-y-3">
                          <div className="flex items-start gap-3">
                            {itemDesign ? (
                              <NfcCardArtwork
                                side="front"
                                design={itemDesign}
                                size="xs"
                                allowFlip={true}
                                className="shrink-0"
                              />
                            ) : imgSrc ? (
                              <img
                                src={imgSrc}
                                alt={item.productName || 'NFC Card'}
                                className="w-16 h-11 rounded-[8px] object-cover border border-[var(--border)] bg-[var(--bg-raised)] shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-11 rounded-[8px] border border-[var(--border)] bg-[var(--bg-raised)] flex items-center justify-center shrink-0 text-[var(--ink-muted)]">
                                <CreditCard className="w-5 h-5" />
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-semibold text-[var(--ink)] text-[13px]">
                                    {item.productName || item.product?.name || 'Custom NFC Card'}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-[11px] text-[var(--ink-muted)]">
                                    <span className="px-1.5 py-0.5 rounded bg-[var(--bg-raised)] border border-[var(--border)] font-medium text-[var(--ink)]">
                                      {materialLabel}
                                    </span>
                                    {item.variantName && <span>Variant: {item.variantName}</span>}
                                    {finishLabel && <span>Finish: {finishLabel}</span>}
                                    {(colorName || colorHex) && (
                                      <span className="inline-flex items-center gap-1">
                                        {colorHex && (
                                          <span
                                            className="w-2.5 h-2.5 rounded-full border border-[var(--border-strong)] inline-block"
                                            style={{ backgroundColor: colorHex }}
                                          />
                                        )}
                                        <span>{colorName || colorHex}</span>
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <div className="font-semibold text-[var(--ink)] tabular-nums">
                                    {formatINR(itemSubtotal)}
                                  </div>
                                  <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                                    {item.quantity} × {formatINR(itemUnitPrice)}
                                  </div>
                                </div>
                              </div>

                              {/* Customization & Item-level Profile */}
                              {(item.customization?.cardName ||
                                item.customization?.cardTitle ||
                                item.customization?.customText ||
                                item.attachedProfile) && (
                                  <div className="mt-2 pt-2 border-t border-[var(--border)]/60 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--ink-muted)]">
                                    {item.customization?.cardName && (
                                      <span>
                                        Card Name:{' '}
                                        <strong className="text-[var(--ink)] font-medium">
                                          {item.customization.cardName}
                                        </strong>
                                      </span>
                                    )}
                                    {item.customization?.cardTitle && (
                                      <span>
                                        Title:{' '}
                                        <strong className="text-[var(--ink)] font-medium">
                                          {item.customization.cardTitle}
                                        </strong>
                                      </span>
                                    )}
                                    {item.attachedProfile && (
                                      <span>
                                        Linked Profile:{' '}
                                        <strong className="text-[var(--ink)] font-medium">
                                          {item.attachedProfile.displayName || item.attachedProfile.name} (/
                                          {item.attachedProfile.slug})
                                        </strong>
                                      </span>
                                    )}
                                  </div>
                                )}
                            </div>
                          </div>

                          {/* Physical NFC Cards allocated to this item */}
                          {itemCards.length > 0 && (
                            <div className="pl-0 sm:pl-4 space-y-2">
                              <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                                Allocated Physical NFC Cards ({itemCards.length})
                              </div>
                              <div className="space-y-1.5">
                                {itemCards.map((card, idx) => (
                                  <CardAllocationRow
                                    key={card.id}
                                    card={card}
                                    index={idx}
                                    onViewCard={onViewCard}
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-4 text-[var(--ink-muted)]">
                      <div className="font-medium text-[var(--ink)]">
                        {order.material?.toUpperCase()} NFC Card ×{order.quantity}
                      </div>
                      <div className="text-[11px] mt-0.5">
                        {order.attachedProfile
                          ? `Linked Profile: ${order.attachedProfile.displayName || order.attachedProfile.name} (/${order.attachedProfile.slug})`
                          : 'Legacy or admin-issued order without itemized breakdown.'}
                      </div>
                    </div>
                  )}

                  {/* Any allocated cards not linked to a specific orderItemId */}
                  {unlinkedCards.length > 0 && (
                    <div className="p-4 space-y-2 bg-[var(--bg-raised)]/40">
                      <div className="text-[11px] font-semibold text-[var(--ink)]">
                        Allocated NFC Cards ({unlinkedCards.length})
                      </div>
                      <div className="space-y-1.5">
                        {unlinkedCards.map((card, idx) => (
                          <CardAllocationRow
                            key={card.id}
                            card={card}
                            index={idx}
                            onViewCard={onViewCard}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {allAssignedCards.length === 0 && (
                    <div className="px-4 py-3 bg-[var(--bg-raised)]/30 text-[11px] text-[var(--ink-muted)] flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>No physical NFC cards have been allocated to this order yet.</span>
                    </div>
                  )}
                </div>
              </section>

              {/* Status History Timeline */}
              {order.statusHistory && order.statusHistory.length > 0 && (
                <section
                  aria-label="Order Timeline"
                  className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-raised)] flex items-center gap-2 font-semibold text-[var(--ink)]">
                    <CheckCircle2 className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>Order Timeline</span>
                  </div>
                  <div className="p-4 space-y-3">
                    {order.statusHistory.map((ev) => (
                      <div key={ev.id} className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--ink)]">{ev.title}</div>
                          {ev.description && (
                            <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                              {ev.description}
                            </div>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] whitespace-nowrap shrink-0">
                          {formatDateTime(ev.createdAt)}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Right / Sidebar column: Customer, Payment, Shipping, Financial Summary */}
            <div className="lg:col-span-5 space-y-5">
              {/* Section B: Customer Information */}
              <section
                aria-label="Customer Information"
                className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-raised)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                    <User className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>Customer Information</span>
                  </div>
                  {order.user && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        onViewCustomer({ id: order.user!.id, email: order.user!.email })
                      }
                    >
                      View Customer
                    </Button>
                  )}
                </div>
                <div className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--ink)] text-[13px]">
                      {order.user?.name || 'Unknown Customer'}
                    </span>
                    {order.user?.accountType && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-[var(--bg-raised)] border border-[var(--border)] text-[var(--ink)]">
                        {order.user.accountType === 'business' && (
                          <Building2 className="w-2.5 h-2.5 text-[var(--accent-text)]" />
                        )}
                        {order.user.accountType}
                      </span>
                    )}
                  </div>
                  {order.user?.business && (
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      Business: <span className="text-[var(--ink)]">{order.user.business}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--ink-muted)]">Email</span>
                      <span className="text-[var(--ink)] font-medium break-all text-right">
                        {order.user?.email || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--ink-muted)]">Phone</span>
                      <span className="text-[var(--ink)] font-medium text-right">
                        {order.user?.phoneNumber || order.shippingAddress?.phone || 'Not provided'}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Section D: Payment Information */}
              <section
                aria-label="Payment Information"
                className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-raised)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                    <CreditCard className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>Payment Information</span>
                  </div>
                  <StatusBadge status={order.paymentStatus} />
                </div>
                <div className="p-4 space-y-2 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">Method</span>
                    <span className="font-medium text-[var(--ink)]">
                      {formatPaymentMethod(order.paymentMethod || order.payment?.paymentMethod)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">Amount</span>
                    <span className="font-semibold text-[var(--ink)] tabular-nums">
                      {formatINR(order.payment?.amount ?? totalAmount)} ({order.payment?.currency || order.currency || 'INR'})
                    </span>
                  </div>
                  {order.payment?.gatewayOrderId && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--ink-muted)]">Razorpay Order ID</span>
                      <span className="font-mono text-[var(--ink)] break-all text-right">
                        {order.payment.gatewayOrderId}
                      </span>
                    </div>
                  )}
                  {transactionId && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--ink-muted)]">Payment ID</span>
                      <span className="font-mono text-[var(--ink)] break-all text-right">
                        {transactionId}
                      </span>
                    </div>
                  )}
                  {isCod && !isPaid && !isRefunded && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--ink-muted)]">COD Amount Due</span>
                      <span className="font-semibold text-amber-500 tabular-nums">
                        {formatINR(totalAmount)}
                      </span>
                    </div>
                  )}
                  {(isPaid || order.payment?.createdAt) && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--ink-muted)]">
                        {isPaid ? 'Paid / Recorded' : 'Initiated'}
                      </span>
                      <span className="text-[var(--ink)]">
                        {formatDateTime(order.payment?.updatedAt || order.payment?.createdAt || order.createdAt)}
                      </span>
                    </div>
                  )}
                  {(isRefunded || order.orderStatus === 'CANCELLED' || order.refundStatus) && (
                    <div className="mt-2 pt-2 border-t border-[var(--border)] space-y-1.5">
                      {order.orderStatus === 'CANCELLED' && (
                        <>
                          <div className="flex justify-between gap-2">
                            <span className="text-[var(--ink-muted)]">Cancellation Reason</span>
                            <span className="text-[var(--ink)] font-medium text-right">
                              {order.cancellationReason || 'Cancelled'}
                              {order.cancellationNote ? ` (${order.cancellationNote})` : ''}
                            </span>
                          </div>
                          {order.cancelledAt && (
                            <div className="flex justify-between gap-2">
                              <span className="text-[var(--ink-muted)]">Cancelled At</span>
                              <span className="text-[var(--ink)]">{formatDateTime(order.cancelledAt)}</span>
                            </div>
                          )}
                        </>
                      )}
                      {order.refundStatus && order.refundStatus !== 'NOT_REQUIRED' && (
                        <>
                          <div className="flex justify-between gap-2">
                            <span className="text-[var(--ink-muted)]">Refund Status</span>
                            <span className="font-semibold text-[var(--ink)]">{order.refundStatus}</span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[var(--ink-muted)]">Refund Amount</span>
                            <span className="font-semibold text-[var(--ink)] tabular-nums">
                              {formatINR(order.refundAmount ?? totalAmount)}
                            </span>
                          </div>
                          {order.razorpayRefundId && (
                            <div className="flex justify-between gap-2">
                              <span className="text-[var(--ink-muted)]">Razorpay Refund ID</span>
                              <span className="font-mono text-[var(--ink)] break-all text-right">
                                {order.razorpayRefundId}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                      {isRefunded && !order.refundStatus && (
                        <div className="p-2 rounded-[8px] bg-[var(--bg-raised)] border border-[var(--border)] text-[var(--ink-muted)]">
                          This order has been marked as refunded ({formatINR(totalAmount)}).
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>

              {/* Section E: Shipping Information */}
              <section
                aria-label="Shipping Information"
                className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-raised)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                    <MapPin className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>Shipping Information</span>
                  </div>
                  <StatusBadge status={order.orderStatus} />
                </div>
                <div className="p-4 space-y-2.5 text-[11px]">
                  {addr && (addr.recipientName || addressLines.length > 0) ? (
                    <div className="space-y-1">
                      <div className="font-semibold text-[var(--ink)] text-xs">
                        {addr.recipientName || order.user?.name || 'Recipient'}
                      </div>
                      {addr.phone && (
                        <div className="text-[var(--ink-muted)]">Phone: {addr.phone}</div>
                      )}
                      {addressLines.length > 0 && (
                        <p className="text-[var(--ink-muted)] leading-relaxed">
                          {addressLines.join(', ')}
                        </p>
                      )}
                      {addr.deliveryInstructions && (
                        <div className="text-[var(--ink-muted)] italic">
                          Note: {addr.deliveryInstructions}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-[var(--ink-muted)]">No shipping address recorded.</div>
                  )}

                  <div className="pt-2 border-t border-[var(--border)] space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--ink-muted)]">Courier</span>
                      <span className="font-medium text-[var(--ink)]">
                        {order.courierName || 'Not assigned'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--ink-muted)]">Tracking Number</span>
                      <span className="font-mono text-[var(--ink)]">
                        {order.trackingNumber || '—'}
                      </span>
                    </div>
                    {order.trackingUrl && (
                      <div className="flex justify-end">
                        <a
                          href={order.trackingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--accent-text)] hover:underline font-medium"
                        >
                          Track Shipment
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Section F: Order Financial Summary */}
              <section
                aria-label="Order Summary"
                className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-raised)] flex items-center gap-2 font-semibold text-[var(--ink)]">
                  <Receipt className="w-4 h-4 text-[var(--accent-text)]" />
                  <span>Order Summary</span>
                </div>
                <div className="p-4 space-y-2 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">Subtotal</span>
                    <span className="text-[var(--ink)] tabular-nums">{formatINR(subtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--ink-muted)]">
                        Discount{order.couponCode ? ` (${order.couponCode})` : ''}
                      </span>
                      <span className="text-emerald-500 tabular-nums">-{formatINR(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">Shipping</span>
                    <span className="text-[var(--ink)] tabular-nums">
                      {shippingCost > 0 ? formatINR(shippingCost) : 'FREE (₹0)'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">
                      {order.taxLabel || 'Tax / GST'}
                      {order.taxRate != null && order.taxRate > 0
                        ? ` (${order.taxRate}%${order.taxMethod === 'inclusive' ? ' incl.' : ''})`
                        : ''}
                    </span>
                    <span className="text-[var(--ink)] tabular-nums">{formatINR(taxAmount)}</span>
                  </div>
                  <div className="pt-2 border-t border-[var(--border)] flex justify-between gap-2 text-xs font-bold text-[var(--ink)]">
                    <span>Order Total</span>
                    <span className="tabular-nums">{formatINR(totalAmount)}</span>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function CardAllocationRow({
  card,
  index,
  onViewCard,
}: {
  card: OrderDetailItemCard;
  index: number;
  onViewCard: (query: string) => void;
}) {
  const normalizedStatus = normalizeCardStatus(card.status);
  const identifier = card.cardCode || card.redirectToken || null;
  const profileLabel = card.profile
    ? `${card.profile.displayName || card.profile.name} (/${card.profile.slug})`
    : card.profileUsername
      ? `/${card.profileUsername}`
      : 'Unassigned';

  return (
    <div className="p-2.5 rounded-[8px] bg-[var(--bg-raised)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px]">
      <div className="space-y-0.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[var(--ink-muted)] font-medium">
            Card #{card.unitIndex ?? index + 1}
          </span>
          {identifier ? (
            <button
              type="button"
              onClick={() => onViewCard(identifier)}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border)] font-mono font-semibold text-[var(--ink)] hover:border-[var(--accent)]"
            >
              <CreditCard className="w-3 h-3 text-[var(--accent-text)]" />
              {identifier}
            </button>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--ink-muted)]">
              Pending Allocation
            </span>
          )}
          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--ink)]">
            {CARD_STATUS_LABELS[normalizedStatus]}
          </span>
          {card.profileAssignmentStatus && (
            <span className="text-[var(--ink-muted)]">
              · {formatAssignmentStatus(card.profileAssignmentStatus)}
            </span>
          )}
        </div>
        <div className="text-[var(--ink-muted)] truncate">
          Profile: <span className="text-[var(--ink)]">{profileLabel}</span>
          {card.material ? ` · ${card.material.toUpperCase()}` : ''}
          {card.colorName ? ` · ${card.colorName}` : ''}
        </div>
      </div>
    </div>
  );
}
