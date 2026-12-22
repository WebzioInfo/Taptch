import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  IdCard,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Loader2,
  Unlink,
  Link2,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { Button } from '../../components/ui/button';
import { StatusBadge } from '../../components/ui/status-badge';
import { CARD_STATUS_LABELS, normalizeCardStatus } from '../../lib/card-status';

interface AttachedCardSummary {
  id: string;
  cardCode: string | null;
  status: string;
  tapCount: number;
  orderId: string | null;
  orderNumber: string | null;
}

interface AdminProfileRow {
  id: string;
  slug: string;
  displayName: string;
  avatarUrl: string | null;
  profileType: string;
  businessProfileType?: 'business_person' | 'company' | string;
  status: string;
  templateId: string;
  createdAt: string;
  ownerId: string;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerPhone: string | null;
  ownerAccountType?: 'personal' | 'business' | null;
  companyName?: string | null;
  designation?: string | null;
  assignedTeamMember?: {
    id: string;
    fullName: string | null;
    email: string | null;
  } | null;
  plan: string;
  attachedCards: AttachedCardSummary[];
  views: number;
  taps: number;
}

interface ProfilesResponse {
  items: AdminProfileRow[];
  total: number;
  page: number;
  pageSize: number;
}

function getInitials(name?: string | null, email?: string | null): string {
  const src = (name || email || '?').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export function AdminProfilesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [templateFilter, setTemplateFilter] = useState('ALL');
  const [planFilter, setPlanFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [hasCardFilter, setHasCardFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [selectedProfile, setSelectedProfile] = useState<AdminProfileRow | null>(null);
  const [attachCardId, setAttachCardId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    | { type: 'suspend'; profileId: string; name: string; slug: string }
    | { type: 'detach'; cardId: string; cardCode: string | null }
    | null
  >(null);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3000);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery<ProfilesResponse>({
    queryKey: [
      'admin-profiles',
      q,
      typeFilter,
      templateFilter,
      planFilter,
      statusFilter,
      hasCardFilter,
      page,
    ],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (typeFilter !== 'ALL') params.set('type', typeFilter);
      if (templateFilter !== 'ALL') params.set('template', templateFilter);
      if (planFilter !== 'ALL') params.set('plan', planFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (hasCardFilter !== 'ALL') params.set('hasCard', hasCardFilter);
      params.set('page', String(page));
      params.set('pageSize', '20');
      return ApiClient.get<ProfilesResponse>(`/api/v1/admin/profiles?${params.toString()}`);
    },
  });

  const unassignedCardsQuery = useQuery<{
    items: Array<{ id: string; cardCode: string | null; productName: string | null }>;
  }>({
    queryKey: ['admin-unassigned-cards'],
    queryFn: () => ApiClient.get('/api/v1/admin/cards?assigned=unassigned&pageSize=50'),
    enabled: Boolean(selectedProfile),
  });

  const detailQuery = useQuery<any>({
    queryKey: ['admin-profile-detail', selectedProfile?.id],
    queryFn: () => ApiClient.get<any>(`/api/v1/admin/profiles/${selectedProfile!.id}`),
    enabled: Boolean(selectedProfile?.id),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'PUBLISHED' | 'DRAFT' | 'SUSPENDED' }) =>
      ApiClient.patch(`/api/v1/admin/profiles/${id}/status`, { status }),
    onSuccess: (_res, vars) => {
      setErrorMsg(null);
      setConfirmAction(null);
      if (selectedProfile && selectedProfile.id === vars.id) {
        setSelectedProfile({ ...selectedProfile, status: vars.status });
      }
      setToastMsg(
        vars.status === 'SUSPENDED'
          ? 'Profile suspended'
          : vars.status === 'PUBLISHED'
            ? 'Profile published'
            : 'Profile unpublished',
      );
      queryClient.invalidateQueries({ queryKey: ['admin-profiles'] });
    },
    onError: (err: Error) => {
      setConfirmAction(null);
      setErrorMsg(err.message || 'Failed to update profile status.');
    },
  });

  const attachCardMutation = useMutation({
    mutationFn: ({ cardId, profileId }: { cardId: string; profileId: string | null }) =>
      ApiClient.patch(`/api/v1/admin/cards/${cardId}`, { profileId }),
    onSuccess: (_res, vars) => {
      setErrorMsg(null);
      setConfirmAction(null);
      setAttachCardId('');
      setToastMsg(vars.profileId ? 'Card attached' : 'Card detached');
      queryClient.invalidateQueries({ queryKey: ['admin-profiles'] });
      queryClient.invalidateQueries({ queryKey: ['admin-unassigned-cards'] });
      queryClient.invalidateQueries({ queryKey: ['admin-cards'] });
    },
    onError: (err: Error) => {
      setConfirmAction(null);
      setErrorMsg(err.message || 'Failed to update card attachment.');
    },
  });

  const hasActiveFilters =
    Boolean(q.trim()) ||
    typeFilter !== 'ALL' ||
    templateFilter !== 'ALL' ||
    planFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    hasCardFilter !== 'ALL';

  const clearFilters = () => {
    setQ('');
    setTypeFilter('ALL');
    setTemplateFilter('ALL');
    setPlanFilter('ALL');
    setStatusFilter('ALL');
    setHasCardFilter('ALL');
    setPage(1);
  };

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 20;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="w-full flex flex-col">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-6 sm:pb-1">
        <div className="flex flex-col gap-1.5 min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[#111111] sm:text-3xl">
            Profiles
          </h1>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isLoading || isFetching}
          aria-busy={isLoading || isFetching}
          className="inline-flex items-center gap-2.5 bg-[#111111] text-[#ffffff] rounded-full px-6 py-3 text-sm font-medium hover:bg-[#2a2a2a] active:scale-[0.98] transition-all self-start sm:self-auto shrink-0 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading || isFetching ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* <div className="h-px w-full bg-[#e7e8e9]" /> */}

      {/* Single-Row Filter Bar (no box around it) */}
      {isLoading ? (
        <div className="py-5 flex flex-wrap items-center gap-3">
          <div className="h-10 flex-1 min-w-[240px] rounded-full bg-[#e7e8e9] animate-pulse" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 w-32 rounded-full bg-[#F3F4F6] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="py-5 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-[#3B475B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, username, email, card code, or order ID..."
              className="w-full h-10 pl-10 pr-4 rounded-full bg-[#ffffff] text-sm text-[#111111] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
            />
          </div>

          {[
            {
              value: typeFilter,
              onChange: (v: string) => {
                setTypeFilter(v);
                setPage(1);
              },
              options: [
                ['ALL', 'All Types'],
                ['personal', 'Personal'],
                ['business', 'Business'],
              ],
            },
            {
              value: templateFilter,
              onChange: (v: string) => {
                setTemplateFilter(v);
                setPage(1);
              },
              options: [
                ['ALL', 'All Templates'],
                ['cinematic-noir', 'cinematic-noir'],
                ['dark-premium', 'dark-premium'],
                ['minimal-light', 'minimal-light'],
              ],
            },
            {
              value: planFilter,
              onChange: (v: string) => {
                setPlanFilter(v);
                setPage(1);
              },
              options: [
                ['ALL', 'All Plans'],
                ['nano', 'NANO'],
                ['micro', 'MICRO'],
                ['mini', 'MINI'],
                ['max', 'MAX'],
              ],
            },
            {
              value: statusFilter,
              onChange: (v: string) => {
                setStatusFilter(v);
                setPage(1);
              },
              options: [
                ['ALL', 'All Statuses'],
                ['PUBLISHED', 'Published'],
                ['DRAFT', 'Draft'],
                ['SUSPENDED', 'Suspended'],
              ],
            },
            {
              value: hasCardFilter,
              onChange: (v: string) => {
                setHasCardFilter(v);
                setPage(1);
              },
              options: [
                ['ALL', 'Any Card State'],
                ['true', 'Has Card'],
                ['false', 'No Card'],
              ],
            },
          ].map((sel, idx) => (
            <div key={idx} className="relative">
              <select
                value={sel.value}
                onChange={(e) => sel.onChange(e.target.value)}
                className="appearance-none h-10 pl-4 pr-9 rounded-full bg-[#ffffff] text-xs font-medium text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15 cursor-pointer"
              >
                {sel.options.map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#3B475B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          ))}
        </div>
      )}

      {/* Table / States */}
      {isLoading ? (
        <div className="bg-[#ffffff] rounded-2xl overflow-hidden">
          <div className="divide-y divide-[#e7e8e9]">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#e7e8e9] animate-pulse shrink-0" />
                  <div className="space-y-2">
                    <div className="h-4 w-28 rounded-full bg-[#e7e8e9] animate-pulse" />
                    <div className="h-3 w-20 rounded-full bg-[#F3F4F6] animate-pulse" />
                  </div>
                </div>
                <div className="h-4 w-24 rounded-full bg-[#F3F4F6] animate-pulse hidden sm:block" />
                <div className="h-4 w-36 rounded-full bg-[#e7e8e9] animate-pulse hidden md:block" />
                <div className="h-6 w-24 rounded-full bg-[#e7e8e9] animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      ) : isError ? (
        <div className="rounded-2xl bg-[#ffffff] p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-[#991b1b]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{(error as Error)?.message || 'Unable to load profiles. Please try again.'}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-[#ffffff] py-16 px-6 flex flex-col items-center justify-center text-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[#3B475B]">
            <IdCard className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-medium text-[#111111]">No profiles found</p>
            <p className="text-sm text-[#3B475B]">
              {hasActiveFilters
                ? 'Try adjusting your search or filter criteria.'
                : 'No digital profiles have been created yet.'}
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-5 py-2 rounded-full bg-[#F3F4F6] hover:bg-[#e7e8e9] text-xs font-medium text-[#111111] transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="relative bg-[#ffffff] rounded-2xl overflow-hidden">
          {isFetching && (
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-[#111111]/20 overflow-hidden z-10">
              <div className="h-full w-1/3 bg-[#111111] animate-pulse" />
            </div>
          )}

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className={`w-full text-left border-collapse ${isFetching ? 'opacity-55 transition-opacity' : ''}`}>
              <thead className="sticky top-0 bg-[#ffffff] border-b border-[#e7e8e9]">
                <tr className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#3B475B]">
                  <th className="py-3.5 px-5 font-medium">Profile</th>
                  <th className="py-3.5 px-4 font-medium">Type &amp; Template</th>
                  <th className="py-3.5 px-4 font-medium">Owner</th>
                  <th className="py-3.5 px-4 font-medium">Attached Card(s)</th>
                  <th className="py-3.5 px-4 font-medium">Order ID(s)</th>
                  <th className="py-3.5 px-4 font-medium">Plan &amp; Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Views / Taps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e7e8e9]">
                {items.map((p) => {
                  const cards = p.attachedCards || [];
                  const orderNums = Array.from(
                    new Set(cards.map((c) => c.orderNumber).filter(Boolean) as string[]),
                  );
                  return (
                    <tr
                      key={p.id}
                      tabIndex={0}
                      onClick={() => {
                        setErrorMsg(null);
                        setSelectedProfile(p);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setErrorMsg(null);
                          setSelectedProfile(p);
                        }
                      }}
                      className="hover:bg-[#f7f7f5] focus:bg-[#f7f7f5] focus:outline-none transition-colors cursor-pointer"
                    >
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3 min-w-0">
                          {p.avatarUrl ? (
                            <img
                              src={p.avatarUrl}
                              alt={p.displayName}
                              className="w-9 h-9 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-[#e7e8e9] text-[#111111] flex items-center justify-center text-xs font-medium shrink-0">
                              {getInitials(p.displayName, p.ownerEmail)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#111111] truncate">
                              {p.displayName}
                            </div>
                            <div className="font-mono text-xs text-[#3B475B] truncate">
                              /{p.slug}
                            </div>
                            {p.profileType === 'business' && (p.companyName || p.designation || p.assignedTeamMember?.fullName) && (
                              <div className="text-[11px] text-[#3B475B] truncate max-w-[240px]">
                                {[p.designation, p.companyName, p.assignedTeamMember?.fullName ? `Team: ${p.assignedTeamMember.fullName}` : null]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-[#111111] capitalize">
                            {p.profileType}
                          </span>
                          {p.profileType === 'business' && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                p.businessProfileType === 'company'
                                  ? 'bg-[#111111] text-white'
                                  : 'bg-[#E5E7EB] text-[#111111]'
                              }`}
                            >
                              {p.businessProfileType === 'company' ? 'Company' : 'Person'}
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-xs text-[#3B475B] truncate max-w-[140px]">
                          {p.templateId}
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm text-[#111111] truncate max-w-[140px]">
                            {p.ownerName || '—'}
                          </span>
                          {p.ownerAccountType && (
                            <span className="px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[10px] font-medium uppercase tracking-wider text-[#3B475B]">
                              {p.ownerAccountType}
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-xs text-[#3B475B] truncate max-w-[190px]">
                          {p.ownerEmail || '—'}
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        {cards.length === 0 ? (
                          <span className="text-xs text-[#64748B]">No card</span>
                        ) : (
                          <div className="flex flex-col gap-1">
                            {cards.slice(0, 2).map((c) => {
                              const st = normalizeCardStatus(c.status);
                              const isAssigned = st === 'ASSIGNED';
                              return (
                                <div key={c.id} className="flex items-center gap-2">
                                  <span className="font-mono text-xs text-[#111111]">
                                    {c.cardCode || c.id.slice(0, 8)}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium ${isAssigned
                                      ? 'bg-[#dcfce7] text-[#166534]'
                                      : 'bg-[#F3F4F6] text-[#3B475B]'
                                      }`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${isAssigned ? 'bg-[#166534]' : 'bg-[#64748B]'
                                        }`}
                                    />
                                    {CARD_STATUS_LABELS[st] || c.status}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        {orderNums.length === 0 ? (
                          <span className="text-xs text-[#64748B]">—</span>
                        ) : (
                          <div className="flex flex-col gap-0.5">
                            {orderNums.slice(0, 2).map((num) => (
                              <span key={num} className="font-mono text-xs text-[#111111]">
                                {num}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <StatusBadge status={p.status} />
                          <span className="font-mono text-[11px] uppercase text-[#3B475B]">
                            {p.plan || 'NANO'}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="text-xs text-[#111111] tabular-nums">
                          {p.views ?? 0} views · {p.taps ?? 0} taps
                        </div>
                        <div className="text-[11px] text-[#3B475B]">
                          {new Date(p.createdAt).toLocaleDateString('en-IN')}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Rows */}
          <div className={`md:hidden divide-y divide-[#e7e8e9] ${isFetching ? 'opacity-55' : ''}`}>
            {items.map((p) => {
              const cards = p.attachedCards || [];
              const firstCard = cards[0];
              const cardSt = firstCard ? normalizeCardStatus(firstCard.status) : null;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setSelectedProfile(p);
                  }}
                  className="w-full text-left px-4 py-4 flex items-center justify-between gap-3 hover:bg-[#f7f7f5] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#e7e8e9] text-[#111111] flex items-center justify-center text-xs font-medium shrink-0">
                      {getInitials(p.displayName, p.ownerEmail)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#111111] truncate">
                        {p.displayName}
                      </div>
                      <div className="font-mono text-xs text-[#3B475B] truncate">
                        /{p.slug}
                        {firstCard?.cardCode ? ` · ${firstCard.cardCode}` : ''}
                      </div>
                      {p.profileType === 'business' && (p.companyName || p.designation || p.assignedTeamMember?.fullName) && (
                        <div className="text-[11px] text-[#3B475B] truncate">
                          {[p.designation, p.companyName, p.assignedTeamMember?.fullName ? `Team: ${p.assignedTeamMember.fullName}` : null]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <StatusBadge status={p.status} />
                    {cardSt && (
                      <span className="text-[10px] text-[#3B475B]">
                        {CARD_STATUS_LABELS[cardSt] || firstCard.status}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Pagination */}
      {!isLoading && !isError && items.length > 0 && (
        <div className="pt-5 flex items-center justify-between text-xs text-[#3B475B]">
          <span>
            Page {page} of {totalPages} · {total} total
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#ffffff] text-[#111111] font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#ffffff] text-[#111111] font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Centered Profile Detail Modal (~880px) */}
      {selectedProfile && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#111111]/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedProfile(null)}
        >
          <div
            className="w-full max-w-[880px] bg-[#ffffff] rounded-3xl overflow-hidden max-h-[90dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 sm:px-8 py-6 flex items-start justify-between gap-4 border-b border-[#e7e8e9]">
              <div className="min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-medium text-[#111111] truncate">
                    {selectedProfile.displayName}
                  </h2>
                  <StatusBadge status={selectedProfile.status} />
                </div>
                <p className="font-mono text-xs text-[#3B475B] mt-1">/{selectedProfile.slug}</p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setSelectedProfile(null)}
                className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#3B475B] hover:text-[#111111] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Status Strip */}
            <div className="px-6 sm:px-8 py-4 bg-[#f7f7f5] flex flex-wrap items-center justify-between gap-3">
              <StatusBadge status={selectedProfile.status} />
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`/${selectedProfile.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#d4d4cf] bg-[#ffffff] text-xs font-medium text-[#111111] hover:bg-[#F3F4F6]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  View profile
                </a>

                {selectedProfile.status === 'SUSPENDED' ? (
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({ id: selectedProfile.id, status: 'PUBLISHED' })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#d4d4cf] bg-[#ffffff] text-xs font-medium text-[#111111] hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer"
                  >
                    {statusMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Reinstate
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      setConfirmAction({
                        type: 'suspend',
                        profileId: selectedProfile.id,
                        name: selectedProfile.displayName,
                        slug: selectedProfile.slug,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#fee2e2] text-xs font-medium text-[#991b1b] hover:bg-[#fecaca] disabled:opacity-50 cursor-pointer"
                  >
                    {statusMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Suspend
                  </button>
                )}

                {selectedProfile.status === 'PUBLISHED' ? (
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({ id: selectedProfile.id, status: 'DRAFT' })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#d4d4cf] bg-[#ffffff] text-xs font-medium text-[#111111] hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer"
                  >
                    {statusMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Unpublish
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({ id: selectedProfile.id, status: 'PUBLISHED' })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#d4d4cf] bg-[#ffffff] text-xs font-medium text-[#111111] hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer"
                  >
                    {statusMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Publish
                  </button>
                )}
              </div>
            </div>

            {/* Modal Body (2 Columns) */}
            <div className="p-6 sm:p-8 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Left: Owner Details */}
              <div className="space-y-4">
                <h3 className="text-xs font-medium uppercase tracking-[0.1em] text-[#3B475B]">
                  Owner Details
                </h3>
                <div className="space-y-1">
                  <p className="text-base font-medium text-[#111111]">
                    {selectedProfile.ownerName || '—'}
                  </p>
                  <p className="font-mono text-xs text-[#3B475B]">
                    {selectedProfile.ownerEmail || '—'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const email = selectedProfile.ownerEmail || '';
                    setSelectedProfile(null);
                    navigate(`/admin/users${email ? `?q=${encodeURIComponent(email)}` : ''}`);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#d4d4cf] text-xs font-medium text-[#111111] hover:bg-[#F3F4F6] cursor-pointer"
                >
                  Find owner in Users
                </button>

                {Array.isArray(detailQuery.data?.profile?.companyContacts) &&
                  detailQuery.data.profile.companyContacts.length > 0 && (
                    <div className="pt-4 border-t border-[#ECECE8] space-y-2">
                      <h4 className="text-xs font-medium uppercase tracking-[0.1em] text-[#3B475B]">
                        Department Contacts ({detailQuery.data.profile.companyContacts.length})
                      </h4>
                      <div className="space-y-1.5">
                        {detailQuery.data.profile.companyContacts.map((c: any, idx: number) => (
                          <div
                            key={c.id || idx}
                            className="flex items-center justify-between gap-2 rounded-lg bg-[#f7f7f5] px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-[#111111] truncate">{c.label}</span>
                            <span className="font-mono text-[#3B475B] shrink-0">{c.phone}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {Array.isArray(detailQuery.data?.profile?.companyPeople) &&
                  detailQuery.data.profile.companyPeople.length > 0 && (
                    <div className="pt-4 border-t border-[#ECECE8] space-y-2">
                      <h4 className="text-xs font-medium uppercase tracking-[0.1em] text-[#3B475B]">
                        Key People ({detailQuery.data.profile.companyPeople.length})
                      </h4>
                      <div className="space-y-1.5">
                        {detailQuery.data.profile.companyPeople.map((person: any, idx: number) => (
                          <div
                            key={person.id || idx}
                            className="flex items-center justify-between gap-2 rounded-lg bg-[#f7f7f5] px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-[#111111] truncate">
                              {person.position} — {person.name}
                            </span>
                            {person.phone && (
                              <span className="font-mono text-[#3B475B] shrink-0">{person.phone}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              {/* Right: Attached NFC Cards */}
              <div className="space-y-4">
                <h3 className="text-xs font-medium uppercase tracking-[0.1em] text-[#3B475B]">
                  Attached NFC Cards ({(selectedProfile.attachedCards || []).length})
                </h3>

                {(selectedProfile.attachedCards || []).length === 0 ? (
                  <p className="text-sm text-[#64748B] py-2">No card attached</p>
                ) : (
                  <div className="divide-y divide-[#e7e8e9]">
                    {(selectedProfile.attachedCards || []).map((c) => {
                      const st = normalizeCardStatus(c.status);
                      return (
                        <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-medium text-[#111111]">
                                {c.cardCode || c.id}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[10px] font-medium text-[#3B475B]">
                                {CARD_STATUS_LABELS[st] || c.status}
                              </span>
                            </div>
                            {c.orderNumber && (
                              <p className="font-mono text-[11px] text-[#3B475B] mt-0.5">
                                #{c.orderNumber}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={attachCardMutation.isPending}
                            onClick={() =>
                              setConfirmAction({
                                type: 'detach',
                                cardId: c.id,
                                cardCode: c.cardCode,
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#d4d4cf] text-xs font-medium text-[#111111] hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer shrink-0"
                          >
                            <Unlink className="w-3 h-3" />
                            Detach
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Attach Unassigned Card */}
                <div className="pt-2 flex items-center gap-2">
                  <select
                    value={attachCardId}
                    onChange={(e) => setAttachCardId(e.target.value)}
                    disabled={unassignedCardsQuery.isLoading || attachCardMutation.isPending}
                    className="flex-1 h-10 px-3 rounded-full bg-[#f7f7f5] text-xs text-[#111111] focus:outline-none"
                  >
                    <option value="">
                      {unassignedCardsQuery.isLoading
                        ? 'Loading unassigned cards...'
                        : 'Select unassigned card...'}
                    </option>
                    {(unassignedCardsQuery.data?.items || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.cardCode || c.id} {c.productName ? `(${c.productName})` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!attachCardId || attachCardMutation.isPending}
                    onClick={() =>
                      attachCardMutation.mutate({
                        cardId: attachCardId,
                        profileId: selectedProfile.id,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full bg-[#111111] text-[#ffffff] text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                  >
                    {attachCardMutation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5" />
                    )}
                    {attachCardMutation.isPending ? 'Attaching…' : 'Attach'}
                  </button>
                </div>

                {errorMsg && (
                  <p className="text-xs text-[#991b1b] pt-1" role="alert">
                    {errorMsg}
                  </p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 sm:px-8 py-4 border-t border-[#e7e8e9] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="px-5 py-2 rounded-full bg-[#F3F4F6] hover:bg-[#e7e8e9] text-xs font-medium text-[#111111] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Suspend / Detach */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-[#111111]/40 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#ffffff] rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-medium text-[#111111]">
              {confirmAction.type === 'suspend'
                ? `Suspend ${confirmAction.name}?`
                : `Detach card ${confirmAction.cardCode || confirmAction.cardId}?`}
            </h3>
            <p className="text-sm text-[#3B475B]">
              {confirmAction.type === 'suspend'
                ? `This will immediately hide /${confirmAction.slug} from public view until reinstated.`
                : 'This card will be unlinked from the profile and returned to unassigned inventory.'}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-full border border-[#d4d4cf] text-xs font-medium text-[#111111] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={statusMutation.isPending || attachCardMutation.isPending}
                onClick={() => {
                  if (confirmAction.type === 'suspend') {
                    statusMutation.mutate({ id: confirmAction.profileId, status: 'SUSPENDED' });
                  } else {
                    attachCardMutation.mutate({ cardId: confirmAction.cardId, profileId: null });
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#dc2626] text-[#ffffff] text-xs font-medium disabled:opacity-50 cursor-pointer"
              >
                {(statusMutation.isPending || attachCardMutation.isPending) && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                {confirmAction.type === 'suspend' ? 'Confirm Suspend' : 'Confirm Detach'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-center Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] px-5 py-2.5 rounded-full bg-[#111111] text-[#ffffff] text-xs font-medium shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
