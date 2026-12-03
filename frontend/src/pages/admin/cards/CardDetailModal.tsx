import React, { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  QrCode,
  Search,
  Unlink,
} from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import { CARD_STATUS_LABELS, normalizeCardStatus } from '../../../lib/card-status';
import { buildProfileUrl, resolveAdminCardUrl } from '../../../lib/card-url';
import type { AdminCardRow, AssignableProfileOption, CardDetailResponse } from './types';

interface CardDetailModalProps {
  card: AdminCardRow | null;
  canManage: boolean;
  onClose: () => void;
  onOpenQr: (card: AdminCardRow) => void;
  onMutated: (message: string) => void;
}

type ConfirmAction =
  | { type: 'SUSPENDED'; title: string; body: string; confirmLabel: string }
  | { type: 'LOST'; title: string; body: string; confirmLabel: string }
  | { type: 'ACTIVE'; title: string; body: string; confirmLabel: string }
  | { type: 'UNASSIGN'; title: string; body: string; confirmLabel: string }
  | null;

const STATUS_PILL_STYLES: Record<string, string> = {
  ACTIVE: 'bg-[#dcfce7] text-[#166534]',
  ASSIGNED: 'bg-[#dcfce7] text-[#166534]',
  UNASSIGNED: 'bg-[#f3f4f5] text-[#5f5e61]',
  SUSPENDED: 'bg-[#fee2e2] text-[#991b1b]',
  LOST: 'bg-[#fef3c7] text-[#92400e]',
};

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function CardDetailModal({
  card,
  canManage,
  onClose,
  onOpenQr,
  onMutated,
}: CardDetailModalProps) {
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [profileSearch, setProfileSearch] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmAction(null);
    setPickerOpen(false);
    setProfileSearch('');
    setCopiedUrl(false);
    setActionError(null);
  }, [card?.id]);

  const detailQuery = useQuery<CardDetailResponse>({
    queryKey: ['admin-card-detail', card?.id],
    enabled: Boolean(card?.id),
    queryFn: () => ApiClient.get<CardDetailResponse>(`/api/v1/admin/cards/${card!.id}`),
  });

  const activeCard = detailQuery.data?.card || card;
  const normalizedStatus = activeCard ? normalizeCardStatus(activeCard.status) : 'UNASSIGNED';
  const isSuspendedOrLost = normalizedStatus === 'SUSPENDED' || normalizedStatus === 'LOST';

  const assignableQuery = useQuery<{ items: AssignableProfileOption[] }>({
    queryKey: ['admin-assignable-profiles', activeCard?.ownerId, profileSearch],
    enabled: Boolean(pickerOpen && activeCard?.id),
    queryFn: () => {
      const params = new URLSearchParams();
      if (activeCard?.ownerId) params.set('ownerId', activeCard.ownerId);
      if (profileSearch.trim()) params.set('q', profileSearch.trim());
      return ApiClient.get(`/api/v1/admin/cards/${activeCard!.id}/assignable-profiles?${params.toString()}`);
    },
  });

  const updateCardMutation = useMutation({
    mutationFn: (payload: { status?: string; profileId?: string | null }) =>
      ApiClient.patch(`/api/v1/admin/cards/${activeCard!.id}`, payload),
    onSuccess: (_data, variables) => {
      setActionError(null);
      setConfirmAction(null);
      setPickerOpen(false);
      if (variables.status === 'SUSPENDED') onMutated('Card suspended.');
      else if (variables.status === 'LOST') onMutated('Card marked as lost.');
      else if (variables.status === 'ACTIVE') onMutated('Card reactivated.');
      else if (variables.profileId === null) onMutated('Profile unassigned from card.');
      else onMutated('Profile assigned to card.');
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
    },
  });

  const handleCopyUrl = async () => {
    if (!activeCard) return;
    const url = resolveAdminCardUrl(activeCard);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore
    }
  };

  if (!card || !activeCard) return null;

  const isPersonalAccount =
    !activeCard.organizationId &&
    (activeCard.ownerAccountType || 'personal').toLowerCase() !== 'business';
  const publicUrl = resolveAdminCardUrl(activeCard);
  const tapStats = detailQuery.data?.tapStats;
  const activeProfile = activeCard.ownerActiveProfile || null;
  const activeProfileHref = activeProfile?.slug
    ? buildProfileUrl({ slug: activeProfile.slug, profileType: activeProfile.type })
    : null;

  return (
    <Modal
      open={Boolean(card)}
      onClose={onClose}
      title={activeCard.cardCode || activeCard.id}
      subtitle={`Card ID · ${activeCard.productName || 'NFC Card'} · ${activeCard.material}`}
      size="lg"
    >
      <div className="space-y-6">
        {/* Status Pill & Error */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
              STATUS_PILL_STYLES[normalizedStatus] || 'bg-[#f3f4f5] text-[#5f5e61]'
            }`}
          >
            {CARD_STATUS_LABELS[normalizedStatus] || normalizedStatus}
          </span>
          <span className="font-mono text-xs text-[#77777b]">
            Issued {formatDate(activeCard.issuedAt || activeCard.createdAt)}
          </span>
        </div>

        {actionError && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl bg-[#fef2f2] px-3.5 py-3 text-xs text-[#991b1b]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Confirmation Banner */}
        {confirmAction && (
          <div className="rounded-xl bg-[#f7f7f5] p-4 space-y-3">
            <div className="text-sm font-semibold text-[#111111]">{confirmAction.title}</div>
            <p className="text-xs text-[#5f5e61]">{confirmAction.body}</p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={updateCardMutation.isPending}
                className="inline-flex h-9 items-center rounded-lg bg-white px-3.5 text-xs font-medium text-[#111111] hover:bg-[#ececef] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updateCardMutation.isPending}
                onClick={() => {
                  if (confirmAction.type === 'UNASSIGN') {
                    updateCardMutation.mutate({ profileId: null });
                  } else {
                    updateCardMutation.mutate({ status: confirmAction.type });
                  }
                }}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d] disabled:opacity-50"
              >
                {updateCardMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        )}

        {/* Assign Profile Picker */}
        {pickerOpen ? (
          <div className="space-y-3 rounded-xl bg-[#f7f7f5] p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-[#111111]">Assign Profile</div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="text-xs font-medium text-[#5f5e61] hover:text-[#111111]"
              >
                Back to card
              </button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77777b]" />
              <input
                type="text"
                value={profileSearch}
                onChange={(e) => setProfileSearch(e.target.value)}
                placeholder="Search profile name or slug..."
                className="h-9 w-full rounded-lg bg-white pl-9 pr-3 text-xs text-[#111111] placeholder:text-[#77777b] focus:outline-none focus:ring-1 focus:ring-[#111111]"
              />
            </div>
            <div className="max-h-52 overflow-y-auto rounded-lg bg-white divide-y divide-[#ececef]">
              {assignableQuery.isLoading ? (
                <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-[#5f5e61]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading profiles...
                </div>
              ) : (assignableQuery.data?.items || []).length === 0 ? (
                <div className="px-3.5 py-3 text-xs text-[#77777b]">
                  No assignable profiles found.
                </div>
              ) : (
                (assignableQuery.data?.items || []).map((prof) => (
                  <div
                    key={prof.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-[#111111]">
                        {prof.displayName}
                      </div>
                      <div className="truncate font-mono text-[11px] text-[#5f5e61]">
                        /{prof.slug} · {prof.type}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={updateCardMutation.isPending}
                      onClick={() => updateCardMutation.mutate({ profileId: prof.id })}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#111111] px-3 text-xs font-medium text-white hover:bg-[#2a2a2d] disabled:opacity-50"
                    >
                      {updateCardMutation.isPending && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      Assign
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Tap Stats Only */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-[#f7f7f5] p-3.5">
                <div className="text-[11px] text-[#77777b]">Total Taps</div>
                <div className="mt-1 font-mono text-lg font-semibold text-[#111111]">
                  {tapStats?.totalTaps ?? activeCard.tapCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-[#f7f7f5] p-3.5">
                <div className="text-[11px] text-[#77777b]">Last 7 Days</div>
                <div className="mt-1 font-mono text-lg font-semibold text-[#111111]">
                  {tapStats?.taps7d ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-[#f7f7f5] p-3.5">
                <div className="text-[11px] text-[#77777b]">Last 30 Days</div>
                <div className="mt-1 font-mono text-lg font-semibold text-[#111111]">
                  {tapStats?.taps30d ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-[#f7f7f5] p-3.5">
                <div className="text-[11px] text-[#77777b]">Last Tap</div>
                <div className="mt-1 font-mono text-xs font-medium text-[#111111]">
                  {formatDate(tapStats?.lastTapAt || activeCard.lastTappedAt)}
                </div>
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#ececef] pt-4 sm:grid-cols-2">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#77777b]">Owner</div>
                <div className="mt-1 text-sm font-medium text-[#111111]">
                  {activeCard.ownerName || '—'}
                </div>
                <div className="font-mono text-xs text-[#5f5e61]">
                  {activeCard.ownerEmail || '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#77777b]">Order</div>
                <div className="mt-1 font-mono text-sm text-[#111111]">
                  {activeCard.orderNumber || activeCard.orderId || '—'}
                </div>
              </div>
            </div>

            {/* Owner's Taptch URL / NFC Redirect URL */}
            <div className="rounded-xl bg-[#f7f7f5] p-4 space-y-2.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#77777b]">
                {isPersonalAccount ? "Owner's Taptch URL" : 'NFC Redirect URL'}
              </div>
              <div className="break-all font-mono text-xs text-[#111111]">{publicUrl}</div>
              {isPersonalAccount && (
                <p className="text-[11px] text-[#5f5e61]">
                  Shared by all of this owner&apos;s cards.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-medium text-[#111111] hover:bg-[#ececef]"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedUrl ? 'Copied' : 'Copy'}
                </button>
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-medium text-[#111111] hover:bg-[#ececef]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open
                </a>
                <button
                  type="button"
                  onClick={() => onOpenQr(activeCard)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-medium text-[#111111] hover:bg-[#ececef]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  QR Code
                </button>
              </div>
            </div>

            {/* Active Profile (Personal: read-only; Business: Assign / Detach) */}
            {isPersonalAccount ? (
              <div className="border-t border-[#ececef] pt-4">
                <div className="text-[11px] uppercase tracking-wider text-[#77777b]">
                  Active Profile
                </div>
                {activeProfile ? (
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-[#111111]">
                      Active profile: {activeProfile.name || 'Unnamed profile'}
                    </span>
                    {activeProfileHref && (
                      <a
                        href={activeProfileHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-[#5f5e61] hover:text-[#111111] hover:underline"
                      >
                        <span>/{activeProfile.slug}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="mt-1 text-xs text-[#77777b]">
                    No active profile set by the owner
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ececef] pt-4">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#77777b]">
                    Assigned Profile
                  </div>
                  {activeCard.profileId ? (
                    <div className="mt-1">
                      <span className="text-sm font-medium text-[#111111]">
                        {activeCard.profileName || 'Unnamed profile'}
                      </span>
                      <span className="ml-2 font-mono text-xs text-[#5f5e61]">
                        /{activeCard.profileSlug}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-1 text-xs text-[#77777b]">Not assigned to any profile</div>
                  )}
                </div>

                {canManage && !isSuspendedOrLost && (
                  <div className="flex items-center gap-2">
                    {activeCard.profileId ? (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            type: 'UNASSIGN',
                            title: 'Unassign profile?',
                            body: 'This card will stop redirecting to the linked profile until reassigned.',
                            confirmLabel: 'Unassign Profile',
                          })
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#f3f4f5] px-3 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea]"
                      >
                        <Unlink className="h-3.5 w-3.5" />
                        Unassign
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPickerOpen(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Assign Profile
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Footer Status Actions */}
        {canManage && !pickerOpen && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ececef] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {isSuspendedOrLost ? (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmAction({
                      type: 'ACTIVE',
                      title: 'Reactivate this card?',
                      body: 'The card will become active again and resume redirecting.',
                      confirmLabel: 'Reactivate',
                    })
                  }
                  className="inline-flex h-10 items-center rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                >
                  Reactivate
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmAction({
                        type: 'SUSPENDED',
                        title: 'Suspend this card?',
                        body: 'The card will be locked and stop redirecting until reactivated.',
                        confirmLabel: 'Suspend Card',
                      })
                    }
                    className="inline-flex h-10 items-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#991b1b] hover:bg-[#fee2e2]"
                  >
                    Suspend
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmAction({
                        type: 'LOST',
                        title: 'Mark card as lost?',
                        body: 'The card will be locked as lost and stop redirecting.',
                        confirmLabel: 'Mark as Lost',
                      })
                    }
                    className="inline-flex h-10 items-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#92400e] hover:bg-[#fef3c7]"
                  >
                    Mark as Lost
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea]"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
