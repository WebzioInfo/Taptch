import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  Lock,
  Truck,
} from 'lucide-react';
import { Modal } from '../ui/modal';
import { Button } from '../ui/button';
import { StatusBadge } from '../ui/status-badge';

export interface SequentialStageInfo {
  key: 'ORDER_CONFIRMED' | 'CARD_PRODUCTION' | 'CARD_READY' | 'DISPATCHED' | 'DELIVERED';
  label: string;
  description: string;
}

export const ORDER_LIFECYCLE_STAGES: readonly SequentialStageInfo[] = [
  {
    key: 'ORDER_CONFIRMED',
    label: 'Confirmed',
    description: 'Order has been accepted and confirmed.',
  },
  {
    key: 'CARD_PRODUCTION',
    label: 'Processing (In Production)',
    description: 'Product preparation or card production is underway.',
  },
  {
    key: 'CARD_READY',
    label: 'Ready for Dispatch',
    description: 'Order is prepared and ready for shipment.',
  },
  {
    key: 'DISPATCHED',
    label: 'Shipped (Dispatched)',
    description: 'Order has been handed over to the shipping carrier.',
  },
  {
    key: 'DELIVERED',
    label: 'Delivered',
    description: 'Customer has received the order.',
  },
] as const;

const NEXT_STAGE_MAP: Record<string, SequentialStageInfo['key'] | null> = {
  ORDER_PLACED: 'ORDER_CONFIRMED',
  PAYMENT_PENDING: 'ORDER_CONFIRMED',
  ON_HOLD: 'ORDER_CONFIRMED',
  ORDER_CONFIRMED: 'CARD_PRODUCTION',
  DESIGN_REVIEW: 'CARD_PRODUCTION',
  CARD_PRODUCTION: 'CARD_READY',
  CARD_READY: 'DISPATCHED',
  DISPATCHED: 'DELIVERED',
  IN_TRANSIT: 'DELIVERED',
  OUT_FOR_DELIVERY: 'DELIVERED',
  DELIVERED: null,
  CANCELLED: null,
};

const STAGE_LABEL_MAP: Record<string, string> = {
  ORDER_PLACED: 'Order Placed',
  PAYMENT_PENDING: 'Payment Pending',
  ON_HOLD: 'On Hold',
  ORDER_CONFIRMED: 'Confirmed',
  DESIGN_REVIEW: 'Design Review',
  CARD_PRODUCTION: 'Processing (In Production)',
  CARD_READY: 'Ready for Dispatch',
  DISPATCHED: 'Shipped (Dispatched)',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export function getNextOrderStage(currentStatus: string): SequentialStageInfo | null {
  const nextKey = NEXT_STAGE_MAP[currentStatus] ?? null;
  if (!nextKey) return null;
  return ORDER_LIFECYCLE_STAGES.find((s) => s.key === nextKey) ?? null;
}

export function getStageLabel(status: string): string {
  return STAGE_LABEL_MAP[status] || status;
}

export interface OrderUpdateTarget {
  id: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod?: string;
  courierName: string | null;
  trackingNumber: string | null;
}

interface OrderStatusUpdateModalProps {
  order: OrderUpdateTarget | null;
  onClose: () => void;
  onAdvanceStage: (payload: {
    orderId: string;
    orderStatus: string;
    expectedCurrentStatus: string;
    courierName?: string;
    trackingNumber?: string;
  }) => void;
  onCancelOrder: (payload: {
    orderId: string;
    reason: string;
    confirmDispatchedReturn: boolean;
    expectedCurrentStatus: string;
  }) => void;
  isAdvancing: boolean;
  isCancelling: boolean;
  errorMessage?: string | null;
}

export function OrderStatusUpdateModal({
  order,
  onClose,
  onAdvanceStage,
  onCancelOrder,
  isAdvancing,
  isCancelling,
  errorMessage,
}: OrderStatusUpdateModalProps) {
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [confirmAdvance, setConfirmAdvance] = useState(false);

  // Separate cancellation workflow state
  const [showCancelPanel, setShowCancelPanel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [confirmDispatchedReturn, setConfirmDispatchedReturn] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    if (!order) return;
    setCourierName(order.courierName || '');
    setTrackingNumber(order.trackingNumber || '');
    setConfirmAdvance(false);
    setShowCancelPanel(false);
    setCancelReason('');
    setConfirmDispatchedReturn(false);
    setConfirmCancel(false);
  }, [order?.id, order?.orderStatus]);

  if (!order) return null;

  const currentStageLabel = getStageLabel(order.orderStatus);
  const nextStage = getNextOrderStage(order.orderStatus);
  const isDelivered = order.orderStatus === 'DELIVERED';
  const isCancelled = order.orderStatus === 'CANCELLED';
  const isTerminal = isDelivered || isCancelled;
  const isDispatched =
    order.orderStatus === 'DISPATCHED' ||
    order.orderStatus === 'IN_TRANSIT' ||
    order.orderStatus === 'OUT_FOR_DELIVERY';

  const requiresShippingDetails = nextStage?.key === 'DISPATCHED';
  const shippingMissing =
    requiresShippingDetails && (!courierName.trim() || !trackingNumber.trim());

  const currentIndex = ORDER_LIFECYCLE_STAGES.findIndex((s) => s.key === order.orderStatus);
  const isBusy = isAdvancing || isCancelling;

  const isPaidOrCollected =
    order.paymentStatus === 'PAID' || order.paymentStatus === 'COD_COLLECTED';
  const isCodPending =
    (order.paymentMethod || '').toLowerCase() === 'cod' ||
    order.paymentStatus === 'COD_PENDING';

  const canSubmitCancel =
    cancelReason.trim().length >= 3 &&
    confirmCancel &&
    (!isDispatched || confirmDispatchedReturn) &&
    !isBusy;

  return (
    <Modal
      open={Boolean(order)}
      onClose={onClose}
      size="md"
      title={`Update Order #${order.orderNumber}`}
      subtitle="Strict step-by-step order progression"
      headerBadge={<StatusBadge status={order.orderStatus} />}
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={isBusy}>
            Close
          </Button>
          {!showCancelPanel && nextStage && (
            <Button
              variant="accent"
              size="sm"
              disabled={isBusy || !confirmAdvance || shippingMissing}
              onClick={() =>
                onAdvanceStage({
                  orderId: order.id,
                  orderStatus: nextStage.key,
                  expectedCurrentStatus: order.orderStatus,
                  courierName: courierName.trim() || undefined,
                  trackingNumber: trackingNumber.trim() || undefined,
                })
              }
            >
              {isAdvancing ? 'Saving...' : `Move to ${nextStage.label}`}
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        {errorMessage && (
          <div className="p-3 rounded-[10px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Current -> Next Stage Summary */}
        <div className="p-3.5 rounded-[12px] bg-[var(--bg-raised)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="text-[11px] text-[var(--ink-muted)]">Current Stage</div>
            <div className="font-semibold text-[var(--ink)] mt-0.5 flex items-center gap-1.5">
              <span>{currentStageLabel}</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--ink-muted)]">Next Permitted Stage</div>
            {nextStage ? (
              <div className="font-semibold text-[var(--accent-text)] mt-0.5 flex items-center gap-1.5">
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                <span>{nextStage.label}</span>
              </div>
            ) : (
              <div className="text-[var(--ink-muted)] mt-0.5 font-medium">
                Terminal State — No further progression
              </div>
            )}
          </div>
        </div>

        {/* Visual Sequential Lifecycle Stepper */}
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 space-y-2">
          <div className="text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-wide">
            Sequential Order Lifecycle
          </div>
          <div className="space-y-1.5">
            {ORDER_LIFECYCLE_STAGES.map((stage, idx) => {
              const isCompleted = currentIndex > idx || (isDelivered && idx === ORDER_LIFECYCLE_STAGES.length - 1);
              const isCurrent = stage.key === order.orderStatus && !isDelivered;
              const isNext = nextStage?.key === stage.key;

              return (
                <div
                  key={stage.key}
                  aria-disabled={!isNext}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] border ${
                    isCurrent
                      ? 'border-[var(--accent)] bg-[var(--bg-raised)]'
                      : isNext
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : 'border-[var(--border)]/60 opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : isCurrent ? (
                      <Check className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                    ) : isNext ? (
                      <ArrowRight className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--ink)]">{stage.label}</div>
                      <div className="text-[11px] text-[var(--ink-muted)] truncate">
                        {stage.description}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide shrink-0">
                    {isCompleted ? (
                      <span className="text-emerald-500">Done</span>
                    ) : isCurrent ? (
                      <span className="text-[var(--accent-text)]">Current</span>
                    ) : isNext ? (
                      <span className="text-emerald-500">Next</span>
                    ) : (
                      <span className="text-[var(--ink-muted)]">Locked</span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Shipping fields when advancing to DISPATCHED or already at CARD_READY/DISPATCHED */}
        {!showCancelPanel && nextStage && (nextStage.key === 'DISPATCHED' || nextStage.key === 'CARD_READY') && (
          <div className="rounded-[12px] border border-[var(--border)] p-3.5 space-y-3">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--ink)]">
              <Truck className="w-4 h-4 text-[var(--accent-text)]" />
              <span>
                Shipment &amp; Tracking Details
                {requiresShippingDetails ? ' (Required for Dispatch)' : ' (Optional)'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[var(--ink)] mb-1">
                  Courier Name {requiresShippingDetails && <span className="text-[var(--danger-text)]">*</span>}
                </label>
                <input
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="e.g. BlueDart, Delhivery"
                  className="w-full min-h-[38px] px-3 py-1.5 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--ink)] mb-1">
                  Tracking Number {requiresShippingDetails && <span className="text-[var(--danger-text)]">*</span>}
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="Waybill / AWB number"
                  className="w-full min-h-[38px] px-3 py-1.5 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                />
              </div>
            </div>
            {shippingMissing && (
              <p className="text-[11px] text-[var(--danger-text)]">
                Enter both courier name and tracking number before dispatching.
              </p>
            )}
          </div>
        )}

        {/* Confirmation checkbox for advancing */}
        {!showCancelPanel && nextStage && (
          <label className="flex items-start gap-2.5 p-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-raised)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={confirmAdvance}
              onChange={(e) => setConfirmAdvance(e.target.checked)}
              className="mt-0.5 rounded border-[var(--border-strong)]"
            />
            <span className="text-[var(--ink)] leading-relaxed">
              Confirm advancing Order <strong>#{order.orderNumber}</strong> from{' '}
              <strong>{currentStageLabel}</strong> to <strong>{nextStage.label}</strong>.
            </span>
          </label>
        )}

        {/* Terminal status message */}
        {isTerminal && (
          <div className="p-3 rounded-[10px] bg-[var(--bg-raised)] border border-[var(--border)] text-[var(--ink-muted)]">
            {isDelivered
              ? 'This order has been delivered. Delivered is a terminal stage and cannot be reverted or cancelled.'
              : 'This order has been cancelled. Cancelled is a terminal stage.'}
          </div>
        )}

        {/* Separate Cancellation Workflow */}
        {!isTerminal && (
          <div className="pt-2 border-t border-[var(--border)] space-y-3">
            {!showCancelPanel ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[var(--ink-muted)]">
                  Need to cancel this order instead of advancing?
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowCancelPanel(true)}
                  disabled={isBusy}
                  className="text-[var(--danger-text)] border-[var(--danger-border)]"
                >
                  <Ban className="w-3.5 h-3.5 mr-1.5" />
                  Cancel Order
                </Button>
              </div>
            ) : (
              <div className="p-3.5 rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-bg)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--danger-text)]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Cancel Order #{order.orderNumber}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCancelPanel(false)}
                    className="text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  >
                    Back to Progression
                  </button>
                </div>

                {isPaidOrCollected && (
                  <p className="text-[11px] text-[var(--ink)]">
                    Payment is already recorded ({order.paymentStatus}). Cancelling will revoke
                    allocated NFC cards; process any refund separately in Finance.
                  </p>
                )}
                {isCodPending && !isPaidOrCollected && (
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    COD order (payment not yet collected). Cancelling will revoke allocated NFC cards.
                  </p>
                )}

                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">
                    Cancellation Reason <span className="text-[var(--danger-text)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g. Customer requested cancellation, invalid address"
                    className="w-full min-h-[38px] px-3 py-1.5 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                  />
                </div>

                {isDispatched && (
                  <label className="flex items-start gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={confirmDispatchedReturn}
                      onChange={(e) => setConfirmDispatchedReturn(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span className="text-[11px] text-[var(--ink)]">
                      Order is already <strong>{currentStageLabel}</strong>. Confirm return / RTO
                      handling with courier before cancelling.
                    </span>
                  </label>
                )}

                <label className="flex items-start gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={confirmCancel}
                    onChange={(e) => setConfirmCancel(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-[11px] text-[var(--ink)]">
                    I confirm cancelling Order #{order.orderNumber}. Previous status ({currentStageLabel})
                    will be preserved in status history.
                  </span>
                </label>

                <div className="flex justify-end gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowCancelPanel(false)}
                    disabled={isBusy}
                  >
                    Keep Order
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!canSubmitCancel}
                    onClick={() =>
                      onCancelOrder({
                        orderId: order.id,
                        reason: cancelReason.trim(),
                        confirmDispatchedReturn,
                        expectedCurrentStatus: order.orderStatus,
                      })
                    }
                    className="bg-[var(--danger)] text-white border-transparent hover:opacity-90"
                  >
                    {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
