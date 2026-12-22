import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileImage,
  Loader2,
  Printer,
} from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import { NfcCardArtwork } from '../../../components/cards/NfcCardArtwork';
import { parseSavedOrderSnapshotToCardDesign } from '../../../types/cardDesign';
import {
  downloadAssetSafely,
  renderCardDesignToPrintPngDataUrl,
  triggerFileDownload,
} from '../../../utils/cardPrintExport';
import {
  formatCurrencyInr,
  formatOrderDate,
  formatOrderStatusLabel,
  getStatusPillClass,
} from './orderLabels';
import type { AdminOrderDetailItem, OrderDetailsData } from './types';

interface OrderViewModalProps {
  orderId: string | null;
  canManage: boolean;
  onClose: () => void;
  onOpenUpdate: (order: OrderDetailsData['order']) => void;
}

function CopyTextButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${label}`}
      title={`Copy ${label}`}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[#e2e4e8] bg-white text-[#3B475B] transition-colors hover:border-[#111111] hover:text-[#111111]"
    >
      {copied ? <Check className="h-3 w-3 text-[#166534]" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

function OrderItemProductionPanel({
  item,
  itemIndex,
  orderNumber,
  defaultExpanded,
  fallbackCards,
}: {
  item: AdminOrderDetailItem;
  itemIndex: number;
  orderNumber: string;
  defaultExpanded: boolean;
  fallbackCards: NonNullable<OrderDetailsData['cards']>;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [isExportingPrint, setIsExportingPrint] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const savedDesign = parseSavedOrderSnapshotToCardDesign({
    designSnapshotJson: item.designSnapshotJson ?? item.designSnapshot,
    frontCanvasJson: item.designSnapshot?.frontCanvasJson,
  });

  const frontImageFallback = item.previewFrontUrl || item.designPreviewUrl || null;
  const backImageFallback = item.previewBackUrl || item.backPreviewUrl || null;

  const hasSavedDesign = Boolean(
    item.hasSavedDesign || savedDesign || frontImageFallback || backImageFallback,
  );
  const hasBackSide = Boolean(
    item.designSnapshot?.hasBackSide || savedDesign?.back || backImageFallback,
  );

  const itemCards =
    item.cards && item.cards.length > 0
      ? item.cards
      : fallbackCards.filter((c) => !c.orderItemId || c.orderItemId === item.id);

  const enteredFields = Array.isArray(item.enteredFields) ? item.enteredFields : [];
  const assets = Array.isArray(item.assets) ? item.assets : [];

  const unitPrice = Number(item.unitPrice || 0);
  const totalPrice = Number(item.totalPrice ?? item.total ?? unitPrice * item.quantity);

  const materialLabel = item.designSnapshot?.material || item.material || null;
  const finishLabel = item.designSnapshot?.finish || item.finish || null;
  const colorLabel = item.designSnapshot?.colorName || item.colorName || item.variantName || null;
  const colorHex = item.designSnapshot?.color || item.color || null;

  const updatedAt = item.designSnapshot?.updatedAt;
  const capturedAt = item.designSnapshot?.capturedAt;
  const showUpdatedBadge = Boolean(
    updatedAt && (!capturedAt || new Date(updatedAt).getTime() - new Date(capturedAt).getTime() > 60_000),
  );

  const handleDownloadPrintFiles = async () => {
    setIsExportingPrint(true);
    setExportError(null);
    const baseName = `order-${orderNumber || 'card'}-item-${itemIndex + 1}`;
    try {
      if (savedDesign) {
        const frontPng = await renderCardDesignToPrintPngDataUrl(savedDesign, 'front');
        triggerFileDownload(frontPng, `${baseName}-front-300dpi.png`);
        if (hasBackSide) {
          const backPng = await renderCardDesignToPrintPngDataUrl(savedDesign, 'back');
          window.setTimeout(() => {
            triggerFileDownload(backPng, `${baseName}-back-300dpi.png`);
          }, 180);
        }
      } else if (frontImageFallback) {
        await downloadAssetSafely(frontImageFallback, `${baseName}-front.png`);
        if (backImageFallback) {
          await downloadAssetSafely(backImageFallback, `${baseName}-back.png`);
        }
      } else {
        setExportError('No printable design data found for this item.');
      }
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to generate print file.',
      );
    } finally {
      setIsExportingPrint(false);
    }
  };

  return (
    <div className="rounded-xl bg-[#f7f7f5]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs transition-colors hover:bg-[#efeff1]"
      >
        <div className="min-w-0">
          <div className="font-medium text-[#111111]">{item.productName}</div>
          {item.variantName && (
            <div className="text-[11px] text-[#3B475B]">{item.variantName}</div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right font-mono">
            <div className="text-[#111111]">
              {item.quantity} × {formatCurrencyInr(unitPrice)}
            </div>
            <div className="text-[11px] text-[#3B475B]">
              {formatCurrencyInr(totalPrice)}
            </div>
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B]" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-[#ececef] px-4 py-3.5">
          {!hasSavedDesign ? (
            <div className="rounded-lg border border-dashed border-[#d4d6dc] bg-white px-4 py-5 text-center text-xs text-[#64748B]">
              No card design was saved for this item
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* 1. Card design block */}
              <div className="space-y-2.5 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Card design
                  </span>
                  {hasBackSide && (
                    <div className="inline-flex rounded-lg border border-[#e2e4e8] bg-white p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setSide('front')}
                        className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                          side === 'front'
                            ? 'bg-[#111111] text-white'
                            : 'text-[#64748B] hover:text-[#111111]'
                        }`}
                      >
                        Front
                      </button>
                      <button
                        type="button"
                        onClick={() => setSide('back')}
                        className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                          side === 'back'
                            ? 'bg-[#111111] text-white'
                            : 'text-[#64748B] hover:text-[#111111]'
                        }`}
                      >
                        Back
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex justify-center rounded-lg border border-[#e2e4e8] bg-white p-3">
                  {savedDesign ? (
                    <NfcCardArtwork
                      side={side}
                      design={savedDesign}
                      size="sm"
                      waitForFonts={false}
                      className="w-full max-w-[240px]"
                    />
                  ) : frontImageFallback || backImageFallback ? (
                    <img
                      src={
                        side === 'back' && backImageFallback
                          ? backImageFallback
                          : frontImageFallback || backImageFallback || undefined
                      }
                      alt={`${item.productName} ${side} preview`}
                      className="aspect-[1.586/1] w-full max-w-[240px] rounded-md object-contain"
                    />
                  ) : (
                    <div className="flex aspect-[1.586/1] w-full max-w-[240px] items-center justify-center rounded-md bg-[#f7f7f5] text-xs text-[#64748B]">
                      Custom vector design saved
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#3B475B]">
                  {materialLabel && (
                    <span className="rounded bg-white px-2 py-0.5 font-medium uppercase text-[#111111]">
                      {materialLabel}
                    </span>
                  )}
                  {finishLabel && (
                    <span className="rounded bg-white px-2 py-0.5">
                      Finish: {finishLabel}
                    </span>
                  )}
                  {colorLabel && (
                    <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5">
                      {colorHex && colorHex.startsWith('#') && (
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full border border-[#d4d6dc]"
                          style={{ backgroundColor: colorHex }}
                        />
                      )}
                      {colorLabel}
                    </span>
                  )}
                </div>

                {showUpdatedBadge && updatedAt && (
                  <div className="text-[11px] font-medium text-[#64748B]">
                    Design updated on {formatOrderDate(updatedAt)}
                  </div>
                )}
              </div>

              {/* 2. Entered details + 3. Production files */}
              <div className="space-y-4 lg:col-span-7">
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Entered details
                  </div>
                  {enteredFields.length > 0 ? (
                    <dl className="divide-y divide-[#ececef] rounded-lg border border-[#e2e4e8] bg-white">
                      {enteredFields.map((field) => (
                        <div
                          key={`${field.key}-${field.value}`}
                          className="grid grid-cols-12 items-center gap-2 px-3 py-2 text-xs"
                        >
                          <dt className="col-span-4 text-[11px] text-[#64748B]">
                            {field.label}
                          </dt>
                          <dd className="col-span-8 flex items-center justify-between gap-2 font-medium text-[#111111]">
                            <span className="min-w-0 break-words">{field.value}</span>
                            <CopyTextButton value={field.value} label={field.label} />
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <div className="rounded-lg border border-[#e2e4e8] bg-white px-3 py-2.5 text-xs text-[#64748B]">
                      No text fields entered for this design.
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Production files
                  </div>
                  <div className="space-y-2 rounded-lg border border-[#e2e4e8] bg-white p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadPrintFiles}
                        disabled={isExportingPrint || (!savedDesign && !frontImageFallback)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#111111] px-3 text-[11px] font-medium text-white transition-colors hover:bg-[#2a2a2d] disabled:opacity-50"
                      >
                        {isExportingPrint ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Printer className="h-3.5 w-3.5" />
                        )}
                        <span>Download print file (85.6×54mm)</span>
                      </button>

                      {assets.map((asset, idx) => (
                        <button
                          key={`${asset.url}-${idx}`}
                          type="button"
                          onClick={() =>
                            downloadAssetSafely(
                              asset.url,
                              `order-${orderNumber}-${asset.kind}-${idx + 1}.png`,
                            )
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e2e4e8] bg-[#f7f7f5] px-2.5 text-[11px] font-medium text-[#111111] transition-colors hover:bg-[#efeff1]"
                        >
                          {asset.kind === 'logo' || asset.kind === 'image' ? (
                            <FileImage className="h-3.5 w-3.5 text-[#3B475B]" />
                          ) : (
                            <Download className="h-3.5 w-3.5 text-[#3B475B]" />
                          )}
                          <span>{asset.label}</span>
                        </button>
                      ))}
                    </div>

                    {exportError && (
                      <div className="text-[11px] text-[#991b1b]">{exportError}</div>
                    )}

                    {itemCards.length > 0 && (
                      <div className="border-t border-[#ececef] pt-2">
                        <div className="text-[11px] text-[#64748B]">
                          NFC Chip URL / Card ID
                        </div>
                        <div className="mt-1 space-y-1">
                          {itemCards.map((c) => {
                            const chipValue = c.nfcUrl || c.cardUrl || c.cardCode || c.id;
                            return (
                              <div
                                key={c.id}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <span className="truncate font-mono text-[#111111]">
                                  {c.cardCode ? `${c.cardCode} · ` : ''}
                                  {c.nfcUrl || c.cardUrl || 'Unassigned URL'}
                                </span>
                                <CopyTextButton value={chipValue} label="chip URL" />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function OrderViewModal({
  orderId,
  canManage,
  onClose,
  onOpenUpdate,
}: OrderViewModalProps) {
  const detailQuery = useQuery<Record<string, unknown>>({
    queryKey: ['admin-order-detail', orderId],
    enabled: Boolean(orderId),
    queryFn: () => ApiClient.get<Record<string, unknown>>(`/api/v1/admin/orders/${orderId}`),
  });

  const raw = detailQuery.data;
  const order = (
    raw && 'order' in raw && raw.order
      ? raw.order
      : raw && 'id' in raw
        ? raw
        : undefined
  ) as OrderDetailsData['order'] | undefined;
  const items = ((raw?.items as OrderDetailsData['items']) ||
    (order as unknown as { items?: OrderDetailsData['items'] })?.items ||
    []) as NonNullable<OrderDetailsData['items']>;
  const cards = ((raw?.cards as OrderDetailsData['cards']) ||
    (raw?.assignedCards as OrderDetailsData['cards']) ||
    []) as NonNullable<OrderDetailsData['cards']>;
  const normalizedStatus = (order?.orderStatus || '').toUpperCase();
  const paymentReference = order?.razorpayPaymentId || order?.paymentReference || order?.payment?.gatewayPaymentId;
  const cardProfiles = new Map(items.flatMap(item =>
    (item.cards ?? []).map(card => [card.id, card.profile] as const),
  ));
  const canUpdateFulfillment =
    canManage &&
    Boolean(order) &&
    normalizedStatus !== 'CANCELLED' &&
    normalizedStatus !== 'DELIVERED';

  const shippingFullName =
    order?.shippingAddress?.recipientName || order?.shippingAddress?.fullName;
  const shippingLine1 = order?.shippingAddress?.street || order?.shippingAddress?.line1;
  const shippingLine2 =
    order?.shippingAddress?.addressLine2 || order?.shippingAddress?.line2;

  return (
    <Modal
      open={Boolean(orderId)}
      onClose={onClose}
      title={order ? `Order #${order.orderNumber}` : 'Order Details'}
      subtitle={order ? `Placed ${formatOrderDate(order.createdAt)}` : undefined}
      size="lg"
    >
      {detailQuery.isLoading ? (
        <div aria-live="polite" className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-[#F3F4F6]" />
            ))}
          </div>
          <div className="h-44 animate-pulse rounded-xl bg-[#F3F4F6]" />
          <div className="h-24 animate-pulse rounded-xl bg-[#F3F4F6]" />
        </div>
      ) : detailQuery.isError || !order ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex flex-col items-center justify-center py-10 text-center"
        >
          <AlertCircle className="h-7 w-7 text-[#991b1b]" />
          <div className="mt-3 text-sm font-semibold text-[#111111]">
            Unable to load order details
          </div>
          <p className="mt-1 text-xs text-[#3B475B]">
            {detailQuery.error instanceof Error
              ? detailQuery.error.message
              : 'An unexpected error occurred.'}
          </p>
          <button
            type="button"
            onClick={() => detailQuery.refetch()}
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d]"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="flex max-h-[75vh] flex-col">
          <div className="space-y-5 overflow-y-auto pr-1">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#f7f7f5] p-4 sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-[#64748B]">Payment</div>
                <span
                  className={`mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                    order.paymentStatus,
                  )}`}
                >
                  {formatOrderStatusLabel(order.paymentStatus)}
                </span>
              </div>
              <div>
                <div className="text-[11px] text-[#64748B]">Fulfillment</div>
                <span
                  className={`mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                    order.orderStatus,
                  )}`}
                >
                  {formatOrderStatusLabel(order.orderStatus)}
                </span>
              </div>
              <div>
                <div className="text-[11px] text-[#64748B]">Quantity</div>
                <div className="mt-1 font-mono text-sm font-semibold text-[#111111]">
                  {order.quantity}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#64748B]">Total</div>
                <div className="mt-1 font-mono text-sm font-semibold text-[#111111]">
                  {formatCurrencyInr(order.totalAmount)}
                </div>
              </div>
            </div>

            {/* Order Items & NFC Card Details */}
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Order Items &amp; NFC Cards
              </h3>
              <div className="space-y-2.5">
                {items.length > 0 ? (
                  items.map((item, idx) => (
                    <OrderItemProductionPanel
                      key={item.id}
                      item={item}
                      itemIndex={idx}
                      orderNumber={order.orderNumber}
                      defaultExpanded={idx === 0}
                      fallbackCards={cards}
                    />
                  ))
                ) : (
                  <div className="rounded-xl bg-[#f7f7f5] px-4 py-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#111111]">
                        {order.productName || 'NFC Card Order'}
                      </span>
                      <span className="font-mono text-[#111111]">Qty {order.quantity}</span>
                    </div>
                    <div className="mt-2 text-[11px] text-[#64748B]">
                      No card design was saved for this item
                    </div>
                  </div>
                )}
              </div>

              {cards.length > 0 && (
                <div className="rounded-xl bg-[#f7f7f5] p-3.5">
                  <div className="text-[11px] font-medium text-[#64748B]">
                    Allocated NFC Cards ({cards.length})
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {cards.map((c) => {
                      const profile = c.profile === undefined ? cardProfiles.get(c.id) : c.profile;
                      return (
                        <span
                          key={c.id}
                          className="inline-flex flex-wrap items-center gap-1.5 break-all rounded-lg bg-white px-2.5 py-1 font-mono text-[11px] text-[#111111]"
                        >
                          {c.cardCode || c.id.slice(0, 8)}
                          <span className="text-[10px] text-[#64748B]">
                            · {formatOrderStatusLabel(c.status)}
                          </span>
                          {profile?.slug && <span>{profile.displayName} (/{profile.slug})</span>}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Customer & Payment */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#ececef] pt-4 sm:grid-cols-2">
              <section className="space-y-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Customer
                  </h3>
                  {(order.customerEmail || order.user?.email) && (
                    <Link
                      to={`/admin/users?q=${encodeURIComponent(
                        order.customerEmail || order.user?.email || '',
                      )}`}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#111111] hover:underline"
                    >
                      View Customer
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
                <div className="text-sm font-medium text-[#111111]">
                  {order.customerName || order.user?.name || '—'}
                  {order.user?.accountType && (
                    <span className="ml-2 text-xs capitalize text-[#64748B]">{order.user.accountType}</span>
                  )}
                </div>
                <div className="font-mono text-xs text-[#3B475B]">
                  {order.customerEmail || order.user?.email || '—'}
                </div>
                {(order.customerPhone || order.user?.phoneNumber || order.user?.phone) && (
                  <div className="font-mono text-xs text-[#3B475B]">
                    {order.customerPhone || order.user?.phoneNumber || order.user?.phone}
                  </div>
                )}
              </section>

              <section className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Payment
                </h3>
                <div className="text-xs text-[#111111]">
                  Method: {formatOrderStatusLabel(order.paymentMethod || 'online')}
                </div>
                {order.razorpayOrderId && (
                  <div className="font-mono text-[11px] text-[#3B475B]">
                    RZP Order: {order.razorpayOrderId}
                  </div>
                )}
                {paymentReference && (
                  <div className="break-all font-mono text-[11px] text-[#3B475B]">
                    Payment reference: {paymentReference}
                  </div>
                )}
              </section>
            </div>

            {/* Shipping & Order Summary */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#ececef] pt-4 sm:grid-cols-2">
              <section className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Shipping
                </h3>
                {order.shippingAddress ? (
                  <div className="space-y-0.5 text-xs text-[#111111]">
                    <div className="font-medium">{shippingFullName}</div>
                    <div>
                      {shippingLine1}
                      {shippingLine2 ? `, ${shippingLine2}` : ''}
                    </div>
                    <div>
                      {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                      {order.shippingAddress.postalCode}
                      {order.shippingAddress.country && ` · ${order.shippingAddress.country}`}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[#64748B]">No shipping address recorded.</div>
                )}
                {order.courierName && (
                  <div className="pt-1 font-mono text-[11px] text-[#3B475B]">
                    Courier: {order.courierName}
                    {order.trackingNumber ? ` · ${order.trackingNumber}` : ''}
                  </div>
                )}
              </section>

              <section className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Order Summary
                </h3>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-[#3B475B]">
                    <span>Subtotal</span>
                    <span className="font-mono">
                      {formatCurrencyInr(order.subtotalAmount ?? order.subtotal ?? order.totalAmount)}
                    </span>
                  </div>
                  {Number(order.discountAmount) > 0 && (
                    <div className="flex justify-between text-[#3B475B]">
                      <span>Discount</span>
                      <span className="font-mono">−{formatCurrencyInr(order.discountAmount)}</span>
                    </div>
                  )}
                  {order.taxAmount != null && (
                    <div className="flex justify-between text-[#3B475B]">
                      <span>Tax</span>
                      <span className="font-mono">{formatCurrencyInr(order.taxAmount)}</span>
                    </div>
                  )}
                  {(order.shippingAmount != null || order.shippingCost != null) && (
                    <div className="flex justify-between text-[#3B475B]">
                      <span>Shipping</span>
                      <span className="font-mono">
                        {formatCurrencyInr(order.shippingAmount ?? order.shippingCost)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[#ececef] pt-1 font-semibold text-[#111111]">
                    <span>Total</span>
                    <span className="font-mono">{formatCurrencyInr(order.totalAmount)}</span>
                  </div>
                </div>
              </section>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#ececef] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-lg bg-[#F3F4F6] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea]"
            >
              Close
            </button>
            {canUpdateFulfillment && (
              <button
                type="button"
                onClick={() => onOpenUpdate(order)}
                className="inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
              >
                Update Fulfillment
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
