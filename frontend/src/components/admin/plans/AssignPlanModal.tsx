import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Search, X } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Button } from '../../ui/button';
import { formatPlanPrice, type PlanRow, type SubscriptionRow } from './planTypes';

interface LookupUser {
  id: string;
  name: string | null;
  email: string;
  accountType: 'personal' | 'business';
}

interface AssignPlanModalProps {
  open: boolean;
  plans: PlanRow[];
  existingSubscriptions: SubscriptionRow[];
  isSubmitting: boolean;
  errorMsg: string | null;
  onClose: () => void;
  onSubmit: (payload: Record<string, any>) => void;
  onSwitchToChangePlan: (sub: SubscriptionRow) => void;
}

export function AssignPlanModal({
  open,
  plans,
  existingSubscriptions,
  isSubmitting,
  errorMsg,
  onClose,
  onSubmit,
  onSwitchToChangePlan,
}: AssignPlanModalProps) {
  const [userSearch, setUserSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<LookupUser | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [noExpiry, setNoExpiry] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'WAIVED' | 'PAID' | 'NOT_RECORDED'>('WAIVED');
  const [renewalEnabled, setRenewalEnabled] = useState(false);
  const [assignmentReason, setAssignmentReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(userSearch.trim()), 300);
    return () => window.clearTimeout(t);
  }, [userSearch]);

  const { data: users = [], isFetching: isSearchingUsers } = useQuery<LookupUser[]>({
    queryKey: ['admin-plan-users-lookup', debouncedSearch],
    queryFn: () =>
      ApiClient.get<LookupUser[]>(
        `/api/v1/admin/subscriptions/users-lookup?q=${encodeURIComponent(debouncedSearch)}`,
      ),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    setUserSearch('');
    setDebouncedSearch('');
    setSelectedUser(null);
    setStartDate(new Date().toISOString().slice(0, 10));
    setValidUntil('');
    setNoExpiry(false);
    setPaymentStatus('WAIVED');
    setRenewalEnabled(false);
    setAssignmentReason('');
    setLocalError(null);
  }, [open]);

  const compatibleActivePlans = useMemo(() => {
    const active = plans.filter((p) => p.isActive);
    if (!selectedUser) return active;
    return active.filter(
      (p) =>
        p.accountType === 'BOTH' ||
        p.accountType.toUpperCase() === selectedUser.accountType.toUpperCase(),
    );
  }, [plans, selectedUser]);

  useEffect(() => {
    if (compatibleActivePlans.length > 0 && !compatibleActivePlans.some((p) => p.id === selectedPlanId)) {
      setSelectedPlanId(compatibleActivePlans[0].id);
    }
  }, [compatibleActivePlans, selectedPlanId]);

  const selectedPlan = useMemo(
    () => compatibleActivePlans.find((p) => p.id === selectedPlanId) || null,
    [compatibleActivePlans, selectedPlanId],
  );

  useEffect(() => {
    if (!selectedPlan || !startDate) return;
    if (selectedPlan.billingType === 'FREE' || selectedPlan.billingType === 'LIFETIME') {
      setNoExpiry(true);
      setValidUntil('');
      setRenewalEnabled(false);
      return;
    }
    setNoExpiry(false);
    const months = selectedPlan.billingDuration || (selectedPlan.billingType === 'YEARLY' ? 12 : 1);
    const d = new Date(startDate);
    if (!Number.isNaN(d.getTime())) {
      d.setMonth(d.getMonth() + months);
      setValidUntil(d.toISOString().slice(0, 10));
    }
    setRenewalEnabled(Boolean(selectedPlan.settings?.renewalEnabled));
  }, [selectedPlanId, startDate, selectedPlan]);

  const activeUserSubscription = useMemo(() => {
    if (!selectedUser) return null;
    return (
      existingSubscriptions.find(
        (s) => s.userId === selectedUser.id && s.status === 'active',
      ) || null
    );
  }, [selectedUser, existingSubscriptions]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) {
      setLocalError('Please select a customer.');
      return;
    }
    if (activeUserSubscription) {
      setLocalError('Customer already has an active subscription. Use Change Plan instead.');
      return;
    }
    if (!selectedPlan) {
      setLocalError('Please select a compatible active plan.');
      return;
    }
    if (!noExpiry && validUntil && startDate && new Date(validUntil) <= new Date(startDate)) {
      setLocalError('Expiry date must be after start date.');
      return;
    }
    setLocalError(null);
    onSubmit({
      userId: selectedUser.id,
      planId: selectedPlan.id,
      startDate: startDate ? new Date(startDate).toISOString() : undefined,
      validUntil: noExpiry || !validUntil ? null : new Date(validUntil).toISOString(),
      status: 'active',
      assignmentType: paymentStatus === 'PAID' ? 'PAID' : 'MANUAL',
      paymentStatus,
      renewalEnabled,
      assignmentReason: assignmentReason.trim() || null,
    });
  };

  const combinedError = localError || errorMsg;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full h-full md:h-auto md:max-h-[90vh] md:max-w-[560px] rounded-none md:rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border)] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-[var(--ink)]">Assign Plan to Customer</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-[var(--bg-raised)]">
            <X className="w-4 h-4 text-[var(--ink-muted)]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs">
          {combinedError && (
            <div className="p-3 rounded-[8px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{combinedError}</span>
            </div>
          )}

          {/* Customer Search or Selected Chip */}
          <div className="space-y-2">
            <label className="block font-medium text-[var(--ink)]">1. Customer *</label>
            {selectedUser ? (
              <div className="p-3 rounded-[10px] bg-[var(--bg-raised)] border border-[var(--border)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--ink)] truncate">
                    {selectedUser.name || 'Customer'} ·{' '}
                    <span className="uppercase text-[10px]">{selectedUser.accountType}</span>
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate">{selectedUser.email}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUser(null);
                    setLocalError(null);
                  }}
                  className="p-1 rounded-full hover:bg-[var(--bg-surface)] text-[var(--ink-muted)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search customer by name or email..."
                    className="w-full pl-8 pr-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                  />
                </div>
                <div className="max-h-36 overflow-y-auto border border-[var(--border)] rounded-[8px] divide-y divide-[var(--border)]">
                  {isSearchingUsers ? (
                    <div className="p-2.5 text-[var(--ink-muted)]">Searching...</div>
                  ) : users.length === 0 ? (
                    <div className="p-2.5 text-[var(--ink-muted)]">No matching customers found.</div>
                  ) : (
                    users.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setSelectedUser(u);
                          setLocalError(null);
                        }}
                        className="w-full text-left px-3 py-2 flex items-center justify-between gap-2 hover:bg-[var(--bg-raised)]/60"
                      >
                        <div className="min-w-0">
                          <div className="text-[var(--ink)] font-medium truncate">{u.name || 'Customer'}</div>
                          <div className="text-[11px] text-[var(--ink-muted)] truncate">{u.email}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] uppercase border border-[var(--border)]">
                          {u.accountType}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}

            {activeUserSubscription && (
              <div className="p-3 rounded-[10px] bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-between gap-2">
                <span>
                  Customer already has an active <strong>{activeUserSubscription.planName || activeUserSubscription.planId}</strong> subscription.
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onSwitchToChangePlan(activeUserSubscription);
                  }}
                >
                  Change plan
                </Button>
              </div>
            )}
          </div>

          {/* Plan Selection */}
          <div className="space-y-3">
            <label className="block font-medium text-[var(--ink)]">2. Active Plan *</label>
            <select
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
            >
              {compatibleActivePlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code || p.id.toUpperCase()}) — {formatPlanPrice(p)}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[var(--ink)] mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-medium text-[var(--ink)]">Expiry Date</label>
                  <label className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noExpiry}
                      onChange={(e) => {
                        setNoExpiry(e.target.checked);
                        if (e.target.checked) setValidUntil('');
                      }}
                    />
                    <span>No expiry</span>
                  </label>
                </div>
                <input
                  type="date"
                  disabled={noExpiry}
                  value={noExpiry ? '' : validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px] disabled:opacity-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[var(--ink)] mb-1">Payment Status</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                >
                  <option value="WAIVED">Waived / Free</option>
                  <option value="PAID">Paid (Razorpay / Verified)</option>
                  <option value="NOT_RECORDED">Not Recorded</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={renewalEnabled}
                    onChange={(e) => setRenewalEnabled(e.target.checked)}
                  />
                  <span className="font-medium text-[var(--ink)]">Auto-renewal enabled</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block font-medium text-[var(--ink)] mb-1">Reason / Notes</label>
              <input
                type="text"
                value={assignmentReason}
                onChange={(e) => setAssignmentReason(e.target.value)}
                placeholder="Optional reason for audit log"
                className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
              />
            </div>
          </div>
        </form>

        <div className="px-6 py-3.5 border-t border-[var(--border)] bg-[var(--bg-surface)] flex justify-end gap-2 shrink-0">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="accent"
            size="sm"
            disabled={isSubmitting || !selectedUser || !selectedPlan || Boolean(activeUserSubscription)}
            onClick={handleSubmit}
          >
            {isSubmitting ? 'Assigning...' : 'Assign Plan'}
          </Button>
        </div>
      </div>
    </div>
  );
}
