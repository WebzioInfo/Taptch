import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { useSession } from '../../lib/auth/client';
import { useAdminPermissions } from '../../hooks/useAdminPermissions';
import { Modal } from '../../components/ui/modal';
import { useDebouncedValue } from './cards/useAdminCardLookups';
import {
  ACCOUNT_TYPE_OPTIONS,
  PAGE_SIZE_OPTIONS,
  USER_ROLE_OPTIONS,
  USER_STATUS_OPTIONS,
  formatJoinedIst,
  formatProfileStatus,
  formatRoleLabel,
  isProtectedAdminRole,
  isUserBlocked,
  type AdminUserRow,
  type UserDetailsResponse,
  type UsersResponse,
} from './users/userHelpers';

interface UserRowProps {
  user: AdminUserRow;
  currentUserId?: string;
  canSuspend: boolean;
  onView: (userId: string) => void;
  onBlockClick: (user: AdminUserRow, nextStatus: 'active' | 'suspended') => void;
}

const AccountTypePill = React.memo(function AccountTypePill({
  accountType,
}: {
  accountType?: 'personal' | 'business' | null;
}) {
  if (accountType === 'business') {
    return (
      <span className="inline-flex items-center rounded-full bg-[#eff6ff] px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#1d4ed8]">
        BUSINESS
      </span>
    );
  }
  if (accountType === 'personal') {
    return (
      <span className="inline-flex items-center rounded-full bg-[#f3f4f6] px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#374151]">
        PERSONAL
      </span>
    );
  }
  return <span className="text-xs text-[#6f6f76]">—</span>;
});

const StatusPill = React.memo(function StatusPill({ status }: { status: string }) {
  const blocked = isUserBlocked(status);
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${blocked ? 'bg-[#fee2e2] text-[#991b1b]' : 'bg-[#dcfce7] text-[#166534]'
        }`}
    >
      {blocked ? 'Blocked' : 'Active'}
    </span>
  );
});

const UserTableRow = React.memo(function UserTableRow({
  user,
  currentUserId,
  canSuspend,
  onView,
  onBlockClick,
}: UserRowProps) {
  const blocked = isUserBlocked(user.status);
  const isSelf = Boolean(currentUserId && user.id === currentUserId);
  const isProtected = isProtectedAdminRole(user.systemRole);
  const disableBlock = !blocked && (isSelf || isProtected);
  const blockTooltip = isSelf
    ? 'You cannot block your own account.'
    : isProtected
      ? "Admin accounts can't be blocked from this page."
      : undefined;

  return (
    <tr className="border-b border-[#ececef] last:border-b-0 transition-colors hover:bg-[#fafafa]">
      <td className="py-3.5 pr-4">
        <div className="font-medium text-sm text-[#111111]">{user.name}</div>
        <div className="mt-0.5 font-mono text-xs text-[#5f5e61]">{user.email}</div>
      </td>
      <td className="py-3.5 pr-4 whitespace-nowrap">
        <AccountTypePill accountType={user.accountType} />
      </td>
      <td className="py-3.5 pr-4 whitespace-nowrap">
        <span className="inline-flex items-center rounded-md bg-[#f3f4f6] px-2 py-0.5 text-[11px] font-medium text-[#374151]">
          {formatRoleLabel(user.systemRole)}
        </span>
      </td>
      <td className="py-3.5 pr-4 whitespace-nowrap">
        <StatusPill status={user.status} />
      </td>
      <td className="py-3.5 pr-4 whitespace-nowrap text-xs text-[#5f5e61]">
        {formatJoinedIst(user.createdAt)}
      </td>
      <td className="py-3.5 text-right whitespace-nowrap">
        <div className="inline-flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onView(user.id)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e4e4e7] bg-white px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#f3f4f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>View</span>
          </button>
          {canSuspend && (
            <button
              type="button"
              disabled={disableBlock}
              title={blockTooltip}
              onClick={() => onBlockClick(user, blocked ? 'active' : 'suspended')}
              className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] disabled:cursor-not-allowed disabled:opacity-45 ${blocked
                  ? 'bg-[#111111] text-white hover:bg-[#2a2a2d]'
                  : 'bg-[#dc2626] text-white hover:bg-[#b91c1c]'
                }`}
            >
              {blocked ? 'Unblock' : 'Block'}
            </button>
          )}
        </div>
      </td>
    </tr>
  );
});

const UserMobileCard = React.memo(function UserMobileCard({
  user,
  currentUserId,
  canSuspend,
  onView,
  onBlockClick,
}: UserRowProps) {
  const blocked = isUserBlocked(user.status);
  const isSelf = Boolean(currentUserId && user.id === currentUserId);
  const isProtected = isProtectedAdminRole(user.systemRole);
  const disableBlock = !blocked && (isSelf || isProtected);
  const blockTooltip = isSelf
    ? 'You cannot block your own account.'
    : isProtected
      ? "Admin accounts can't be blocked from this page."
      : undefined;

  return (
    <div className="border-b border-[#ececef] py-4 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-[#111111]">{user.name}</div>
          <div className="mt-0.5 truncate font-mono text-xs text-[#5f5e61]">{user.email}</div>
        </div>
        <StatusPill status={user.status} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <AccountTypePill accountType={user.accountType} />
        <span className="inline-flex items-center rounded-md bg-[#f3f4f6] px-2 py-0.5 text-[11px] font-medium text-[#374151]">
          {formatRoleLabel(user.systemRole)}
        </span>
        <span className="text-[#5f5e61]">Joined {formatJoinedIst(user.createdAt)}</span>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onView(user.id)}
          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#e4e4e7] bg-white px-3 text-xs font-medium text-[#111111] hover:bg-[#f3f4f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>View</span>
        </button>
        {canSuspend && (
          <button
            type="button"
            disabled={disableBlock}
            title={blockTooltip}
            onClick={() => onBlockClick(user, blocked ? 'active' : 'suspended')}
            className={`inline-flex h-9 flex-1 items-center justify-center rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] disabled:cursor-not-allowed disabled:opacity-45 ${blocked
                ? 'bg-[#111111] text-white hover:bg-[#2a2a2d]'
                : 'bg-[#dc2626] text-white hover:bg-[#b91c1c]'
              }`}
          >
            {blocked ? 'Unblock' : 'Block'}
          </button>
        )}
      </div>
    </div>
  );
});

export function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { can } = useAdminPermissions();
  const canSuspend = can('users.suspend');
  const currentUserId = session?.user?.id;

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const debouncedQ = useDebouncedValue(searchInput, 300);

  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'ALL');
  const [accountTypeFilter, setAccountTypeFilter] = useState(
    searchParams.get('accountType') || 'ALL',
  );
  const [roleFilter, setRoleFilter] = useState(searchParams.get('role') || 'ALL');
  const [page, setPage] = useState(() => {
    const raw = Number(searchParams.get('page') || 1);
    return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1;
  });
  const [pageSize, setPageSize] = useState(() => {
    const raw = Number(searchParams.get('pageSize') || 20);
    return PAGE_SIZE_OPTIONS.includes(raw as (typeof PAGE_SIZE_OPTIONS)[number]) ? raw : 20;
  });

  const [selectedUserId, setSelectedUserId] = useState<string | null>(
    searchParams.get('userId') || null,
  );
  const [confirmTarget, setConfirmTarget] = useState<{
    user: AdminUserRow;
    nextStatus: 'active' | 'suspended';
  } | null>(null);
  const [protectedModalOpen, setProtectedModalOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Sync query parameters to URL
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedQ.trim()) next.set('q', debouncedQ.trim());
    if (statusFilter !== 'ALL') next.set('status', statusFilter);
    if (accountTypeFilter !== 'ALL') next.set('accountType', accountTypeFilter);
    if (roleFilter !== 'ALL') next.set('role', roleFilter);
    if (page > 1) next.set('page', String(page));
    if (pageSize !== 20) next.set('pageSize', String(pageSize));
    if (selectedUserId) next.set('userId', selectedUserId);
    setSearchParams(next, { replace: true });
  }, [
    debouncedQ,
    statusFilter,
    accountTypeFilter,
    roleFilter,
    page,
    pageSize,
    selectedUserId,
    setSearchParams,
  ]);

  const listQueryKey = useMemo(
    () =>
      pageSize === 20
        ? ['admin-users', debouncedQ, statusFilter, roleFilter, accountTypeFilter, page]
        : ['admin-users', debouncedQ, statusFilter, roleFilter, accountTypeFilter, page, pageSize],
    [debouncedQ, statusFilter, roleFilter, accountTypeFilter, page, pageSize],
  );

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery<UsersResponse>({
    queryKey: listQueryKey,
    staleTime: 60 * 1000,
    placeholderData: (prev) => prev,
    queryFn: () => {
      const params = new URLSearchParams();
      if (debouncedQ.trim()) params.set('q', debouncedQ.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (roleFilter !== 'ALL') params.set('role', roleFilter);
      if (accountTypeFilter !== 'ALL') params.set('accountType', accountTypeFilter);
      params.set('page', String(page));
      params.set('pageSize', String(pageSize));
      return ApiClient.get<UsersResponse>(`/api/v1/admin/users?${params.toString()}`);
    },
  });

  const {
    data: detailData,
    isLoading: detailLoading,
    isError: detailError,
    error: detailErrorObj,
    refetch: refetchDetail,
  } = useQuery<UserDetailsResponse>({
    queryKey: ['admin-user-detail', selectedUserId],
    queryFn: () => ApiClient.get<UserDetailsResponse>(`/api/v1/admin/users/${selectedUserId}`),
    enabled: Boolean(selectedUserId),
    staleTime: 0,
  });

  const statusMutation = useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: 'active' | 'suspended' }) =>
      ApiClient.patch(`/api/v1/admin/users/${userId}/status`, { status }),
    onSuccess: async (_res, vars) => {
      setActionError(null);
      setConfirmTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-user-detail', vars.userId] }),
      ]);
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to update account status.';
      setActionError(msg);
    },
  });

  const handleViewUser = useCallback((userId: string) => {
        setSelectedUserId(userId);
  }, []);

      const handleBlockClick = useCallback(
    (user: AdminUserRow, nextStatus: 'active' | 'suspended') => {
      if (nextStatus === 'suspended' && (isProtectedAdminRole(user.systemRole) || user.id === currentUserId)) {
        setProtectedModalOpen(true);
      return;
      }
      setActionError(null);
      setConfirmTarget({user, nextStatus});
    },
      [currentUserId],
      );

          const clearFilters = useCallback(() => {
            setSearchInput('');
            setStatusFilter('ALL');
            setAccountTypeFilter('ALL');
            setRoleFilter('ALL');
            setPage(1);
  }, []);

                const hasActiveFilters =
                Boolean(debouncedQ.trim()) ||
                statusFilter !== 'ALL' ||
                accountTypeFilter !== 'ALL' ||
                roleFilter !== 'ALL';

                const items = data?.items ?? [];
                const total = data?.total ?? 0;
                const currentPage = data?.page ?? page;
                const currentPageSize = data?.pageSize ?? pageSize;
                const totalPages = Math.max(1, Math.ceil(total / currentPageSize));
                const rangeStart = total === 0 ? 0 : (currentPage - 1) * currentPageSize + 1;
                const rangeEnd = Math.min(total, currentPage * currentPageSize);

                const activeFilterCount =
                (statusFilter !== 'ALL' ? 1 : 0) +
                (accountTypeFilter !== 'ALL' ? 1 : 0) +
                (roleFilter !== 'ALL' ? 1 : 0);

                return (
                <div className="min-h-screen bg-[#f7f7f5] pb-16">
                  <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
                    {/* Editorial Header */}
                    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h1 className="text-2xl font-semibold tracking-tight text-[#111111] sm:text-3xl">
                          Users
                        </h1>
                        <p className="mt-1 text-sm text-[#5f5e61]">
                          Search accounts, inspect profiles, block or unblock users, and manage roles
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => refetch()}
                        disabled={isFetching}
                        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#111111] px-4 text-xs font-medium text-white transition-colors hover:bg-[#2a2a2d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] disabled:opacity-75"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
                        <span>Refresh Users</span>
                      </button>
        </header>

                  {/* Main Surface */}
                  <section className="mt-6 rounded-2xl bg-white p-4 sm:p-6">
                    {/* Filter Row */}
                    <div className="flex flex-col gap-3 border-b border-[#ececef] pb-4 md:flex-row md:items-center">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6f76]" />
                        <input
                          type="search"
                          value={searchInput}
                          onChange={(e) => {
                            setSearchInput(e.target.value);
                            setPage(1);
                          }}
                          aria-label="Search users"
                          placeholder="Search by name, email, or phone…"
                          className="h-10 w-full rounded-lg border border-[#e4e4e7] bg-white pl-9 pr-3 text-sm text-[#111111] placeholder:text-[#8c8c94] focus:border-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/10"
                        />
                      </div>

                      {/* Mobile Filters Trigger (< 768px) */}
                      <button
                        type="button"
                        onClick={() => setMobileFiltersOpen(true)}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#e4e4e7] bg-white px-4 text-xs font-medium text-[#111111] hover:bg-[#f3f4f6] md:hidden"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                      </button>

                      {/* Desktop Filters (>= 768px) */}
                      <div className="hidden items-center gap-2.5 md:flex">
                        <select
                          aria-label="Filter by status"
                          value={statusFilter}
                          onChange={(e) => {
                            setStatusFilter(e.target.value);
                            setPage(1);
                          }}
                          className="h-10 rounded-lg border border-[#e4e4e7] bg-white px-3 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/10"
                        >
                          {USER_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Filter by account type"
                          value={accountTypeFilter}
                          onChange={(e) => {
                            setAccountTypeFilter(e.target.value);
                            setPage(1);
                          }}
                          className="h-10 rounded-lg border border-[#e4e4e7] bg-white px-3 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/10"
                        >
                          {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Filter by role"
                          value={roleFilter}
                          onChange={(e) => {
                            setRoleFilter(e.target.value);
                            setPage(1);
                          }}
                          className="h-10 rounded-lg border border-[#e4e4e7] bg-white px-3 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/10"
                        >
                          {USER_ROLE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Live Status Announcement for Screen Readers */}
                    <div className="sr-only" aria-live="polite">
                      {isLoading ? 'Loading users' : isFetching ? 'Refreshing users' : ''}
                    </div>

                    {/* States: Loading / Error / Empty / No Results / Data */}
                    {isLoading ? (
                      <div className="divide-y divide-[#ececef] py-2" aria-label="Loading users skeleton">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-4 py-4">
                            <div className="space-y-2">
                              <div className="h-4 w-40 animate-pulse rounded bg-[#ececef]" />
                              <div className="h-3 w-56 animate-pulse rounded bg-[#f3f4f6]" />
                            </div>
                            <div className="hidden h-5 w-20 animate-pulse rounded-full bg-[#ececef] md:block" />
                            <div className="hidden h-5 w-16 animate-pulse rounded bg-[#ececef] md:block" />
                            <div className="h-8 w-28 animate-pulse rounded-lg bg-[#ececef]" />
                          </div>
                        ))}
                      </div>
                    ) : isError ? (
                      <div
                        role="alert"
                        className="flex flex-col items-center justify-center px-6 py-16 text-center"
                      >
                        <AlertCircle className="h-8 w-8 text-[#991b1b]" />
                        <h2 className="mt-3 text-base font-semibold text-[#111111]">
                          Unable to load users
                        </h2>
                        <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
                          {error instanceof Error ? error.message : 'An unexpected error occurred.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => refetch()}
                          className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                        >
                          Try again
                        </button>
                      </div>
                    ) : items.length === 0 ? (
                      <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f3f4f6] text-[#5f5e61]">
                          <Users className="h-5 w-5" />
                        </div>
                        <h2 className="mt-3 text-base font-semibold text-[#111111]">
                          {hasActiveFilters ? 'No matching users' : 'No users found'}
                        </h2>
                        <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
                          {hasActiveFilters
                            ? 'No accounts match your current search or filter criteria.'
                            : 'Registered accounts will appear here once created.'}
                        </p>
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={clearFilters}
                            className="mt-5 inline-flex h-9 items-center rounded-lg border border-[#e4e4e7] bg-white px-4 text-xs font-medium text-[#111111] hover:bg-[#f3f4f6]"
                          >
                            Clear filters
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                          {/* Desktop Table (>= 768px) */}
                          <div
                            className={`hidden overflow-x-auto transition-opacity md:block ${isFetching ? 'opacity-60' : 'opacity-100'
                              }`}
                          >
                            <table className="w-full border-collapse text-left">
                              <thead>
                                <tr className="border-b border-[#ececef] text-[11px] font-medium uppercase tracking-wider text-[#6f6f76]">
                                  <th className="py-3 pr-4">User</th>
                                  <th className="py-3 pr-4">Account Type</th>
                                  <th className="py-3 pr-4">Role</th>
                                  <th className="py-3 pr-4">Status</th>
                                  <th className="py-3 pr-4">Joined</th>
                                  <th className="py-3 text-right">Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {items.map((user) => (
                                  <UserTableRow
                                    key={user.id}
                                    user={user}
                                    currentUserId={currentUserId}
                                    canSuspend={canSuspend}
                                    onView={handleViewUser}
                                    onBlockClick={handleBlockClick}
                                  />
                                ))}
                              </tbody>
                            </table>
                          </div>

                          {/* Mobile Stacked List (< 768px) */}
                          <div
                            className={`transition-opacity md:hidden ${isFetching ? 'opacity-60' : 'opacity-100'
                              }`}
                          >
                            {items.map((user) => (
                              <UserMobileCard
                                key={user.id}
                                user={user}
                                currentUserId={currentUserId}
                                canSuspend={canSuspend}
                                onView={handleViewUser}
                                onBlockClick={handleBlockClick}
                              />
                            ))}
                          </div>

                          {/* Pagination Footer */}
                          <div className="mt-4 flex flex-col gap-3 border-t border-[#ececef] pt-4 text-xs text-[#5f5e61] sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              Showing <span className="font-medium text-[#111111]">{rangeStart}–{rangeEnd}</span>{' '}
                              of <span className="font-medium text-[#111111]">{total}</span>
                            </div>

                              <div className="flex flex-wrap items-center gap-3">
                                <label className="inline-flex items-center gap-2">
                                  <span>Rows</span>
                                  <select
                                    aria-label="Page size"
                                    value={pageSize}
                                    onChange={(e) => {
                                      setPageSize(Number(e.target.value));
                                      setPage(1);
                                    }}
                                    className="h-8 rounded-lg border border-[#e4e4e7] bg-white px-2 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
                                  >
                                    {PAGE_SIZE_OPTIONS.map((size) => (
                                      <option key={size} value={size}>
                                        {size}
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={currentPage <= 1}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-xs font-medium text-[#111111] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-45"
                                  >
                                    <ChevronLeft className="h-3.5 w-3.5" />
                                    <span>Previous</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={currentPage >= totalPages}
                                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-xs font-medium text-[#111111] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-45"
                                  >
                                    <span>Next</span>
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                              </div>
                            </>
          )}
                          </section>
                        </div>

                        {/* User Account Details Modal */}
                        <Modal
                          open={Boolean(selectedUserId)}
                          onClose={() => setSelectedUserId(null)}
                          title="User Account Details"
                          size="md"
                          footer={
                            <div className="flex w-full items-center justify-end gap-2.5">
                              <button
                                type="button"
                                onClick={() => setSelectedUserId(null)}
                                className="inline-flex h-9 items-center rounded-lg border border-[#e4e4e7] bg-white px-4 text-xs font-medium text-[#111111] hover:bg-[#f3f4f6]"
                              >
                                Close
                              </button>
                              {canSuspend && detailData?.user && (() => {
                                const u = detailData.user;
                                const blocked = isUserBlocked(u.status);
                                const isSelf = Boolean(currentUserId && u.id === currentUserId);
                                const isProtected = isProtectedAdminRole(u.systemRole);
                                const disableBlock = !blocked && (isSelf || isProtected);
                                return (
                                  <button
                                    type="button"
                                    disabled={disableBlock}
                                    title={
                                      isSelf
                                        ? 'You cannot block your own account.'
                                        : isProtected
                                          ? "Admin accounts can't be blocked from this page."
                                          : undefined
                                    }
                                    onClick={() => handleBlockClick(u, blocked ? 'active' : 'suspended')}
                                    className={`inline-flex h-9 items-center rounded-lg px-4 text-xs font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${blocked
                                        ? 'bg-[#111111] hover:bg-[#2a2a2d]'
                                        : 'bg-[#dc2626] hover:bg-[#b91c1c]'
                                      }`}
                                  >
                                    {blocked ? 'Unblock User' : 'Block User'}
                                  </button>
                                );
                              })()}
                            </div>
                          }
                        >
                          {detailLoading ? (
                            <div className="space-y-4 py-2" aria-live="polite">
                              <div className="h-5 w-48 animate-pulse rounded bg-[#ececef]" />
                              <div className="h-4 w-64 animate-pulse rounded bg-[#f3f4f6]" />
                              <div className="h-24 w-full animate-pulse rounded-xl bg-[#f3f4f6]" />
                            </div>
                          ) : detailError ? (
                            <div role="alert" className="py-6 text-center">
                              <AlertCircle className="mx-auto h-7 w-7 text-[#991b1b]" />
                              <p className="mt-2 text-xs text-[#5f5e61]">
                                {detailErrorObj instanceof Error
                                  ? detailErrorObj.message
                                  : 'Unable to load account details.'}
                              </p>
                              <button
                                type="button"
                                onClick={() => refetchDetail()}
                                className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                              >
                                Try again
                              </button>
                            </div>
                          ) : detailData?.user ? (
                            <div className="space-y-6">
                              <div className="grid grid-cols-1 gap-4 border-b border-[#ececef] pb-5 sm:grid-cols-2">
                                <div>
                                  <div className="text-[11px] font-medium uppercase tracking-wider text-[#6f6f76]">
                                    Name
                                  </div>
                                  <div className="mt-1 text-sm font-medium text-[#111111]">
                                    {detailData.user.name}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] font-medium uppercase tracking-wider text-[#6f6f76]">
                                    Email
                                  </div>
                                  <div className="mt-1 break-all font-mono text-xs text-[#111111]">
                                    {detailData.user.email}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] font-medium uppercase tracking-wider text-[#6f6f76]">
                                    System Role
                                  </div>
                                  <div className="mt-1">
                                    <span className="inline-flex items-center rounded-md bg-[#f3f4f6] px-2 py-0.5 text-[11px] font-medium text-[#374151]">
                                      {formatRoleLabel(detailData.user.systemRole)}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-start gap-6">
                                  <div>
                                      <div className="text-[11px] font-medium uppercase tracking-wider text-[#6f6f76]">
                                        Account Type
                                      </div>
                                      <div className="mt-1">
                                        <AccountTypePill accountType={detailData.user.accountType} />
                                      </div>
                                    </div>
                                    <div>
                                        <div className="text-[11px] font-medium uppercase tracking-wider text-[#6f6f76]">
                                          Status
                                        </div>
                                        <div className="mt-1">
                                          <StatusPill status={detailData.user.status} />
                                        </div>
                                      </div>
                                    </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6f6f76]">
                Profiles ({detailData.profiles.length})
              </h3>
              {detailData.profiles.length === 0 ? (
                <p className="mt-3 text-sm text-[#5f5e61]">No digital profiles created.</p>
              ) : (
                <ul className="mt-2 divide-y divide-[#ececef] border-t border-b border-[#ececef]">
                  {detailData.profiles.map((profile) => {
                    const badge = formatProfileStatus(profile.status);
                    return (
                      <li
                        key={profile.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-[#111111]">
                            {profile.displayName || 'Untitled Profile'}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-xs text-[#5f5e61]">
                            /{profile.slug}
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                                      )}
                                    </div>
                                  </div>
        ) : null}
                                </Modal>

                                {/* Block / Unblock Confirmation Modal */}
                                <Modal
                                  open={Boolean(confirmTarget)}
                                  onClose={() => {
                                    if (!statusMutation.isPending) {
                                      setConfirmTarget(null);
                                      setActionError(null);
                                    }
                                  }}
                                  title={
                                    confirmTarget?.nextStatus === 'suspended'
                                      ? 'Block User Account?'
                                      : 'Unblock User Account?'
                                  }
                                  size="sm"
                                  footer={
                                    <div className="flex w-full items-center justify-end gap-2.5">
                                      <button
                                        type="button"
                                        disabled={statusMutation.isPending}
                                        onClick={() => {
                                          setConfirmTarget(null);
                                          setActionError(null);
                                        }}
                                        className="inline-flex h-9 items-center rounded-lg border border-[#e4e4e7] bg-white px-4 text-xs font-medium text-[#111111] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-45"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        disabled={statusMutation.isPending || !confirmTarget}
                                        onClick={() => {
                                          if (!confirmTarget || statusMutation.isPending) return;
                                          statusMutation.mutate({
                                            userId: confirmTarget.user.id,
                                            status: confirmTarget.nextStatus,
                                          });
                                        }}
                                        className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${confirmTarget?.nextStatus === 'suspended'
                                            ? 'bg-[#dc2626] hover:bg-[#b91c1c]'
                                            : 'bg-[#111111] hover:bg-[#2a2a2d]'
                                          }`}
                                      >
                                        {statusMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                        <span>Confirm</span>
                                      </button>
                                    </div>
                                  }
                                >
                                  {confirmTarget && (
                                    <div className="space-y-3 text-sm text-[#3f3f46]">
                                      <p>
                                        Account:{' '}
                                        <span className="font-mono font-semibold text-[#111111]">
                                          {confirmTarget.user.email}
                                        </span>
                                      </p>
                                      <p className="text-xs leading-relaxed text-[#5f5e61]">
                                        {confirmTarget.nextStatus === 'suspended'
                                          ? 'This user will be signed out immediately and cannot log in until unblocked.'
                                          : 'This user will be able to log in again. Previously invalidated sessions remain signed out.'}
                                      </p>
                                      {actionError && (
                                        <div
                                          role="alert"
                                          aria-live="polite"
                                          className="flex items-start gap-2 rounded-lg bg-[#fef2f2] px-3 py-2.5 text-xs text-[#991b1b]"
                                        >
                                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                          <span>{actionError}</span>
                                        </div>
            )}
                      </div>
        )}
                  </Modal>

                            {/* Protected Admin Account Modal */}
                            <Modal
                              open={protectedModalOpen}
                              onClose={() => setProtectedModalOpen(false)}
                              title="Protected Account"
                              size="sm"
                              footer={
                                <div className="flex w-full items-center justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setProtectedModalOpen(false)}
                                    className="inline-flex h-9 items-center rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                                  >
                                    Close
                                  </button>
                                </div>
                              }
                            >
                              <p className="text-sm text-[#3f3f46]">
                                Admin accounts can&apos;t be blocked from this page.
                              </p>
                      </Modal>

                            {/* Mobile Filters Modal (< 768px) */}
                            <Modal
                              open={mobileFiltersOpen}
                              onClose={() => setMobileFiltersOpen(false)}
                              title="Filter Users"
                              size="sm"
                              footer={
                                <div className="flex w-full items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      clearFilters();
                                      setMobileFiltersOpen(false);
                                    }}
                                    className="inline-flex h-9 items-center rounded-lg border border-[#e4e4e7] bg-white px-4 text-xs font-medium text-[#111111] hover:bg-[#f3f4f6]"
                                  >
                                    Clear filters
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setMobileFiltersOpen(false)}
                                    className="inline-flex h-9 items-center rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                                  >
                                    Done
                                  </button>
                                </div>
                              }
                            >
                              <div className="space-y-4">
                                <label className="block space-y-1.5">
                                  <span className="text-xs font-medium text-[#111111]">Status</span>
                                  <select
                                    aria-label="Mobile filter by status"
                                    value={statusFilter}
                                    onChange={(e) => {
                                      setStatusFilter(e.target.value);
                                      setPage(1);
                                    }}
                                    className="h-10 w-full rounded-lg border border-[#e4e4e7] bg-white px-3 text-sm text-[#111111]"
                                  >
                                    {USER_STATUS_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                <label className="block space-y-1.5">
                                  <span className="text-xs font-medium text-[#111111]">Account Type</span>
                                  <select
                                    aria-label="Mobile filter by account type"
                                    value={accountTypeFilter}
                                    onChange={(e) => {
                                      setAccountTypeFilter(e.target.value);
                                      setPage(1);
                                    }}
                                    className="h-10 w-full rounded-lg border border-[#e4e4e7] bg-white px-3 text-sm text-[#111111]"
                                  >
                                    {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                <label className="block space-y-1.5">
                                  <span className="text-xs font-medium text-[#111111]">Role</span>
                                  <select
                                    aria-label="Mobile filter by role"
                                    value={roleFilter}
                                    onChange={(e) => {
                                      setRoleFilter(e.target.value);
                                      setPage(1);
                                    }}
                                    className="h-10 w-full rounded-lg border border-[#e4e4e7] bg-white px-3 text-sm text-[#111111]"
                                  >
                                    {USER_ROLE_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>
                        </Modal>
                      </div>
                );
}
