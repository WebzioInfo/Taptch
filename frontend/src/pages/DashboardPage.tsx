import { ProfileMetrics } from '../components/ProfileTools';
import { STANDARD_TEMPLATES } from '../modules/templates/constants';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiClient } from '../services/api';
import { useSession } from '../lib/auth/client';
import { ENFORCE_PLAN_PROFILE_LIMITS, PERSONAL_PROFILE_LIMIT } from '../config/profileLimits';
import { validateUsernameFormat } from '../config/reservedUsernames';
import {
  Plus,
  Edit3,
  Trash2,
  Loader2,
  CreditCard,
  RefreshCw,
  Globe,
  Building2,
  Search,
  MoreVertical,
} from 'lucide-react';
import {
  SkeletonLines,
  StatusDot,
  UserModal,
} from '../components/user/UserPrimitives';

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [bizSearch, setBizSearch] = useState('');
  const [bizStatusFilter, setBizStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');
  const [mobileMenuId, setMobileMenuId] = useState<string | null>(null);
  const accountType = session?.user?.accountType === 'business' ? 'business' : 'personal';

  const { data: rawProfiles, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['profiles', 'my'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/profiles'),
  });
  const profiles = Array.isArray(rawProfiles) ? rawProfiles : [];

  const { data: companyData, isLoading: companyLoading } = useQuery<{
    company: any | null;
  }>({
    queryKey: ['company-details'],
    queryFn: () => ApiClient.get('/api/v1/company'),
    enabled: accountType === 'business',
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const { data: entitlements } = useQuery<{ maxProfiles?: number; tier?: string }>({
    queryKey: ['entitlements', 'me', session?.user?.id],
    queryFn: () => ApiClient.get('/api/v1/entitlements/me'),
    enabled: Boolean(session?.user?.id) && (accountType === 'business' || ENFORCE_PLAN_PROFILE_LIMITS),
    retry: false,
  });

  const isPersonalBypass = accountType !== 'business' && !ENFORCE_PLAN_PROFILE_LIMITS;
  const maxProfiles = isPersonalBypass ? PERSONAL_PROFILE_LIMIT : (entitlements?.maxProfiles ?? null);
  const planLimitReached =
    typeof maxProfiles === 'number' && maxProfiles > 0 && profiles.length >= maxProfiles;

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [confirmName, setConfirmName] = useState('');
  const [activatingId, setActivatingId] = useState<string | null>(null);

  const activateMutation = useMutation({
    mutationFn: async (profileId: string) => {
      setActivatingId(profileId);
      return ApiClient.patch(`/api/v1/profiles/${profileId}/activate`, {});
    },
    onMutate: async (profileId: string) => {
      await queryClient.cancelQueries({ queryKey: ['profiles', 'my'] });
      const previous = queryClient.getQueryData<any[]>(['profiles', 'my']);
      if (Array.isArray(previous)) {
        queryClient.setQueryData(
          ['profiles', 'my'],
          previous.map((item) => ({
            ...item,
            isActive: item.id === profileId,
          })),
        );
      }
      return { previous };
    },
    onError: (_err, _profileId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['profiles', 'my'], context.previous);
      }
      setActivatingId(null);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
      queryClient.invalidateQueries({ queryKey: ['personal-nfc-url'] });
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      setActivatingId(null);
    },
  });

  const publishMutation = useMutation({
    mutationFn: async (profile: any) => {
      setPublishingId(profile.id);
      setPublishError(null);
      return ApiClient.post(`/api/v1/profiles/${profile.id}/publish`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
      queryClient.invalidateQueries({ queryKey: ['personal-nfc-url'] });
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      setPublishingId(null);
    },
    onError: (err: any) => {
      setPublishingId(null);
      setPublishError(err?.message || 'Failed to publish profile. Please try again.');
    },
  });

  const handlePublishFromList = (profile: any) => {
    const cleanName = (profile.displayName || '').trim();
    const cleanSlug = (profile.slug || '').trim().toLowerCase();
    const usernameErr = validateUsernameFormat(cleanSlug);
    if (!cleanName || usernameErr) {
      navigate(`/builder/${profile.id}`, { state: { validateOnLoad: true } });
      return;
    }
    publishMutation.mutate(profile);
  };

  const deleteMutation = useMutation({
    mutationFn: async (profileId: string) => {
      setDeletingId(profileId);
      return ApiClient.delete(`/api/v1/profiles/${profileId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
      queryClient.invalidateQueries({ queryKey: ['admin-profiles'] });
      queryClient.invalidateQueries({ queryKey: ['admin-cards'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      setDeletingId(null);
      setDeleteTarget(null);
      setConfirmName('');
    },
    onError: () => {
      setDeletingId(null);
    },
  });

  const filteredBusinessProfiles =
    accountType === 'business'
      ? profiles.filter((p) => {
        const isPub = p.status === 'PUBLISHED';
        if (bizStatusFilter === 'PUBLISHED' && !isPub) return false;
        if (bizStatusFilter === 'DRAFT' && isPub) return false;
        const q = bizSearch.trim().toLowerCase();
        if (!q) return true;
        return (
          (p.displayName || '').toLowerCase().includes(q) ||
          (p.designation || p.headline || '').toLowerCase().includes(q) ||
          (p.slug || '').toLowerCase().includes(q)
        );
      })
      : profiles;

  const publishedCount = profiles.filter((p) => p.status === 'PUBLISHED').length;
  const draftCount = profiles.length - publishedCount;
  const cards = useQuery({
    queryKey: ['profile-card-reminder', session?.user?.id],
    enabled: Boolean(session?.user?.id),
    queryFn: async () => {
      const lists = await Promise.all(['/api/v1/cards/purchased','/api/v1/cards'].map(url => ApiClient.get<unknown[]>(url)));
      return lists.every(items => Array.isArray(items) && items.length === 0);
    },
    staleTime: 30000,
  });
  const companyMissing =
    accountType === 'business' && !companyLoading && !companyData?.company?.name?.trim();

  return (
    <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10">
      {cards.data && <aside role="status" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#162337] p-5 text-white">
        <div><strong>Share with a tap</strong><p className="mt-1 text-sm text-slate-200">Your digital profile works on its own. Add an NFC card whenever you’re ready.</p></div>
        <Link className="rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-950" to="/shop">Shop NFC cards</Link>
      </aside>}
      {/* Business Company Header Row / Missing Company Banner (S3 Profiles) */}
      {accountType === 'business' && (
        <div className="mb-8">
          {companyLoading ? (
            <div className="h-[76px] rounded-2xl bg-[#f7f7f8] animate-pulse" />
          ) : companyMissing ? (
            <div className="bg-[#FFFBEB] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[15px] font-semibold text-[#B45309]">
                  Complete your company profile first
                </p>
                <p className="text-[13px] text-[#0B0B0C] mt-0.5">
                  Add your company name and contact details before creating employee profiles.
                </p>
              </div>
              <Link
                to="/dashboard/company"
                className="min-h-[44px] px-4 rounded-lg bg-[#0B0B0C] text-white text-[13px] font-semibold inline-flex items-center justify-center shrink-0"
              >
                Set up Company
              </Link>
            </div>
          ) : (
            <section className="bg-[#f7f7f8] rounded-2xl px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {companyData?.company?.logoUrl ? (
                  <img
                    src={companyData.company.logoUrl}
                    alt={companyData.company.name}
                    className="w-11 h-11 rounded-xl object-cover bg-white shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center text-[#5A5D65] shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-[#0B0B0C] truncate">
                    {companyData?.company?.name}
                  </p>
                  {companyData?.company?.tagline && (
                    <p className="text-[13px] text-[#5A5D65] truncate">
                      {companyData.company.tagline}
                    </p>
                  )}
                </div>
              </div>
              <Link
                to="/dashboard/company"
                className="min-h-[44px] px-4 rounded-lg bg-white text-[13px] font-semibold text-[#0B0B0C] inline-flex items-center shrink-0 hover:bg-[#ececef] transition-colors"
              >
                Edit company
              </Link>
            </section>
          )}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-[#DCE2EA]">
        <div>
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-[#202C3F] leading-tight">
              {accountType === 'business' ? 'Business Profiles' : 'Profiles'}
            </h1>
            <span className="text-xs text-[#3B475B]">
              {accountType === 'business' ? 'Business Account' : 'Personal Account'}
            </span>
          </div>
          <p className="text-sm text-[#3B475B] mt-1">
            {accountType === 'business'
              ? 'Manage your company, branch, and executive contactless business profiles'
              : 'Manage your personal contactless digital identity card'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {
            isLoading ? (
              <div className="h-11 w-36 animate-pulse rounded-full bg-[#ececef]" aria-hidden="true" />
            ) : isPersonalBypass ? (
              planLimitReached ? (
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#e7e8e9] text-[#3B475B] text-sm font-medium cursor-not-allowed"
                >
                  <span>Profile limit reached ({profiles.length}/{PERSONAL_PROFILE_LIMIT})</span>
                </button>
              ) : (
                <>
                  <span className="text-xs text-[#3B475B] tabular-nums">
                    {profiles.length} / {PERSONAL_PROFILE_LIMIT}
                  </span>
                  <Link
                    to="/builder/new"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#202C3F] text-[#ffffff] text-sm font-medium hover:bg-[#151E2C] active:scale-[0.98] transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New profile</span>
                  </Link>
                </>
              )
            ) : planLimitReached ? (
              <Link
                to="/plans"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#e7e8e9] text-[#202C3F] text-sm font-medium hover:bg-[#DCE2EA] transition-colors"
              >
                <span>Upgrade plan ({profiles.length}/{maxProfiles})</span>
              </Link>
            ) : accountType === 'business' ? (
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/builder/new"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#202C3F] text-[#ffffff] text-sm font-medium hover:bg-[#151E2C] active:scale-[0.98] transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Business Profile</span>
                </Link>
                <Link
                  to="/builder/new?mode=company"
                  className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-full border border-[#D4D6DC] bg-white text-[#202C3F] text-sm font-medium hover:bg-[#f3f4f6] active:scale-[0.98] transition-all"
                >
                  <span>Company Profile</span>
                </Link>
              </div>
            ) : (
              <Link
                to="/builder/new"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#202C3F] text-[#ffffff] text-sm font-medium hover:bg-[#151E2C] active:scale-[0.98] transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Profile</span>
              </Link>
            )}
        </div>
      </div>

      {publishError && (
        <div
          role="alert"
          className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-[#ba1a1a]/30 bg-[#ffdad6]/40 px-4 py-3 text-sm text-[#ba1a1a]"
        >
          <span>{publishError}</span>
          <button
            type="button"
            onClick={() => setPublishError(null)}
            className="text-xs font-medium underline hover:opacity-80 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Business Search & Filter Pills */}
      {accountType === 'business' && !isLoading && profiles.length > 0 && (
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#5A5D65] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={bizSearch}
              onChange={(e) => setBizSearch(e.target.value)}
              placeholder="Search by name, designation, or slug..."
              className="w-full min-h-[44px] bg-[#f3f3f5] rounded-lg pl-10 pr-4 text-[14px] text-[#0B0B0C] border-b-2 border-transparent focus:border-[#0B0B0C] outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 bg-[#f7f7f8] p-1 rounded-lg overflow-x-auto">
            {([
              ['ALL', `All (${profiles.length})`],
              ['PUBLISHED', `Published (${publishedCount})`],
              ['DRAFT', `Draft (${draftCount})`],
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setBizStatusFilter(val)}
                className={`min-h-[36px] px-3.5 rounded-md text-[13px] shrink-0 transition-colors cursor-pointer ${bizStatusFilter === val
                    ? 'bg-[#0B0B0C] text-white font-semibold'
                    : 'text-[#5A5D65] font-medium hover:text-[#0B0B0C]'
                  }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Profiles List */}
      <div className="mt-2">
        {isLoading ? (
          <SkeletonLines rows={3} />
        ) : isError ? (
          <div aria-live="polite" className="py-12 text-center">
            <p className="text-base font-medium text-[#202C3F] mb-1">
              Could not load your digital profiles
            </p>
            <p className="text-sm text-[#3B475B] max-w-md mx-auto mb-5">
              {error instanceof Error
                ? error.message
                : 'An unexpected error occurred while fetching profiles.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#e7e8e9] text-[#202C3F] text-sm font-medium hover:bg-[#DCE2EA] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try again</span>
            </button>
          </div>
        ) : profiles.length === 0 ? (
          <div className="py-20 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-[#E5E7EB] flex items-center justify-center text-[#202C3F] mx-auto mb-4">
              <CreditCard className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-xl font-medium text-[#202C3F] mb-1.5">No profiles yet</h2>
            <p className="text-sm text-[#3B475B] mb-7 leading-relaxed">
              Create your first digital profile to start sharing your contacts, portfolio, and
              links with a single contactless tap.
            </p>
            {accountType === 'business' ? (
              <Link
                to="/builder/new"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-full bg-[#202C3F] text-[#ffffff] text-sm font-medium hover:bg-[#151E2C] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Business Profile</span>
              </Link>
            ) : (
              <Link
                to="/builder/new"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-7 py-3 rounded-full bg-[#202C3F] text-[#ffffff] text-sm font-medium hover:bg-[#151E2C] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Create my profile</span>
              </Link>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#DCE2EA]">
              {
                filteredBusinessProfiles.map((p) => {
                  const isPublished = p.status === 'PUBLISHED';
                  return (
                    <div
                      key={p.id}
                      className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <h2 className="text-base sm:text-lg font-medium text-[#202C3F] truncate">
                            {p.displayName || 'Untitled Profile'}
                          </h2>
                          {accountType === 'business' && (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                p.businessProfileType === 'company'
                                  ? 'bg-[#202C3F] text-white'
                                  : 'bg-[#e7e8e9] text-[#202C3F]'
                              }`}
                            >
                              {p.businessProfileType === 'company' ? 'Company' : 'Person'}
                            </span>
                          )}
                          <span className="text-xs font-mono text-[#3B475B]">/{p.slug}</span>
                        </div>
                        <p
                          className={`text-sm mt-0.5 truncate ${p.headline ? 'text-[#3B475B]' : 'text-[#858384] italic'
                            }`}
                        >
                          {p.headline || 'Add a headline'}
                        </p>
                        {isPublished && STANDARD_TEMPLATES.some(t => t.id === p.templateId) && <ProfileMetrics id={p.id} />}
                        <div className="sm:hidden mt-2.5">
                          <StatusDot
                            tone={isPublished ? 'green' : 'muted'}
                            label={isPublished ? 'Published' : 'Draft'}
                          />
                        </div>
                      </div>

                      <div className="hidden sm:flex items-center justify-center w-36 shrink-0">
                        <StatusDot
                          tone={isPublished ? 'green' : 'muted'}
                          label={isPublished ? 'Published' : 'Draft'}
                        />
                      </div>

                        {/* Mobile overflow menu for business rows (<= 768px) */}
                        {accountType === 'business' && (
                          <div className="sm:hidden relative flex items-center justify-end">
                            <button
                              type="button"
                              aria-label={`Profile actions for ${p.displayName || p.slug}`}
                              onClick={() => setMobileMenuId(mobileMenuId === p.id ? null : p.id)}
                              className="w-11 h-11 rounded-lg bg-[#f3f3f5] flex items-center justify-center text-[#0B0B0C]"
                            >
                              <MoreVertical className="w-5 h-5" />
                            </button>
                            {mobileMenuId === p.id && (
                              <div className="absolute right-0 top-12 z-20 w-44 rounded-xl bg-white shadow-lg border border-[#e4e4e7] py-1 text-sm">
                                <Link
                                  to={`/builder/${p.id}`}
                                  onClick={() => setMobileMenuId(null)}
                                  className="flex items-center px-3.5 min-h-[44px] text-[#0B0B0C] hover:bg-[#f7f7f8]"
                                >
                                  Edit
                                </Link>
                                {isPublished && (
                                  <a
                                    href={`/${p.slug || p.id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={() => setMobileMenuId(null)}
                                    className="flex items-center px-3.5 min-h-[44px] text-[#0B0B0C] hover:bg-[#f7f7f8]"
                                  >
                                    Live card
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMobileMenuId(null);
                                    setDeleteTarget({ id: p.id, name: p.displayName || p.slug });
                                    setConfirmName('');
                                  }}
                                  className="w-full text-left flex items-center px-3.5 min-h-[44px] text-[#DC2626] hover:bg-[#FEF2F2]"
                                >
                                  Delete
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        <div className={`${accountType === 'business' ? 'hidden sm:flex' : 'flex'} items-center gap-3 shrink-0`}>
                          {!isPublished && (
                            <button
                              type="button"
                              disabled={publishingId === p.id}
                              onClick={() => handlePublishFromList(p)}
                              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#111111] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#2a2a2a] disabled:opacity-50 cursor-pointer"
                            >
                              {publishingId === p.id ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  <span>Publishing...</span>
                                </>
                              ) : (
                                <>
                                  <Globe className="h-3.5 w-3.5" />
                                  <span>Publish</span>
                                </>
                              )}
                            </button>
                          )}

                          {accountType !== 'business' && isPublished && (
                            p.isActive ? (
                              <span className="inline-flex items-center rounded-full bg-[#dcfce7] px-3 py-1 text-xs font-medium text-[#166534]">
                                Active
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={activatingId === p.id}
                                onClick={() => activateMutation.mutate(p.id)}
                                className="inline-flex h-9 items-center justify-center rounded-full border border-[#DCE2EA] bg-white px-3.5 text-xs font-medium text-[#111111] transition-colors hover:bg-[#E5E7EB] disabled:opacity-50 cursor-pointer"
                              >
                                {activatingId === p.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <span>Set Active</span>
                                )}
                              </button>
                            )
                          )}
                          <Link
                            to={`/builder/${p.id}`}
                            aria-label={`Edit ${p.displayName || p.slug}`}
                            className="w-11 h-11 rounded-full bg-[#E5E7EB] hover:bg-[#DCE2EA] flex items-center justify-center text-[#202C3F] transition-colors"
                          >
                            <Edit3 className="w-4 h-4" strokeWidth={1.75} />
                          </Link>

                          <button
                            type="button"
                            aria-label={`Delete ${p.displayName || p.slug}`}
                            onClick={() => {
                              setDeleteTarget({ id: p.id, name: p.displayName || p.slug });
                              setConfirmName('');
                            }}
                            disabled={deletingId === p.id}
                            className="w-11 h-11 rounded-full bg-[#E5E7EB] hover:bg-[#ffdad6] hover:text-[#ba1a1a] flex items-center justify-center text-[#202C3F] transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === p.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                            )}
                          </button>

                          {isPublished && (
                            <a
                              href={`/${p.slug || p.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 min-h-[44px] px-2 text-sm font-medium text-[#202C3F] hover:opacity-70 transition-opacity"
                            >
                              <span>Live card</span>
                              <span className="font-editorial-inline italic text-base">&#8599;</span>
                            </a>
                          )}
                        </div>
                      </div>
                      );
            })}
                    </div>
                  )
                }
      </div>

      {/* Delete Confirmation Modal */}
        <UserModal
          open={Boolean(deleteTarget)}
          onClose={() => {
            setDeleteTarget(null);
            setConfirmName('');
          }}
          title="Delete profile?"
          subtitle="Your NFC card will stop resolving to this profile until you assign a new one."
          maxWidthClass="max-w-[460px]"
        >
          <div className="space-y-5">
            <p className="text-sm text-[#46464a]">
              Type{' '}
              <span className="font-semibold text-[#202C3F]">{deleteTarget?.name}</span> to
              confirm deletion.
            </p>

            <div>
              <input
                type="text"
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                placeholder={deleteTarget?.name || ''}
                aria-label="Confirm profile name"
                className="w-full bg-transparent border-0 border-b border-[#CBD5E1] focus:border-[#202C3F] py-2.5 px-0 text-base text-[#202C3F] placeholder:text-[#CBD5E1] focus:outline-none transition-colors"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setConfirmName('');
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#e7e8e9] text-[#202C3F] text-sm font-medium hover:bg-[#DCE2EA] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  !deleteTarget ||
                  confirmName.trim() !== deleteTarget.name ||
                  deleteMutation.isPending
                }
                onClick={() => {
                  if (deleteTarget) {
                    deleteMutation.mutate(deleteTarget.id, {
                      onSuccess: () => {
                        setDeleteTarget(null);
                        setConfirmName('');
                      },
                    });
                  }
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#ba1a1a] text-[#ffffff] text-sm font-medium hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity cursor-pointer"
              >
                {deleteMutation.isPending ? 'Deleting…' : 'Delete profile'}
              </button>
            </div>
          </div>
        </UserModal>
      </div>
      );
}
