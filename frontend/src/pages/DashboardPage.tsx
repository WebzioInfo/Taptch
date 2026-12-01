import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiClient } from '../services/api';
import { useSession } from '../lib/auth/client';
import {
  Plus,
  Edit3,
  Trash2,
  Loader2,
  CreditCard,
  RefreshCw,
} from 'lucide-react';
import {
  SkeletonLines,
  StatusDot,
  UserModal,
} from '../components/user/UserPrimitives';

export function DashboardPage() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const accountType = session?.user?.accountType === 'business' ? 'business' : 'personal';

  const { data: rawProfiles, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['profiles', 'my'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/profiles'),
  });
  const profiles = Array.isArray(rawProfiles) ? rawProfiles : [];

  const { data: entitlements } = useQuery<{ maxProfiles?: number; tier?: string }>({
    queryKey: ['entitlements', 'me', session?.user?.id],
    queryFn: () => ApiClient.get('/api/v1/entitlements/me'),
    enabled: Boolean(session?.user?.id),
    retry: false,
  });

  const maxProfiles = entitlements?.maxProfiles ?? null;
  const planLimitReached =
    typeof maxProfiles === 'number' && maxProfiles > 0 && profiles.length >= maxProfiles;

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [confirmName, setConfirmName] = useState('');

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

  return (
      <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10">
        {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-[#e1e3e4]">
            <div>
                  <div className="flex flex-wrap items-baseline gap-3">
                    <h1 className="text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-[#000000] leading-tight">
                      {accountType === 'business' ? 'Business Profiles' : 'Profiles'}
                    </h1>
                      <span className="text-xs text-[#5f5e61]">
                        {accountType === 'business' ? 'Business Account' : 'Personal Account'}
                      </span>
                  </div>
                    <p className="text-sm text-[#5f5e61] mt-1">
                      {accountType === 'business'
                        ? 'Manage your company, branch, and executive contactless business profiles'
                        : 'Manage your personal contactless digital identity card'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {planLimitReached ? (
                      <Link
                        to="/pricing"
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#e7e8e9] text-[#000000] text-sm font-medium hover:bg-[#e1e3e4] transition-colors"
                      >
                        <span>Upgrade plan ({profiles.length}/{maxProfiles})</span>
                      </Link>
                    ) : (
                      <Link
                        to="/builder/new"
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium hover:bg-[#1c1b1c] active:scale-[0.98] transition-all"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{accountType === 'business' ? 'Create New Business Profile' : 'Create New Profile'}</span>
                      </Link>
                    )}
                  </div>
              </div>

                {/* Profiles List */}
                <div className="mt-2">
                  {isLoading ? (
          <SkeletonLines rows={3} />
                  ) : isError ? (
                        <div aria-live="polite" className="py-12 text-center">
                          <p className="text-base font-medium text-[#000000] mb-1">
                            Could not load your digital profiles
                          </p>
                            <p className="text-sm text-[#5f5e61] max-w-md mx-auto mb-5">
                            {error instanceof Error
                              ? error.message
                              : 'An unexpected error occurred while fetching profiles.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => refetch()}
                            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#e7e8e9] text-[#000000] text-sm font-medium hover:bg-[#e1e3e4] transition-colors cursor-pointer"
                          >
                          <RefreshCw className="w-4 h-4" />
                          <span>Try again</span>
                        </button>
                    </div>
                  ) : profiles.length === 0 ? (
                        <div className="py-20 text-center max-w-md mx-auto">
                          <div className="w-12 h-12 rounded-full bg-[#edeeef] flex items-center justify-center text-[#000000] mx-auto mb-4">
                            <CreditCard className="w-5 h-5" strokeWidth={1.5} />
                          </div>
                            <h2 className="text-xl font-medium text-[#000000] mb-1.5">No profiles yet</h2>
                            <p className="text-sm text-[#5f5e61] mb-7 leading-relaxed">
                              Create your first digital profile to start sharing your contacts, portfolio, and
                              links with a single contactless tap.
                            </p>
                              <Link
                                to="/builder/new"
                                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-7 py-3 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium hover:bg-[#1c1b1c] transition-colors"
                              >
                                <Plus className="w-4 h-4" />
                                <span>Build my first card</span>
                              </Link>
                            </div>
                            ) : (
                              <div className="divide-y divide-[#e1e3e4]">
                                {profiles.map((p) => {
                                  const isPublished = p.status === 'PUBLISHED';
                                  return (
                                    <div
                                      key={p.id}
                                      className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                    >
                                          <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-baseline gap-2.5">
                                              <h2 className="text-base sm:text-lg font-medium text-[#000000] truncate">
                                                {p.displayName || 'Untitled Profile'}
                                              </h2>
                                              <span className="text-xs font-mono text-[#5f5e61]">/{p.slug}</span>
                                            </div>
                                              <p
                                                className={`text-sm mt-0.5 truncate ${p.headline ? 'text-[#5f5e61]' : 'text-[#858384] italic'
                                                  }`}
                                              >
                                                {p.headline || 'Add a headline'}
                                              </p>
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

                                            <div className="flex items-center gap-3 shrink-0">
                                              <Link
                                                to={`/builder/${p.id}`}
                                                aria-label={`Edit ${p.displayName || p.slug}`}
                                                className="w-11 h-11 rounded-full bg-[#edeeef] hover:bg-[#e1e3e4] flex items-center justify-center text-[#000000] transition-colors"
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
                                                className="w-11 h-11 rounded-full bg-[#edeeef] hover:bg-[#ffdad6] hover:text-[#ba1a1a] flex items-center justify-center text-[#000000] transition-colors disabled:opacity-50 cursor-pointer"
                                              >
                                                {deletingId === p.id ? (
                                                  <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : (
                                                  <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                                                )}
                                              </button>

                                              <a
                                                href={`/${p.slug || p.id}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 min-h-[44px] px-2 text-sm font-medium text-[#000000] hover:opacity-70 transition-opacity"
                                              >
                                                <span>Live card</span>
                                                <span className="font-editorial-inline italic text-base">&#8599;</span>
                                              </a>
                                            </div>
                                          </div>
                                          );
            })}
                                          </div>
        )}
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
                                            <span className="font-semibold text-[#000000]">{deleteTarget?.name}</span> to
                                            confirm deletion.
                                          </p>

                                          <div>
                                            <input
                                              type="text"
                                              value={confirmName}
                                              onChange={(e) => setConfirmName(e.target.value)}
                                              placeholder={deleteTarget?.name || ''}
                                              aria-label="Confirm profile name"
                                              className="w-full bg-transparent border-0 border-b border-[#c7c6ca] focus:border-[#000000] py-2.5 px-0 text-base text-[#000000] placeholder:text-[#c7c6ca] focus:outline-none transition-colors"
                                            />
                                          </div>

                              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteTarget(null);
                                    setConfirmName('');
                                  }}
                                  className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#e7e8e9] text-[#000000] text-sm font-medium hover:bg-[#e1e3e4] transition-colors cursor-pointer"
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
