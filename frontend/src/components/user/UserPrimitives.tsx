import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, User, X } from 'lucide-react';
import { brandConfig } from '../../config/brand';

export type StatusTone = 'green' | 'amber' | 'red' | 'muted' | 'black';

const TONE_DOT_CLASS: Record<StatusTone, string> = {
  green: 'bg-[#1F7A4D]',
  amber: 'bg-[#B45309]',
  red: 'bg-[#ba1a1a]',
  muted: 'bg-[#858384]',
  black: 'bg-[#202C3F]',
};

const TONE_TEXT_CLASS: Record<StatusTone, string> = {
  green: 'text-[#1F7A4D]',
  amber: 'text-[#B45309]',
  red: 'text-[#ba1a1a]',
  muted: 'text-[#3B475B]',
  black: 'text-[#202C3F]',
};

export function StatusDot({
  tone,
  label,
  className = '',
}: {
  tone: StatusTone;
  label: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${TONE_TEXT_CLASS[tone]} ${className}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${TONE_DOT_CLASS[tone]}`} />
      <span>{label}</span>
    </span>
  );
}

export function formatInr(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN')}`;
}

export function mapPaymentStatus(
  paymentStatus?: string | null,
  paymentMethod?: string | null,
  totalAmount?: number | string | null,
): { label: string; tone: StatusTone; isPendingOnline: boolean; isCod: boolean; isPaid: boolean } {
  const status = String(paymentStatus || '').trim().toLowerCase();
  const method = String(paymentMethod || '').trim().toLowerCase();

  if (status === 'paid' || status === 'captured' || status === 'completed') {
    return { label: 'Paid', tone: 'green', isPendingOnline: false, isCod: false, isPaid: true };
  }
  if (status === 'cod_pending' || (method === 'cod' && status !== 'paid')) {
    const amt = totalAmount ? ` ${formatInr(totalAmount)}` : '';
    return {
      label: `Pay${amt} on delivery`,
      tone: 'amber',
      isPendingOnline: false,
      isCod: true,
      isPaid: false,
    };
  }
  if (status === 'pending' || status === 'awaiting_payment' || status === 'unpaid') {
    return { label: 'Payment pending', tone: 'amber', isPendingOnline: true, isCod: false, isPaid: false };
  }
  if (status === 'failed') {
    return { label: 'Payment failed', tone: 'red', isPendingOnline: true, isCod: false, isPaid: false };
  }
  if (status === 'refunded') {
    return { label: 'Refunded', tone: 'muted', isPendingOnline: false, isCod: false, isPaid: false };
  }
  if (status === 'cancelled') {
    return { label: 'Cancelled', tone: 'muted', isPendingOnline: false, isCod: false, isPaid: false };
  }
  if (status === 'not_applicable' || !status) {
    return { label: 'None', tone: 'muted', isPendingOnline: false, isCod: false, isPaid: false };
  }
  return {
    label: status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    tone: 'muted',
    isPendingOnline: false,
    isCod: false,
    isPaid: false,
  };
}

export function mapOrderStatus(statusRaw?: string | null): {
  label: string;
  tone: StatusTone;
  step: number;
  isCancelled: boolean;
} {
  const s = String(statusRaw || '').trim().toLowerCase();
  if (s === 'cancelled' || s === 'canceled') {
    return { label: 'Cancelled', tone: 'red', step: 0, isCancelled: true };
  }
  if (s === 'delivered') {
    return { label: 'Delivered', tone: 'green', step: 5, isCancelled: false };
  }
  if (
    s === 'shipped' ||
    s === 'dispatched' ||
    s === 'in_transit' ||
    s === 'out_for_delivery'
  ) {
    return { label: 'Shipped', tone: 'amber', step: 4, isCancelled: false };
  }
  if (s === 'card_ready' || s === 'ready_for_dispatch') {
    return { label: 'Ready for Dispatch', tone: 'amber', step: 3, isCancelled: false };
  }
  if (
    s === 'packed' ||
    s === 'processing' ||
    s === 'encoding' ||
    s === 'card_production' ||
    s === 'design_review'
  ) {
    return { label: 'Processing', tone: 'black', step: 2, isCancelled: false };
  }
  if (s === 'payment_pending' || s === 'pending' || s === 'on_hold') {
    return { label: 'Payment pending', tone: 'amber', step: 0, isCancelled: false };
  }
  if (s === 'order_placed') {
    return { label: 'Order placed', tone: 'black', step: 0, isCancelled: false };
  }
  return { label: 'Confirmed', tone: 'black', step: 1, isCancelled: false };
}

export function mapCardStatus(statusRaw?: string | null): {
  label: string;
  tone: StatusTone;
  isLocked: boolean;
  isAwaitingRegistration: boolean;
} {
  const s = String(statusRaw || '').trim().toLowerCase();
  if (s === 'suspended' || s === 'locked' || s === 'revoked' || s === 'deactivated') {
    return { label: 'Suspended', tone: 'red', isLocked: true, isAwaitingRegistration: false };
  }
  if (s === 'active' || s === 'registered' || s === 'activated') {
    return { label: 'Active', tone: 'green', isLocked: false, isAwaitingRegistration: false };
  }
  if (s === 'pending_registration' || s === 'awaiting_registration' || s === 'pending' || s === 'unassigned') {
    return { label: 'Awaiting registration', tone: 'amber', isLocked: false, isAwaitingRegistration: true };
  }
  return { label: 'Active', tone: 'green', isLocked: false, isAwaitingRegistration: false };
}

export function mapTicketStatus(statusRaw?: string | null): {
  label: string;
  tone: StatusTone;
  isResolved: boolean;
} {
  const s = String(statusRaw || '').trim().toLowerCase();
  if (s === 'resolved' || s === 'closed') {
    return { label: 'Resolved', tone: 'green', isResolved: true };
  }
  if (s === 'awaiting_user' || s === 'awaiting_customer' || s === 'waiting_on_customer') {
    return { label: 'Awaiting your reply', tone: 'amber', isResolved: false };
  }
  if (s === 'awaiting_support' || s === 'waiting_on_support') {
    return { label: 'Awaiting support', tone: 'amber', isResolved: false };
  }
  if (s === 'in_progress') {
    return { label: 'In progress', tone: 'amber', isResolved: false };
  }
  return { label: 'Open', tone: 'black', isResolved: false };
}

interface UserModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  blocking?: boolean;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function UserModal({
  open,
  onClose,
  title,
  subtitle,
  blocking = false,
  maxWidthClass = 'max-w-[540px]',
  children,
}: UserModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (blocking) {
          e.preventDefault();
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, blocking, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="taptch-landing fixed inset-0 z-[90] flex items-end md:items-center justify-center p-0 md:p-6"
    >
      <div
        aria-hidden="true"
        onClick={() => {
          if (!blocking) onClose();
        }}
        className="fixed inset-0 bg-[#0c0c0d]/55 backdrop-blur-sm"
      />

      <div
        ref={panelRef}
        className={`relative z-10 w-full md:w-[min(520px,calc(100%-32px))] ${maxWidthClass} bg-[#F3F4F6] text-[#202C3F] rounded-t-[28px] md:rounded-[28px] p-6 sm:p-8 shadow-[0_24px_60px_-12px_rgba(12,12,13,0.28)] max-h-[90dvh] overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]`}
      >
        {(title || !blocking) && (
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="min-w-0">
              {title && (
                <h2 className="text-[22px] sm:text-[26px] font-medium tracking-[-0.02em] text-[#202C3F] leading-tight wrap-anywhere">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-sm text-[#3B475B] mt-1 wrap-anywhere">{subtitle}</p>
              )}
            </div>
            {!blocking && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-11 h-11 rounded-full bg-[#e7e8e9] hover:bg-[#DCE2EA] flex items-center justify-center text-[#202C3F] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export function StandaloneTopBar({
  backTo,
  backLabel = 'Back',
  centerSteps,
  rightSlot,
}: {
  backTo: string;
  backLabel?: string;
  centerSteps?: Array<{ label: string; active: boolean; done?: boolean }>;
  rightSlot?: React.ReactNode;
}) {
  const brandWord = `${brandConfig.name.toLowerCase()}.`;

  return (
    <header className="sticky top-0 z-40 w-full h-16 bg-[#F3F4F6]/90 backdrop-blur-xl border-b border-[#DCE2EA]/80">
      <div className="max-w-[1440px] mx-auto h-full px-[clamp(16px,4vw,32px)] lg:px-12 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            to={backTo}
            aria-label={backLabel}
            className="w-10 h-10 rounded-full hover:bg-[#E5E7EB] flex items-center justify-center text-[#202C3F] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
          </Link>
          <Link
            to="/dashboard"
            className="text-[22px] font-medium tracking-[-0.03em] lowercase text-[#202C3F] shrink-0"
          >
            {brandWord}
          </Link>
        </div>

        {centerSteps && centerSteps.length > 0 && (
          <nav aria-label="Progress" className="hidden md:flex items-center gap-8">
            {centerSteps.map((st) => (
              <span
                key={st.label}
                className={`font-label-caps text-xs uppercase tracking-[0.14em] transition-colors ${
                  st.active
                    ? 'text-[#202C3F] font-semibold'
                    : st.done
                      ? 'text-[#202C3F]'
                      : 'text-[#858384]'
                }`}
              >
                {st.label}
              </span>
            ))}
          </nav>
        )}

        <div className="flex items-center gap-3 shrink-0">
          {rightSlot ?? (
            <Link
              to="/dashboard"
              aria-label="Account"
              className="w-10 h-10 rounded-full bg-[#202C3F] text-[#ffffff] flex items-center justify-center"
            >
              <User className="w-4 h-4" strokeWidth={1.75} />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function InlineToast({
  message,
  visible,
}: {
  message: string | null;
  visible: boolean;
}) {
  if (!visible || !message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 md:bottom-8 right-4 md:right-8 z-[110] bg-[#202C3F] text-[#ffffff] px-5 py-3 rounded-full shadow-xl flex items-center gap-2 text-sm font-medium"
    >
      <Check className="w-4 h-4 text-[#4ade80]" strokeWidth={2} />
      <span>{message}</span>
    </div>
  );
}

export function Stepper({
  value,
  min = 1,
  max = 50,
  onChange,
  disabled = false,
  ariaLabel = 'Quantity',
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center rounded-full bg-[#e7e8e9] p-1 min-h-[44px] shrink-0"
    >
      <button
        type="button"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        aria-label="Decrease quantity"
        className="w-9 h-9 rounded-full flex items-center justify-center text-[#202C3F] hover:bg-[#ffffff] disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
      >
        −
      </button>
      <span className="min-w-[32px] text-center text-sm font-medium text-[#202C3F] tabular-nums">
        {value}
      </span>
      <button
        type="button"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        aria-label="Increase quantity"
        className="w-9 h-9 rounded-full flex items-center justify-center text-[#202C3F] hover:bg-[#ffffff] disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
      >
        +
      </button>
    </div>
  );
}

export function SkeletonLines({ rows = 3 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#DCE2EA]">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="py-6 flex items-center justify-between gap-6">
          <div className="flex-1 space-y-2.5">
            <div className="h-4 w-48 rounded-full bg-[#DCE2EA] animate-pulse" />
            <div className="h-3 w-72 max-w-full rounded-full bg-[#E5E7EB] animate-pulse" />
          </div>
          <div className="h-9 w-28 rounded-full bg-[#DCE2EA] animate-pulse shrink-0" />
        </div>
      ))}
    </div>
  );
}
