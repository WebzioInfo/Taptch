import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  Layers,
  MoreHorizontal,
  Power,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { Button } from '../../components/ui/button';
import { StatusBadge } from '../../components/ui/status-badge';
import { Skeleton } from '../../components/ui/skeleton';
import { EmptyState } from '../../components/ui/empty-state';
import { PlanFormModal } from '../../components/admin/plans/PlanFormModal';
import { PlanDetailModal } from '../../components/admin/plans/PlanDetailModal';
import { AssignPlanModal } from '../../components/admin/plans/AssignPlanModal';
import { SubscriptionActionModals } from '../../components/admin/plans/SubscriptionActionModals';
import {
  formatLimitValue,
  formatPlanPrice,
  type PlanRow,
  type SubscriptionRow,
} from '../../components/admin/plans/planTypes';

interface PlansStats {
  totalPlans: number;
  activePlans: number;
  activeSubscribers: number;
  totalSubscribers: number;
  annualRevenueInr: number;
}

interface PlansResponse {
  stats: PlansStats;
  plans: Array<PlanRow & { annualRevenue?: number }>;
  subscriptions: {
    items: SubscriptionRow[];
    total: number;
    page: number;
    pageSize: number;
  };
}

export function AdminPlansPage() {
  const queryClient = useQueryClient();
  const [activeView, setActiveView] = useState<'plans' | 'subscribers'>('plans');

  const [planAccountFilter, setPlanAccountFilter] = useState<'ALL' | 'PERSONAL' | 'BUSINESS' | 'BOTH'>('ALL');
  const [planStatusFilter, setPlanStatusFilter] = useState<'ALL' | 'active' | 'inactive'>('ALL');

  const [subSearchInput, setSubSearchInput] = useState('');
  const [debouncedSubSearch, setDebouncedSubSearch] = useState('');
  const [subStatusFilter, setSubStatusFilter] = useState('ALL');
  const [subPlanFilter, setSubPlanFilter] = useState('ALL');
  const [subAccountFilter, setSubAccountFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSubSearch(subSearchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [subSearchInput]);

  const [planModal, setPlanModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit' | 'duplicate';
    plan: PlanRow | null;
  }>({ open: false, mode: 'create', plan: null });
  const [detailPlan, setDetailPlan] = useState<PlanRow | null>(null);
  const [deactivateConfirmPlan, setDeactivateConfirmPlan] = useState<PlanRow | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [subActionModal, setSubActionModal] = useState<{
    open: boolean;
    action: 'view' | 'extend' | 'suspend' | 'cancel' | 'change_plan' | null;
    sub: SubscriptionRow | null;
  }>({ open: false, action: null, sub: null });

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [mobileSheet, setMobileSheet] = useState<{
    type: 'plan' | 'sub';
    item: any;
  } | null>(null);

  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const statsQuery = useQuery<PlansStats>({
    queryKey: ['admin-plans-stats'],
    queryFn: () => ApiClient.get<PlansStats>('/api/v1/admin/plans/stats'),
  });

  const mainQueryKey = [
    'admin-plans',
    planAccountFilter,
    planStatusFilter,
    debouncedSubSearch,
    subStatusFilter,
    subPlanFilter,
    subAccountFilter,
    page,
  ];

  const { data, isLoading, isError, error, refetch } = useQuery<PlansResponse>({
    queryKey: mainQueryKey,
    queryFn: () => {
      const params = new URLSearchParams();
      if (planAccountFilter !== 'ALL') params.set('planAccountType', planAccountFilter);
      if (planStatusFilter !== 'ALL') params.set('planStatus', planStatusFilter);
      if (debouncedSubSearch) params.set('q', debouncedSubSearch);
      if (subStatusFilter !== 'ALL') params.set('status', subStatusFilter);
      if (subPlanFilter !== 'ALL') params.set('planId', subPlanFilter);
      if (subAccountFilter !== 'ALL') params.set('accountType', subAccountFilter);
      params.set('page', String(page));
      params.set('pageSize', '10');
      return ApiClient.get<PlansResponse>(`/api/v1/admin/plans?${params.toString()}`);
    },
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-plans'] });
    queryClient.invalidateQueries({ queryKey: ['admin-plans-stats'] });
    queryClient.invalidateQueries({ queryKey: ['public-plans'] });
  };

  const savePlanMutation = useMutation({
    mutationFn: (payload: Record<string, any>) => {
      if (planModal.mode === 'edit' && planModal.plan) {
        return ApiClient.patch(`/api/v1/admin/plans/${planModal.plan.id}`, payload);
      }
      return ApiClient.post('/api/v1/admin/plans', payload);
    },
    onSuccess: () => {
      setModalError(null);
      setPlanModal({ open: false, mode: 'create', plan: null });
      setToastMsg({
        type: 'success',
        text: planModal.mode === 'edit' ? 'Plan updated successfully.' : 'Plan created successfully.',
      });
      invalidateAll();
    },
    onError: (err: Error) => setModalError(err.message || 'Failed to save plan.'),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      ApiClient.patch(`/api/v1/admin/plans/${id}/status`, { isActive }),
    onMutate: async ({ id, isActive }) => {
      await queryClient.cancelQueries({ queryKey: mainQueryKey });
      const prev = queryClient.getQueryData<PlansResponse>(mainQueryKey);
      if (prev) {
        queryClient.setQueryData<PlansResponse>(mainQueryKey, {
          ...prev,
          plans: prev.plans.map((p) => (p.id === id ? { ...p, isActive } : p)),
        });
      }
      return { prev };
    },
    onError: (err: Error, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(mainQueryKey, ctx.prev);
      setToastMsg({ type: 'error', text: err.message || 'Failed to update plan status.' });
    },
    onSuccess: (_res, vars) => {
      setDeactivateConfirmPlan(null);
      setToastMsg({
        type: 'success',
        text: `Plan ${vars.isActive ? 'activated' : 'deactivated'}.`,
      });
      invalidateAll();
    },
  });

  const assignMutation = useMutation({
    mutationFn: (payload: Record<string, any>) =>
      ApiClient.post('/api/v1/admin/subscriptions/assign', payload),
    onSuccess: () => {
      setModalError(null);
      setAssignOpen(false);
      setToastMsg({ type: 'success', text: 'Plan assigned to customer.' });
      invalidateAll();
    },
    onError: (err: Error) => setModalError(err.message || 'Failed to assign plan.'),
  });

  const subLifecycleMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, any> }) =>
      ApiClient.patch(`/api/v1/admin/subscriptions/${id}`, payload),
    onSuccess: () => {
      setModalError(null);
      setSubActionModal({ open: false, action: null, sub: null });
      setToastMsg({ type: 'success', text: 'Subscription updated.' });
      invalidateAll();
    },
    onError: (err: Error) => setModalError(err.message || 'Failed to update subscription.'),
  });

  const handleTogglePlan = (plan: PlanRow) => {
    if (plan.isActive && Number(plan.subscriberCount || 0) > 0) {
      setDeactivateConfirmPlan(plan);
      return;
    }
    toggleStatusMutation.mutate({ id: plan.id, isActive: !plan.isActive });
  };

  const openDuplicateForm = (plan: PlanRow) => {
    setModalError(null);
    setDetailPlan(null);
    setPlanModal({ open: true, mode: 'duplicate', plan });
  };

  const stats = statsQuery.data || data?.stats;
  const plans = data?.plans || [];
  const subs = data?.subscriptions?.items || [];
  const subsTotal = data?.subscriptions?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(subsTotal / 10));

  const summarizeFeatures = (plan: PlanRow): string => {
    const f = plan.features;
    if (!f) return 'Essential';
    const tags: string[] = [];
    if (f.multipleProfiles) tags.push('Multi-profile');
    if (f.companyProfile) tags.push('Company');
    if (f.teamManagement) tags.push('Teams');
    if (f.productCatalogue) tags.push('Catalogue');
    if (f.leadCapture) tags.push('Leads');
    if (f.advancedAnalytics) tags.push('Analytics+');
    return tags.slice(0, 3).join(' · ') || 'Essential';
  };

  return (
      <div className="w-full flex flex-col space-y-4">
        {/* Top Header Row */}
          <header className="pb-4 border-b border-[var(--border)] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-[var(--ink)]">
                Plans and Subscriptions
              </h1>
              <p className="text-xs md:text-[13px] text-[var(--ink-muted)] mt-0.5">
                Manage subscription tiers, resource limits, and active customer entitlements.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="inline-flex items-center bg-[var(--bg-raised)] p-0.5 rounded-full border border-[var(--border)]"
                role="tablist"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'plans'}
                  onClick={() => setActiveView('plans')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${activeView === 'plans'
                      ? 'bg-[#111111] text-white'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                >
                  Plans <span className="ml-1 font-mono text-[11px] opacity-80">{stats?.totalPlans ?? plans.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'subscribers'}
                  onClick={() => setActiveView('subscribers')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${activeView === 'subscribers'
                      ? 'bg-[#111111] text-white'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                >
                  Subscribers <span className="ml-1 font-mono text-[11px] opacity-80">{stats?.activeSubscribers ?? subsTotal}</span>
                </button>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setModalError(null);
                  setPlanModal({ open: true, mode: 'create', plan: null });
                }}
              >
                Add Plan
              </Button>
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => {
                  setModalError(null);
                  setAssignOpen(true);
                }}
              >
                Assign Plan
              </Button>
            </div>
          </header>

          {/* Slim Stats Strip */}
            <section className="py-2.5 border-b border-[var(--border)] flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--ink-muted)]">Total Plans</span>
                <span className="font-mono font-semibold text-[var(--ink)]">
                  {stats ? stats.totalPlans : '—'}
                </span>
              </div>
              <span className="text-[var(--border-strong)]">·</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--ink-muted)]">Active Plans</span>
                <span className="font-mono font-semibold text-[var(--ink)]">
                  {stats ? stats.activePlans : '—'}
                </span>
              </div>
              <span className="text-[var(--border-strong)]">·</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--ink-muted)]">Active Subscribers</span>
                <span className="font-mono font-semibold text-[var(--ink)]">
                  {stats ? stats.activeSubscribers : '—'}
                </span>
              </div>
              <span className="text-[var(--border-strong)]">·</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--ink-muted)]">Revenue/yr</span>
                <span className="font-mono font-semibold text-[var(--ink)]">
                  {stats ? `₹${Number(stats.annualRevenueInr || 0).toLocaleString('en-IN')}` : '—'}
                </span>
              </div>
            </section>

            {toastMsg && (
              <div
                className={`mx-4 md:mx-8 mt-4 p-3 rounded-[10px] border text-xs flex items-center justify-between gap-2 ${toastMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]'
                  }`}
              >
                <div className="flex items-center gap-2">
                  {toastMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{toastMsg.text}</span>
                </div>
                <button type="button" onClick={() => setToastMsg(null)}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {isError && (
              <div className="mx-4 md:mx-8 mt-4 p-4 rounded-[12px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)] flex items-center justify-between gap-3">
                <span>{(error as Error)?.message || 'Failed to load plans and subscriptions.'}</span>
                <Button type="button" variant="secondary" size="sm" onClick={() => refetch()}>
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                  Retry
                </Button>
              </div>
            )}

            {/* PLANS VIEW */}
            {activeView === 'plans' && (
        <>
                  <section className="py-2 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)] mr-1">Account</span>
                        {(['ALL', 'PERSONAL', 'BUSINESS', 'BOTH'] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setPlanAccountFilter(t)}
                            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${planAccountFilter === t
                                ? 'bg-[#111111] text-white'
                                : 'text-[var(--ink-muted)] hover:bg-[var(--bg-raised)]'
                              }`}
                          >
                            {t === 'ALL' ? 'All' : t === 'PERSONAL' ? 'Personal' : t === 'BUSINESS' ? 'Business' : 'Both'}
                          </button>
                        ))}
                      </div>
                      <div className="hidden sm:block h-4 w-px bg-[var(--border)]" />
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)] mr-1">Status</span>
                        {(['ALL', 'active', 'inactive'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setPlanStatusFilter(st)}
                            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${planStatusFilter === st
                                ? 'bg-[#111111] text-white'
                                : 'text-[var(--ink-muted)] hover:bg-[var(--bg-raised)]'
                              }`}
                          >
                            {st === 'ALL' ? 'All' : st === 'active' ? 'Active' : 'Inactive'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="text-xs font-mono text-[var(--ink-muted)]">
                      Showing {plans.length} plans
                    </div>
                  </section>

                  {isLoading ? (
                    <div className="p-4 md:px-8 space-y-3">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <Skeleton key={i} className="h-14 w-full rounded-[10px]" />
                      ))}
                    </div>
                  ) : plans.length === 0 ? (
                    <div className="p-8">
                      <EmptyState
                        icon={Layers}
                        title="No plans found"
                        description="No subscription plans match the selected filters."
                        actionLabel="Add Plan"
                        onAction={() => setPlanModal({ open: true, mode: 'create', plan: null })}
                      />
                    </div>
                  ) : (
            <>
                        <div className="hidden md:block flex-1 overflow-x-auto bg-[var(--bg-surface)] rounded-2xl border border-[var(--border)]">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-[var(--border)] text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                                <th className="py-3 pr-4 font-medium">Plan &amp; Code</th>
                                <th className="py-3 px-3 font-medium">Account Type</th>
                                <th className="py-3 px-3 font-medium">Price</th>
                                <th className="py-3 px-3 font-medium">Limits</th>
                                <th className="py-3 px-3 font-medium">Key Features</th>
                                <th className="py-3 px-3 font-medium text-right">Subscribers</th>
                                <th className="py-3 px-3 font-medium text-center">Status</th>
                                <th className="py-3 pl-3 font-medium text-right w-12"></th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border)] text-[13px]">
                              {plans.map((plan) => (
                                <tr
                                  key={plan.id}
                                  onClick={() => setDetailPlan(plan)}
                                  className="h-14 hover:bg-[var(--bg-raised)]/40 cursor-pointer transition-colors"
                                >
                                  <td className="py-2.5 pr-4">
                                    <div className="font-semibold text-[var(--ink)] flex items-center gap-2">
                                      <span>{plan.name}</span>
                                      {plan.isFeatured && (
                                        <span className="px-1.5 py-0.5 rounded bg-[#111111] text-white text-[10px]">
                                          Featured
                                        </span>
                                      )}
                                    </div>
                                    <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                                      {plan.code || plan.id.toUpperCase()}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-xs text-[var(--ink)]">{plan.accountType}</td>
                                  <td className="py-2.5 px-3 font-mono text-xs font-medium text-[var(--ink)]">
                                    {formatPlanPrice(plan)}
                                  </td>
                                  <td className="py-2.5 px-3 text-xs text-[var(--ink-muted)] tabular-nums">
                                    {formatLimitValue(plan.limits?.profiles)} prof · {formatLimitValue(plan.limits?.nfcCards)} cards · {formatLimitValue(plan.limits?.teamMembers)} team
                                  </td>
                                  <td className="py-2.5 px-3 text-xs text-[var(--ink-muted)]">
                                    {summarizeFeatures(plan)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono text-xs text-[var(--ink)]">
                                    {plan.subscriberCount ?? 0}
                                  </td>
                                  <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={plan.isActive}
                                      onClick={() => handleTogglePlan(plan)}
                                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${plan.isActive ? 'bg-[#111111]' : 'bg-[#d4d4d8]'
                                        }`}
                                    >
                                      <span
                                        className={`pointer-events-none inline-block h-4 w-4 translate-y-0.5 transform rounded-full bg-white transition ${plan.isActive ? 'translate-x-4' : 'translate-x-0.5'
                                          }`}
                                      />
                                    </button>
                                  </td>
                                  <td className="py-2.5 pl-3 text-right relative" onClick={(e) => e.stopPropagation()}>
                                    <button
                                      type="button"
                                      aria-label="Plan actions"
                                      onClick={() => setOpenMenuId((cur) => (cur === plan.id ? null : plan.id))}
                                      className="p-1.5 rounded-full hover:bg-[var(--bg-raised)] text-[var(--ink-muted)]"
                                    >
                                      <MoreHorizontal className="w-4 h-4" />
                                    </button>
                                    {openMenuId === plan.id && (
                                      <div className="absolute right-0 mt-1 w-40 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border)] shadow-xl py-1 z-30 text-left text-xs">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuId(null);
                                            setDetailPlan(plan);
                                          }}
                                          className="w-full px-3 py-2 hover:bg-[var(--bg-raised)] flex items-center gap-2"
                                        >
                                          <Eye className="w-3.5 h-3.5" /> View
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuId(null);
                                            setModalError(null);
                                            setPlanModal({ open: true, mode: 'edit', plan });
                                          }}
                                          className="w-full px-3 py-2 hover:bg-[var(--bg-raised)] flex items-center gap-2"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" /> Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuId(null);
                                            openDuplicateForm(plan);
                                          }}
                                          className="w-full px-3 py-2 hover:bg-[var(--bg-raised)] flex items-center gap-2"
                                        >
                                          <Copy className="w-3.5 h-3.5" /> Duplicate
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuId(null);
                                            handleTogglePlan(plan);
                                          }}
                                          className="w-full px-3 py-2 hover:bg-[var(--bg-raised)] flex items-center gap-2"
                                        >
                                          <Power className="w-3.5 h-3.5" /> {plan.isActive ? 'Deactivate' : 'Activate'}
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                          <div className="md:hidden divide-y divide-[var(--border)] bg-[var(--bg-surface)] rounded-2xl border border-[var(--border)]">
                            {plans.map((plan) => (
                              <div
                                key={plan.id}
                                onClick={() => setDetailPlan(plan)}
                                className="py-3.5 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-sm text-[var(--ink)] truncate">{plan.name}</span>
                                    <StatusBadge status={plan.isActive ? 'active' : 'inactive'} />
                                  </div>
                                  <div className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                                    {formatPlanPrice(plan)} · {plan.accountType} · {plan.subscriberCount ?? 0} subscribers
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMobileSheet({ type: 'plan', item: plan });
                                  }}
                                  className="p-2 rounded-full hover:bg-[var(--bg-raised)]"
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </>
          )}
                      </>
      )}

                      {/* SUBSCRIBERS VIEW */}
                      {activeView === 'subscribers' && (
        <>
                            <section className="py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                              <div className="relative flex-1 max-w-md">
                                <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-2.5" />
                                <input
                                  type="text"
                                  value={subSearchInput}
                                  onChange={(e) => setSubSearchInput(e.target.value)}
                                  placeholder="Search subscriber name, email, or plan..."
                                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-[var(--bg-raised)] border border-[var(--border)] rounded-[8px] text-[var(--ink)]"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <select
                                  value={subStatusFilter}
                                  onChange={(e) => {
                                    setSubStatusFilter(e.target.value);
                                    setPage(1);
                                  }}
                                  className="py-1.5 px-3 bg-[var(--bg-raised)] border border-[var(--border)] rounded-[8px] text-[var(--ink)]"
                                >
                                  <option value="ALL">All Subscriptions</option>
                                  <option value="active">Active</option>
                                  <option value="expiring">Expiring (30d)</option>
                                  <option value="expired">Expired</option>
                                  <option value="suspended">Suspended</option>
                                  <option value="cancelled">Cancelled</option>
                                  <option value="inactive">Inactive</option>
                                </select>

                                <select
                                  value={subPlanFilter}
                                  onChange={(e) => {
                                    setSubPlanFilter(e.target.value);
                                    setPage(1);
                                  }}
                                  className="py-1.5 px-3 bg-[var(--bg-raised)] border border-[var(--border)] rounded-[8px] text-[var(--ink)]"
                                >
                                  <option value="ALL">All Plans</option>
                                  {plans.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name}
                                    </option>
                                  ))}
                                </select>

                                <select
                                  value={subAccountFilter}
                                  onChange={(e) => {
                                    setSubAccountFilter(e.target.value);
                                    setPage(1);
                                  }}
                                  className="py-1.5 px-3 bg-[var(--bg-raised)] border border-[var(--border)] rounded-[8px] text-[var(--ink)]"
                                >
                                  <option value="ALL">All Account Types</option>
                                  <option value="personal">Personal</option>
                                  <option value="business">Business</option>
                                </select>
                              </div>
                            </section>

                            {isLoading ? (
                              <div className="p-4 md:px-8 space-y-3">
                                {Array.from({ length: 6 }).map((_, i) => (
                                  <Skeleton key={i} className="h-14 w-full rounded-[10px]" />
                                ))}
                              </div>
                            ) : subs.length === 0 ? (
                              <div className="p-8">
                                <EmptyState
                                  icon={Layers}
                                  title="No subscribers found"
                                  description="Assign a plan to a customer or adjust your filters."
                                  actionLabel="Assign Plan"
                                  onAction={() => setAssignOpen(true)}
                                />
                              </div>
                            ) : (
            <>
                                  <div className="hidden md:block flex-1 overflow-x-auto bg-[var(--bg-surface)] rounded-2xl border border-[var(--border)]">
                                    <table className="w-full text-left border-collapse">
                                      <thead className="sticky top-0 bg-[var(--bg-surface)] z-10">
                                        <tr className="border-b border-[var(--border)] text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                                          <th className="py-3 pr-4 font-medium">Subscriber</th>
                                          <th className="py-3 px-3 font-medium">Account</th>
                                          <th className="py-3 px-3 font-medium">Assigned Plan</th>
                                          <th className="py-3 px-3 font-medium">Status</th>
                                          <th className="py-3 px-3 font-medium">Payment</th>
                                          <th className="py-3 px-3 font-medium">Start / Expiry</th>
                                          <th className="py-3 px-3 font-medium">Renewal</th>
                                          <th className="py-3 pl-3 font-medium text-right w-12"></th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[var(--border)] text-[13px]">
                                        {subs.map((s) => {
                                          const st = (s.status || '').toLowerCase();
                                          const canExtend = st !== 'cancelled';
                                          const canSuspend = st === 'active';
                                          const canReactivate = st === 'suspended' || st === 'expired' || st === 'inactive';
                                          const canCancel = st !== 'cancelled';
                                          return (
                                            <tr key={s.id} className="h-14 hover:bg-[var(--bg-raised)]/40 transition-colors">
                                              <td className="py-2.5 pr-4">
                                                <div className="font-semibold text-[var(--ink)]">
                                                  {s.userName || 'Organization Tenant'}
                                                </div>
                                                <div className="text-[11px] text-[var(--ink-muted)]">
                                                  {s.userEmail || s.organizationId || s.userId}
                                                </div>
                                              </td>
                                              <td className="py-2.5 px-3 text-xs uppercase text-[var(--ink)]">
                                                {s.userAccountType || (s.organizationId ? 'business' : 'personal')}
                                              </td>
                                              <td className="py-2.5 px-3">
                                                <div className="font-medium text-[var(--ink)]">{s.planName || s.planId}</div>
                                                <div className="font-mono text-[10px] text-[var(--ink-muted)]">
                                                  {s.planCode || s.planId.toUpperCase()}
                                                </div>
                                              </td>
                                              <td className="py-2.5 px-3">
                                                <StatusBadge status={s.status} />
                                              </td>
                                              <td className="py-2.5 px-3">
                                                <StatusBadge status={s.paymentStatus} />
                                              </td>
                                              <td className="py-2.5 px-3 text-xs text-[var(--ink-muted)] tabular-nums">
                                                <div>{new Date(s.startDate || s.createdAt).toLocaleDateString('en-IN')}</div>
                                                <div>{s.validUntil ? `→ ${new Date(s.validUntil).toLocaleDateString('en-IN')}` : 'No expiry'}</div>
                                              </td>
                                              <td className="py-2.5 px-3 text-xs text-[var(--ink)]">
                                                {s.renewalEnabled ? 'Auto' : 'Manual'}
                                              </td>
                                              <td className="py-2.5 pl-3 text-right relative">
                                                <button
                                                  type="button"
                                                  aria-label="Subscription actions"
                                                  onClick={() => setOpenMenuId((cur) => (cur === s.id ? null : s.id))}
                                                  className="p-1.5 rounded-full hover:bg-[var(--bg-raised)] text-[var(--ink-muted)]"
                                                >
                                                  <MoreHorizontal className="w-4 h-4" />
                                                </button>
                                                {openMenuId === s.id && (
                                                  <div className="absolute right-0 mt-1 w-40 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border)] shadow-xl py-1 z-30 text-left text-xs">
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        setOpenMenuId(null);
                                                        setSubActionModal({ open: true, action: 'view', sub: s });
                                                      }}
                                                      className="w-full px-3 py-2 hover:bg-[var(--bg-raised)]"
                                                    >
                                                      View Details
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        setOpenMenuId(null);
                                                        setModalError(null);
                                                        setSubActionModal({ open: true, action: 'change_plan', sub: s });
                                                      }}
                                                      className="w-full px-3 py-2 hover:bg-[var(--bg-raised)]"
                                                    >
                                                      Change Plan
                                                    </button>
                                                    {canExtend && (
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setOpenMenuId(null);
                                                          setModalError(null);
                                                          setSubActionModal({ open: true, action: 'extend', sub: s });
                                                        }}
                                                        className="w-full px-3 py-2 hover:bg-[var(--bg-raised)]"
                                                      >
                                                        Extend
                                                      </button>
                                                    )}
                                                    {canSuspend && (
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setOpenMenuId(null);
                                                          setModalError(null);
                                                          setSubActionModal({ open: true, action: 'suspend', sub: s });
                                                        }}
                                                        className="w-full px-3 py-2 hover:bg-[var(--bg-raised)] text-amber-700"
                                                      >
                                                        Suspend
                                                      </button>
                                                    )}
                                                    {canReactivate && (
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setOpenMenuId(null);
                                                          subLifecycleMutation.mutate({ id: s.id, payload: { action: 'reactivate' } });
                                                        }}
                                                        className="w-full px-3 py-2 hover:bg-[var(--bg-raised)] text-emerald-700"
                                                      >
                                                        Reactivate
                                                      </button>
                                                    )}
                                                    {canCancel && (
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setOpenMenuId(null);
                                                          setModalError(null);
                                                          setSubActionModal({ open: true, action: 'cancel', sub: s });
                                                        }}
                                                        className="w-full px-3 py-2 hover:bg-[var(--bg-raised)] text-[var(--danger-text)]"
                                                      >
                                                        Cancel
                                                      </button>
                                                    )}
                                                  </div>
                                                )}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>

                                    <div className="md:hidden divide-y divide-[var(--border)] bg-[var(--bg-surface)] rounded-2xl border border-[var(--border)]">
                                      {subs.map((s) => (
                                        <div key={s.id} className="py-3.5 flex items-center justify-between gap-3">
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                              <span className="font-semibold text-sm text-[var(--ink)] truncate">
                                                {s.userName || s.userEmail || 'Subscriber'}
                                              </span>
                                              <StatusBadge status={s.status} />
                                            </div>
                                            <div className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                                              {s.planName || s.planId} · {s.validUntil ? new Date(s.validUntil).toLocaleDateString('en-IN') : 'No expiry'}
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => setMobileSheet({ type: 'sub', item: s })}
                                            className="p-2 rounded-full hover:bg-[var(--bg-raised)]"
                                          >
                                            <MoreHorizontal className="w-4 h-4" />
                                          </button>
                                        </div>
                                      ))}
                                    </div>

                                      <div className="py-3 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                                        <span>
                                          Page {page} of {totalPages} ({subsTotal} total)
                                        </span>
                                        <div className="flex items-center gap-2">
                                          <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            disabled={page <= 1}
                                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                                          >
                                            Previous
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            disabled={page >= totalPages}
                                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                          >
                                            Next
                                          </Button>
                                        </div>
                                      </div>
                                    </>
          )}
                                  </>
      )}

                                  {/* Modals */}
                                  <PlanFormModal
                                    open={planModal.open}
                                    mode={planModal.mode}
                                    initialPlan={planModal.plan}
                                    allPlans={plans}
                                    isSaving={savePlanMutation.isPending}
                                    errorMsg={modalError}
                                    onClose={() => setPlanModal({ open: false, mode: 'create', plan: null })}
                                    onSubmit={(payload) => savePlanMutation.mutate(payload)}
                                  />

                                  <PlanDetailModal
                                    open={Boolean(detailPlan)}
                                    plan={detailPlan}
                                    onClose={() => setDetailPlan(null)}
                                    onEdit={(p) => {
                                      setDetailPlan(null);
                                      setModalError(null);
                                      setPlanModal({ open: true, mode: 'edit', plan: p });
                                    }}
                                    onDuplicate={openDuplicateForm}
                                    onToggleStatus={(p) => {
                                      setDetailPlan(null);
                                      handleTogglePlan(p);
                                    }}
                                  />

                                  <AssignPlanModal
                                    open={assignOpen}
                                    plans={plans}
                                    existingSubscriptions={subs}
                                    isSubmitting={assignMutation.isPending}
                                    errorMsg={modalError}
                                    onClose={() => setAssignOpen(false)}
                                    onSubmit={(payload) => assignMutation.mutate(payload)}
                                    onSwitchToChangePlan={(sub) =>
                                      setSubActionModal({ open: true, action: 'change_plan', sub })
                                    }
                                  />

                                  <SubscriptionActionModals
                                    modalState={subActionModal}
                                    plans={plans}
                                    isPending={subLifecycleMutation.isPending}
                                    errorMsg={modalError}
                                    onClose={() => setSubActionModal({ open: false, action: null, sub: null })}
                                    onConfirm={(id, payload) => subLifecycleMutation.mutate({ id, payload })}
                                  />

                                  {deactivateConfirmPlan && (
                                    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" role="dialog" aria-modal="true">
                                      <div className="w-full max-w-sm rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border)] p-5 space-y-4 shadow-xl text-xs">
                                        <h3 className="text-sm font-semibold text-[var(--ink)]">
                                          Deactivate {deactivateConfirmPlan.name}?
                                        </h3>
                                        <p className="text-[var(--ink-muted)]">
                                          <strong>{deactivateConfirmPlan.subscriberCount}</strong> active subscriber
                                          {deactivateConfirmPlan.subscriberCount === 1 ? '' : 's'} will be affected (new assignments will be blocked, while existing snapshots remain).
                                        </p>
                                        <div className="flex justify-end gap-2">
                                          <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => setDeactivateConfirmPlan(null)}
                                          >
                                            Keep Active
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="destructive"
                                            size="sm"
                                            disabled={toggleStatusMutation.isPending}
                                            onClick={() =>
                                              toggleStatusMutation.mutate({
                                                id: deactivateConfirmPlan.id,
                                                isActive: false,
                                              })
                                            }
                                          >
                                            Deactivate Plan
                                          </Button>
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {mobileSheet && (
                                    <div className="md:hidden fixed inset-0 z-50 bg-black/45 flex items-end" onClick={() => setMobileSheet(null)}>
                                      <div
                                        className="w-full rounded-t-[16px] bg-[var(--bg-surface)] border-t border-[var(--border)] p-4 space-y-1 text-sm"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <div className="w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mb-3" />
                                        {mobileSheet.type === 'plan' ? (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const p = mobileSheet.item;
                                                setMobileSheet(null);
                                                setDetailPlan(p);
                                              }}
                                              className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--bg-raised)]"
                                            >
                                              View Details
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const p = mobileSheet.item;
                                                setMobileSheet(null);
                                                setPlanModal({ open: true, mode: 'edit', plan: p });
                                              }}
                                              className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--bg-raised)]"
                                            >
                                              Edit Plan
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const p = mobileSheet.item;
                                                setMobileSheet(null);
                                                openDuplicateForm(p);
                                              }}
                                              className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--bg-raised)]"
                                            >
                                              Duplicate Plan
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const p = mobileSheet.item;
                                                setMobileSheet(null);
                                                handleTogglePlan(p);
                                              }}
                                              className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--bg-raised)]"
                                            >
                                              {mobileSheet.item.isActive ? 'Deactivate' : 'Activate'}
                                            </button>
                                          </>
                                        ) : (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const s = mobileSheet.item;
                                                setMobileSheet(null);
                                                setSubActionModal({ open: true, action: 'view', sub: s });
                                              }}
                                              className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--bg-raised)]"
                                            >
                                              View Details
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const s = mobileSheet.item;
                                                setMobileSheet(null);
                                                setSubActionModal({ open: true, action: 'change_plan', sub: s });
                                              }}
                                              className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--bg-raised)]"
                                            >
                                              Change Plan
                                            </button>
                                            {mobileSheet.item.status !== 'cancelled' && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const s = mobileSheet.item;
                                                  setMobileSheet(null);
                                                  setSubActionModal({ open: true, action: 'extend', sub: s });
                                                }}
                                                className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--bg-raised)]"
                                              >
                                                Extend
                                              </button>
                                            )}
                                            {mobileSheet.item.status === 'active' ? (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const s = mobileSheet.item;
                                                  setMobileSheet(null);
                                                  setSubActionModal({ open: true, action: 'suspend', sub: s });
                                                }}
                                                className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--bg-raised)] text-amber-700"
                                              >
                                                Suspend
                                              </button>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const s = mobileSheet.item;
                                                  setMobileSheet(null);
                                                  subLifecycleMutation.mutate({ id: s.id, payload: { action: 'reactivate' } });
                                                }}
                                                className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--bg-raised)] text-emerald-700"
                                              >
                                                Reactivate
                                              </button>
                                            )}
                                            {mobileSheet.item.status !== 'cancelled' && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const s = mobileSheet.item;
                                                  setMobileSheet(null);
                                                  setSubActionModal({ open: true, action: 'cancel', sub: s });
                                                }}
                                                className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--bg-raised)] text-[var(--danger-text)]"
                                              >
                                                Cancel
                                              </button>
                                            )}
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                                );
}
