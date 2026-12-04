import React from 'react';
import { Copy, Edit3, X } from 'lucide-react';
import { Button } from '../../ui/button';
import { StatusBadge } from '../../ui/status-badge';
import {
  FEATURE_GROUPS,
  formatLimitValue,
  formatPlanPrice,
  LIMIT_FIELDS,
  type PlanRow,
} from './planTypes';

interface PlanDetailModalProps {
  open: boolean;
  plan: PlanRow | null;
  onClose: () => void;
  onEdit: (plan: PlanRow) => void;
  onDuplicate: (plan: PlanRow) => void;
  onToggleStatus: (plan: PlanRow) => void;
}

export function PlanDetailModal({
  open,
  plan,
  onClose,
  onEdit,
  onDuplicate,
  onToggleStatus,
}: PlanDetailModalProps) {
  if (!open || !plan) return null;

  const enabledFeatures = FEATURE_GROUPS.flatMap((g) =>
    g.items.filter((it) => Boolean(plan.features?.[it.key])).map((it) => ({ ...it, group: g.group })),
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-detail-title"
    >
      <div className="w-full h-full md:h-auto md:max-h-[90vh] md:max-w-3xl bg-[var(--bg-surface)] md:rounded-[14px] border border-[var(--border)] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[var(--border)] flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 id="plan-detail-title" className="text-lg font-semibold text-[var(--ink)]">
                {plan.name}
              </h2>
              <span className="font-mono text-[11px] bg-[var(--bg-raised)] border border-[var(--border)] text-[var(--ink-muted)] px-2.5 py-0.5 rounded-full">
                {plan.code || plan.id.toUpperCase()}
              </span>
              <StatusBadge status={plan.isActive ? 'active' : 'inactive'} />
            </div>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Account Type: <span className="font-medium text-[var(--ink)]">{plan.accountType}</span>
              {' · '}
              {formatPlanPrice(plan)}
              {plan.isPublic ? ' · Publicly available' : ' · Private / Admin only'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-full text-[var(--ink-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 grid grid-cols-1 md:grid-cols-12 gap-6 text-xs">
          {/* Left: Limits & Features */}
          <div className="md:col-span-7 space-y-5">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
                Resource Limits
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {LIMIT_FIELDS.map(({ key, label }) => (
                  <div
                    key={key}
                    className="px-3 py-2 rounded-[8px] bg-[var(--bg-raised)]/60 border border-[var(--border)] flex items-center justify-between gap-2"
                  >
                    <span className="text-[var(--ink-muted)] truncate">{label.replace('Maximum ', '')}</span>
                    <span className="font-semibold text-[var(--ink)] tabular-nums">
                      {formatLimitValue(plan.limits?.[key])}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
                Enabled Features ({enabledFeatures.length})
              </h3>
              {enabledFeatures.length === 0 ? (
                <p className="text-[var(--ink-muted)]">No optional features enabled.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {enabledFeatures.map((f) => (
                    <span
                      key={f.key}
                      className="px-2.5 py-1 rounded-full bg-[var(--bg-raised)] border border-[var(--border)] text-[11px] text-[var(--ink)]"
                    >
                      {f.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {plan.description && (
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] mb-1">
                  Description
                </h3>
                <p className="text-[var(--ink)]">{plan.description}</p>
                {plan.detailedDescription && (
                  <p className="text-[var(--ink-muted)] mt-1">{plan.detailedDescription}</p>
                )}
              </div>
            )}
          </div>

          {/* Right: Live Metrics & Status Toggle */}
          <div className="md:col-span-5 space-y-4">
            <div className="p-4 rounded-[10px] bg-[var(--bg-raised)]/50 border border-[var(--border)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Active Subscribers</span>
                <span className="font-mono font-semibold text-sm text-[var(--ink)]">
                  {plan.subscriberCount ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Annual Revenue</span>
                <span className="font-mono font-semibold text-sm text-[var(--ink)]">
                  ₹{Number((plan as any).annualRevenue ?? 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">Created</span>
                <span className="text-[var(--ink)]">
                  {new Date(plan.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between">
                <span className="font-medium text-[var(--ink)]">Plan Active</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={plan.isActive}
                  onClick={() => onToggleStatus(plan)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                    plan.isActive ? 'bg-[#111111]' : 'bg-[#d4d4d8]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 translate-y-0.5 transform rounded-full bg-white transition ${
                      plan.isActive ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>

            {plan.adminNotes && (
              <div className="p-3 rounded-[10px] border border-[var(--border)] text-[11px] text-[var(--ink-muted)]">
                <div className="font-semibold text-[var(--ink)] mb-0.5">Internal Notes</div>
                {plan.adminNotes}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border)] bg-[var(--bg-raised)]/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <Button type="button" variant="secondary" size="sm" onClick={() => onDuplicate(plan)}>
            <Copy className="w-3.5 h-3.5 mr-1.5" />
            Duplicate
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button type="button" variant="accent" size="sm" onClick={() => onEdit(plan)}>
              <Edit3 className="w-3.5 h-3.5 mr-1.5" />
              Edit Plan
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
