import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { ApiClient } from '../services/api';
import { useSession } from '../lib/auth/client';
import { brandConfig } from '../config/brand';
import { NfcCardArtwork } from '../components/cards/NfcCardArtwork';
import { parseOrderSnapshotToCardDesign } from '../types/cardDesign';
import { resolveCardPublicUrl } from '../lib/card-url';
import { normalizeCardStatus } from '../lib/card-status';
import {
  InlineToast,
  SkeletonLines,
  StatusDot,
  UserModal,
} from '../components/user/UserPrimitives';

export function CardsPage() {
  const { data: session } = useSession();
  const isBusinessAccount = session?.user?.accountType?.toLowerCase() === 'business';
  const queryClient = useQueryClient();
  const [managingCard, setManagingCard] = useState<any | null>(null);
  const [profileSearch, setProfileSearch] = useState('');
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedCardId, setCopiedCardId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshToast, setRefreshToast] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const [supportCard, setSupportCard] = useState<{
    cardCode: string;
    orderRef: string;
    status: string;
  } | null>(null);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSubmitting, setSupportSubmitting] = useState(false);
  const [supportError, setSupportError] = useState<string | null>(null);
  const [supportSuccess, setSupportSuccess] = useState<string | null>(null);

  const {
    data: rawPurchasedCards = [],
    isLoading: isPurchasedLoading,
    isError: isPurchasedError,
    error: purchasedError,
    refetch: refetchPurchased,
  } = useQuery<any[]>({
    queryKey: ['cards', 'purchased'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/cards/purchased'),
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });

  const { isLoading: isPhysicalLoading, refetch: refetchPhysical } = useQuery<any[]>({
    queryKey: ['cards', 'my'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/cards'),
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });

  const { data: rawProfiles = [] } = useQuery<any[]>({
    queryKey: ['profiles', 'my'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/profiles'),
  });

  const purchasedCards = Array.isArray(rawPurchasedCards) ? rawPurchasedCards : [];
  const profiles = Array.isArray(rawProfiles) ? rawProfiles : [];
  const activePersonalProfile = useMemo(
    () => profiles.find((p) => Boolean(p.isActive)) || null,
    [profiles],
  );
  const isLoading = isPurchasedLoading || isPhysicalLoading;

  const stats = useMemo(() => {
    const total = purchasedCards.length;
    const active = purchasedCards.filter((c) => normalizeCardStatus(c.status) === 'ACTIVE').length;
    const awaiting = purchasedCards.filter(
      (c) => !Boolean(c.isRegistered ?? (c.physicalCardId || normalizeCardStatus(c.status) === 'ACTIVE')),
    ).length;
    const configured = purchasedCards.filter((c) =>
      Boolean(c.profileAttached ?? (c.profileId && c.profile)),
    ).length;
    const unconfigured = purchasedCards.filter(
      (c) => normalizeCardStatus(c.status) === 'UNASSIGNED',
    ).length;
    return { total, active, awaiting, configured, unconfigured };
  }, [purchasedCards]);

  const filteredProfiles = useMemo(() => {
    const q = profileSearch.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        (p.displayName || '').toLowerCase().includes(q) ||
        (p.slug || '').toLowerCase().includes(q),
    );
  }, [profiles, profileSearch]);

  const openSupportModal = (card: any) => {
    const code = card.cardCode || card.id;
    const orderRef = card.orderNumber || card.order?.orderNumber || card.orderId || 'N/A';
    const statusLabel = normalizeCardStatus(card.status) === 'LOST' ? 'Lost' : 'Suspended';
    setSupportCard({ cardCode: code, orderRef, status: statusLabel });
    setSupportSubject(`Help with ${statusLabel} Card ${code} (Order #${orderRef})`);
    setSupportMessage(
      `Card Code: ${code}\nOrder ID: ${orderRef}\nCurrent Status: ${statusLabel}\n\nPlease assist with this card:`,
    );
    setSupportError(null);
    setSupportSuccess(null);
  };

  const handleSubmitSupport = async () => {
    if (!supportSubject.trim() || !supportMessage.trim()) {
      setSupportError('Please enter a subject and message.');
      return;
    }
    setSupportSubmitting(true);
    setSupportError(null);
    try {
      const res = await ApiClient.post<{ ticket?: { ticketNumber?: string } }>('/api/v1/tickets', {
        subject: supportSubject.trim(),
        category: 'card',
        priority: 'high',
        message: supportMessage.trim(),
      });
      setSupportSuccess(
        `Support ticket ${res?.ticket?.ticketNumber || ''} created. Our team will respond shortly.`,
      );
    } catch (err: any) {
      setSupportError(err?.message || 'Failed to submit support ticket.');
    } finally {
      setSupportSubmitting(false);
    }
  };

  const openManageDestination = (card: any) => {
    setManagingCard(card);
    setSaveError(null);
    setProfileSearch('');
    setSelectedProfileId(card.profileId || '');
  };

  const handleSaveDestination = async () => {
    if (!managingCard) return;
    setSaveError(null);

    if (!selectedProfileId) {
      setSaveError('Please select a profile to attach to this NFC card.');
      return;
    }

    setIsSaving(true);
    try {
      await ApiClient.post(
        `/api/v1/cards/purchased/${encodeURIComponent(managingCard.id)}/attach-profile`,
        { profileId: selectedProfileId },
      );
      await queryClient.invalidateQueries({ queryKey: ['cards', 'purchased'] });
      await queryClient.invalidateQueries({ queryKey: ['cards', 'my'] });
      setManagingCard(null);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to attach profile to NFC card.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveDestination = async () => {
    if (!managingCard) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await ApiClient.post(
        `/api/v1/cards/purchased/${encodeURIComponent(managingCard.id)}/disconnect-profile`,
        {},
      );
      await queryClient.invalidateQueries({ queryKey: ['cards', 'purchased'] });
      await queryClient.invalidateQueries({ queryKey: ['cards', 'my'] });
      setManagingCard(null);
    } catch (err: any) {
      setSaveError(err?.message || 'Could not disconnect profile.');
    } finally {
      setIsSaving(false);
    }
  };

    const handleRefresh = async () => {
      if (isRefreshing) return;
      setIsRefreshing(true);
      try {
        const [purchasedRes, physicalRes] = await Promise.all([
          refetchPurchased({ throwOnError: true }),
          refetchPhysical({ throwOnError: true }),
          queryClient.invalidateQueries({ queryKey: ['profiles', 'my'], refetchType: 'active' }),
          queryClient.invalidateQueries({ queryKey: ['personal-nfc-url'], refetchType: 'active' }),
        ]);
        if (purchasedRes?.isError || physicalRes?.isError) {
          throw new Error('Failed to refresh cards.');
        }
        setRefreshToast({ kind: 'success', text: 'Cards updated' });
        window.setTimeout(() => setRefreshToast(null), 3000);
      } catch (err: any) {
        setRefreshToast({
          kind: 'error',
          text: err?.message || 'Failed to refresh cards. Showing last loaded data.',
        });
        window.setTimeout(() => setRefreshToast(null), 4000);
      } finally {
        setIsRefreshing(false);
      }
    };

    const handleCopyNfcUrl = (cardId: string, card: any) => {
      const url = resolveCardPublicUrl(card);
      if (!url || typeof navigator === 'undefined') return;
      navigator.clipboard?.writeText(url);
      setCopiedCardId(cardId);
      window.setTimeout(() => setCopiedCardId(null), 2000);
    };

    const brandWord = `${brandConfig.name.toLowerCase()}.`;

    return (
      <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10" >
        {/* 1. Header */}
        < div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8" >
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-[#000000]">
              My NFC Cards
            </h1>
            <p className="text-sm text-[#5f5e61] mt-1">
              {isBusinessAccount
                ? 'Attach each physical card to one of your profiles and manage its live tap link.'
                : activePersonalProfile
                  ? `All your cards open your active profile: ${activePersonalProfile.displayName || activePersonalProfile.slug}`
                  : 'No active profile set'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-label="Refresh cards"
              className="w-11 h-11 rounded-full bg-[#edeeef] hover:bg-[#e1e3e4] disabled:opacity-60 flex items-center justify-center text-[#000000] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            <Link
              to="/dashboard/nfc-shop"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium hover:bg-[#1c1b1c] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Order new card</span>
            </Link>
          </div>
        </div >

        {/* 2. Stats Row */}
        {refreshToast && (
          <div
            role="status"
            className={`mb-4 rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${refreshToast.kind === 'error'
                ? 'bg-[#ffdad6] border-[#fecaca] text-[#93000a]'
                : 'bg-[#dcfce7] border-[#bbf7d0] text-[#166534]'
              }`}
          >
            <span>{refreshToast.text}</span>
            <button
              type="button"
              onClick={() => setRefreshToast(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        )}
        < div className={`grid gap-6 pb-8 border-b border-[#e1e3e4] ${isBusinessAccount ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-2'}`
        }>
          {(isBusinessAccount
            ? [
              { label: 'Total purchased', value: stats.total },
              { label: 'Active / registered', value: stats.active },
              { label: 'Awaiting registration', value: stats.awaiting },
              { label: 'Profile attached', value: stats.configured },
              { label: 'Unassigned', value: stats.unconfigured },
            ]
            : [
              { label: 'Total purchased', value: stats.total },
              {
                label: 'Active',
                value: profiles.some((p) => p.isActive) ? stats.total : 0,
              },
            ]
          ).map((st) => (
            <div key={st.label}>
              <p className="text-xs text-[#5f5e61] mb-1">{st.label}</p>
              <p className="text-2xl font-semibold text-[#000000] tabular-nums">{st.value}</p>
            </div>
          ))}
        </div >

        {/* 3. Cards List */}
        < div className="mt-6" >
          {
            isLoading ? (
              <SkeletonLines rows={4} />
            ) : isPurchasedError ? (
              <div aria-live="polite" className="py-16 text-center">
                <p className="text-base font-medium text-[#000000] mb-1">
                  Unable to load your NFC cards
                </p>
                <p className="text-sm text-[#5f5e61] mb-5">
                  {purchasedError instanceof Error ? purchasedError.message : 'Please try again.'}
                </p>
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#e7e8e9] text-[#000000] text-sm font-medium cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : purchasedCards.length === 0 ? (
              <div className="py-20 text-center max-w-md mx-auto">
                <div className="w-12 h-12 rounded-full bg-[#edeeef] flex items-center justify-center text-[#000000] mx-auto mb-4">
                  <CreditCard className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <h2 className="text-xl font-medium text-[#000000] mb-1.5">No NFC cards yet</h2>
                <p className="text-sm text-[#5f5e61] mb-7">
                  Order your first custom PVC or metal card and link it to any profile in seconds.
                </p>
                <Link
                  to="/dashboard/nfc-shop"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-7 py-3 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium hover:bg-[#1c1b1c] transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Order your first card</span>
                </Link>
              </div>
            ) : (
              <>
                <p className="text-xs text-[#5f5e61] mb-2">
                  Your NFC cards ({purchasedCards.length})
                </p>
                <div className="divide-y divide-[#e1e3e4]">
                  {purchasedCards.map((card, index) => {
                    const canonicalStatus = normalizeCardStatus(card.status);
                    const isLocked =
                      Boolean(card.isLocked) ||
                      canonicalStatus === 'SUSPENDED' ||
                      canonicalStatus === 'LOST';
                    const isLost = canonicalStatus === 'LOST';

                    const orderRef =
                      card.orderNumber ||
                      card.order?.orderNumber ||
                      (card.orderId ? String(card.orderId).slice(0, 8) : null);
                    const matFinish = [
                      (card.material || 'PVC').toUpperCase(),
                      card.colorName || card.variantName,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    if (isLocked) {
                      const statusChangedLabel = card.updatedAt
                        ? new Date(card.updatedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                        : null;

                      return (
                        <div
                          key={card.id}
                          className="py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
                        >
                          <div className="flex items-start gap-5 min-w-0">
                            <div className="w-[88px] aspect-[1.586/1] rounded-[10px] bg-[#e7e8e9] text-[#5f5e61] flex flex-col items-center justify-center gap-1 shrink-0 select-none">
                              <Lock className="w-4 h-4" strokeWidth={1.75} />
                              <span className="text-[10px] font-medium">Locked</span>
                            </div>

                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <h2 className="text-base font-medium text-[#000000]">
                                  {card.productName || 'NFC Smart Card'}
                                </h2>
                                <span className="text-xs text-[#5f5e61]">Card #{index + 1}</span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5f5e61]">
                                <StatusDot
                                  tone="red"
                                  label={isLost ? 'Lost' : 'Suspended'}
                                />
                                {card.cardCode && (
                                  <span className="font-mono">{card.cardCode}</span>
                                )}
                                <span>{matFinish}</span>
                                {orderRef && <span>Order #{orderRef}</span>}
                              </div>

                              {statusChangedLabel && (
                                <p className="text-xs text-[#5f5e61]">
                                  Status changed {statusChangedLabel}
                                </p>
                              )}

                              <p className="text-xs text-[#5f5e61]">
                                {card.message ||
                                  (isLost
                                    ? 'This card is marked as lost and has been disabled.'
                                    : "This card is suspended. It can't be used until it's reactivated.")}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0">
                            <button
                              type="button"
                              onClick={() => openSupportModal(card)}
                              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#edeeef] hover:bg-[#e1e3e4] text-[#000000] text-xs font-medium transition-colors cursor-pointer"
                            >
                              Contact support
                            </button>
                          </div>
                        </div>
                      );
                    }

                    const isProfileAttached = Boolean(
                      card.profileAttached ?? (card.profileId && card.profile),
                    );
                    const isRegistered = Boolean(
                      card.isRegistered ??
                      (card.physicalCardId || canonicalStatus === 'ACTIVE'),
                    );
                    const nfcUrl = resolveCardPublicUrl(card);
                    const updatedLabel = card.updatedAt
                      ? new Date(card.updatedAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                      : null;
                    const isDarkCard =
                      (card.colorName || card.variantName || '').toLowerCase().includes('black') ||
                      (card.color || '').toLowerCase() === '#000000';

                    return (
                      <div
                        key={card.id}
                        className="py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
                      >
                        <div className="flex items-start gap-5 min-w-0 flex-1">
                          {(() => {
                            const cardDesign = parseOrderSnapshotToCardDesign(card);
                            if (cardDesign) {
                              return <NfcCardArtwork side="front" design={cardDesign} size="xs" className="shrink-0" />;
                            }
                            return (
                              <div
                                className={`w-[88px] aspect-[1.586/1] rounded-[10px] p-2.5 flex flex-col justify-between shrink-0 select-none ${isDarkCard
                                  ? 'bg-[#121214] text-[#ffffff]'
                                  : 'bg-[#ffffff] text-[#000000] border border-[#e1e3e4]'
                                  }`}
                              >
                                <span className="text-[8px] font-medium tracking-tight lowercase">
                                  {brandWord}
                                </span>
                                <span className="text-[7px] font-label-caps uppercase tracking-widest opacity-60 self-end">
                                  {(card.material || 'PVC').toUpperCase()}
                                </span>
                              </div>
                            );
                          })()}

                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <h2 className="text-base font-medium text-[#000000]">
                                {card.productName || 'NFC Smart Card'}
                              </h2>
                              <span className="text-xs text-[#5f5e61]">Card #{index + 1}</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5f5e61]">
                              {isBusinessAccount ? (
                                <>
                                  <StatusDot
                                    tone={isProfileAttached ? 'green' : 'muted'}
                                    label={isProfileAttached ? 'Assigned' : 'Unassigned'}
                                  />
                                  <StatusDot
                                    tone={isRegistered ? 'green' : 'amber'}
                                    label={isRegistered ? 'Active' : 'Awaiting registration'}
                                  />
                                </>
                              ) : (
                                <StatusDot
                                  tone={profiles.some((p) => p.isActive) ? 'green' : 'muted'}
                                  label={
                                    profiles.some((p) => p.isActive) ? 'Active' : 'No active profile'
                                  }
                                />
                              )}
                              <span>{matFinish}</span>
                              {orderRef && <span>Order #{orderRef}</span>}
                            </div>

                            {isBusinessAccount ? (
                              <>
                                {isProfileAttached && card.profile ? (
                                  <p className="text-xs text-[#1F7A4D] font-medium">
                                    &#10003; {card.profile.displayName} (@{card.profile.slug}) &middot;{' '}
                                    <span className="capitalize">
                                      {card.profile.profileType || 'personal'}
                                    </span>
                                  </p>
                                ) : (
                                  <p className="text-xs text-[#B45309]">No profile attached yet</p>
                                )}

                                {nfcUrl && (
                                  <div className="pt-1">
                                    <p className="font-label-caps text-[10px] uppercase tracking-[0.12em] text-[#5f5e61] mb-1">
                                      Permanent NFC URL
                                    </p>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-xs font-mono text-[#000000] truncate max-w-[260px] sm:max-w-[380px]">
                                        {nfcUrl.replace(/^https?:\/\//, '')}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleCopyNfcUrl(card.id, card)}
                                        aria-label="Copy NFC URL"
                                        className="w-8 h-8 rounded-full bg-[#edeeef] hover:bg-[#e1e3e4] flex items-center justify-center text-[#000000] transition-colors cursor-pointer"
                                      >
                                        {copiedCardId === card.id ? (
                                          <Check className="w-3.5 h-3.5 text-[#1F7A4D]" />
                                        ) : (
                                          <Copy className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                      <a
                                        href={nfcUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        aria-label="Open NFC URL"
                                        className="w-8 h-8 rounded-full bg-[#edeeef] hover:bg-[#e1e3e4] flex items-center justify-center text-[#000000] transition-colors"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                      </a>
                                    </div>
                                  </div>
                                )}
                              </>
                            ) : (
                              <p className="text-xs text-[#5f5e61]">
                                {activePersonalProfile
                                  ? `All your cards open your active profile: ${activePersonalProfile.displayName || activePersonalProfile.slug}`
                                  : 'No active profile set'}
                              </p>
                            )}

                            {updatedLabel && (
                              <p className="text-[11px] text-[#77777b]">Updated {updatedLabel}</p>
                            )}
                          </div>
                        </div>

                        {isBusinessAccount && (
                          <div className="shrink-0">
                            <button
                              type="button"
                              onClick={() => openManageDestination(card)}
                              className={`min-h-[44px] px-6 py-2.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${isProfileAttached
                                ? 'bg-[#edeeef] hover:bg-[#e1e3e4] text-[#000000]'
                                : 'bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff]'
                                }`}
                            >
                              {isProfileAttached ? 'Change profile' : 'Select profile'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )
          }
        </div>

        {/* Attach / Change Profile Modal (Business Accounts) */}
        <UserModal
          open={Boolean(managingCard)}
          onClose={() => {
            if (!isSaving) {
              setManagingCard(null);
            }
          }}
          title={managingCard?.profileId ? 'Change attached profile' : 'Attach a profile'}
          subtitle={
            managingCard
              ? `Choose which profile opens when ${managingCard.productName || 'this card'} is tapped.`
              : undefined
          }
          maxWidthClass="max-w-[540px]"
        >
          {
            profiles.length === 0 ? (
              <div className="py-6 text-center space-y-4">
                <p className="text-sm text-[#5f5e61]">
                  You don&apos;t have any digital profiles yet. Create one first to attach it to this card.
                </p>
                <Link
                  to="/builder/new"
                  className="inline-flex items-center justify-center min-h-[44px] px-7 py-3 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium"
                >
                  Create a profile &rarr;
                </Link>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#5f5e61] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={profileSearch}
                    onChange={(e) => setProfileSearch(e.target.value)}
                    placeholder="Search profiles"
                    aria-label="Search profiles"
                    className="w-full h-11 pl-10 pr-4 rounded-full bg-[#e7e8e9] text-sm text-[#000000] placeholder:text-[#5f5e61] focus:outline-none focus:ring-1 focus:ring-[#000000]"
                  />
                </div>

                < div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {filteredProfiles.map((p) => {
                    const isSelected = selectedProfileId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedProfileId(p.id)}
                        aria-pressed={isSelected}
                        className={`w-full rounded-2xl p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${isSelected
                          ? 'bg-[#000000] text-[#ffffff]'
                          : 'bg-[#eaebed] text-[#191c1d] hover:bg-[#e1e3e4]'
                          }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {p.displayName || 'Untitled Profile'}
                          </p>
                          <p
                            className={`text-xs truncate mt-0.5 ${isSelected ? 'text-[#c7c6ca]' : 'text-[#5f5e61]'
                              }`}
                          >
                            /{p.slug} &middot;{' '}
                            <span className="capitalize">{p.profileType || 'personal'}</span>
                          </p>
                        </div>
                        {isSelected && (
                          <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div aria-live="polite">
                  {saveError && (
                    <p role="alert" className="text-xs text-[#ba1a1a]">
                      {saveError}
                    </p>
                  )}
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  {managingCard?.profileId ? (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleRemoveDestination}
                      className="text-xs text-[#ba1a1a] hover:underline underline-offset-4 cursor-pointer self-start sm:self-center"
                    >
                      Disconnect profile
                    </button>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-3 justify-end">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => setManagingCard(null)}
                      className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#e7e8e9] text-[#000000] text-sm font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!selectedProfileId || isSaving}
                      onClick={handleSaveDestination}
                      className="min-h-[44px] px-7 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium disabled:bg-[#e1e3e4] disabled:text-[#858384] disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
                    >
                      {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{isSaving ? 'Saving…' : 'Save profile'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )
          }
        </UserModal>

        {/* Locked / Suspended Card Support Modal */}
        <UserModal
          open={Boolean(supportCard)}
          onClose={() => setSupportCard(null)}
          title="Contact support"
          subtitle={
            supportCard
              ? `Card ${supportCard.cardCode} · Order #${supportCard.orderRef}`
              : undefined
          }
          maxWidthClass="max-w-[500px]"
        >
          {supportSuccess ? (
            <div className="space-y-5">
              <p className="text-sm text-[#1F7A4D] font-medium">{supportSuccess}</p>
              <div className="flex justify-end gap-3">
                <Link
                  to="/support"
                  className="min-h-[44px] inline-flex items-center px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium"
                >
                  View tickets &rarr;
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="card-support-subject"
                  className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] block mb-1"
                >
                  Subject
                </label>
                <input
                  id="card-support-subject"
                  type="text"
                  value={supportSubject}
                  onChange={(e) => setSupportSubject(e.target.value)}
                  className="w-full bg-transparent border-0 border-b border-[#c7c6ca] focus:border-[#000000] py-2 text-sm text-[#000000] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="card-support-msg"
                  className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] block mb-1"
                >
                  Message
                </label>
                <textarea
                  id="card-support-msg"
                  rows={4}
                  value={supportMessage}
                  onChange={(e) => setSupportMessage(e.target.value)}
                  className="w-full bg-transparent border-0 border-b border-[#c7c6ca] focus:border-[#000000] py-2 text-sm text-[#000000] focus:outline-none resize-none"
                />
              </div>

              <div aria-live="polite">
                {supportError && <p className="text-xs text-[#ba1a1a]">{supportError}</p>}
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSupportCard(null)}
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#e7e8e9] text-[#000000] text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={supportSubmitting}
                  onClick={handleSubmitSupport}
                  className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {supportSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{supportSubmitting ? 'Sending…' : 'Send ticket'}</span>
                </button>
              </div>
            </div>
          )}
        </UserModal>

        <InlineToast visible={Boolean(copiedCardId)} message="NFC link copied" />
      </div >
    );
  }
