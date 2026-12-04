import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { Button } from '../../ui/button';
import { StatusBadge } from '../../ui/status-badge';
import type { PlanRow, SubscriptionRow } from './planTypes';

interface SubscriptionActionModalsProps {
  modalState: {
    open: boolean;
    action: 'view' | 'extend' | 'suspend' | 'cancel' | 'change_plan' | null;
    sub: SubscriptionRow | null;
  };
  plans: PlanRow[];
  isPending: boolean;
  errorMsg: string | null;
  onClose: () => void;
  onConfirm: (id: string, payload: Record<string, any>) => void;
}

const DAY_PRESETS = [30, 90, 180, 365];

export function SubscriptionActionModals({
  modalState,
  plans,
  isPending,
  errorMsg,
  onClose,
  onConfirm,
}: SubscriptionActionModalsProps) {
  const [extendDays, setExtendDays] = useState<number>(30);
  const [reason, setReason] = useState('');
  const [newPlanId, setNewPlanId] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!modalState.open || !modalState.sub) return;
    setExtendDays(30);
    setReason('');
    setNewPlanId(modalState.sub.planId || '');
    setLocalError(null);
  }, [modalState.open, modalState.sub, modalState.action]);

  if (!modalState.open || !modalState.sub || !modalState.action) return null;

  const sub = modalState.sub;
  const action = modalState.action;
  const activePlans = plans.filter((p) => p.isActive);
  const combinedError = localError || errorMsg;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (action === 'extend') {
      if (!Number.isInteger(extendDays) || extendDays < 1 || extendDays > 3650) {
        setLocalError('Extension days must be an integer between 1 and 3650.');
        return;
      }
      setLocalError(null);
      onConfirm(sub.id, { action: 'extend', extendDays, reason: reason.trim() || undefined });
      return;
    }
    if (action === 'suspend') {
      if (!reason.trim()) {
        setLocalError('A reason is required to suspend a subscription.');
        return;
      }
      setLocalError(null);
      onConfirm(sub.id, { action: 'suspend', reason: reason.trim() });
      return;
    }
    if (action === 'cancel') {
      setLocalError(null);
      onConfirm(sub.id, { action: 'cancel', reason: reason.trim() || undefined });
      return;
    }
    if (action === 'change_plan') {
      if (!newPlanId) {
        setLocalError('Please select a target plan.');
        return;
      }
      setLocalError(null);
      onConfirm(sub.id, { action: 'change_plan', newPlanId, reason: reason.trim() || undefined });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[440px] rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border)] p-6 shadow-2xl space-y-5 text-xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink)]">
              {action === 'view'
                ? 'Subscription Details'
                : action === 'extend'
                  ? 'Extend Subscription'
                  : action === 'suspend'
                    ? 'Suspend Subscription'
                    : action === 'cancel'
                      ? 'Cancel Subscription'
                      : 'Change Subscription Plan'}
            </h2>
            <p className="text-[var(--ink-muted)] mt-0.5">
              {sub.userName || sub.userEmail || sub.organizationId} ·{' '}
              <span className="font-medium text-[var(--ink)]">{sub.planName || sub.planId}</span>
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-[var(--bg-raised)]">
            <X className="w-4 h-4 text-[var(--ink-muted)]" />
          </button>
        </div>

        {combinedError && (
          <div className="p-3 rounded-[8px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{combinedError}</span>
          </div>
        )}

        {action === 'view' ? (
          <div className="space-y-2.5">
            <div className="flex justify-between py-1 border-b border-[var(--border)]">
              <span className="text-[var(--ink-muted)]">Customer</span>
              <span className="font-medium text-[var(--ink)]">{sub.userEmail || sub.organizationId}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border)]">
              <span className="text-[var(--ink-muted)]">Plan</span>
              <span className="font-medium text-[var(--ink)]">{sub.planName || sub.planId}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border)]">
              <span className="text-[var(--ink-muted)]">Status</span>
              <StatusBadge status={sub.status} />
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border)]">
              <span className="text-[var(--ink-muted)]">Payment</span>
              <StatusBadge status={sub.paymentStatus} />
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border)]">
              <span className="text-[var(--ink-muted)]">Start Date</span>
              <span className="text-[var(--ink)]">
                {new Date(sub.startDate || sub.createdAt).toLocaleDateString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border)]">
              <span className="text-[var(--ink-muted)]">Expiry Date</span>
              <span className="text-[var(--ink)]">
                {sub.validUntil ? new Date(sub.validUntil).toLocaleDateString('en-IN') : 'No expiry'}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[var(--ink-muted)]">Notes / Reason</span>
              <span className="text-[var(--ink)] text-right max-w-[220px]">{sub.notes || sub.assignmentReason || '—'}</span>
            </div>
            <div className="flex justify-end pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {action === 'extend' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                    Duration
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {DAY_PRESETS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setExtendDays(d)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                          extendDays === d
                            ? 'bg-[#111111] text-white'
                            : 'bg-[var(--bg-raised)] text-[var(--ink)] hover:bg-[var(--border)]'
                        }`}
                      >
                        +{d} days
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">Custom Days (1–3650)</label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={extendDays}
                    onChange={(e) => setExtendDays(Number(e.target.value || 0))}
                    className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                  />
                </div>
              </div>
            )}

            {action === 'change_plan' && (
              <div>
                <label className="block font-medium text-[var(--ink)] mb-1">Select New Plan</label>
                <select
                  value={newPlanId}
                  onChange={(e) => setNewPlanId(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                >
                  {activePlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code || p.id.toUpperCase()}) · {p.accountType}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {action === 'suspend' && (
              <p className="text-[var(--ink-muted)]">
                Suspending pauses the customer&apos;s plan access immediately until reactivated.
              </p>
            )}

            {action === 'cancel' && (
              <p className="text-[var(--ink-muted)]">
                Are you sure you want to cancel this subscription? The customer will fall back to default free limits.
              </p>
            )}

            <div>
              <label className="block font-medium text-[var(--ink)] mb-1">
                Reason {action === 'suspend' ? <span className="text-[var(--danger-text)]">*</span> : '(optional)'}
              </label>
              <textarea
                rows={2}
                required={action === 'suspend'}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setLocalError(null);
                }}
                placeholder={action === 'suspend' ? 'Reason is required for audit log' : 'Optional note for audit log'}
                className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <Button type="button" variant="secondary" size="sm" disabled={isPending} onClick={onClose}>
                {action === 'cancel' ? 'Keep Plan' : 'Cancel'}
              </Button>
              <Button
                type="submit"
                variant={action === 'cancel' || action === 'suspend' ? 'destructive' : 'accent'}
                size="sm"
                disabled={isPending}
              >
                {isPending
                  ? 'Processing...'
                  : action === 'extend'
                    ? 'Extend Subscription'
                    : action === 'suspend'
                      ? 'Confirm Suspend'
                      : action === 'cancel'
                        ? 'Confirm Cancellation'
                        : 'Change Plan'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
