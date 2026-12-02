import React from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ShoppingBag,
  Wifi,
  IndianRupee,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { useApiQuery } from '../../hooks/useApiQuery';
import { Button } from '../../components/ui/button';
import { StatusBadge } from '../../components/ui/status-badge';

interface OverviewResponse {
  users: number;
  activeUsers: number;
  orders: number;
  pendingOrders: number;
  cards: number;
  activeCards: number;
  revenue: number;
  openTickets: number;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    orderStatus: string;
    paymentStatus: string;
    totalAmount: number;
    createdAt: string;
    userName: string | null;
    userEmail: string | null;
  }>;
  recentUsers: Array<{
    id: string;
    name: string;
    email: string;
    systemRole: string;
    status: string;
    createdAt: string;
  }>;
  timestamp: string;
}

  function getInitials(name?: string | null, email?: string | null): string {
    const src = (name || email || '?').trim();
    const parts = src.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return src.slice(0, 2).toUpperCase();
  }

  function OverviewSkeleton() {
    return (
        <div className="space-y-10">
          {/* KPI Strip Skeleton */}
          <section className="w-full bg-[#ffffff] rounded-2xl p-6 sm:p-8 border border-[#e7e8e9]">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className={`flex flex-col justify-between ${i < 3 ? 'lg:pr-8' : ''} ${i > 0 ? 'lg:pl-8 relative' : ''}`}
                >
                  {i > 0 && (
                    <div className="hidden lg:block absolute left-0 top-1 bottom-1 w-px bg-[#e7e8e9]" />
                  )}
                  <div className="h-3 w-24 rounded-full bg-[#e7e8e9] animate-pulse" />
                  <div className="h-12 w-28 rounded-lg bg-[#e7e8e9] animate-pulse mt-5" />
                  <div className="h-3.5 w-36 rounded-full bg-[#f3f4f5] animate-pulse mt-4" />
                </div>
              ))}
            </div>
          </section>

              {/* Recent Orders & Recent Users Skeletons */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
                <div className="lg:col-span-7 bg-[#ffffff] rounded-2xl p-6 sm:p-8 border border-[#e7e8e9] flex flex-col">
                  <div className="flex items-center justify-between mb-8">
                    <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.02em] text-[#191c1d]">
                      Recent Orders
                    </h2>
                    <div className="h-4 w-16 rounded-full bg-[#f3f4f5] animate-pulse" />
                  </div>
                    <div className="flex flex-col gap-6">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="flex items-center justify-between gap-4 py-1.5">
                          <div className="h-4 w-24 rounded-full bg-[#e7e8e9] animate-pulse shrink-0" />
                          <div className="h-4 w-40 rounded-full bg-[#f3f4f5] animate-pulse flex-1 max-w-[180px]" />
                          <div className="h-4 w-14 rounded-full bg-[#e7e8e9] animate-pulse shrink-0" />
                          <div className="h-7 w-24 rounded-full bg-[#e7e8e9] animate-pulse shrink-0" />
                        </div>
                      ))}
                    </div>
                            </div>

                            <div className="lg:col-span-5 bg-[#ffffff] rounded-2xl p-6 sm:p-8 border border-[#e7e8e9] flex flex-col">
                              <div className="flex items-center justify-between mb-8">
                                <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.02em] text-[#191c1d]">
                                  Recent Users
                                </h2>
                                <div className="h-4 w-16 rounded-full bg-[#f3f4f5] animate-pulse" />
                              </div>
                              <div className="flex flex-col gap-6">
                                {Array.from({ length: 4 }).map((_, i) => (
                                  <div key={i} className="flex items-center justify-between gap-4 py-1">
                                    <div className="flex items-center gap-3.5 min-w-0">
                                      <div className="w-10 h-10 rounded-full bg-[#e7e8e9] animate-pulse shrink-0" />
                                      <div className="flex flex-col gap-2 min-w-0">
                                        <div className="h-4 w-28 rounded-full bg-[#e7e8e9] animate-pulse" />
                                        <div className="h-3 w-40 rounded-full bg-[#f3f4f5] animate-pulse" />
                                      </div>
                                    </div>
                                      <div className="h-7 w-20 rounded-full bg-[#e7e8e9] animate-pulse shrink-0" />
                                    </div>
            ))}
                                  </div>
        </div>
                            </section>
                          </div>
                          );
}

                          export function AdminDashboardPage() {
  const {data, isLoading, isFetching, isError, error, refetch} = useApiQuery<OverviewResponse>(
                            ['admin-overview'],
    () => ApiClient.get<OverviewResponse>('/api/v1/admin/overview'),
                              );

                              return (
                              <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 flex flex-col">
                                {/* Editorial Page Header */}
                                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 py-6 sm:py-8">
                                  <div className="flex flex-col gap-1.5 min-w-0">
                                    <h1 className="text-[32px] leading-[40px] tracking-[-0.02em] font-medium text-[#191c1d]">
                                      Overview
                                    </h1>
                                    <p className="text-sm sm:text-base text-[#5f5e61]">
                                      Platform metrics across users, orders, NFC cards, and revenue
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => refetch()}
                                    disabled={isLoading || isFetching}
                                    aria-busy={isLoading || isFetching}
                                    className="inline-flex items-center gap-2.5 bg-[#000000] text-[#ffffff] rounded-full px-6 py-3 text-sm font-medium hover:bg-[#1c1b1c] active:scale-[0.98] transition-all self-start sm:self-auto shrink-0 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                                  >
                                    <RefreshCw
                                      className={`w-4 h-4 transition-transform duration-500 ${isLoading || isFetching ? 'animate-spin' : ''
                                        }`}
                                    />
                                    <span>Refresh</span>
                                  </button>
                                </div>

                                <div className="hidden sm:block h-px w-full bg-[#e7e8e9]" />

                                {isLoading ? (
                                  <div className="pt-6 sm:pt-10">
                                    <OverviewSkeleton />
                                  </div>
                                ) : isError || !data ? (
                                  <div className="mt-6 rounded-2xl bg-[#ffffff] border border-[#fecaca] p-5 flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-2.5 text-sm text-[#991b1b]">
                                      <AlertCircle className="w-4 h-4 shrink-0" />
                                      <span>{(error as Error)?.message || 'Failed to load overview metrics.'}</span>
                                    </div>
                                    <Button variant="secondary" size="sm" onClick={() => refetch()}>
                                      Retry
                                    </Button>
                                  </div>
                                ) : (
        <>
                                    {/* 4 Core KPI Strip — Mobile 2x2 alternating surfaces, Desktop 4-col with hairline dividers */}
                                    <section aria-label="Key Platform Metrics" className="py-4 sm:py-10">
                                      <div className="sm:hidden bg-[#ffffff] rounded-2xl overflow-hidden border border-[#e7e8e9] grid grid-cols-2">
                                        <div className="p-5 flex flex-col justify-between gap-4 bg-[#ffffff]">
                                          <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5f5e61]">
                                              Total Users
                                            </span>
                                            <Users className="w-4 h-4 text-[#5f5e61]" />
                                          </div>
                                          <div className="flex flex-col gap-1">
                                            <span className="text-3xl font-medium text-[#191c1d] tabular-nums">{data.users}</span>
                                            <span className="text-xs text-[#5f5e61]">{data.activeUsers} active accounts</span>
                                          </div>
                                        </div>

                                          <div className="p-5 flex flex-col justify-between gap-4 bg-[#f3f4f5]">
                                            <div className="flex items-center justify-between">
                                              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5f5e61]">
                                                All Orders
                                              </span>
                                              <ShoppingBag className="w-4 h-4 text-[#5f5e61]" />
                                            </div>
                                              <div className="flex flex-col gap-1">
                                                <span className="text-3xl font-medium text-[#191c1d] tabular-nums">{data.orders}</span>
                                                <span className="text-xs text-[#5f5e61]">{data.pendingOrders} in progress</span>
                                              </div>
                                            </div>

                                              <div className="p-5 flex flex-col justify-between gap-4 bg-[#f3f4f5]">
                                                <div className="flex items-center justify-between">
                                                  <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5f5e61]">
                                                    NFC Cards
                                                  </span>
                                                  <Wifi className="w-4 h-4 rotate-90 text-[#5f5e61]" />
                                                </div>
                                                  <div className="flex flex-col gap-1">
                                                    <span className="text-3xl font-medium text-[#191c1d] tabular-nums">{data.cards}</span>
                                                    <span className="text-xs text-[#5f5e61]">{data.activeCards} active cards</span>
                                                  </div>
                                                </div>

                                                  <div className="p-5 flex flex-col justify-between gap-4 bg-[#ffffff]">
                                                    <div className="flex items-center justify-between">
                                                      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5f5e61]">
                                                        Revenue
                                                      </span>
                                                      <IndianRupee className="w-4 h-4 text-[#5f5e61]" />
                                                    </div>
                                                      <div className="flex flex-col gap-1">
                                                        <span className="text-3xl font-medium text-[#191c1d] tabular-nums">
                                                          ₹{Number(data.revenue).toLocaleString('en-IN')}
                                                        </span>
                                                        <span className="text-xs text-[#5f5e61]">{data.openTickets} open support tickets</span>
                                                      </div>
                                                    </div>
                                                  </div>

                                                        <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-0">
                                                          <div className="flex flex-col justify-between lg:pr-8">
                                                            <div className="flex items-center justify-between gap-4 mb-6">
                                                              <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#5f5e61]">
                                                                Total Users
                                                              </span>
                                                              <Users className="w-5 h-5 text-[#5f5e61]" />
                                                            </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[48px] lg:text-[56px] leading-[1.1] tracking-[-0.03em] font-normal text-[#191c1d] tabular-nums">
                    {data.users}
                  </span>
                  <span className="text-sm text-[#5f5e61]">{data.activeUsers} active accounts</span>
                </div>
              </div>

              <div className="flex flex-col justify-between lg:px-8 relative">
                <div className="hidden lg:block absolute left-0 top-1 bottom-1 w-px bg-[#e7e8e9]" />
                <div className="flex items-center justify-between gap-4 mb-6">
                  <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#5f5e61]">
                    All Orders
                  </span>
                  <ShoppingBag className="w-5 h-5 text-[#5f5e61]" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[48px] lg:text-[56px] leading-[1.1] tracking-[-0.03em] font-normal text-[#191c1d] tabular-nums">
                    {data.orders}
                  </span>
                  <span className="text-sm text-[#5f5e61]">{data.pendingOrders} in progress</span>
                </div>
              </div>

              <div className="flex flex-col justify-between lg:px-8 relative">
                <div className="hidden lg:block absolute left-0 top-1 bottom-1 w-px bg-[#e7e8e9]" />
                <div className="flex items-center justify-between gap-4 mb-6">
                  <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#5f5e61]">
                    NFC Cards
                  </span>
                  <Wifi className="w-5 h-5 rotate-90 text-[#5f5e61]" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[48px] lg:text-[56px] leading-[1.1] tracking-[-0.03em] font-normal text-[#191c1d] tabular-nums">
                    {data.cards}
                  </span>
                  <span className="text-sm text-[#5f5e61]">{data.activeCards} active cards</span>
                </div>
              </div>

              <div className="flex flex-col justify-between lg:pl-8 relative">
                <div className="hidden lg:block absolute left-0 top-1 bottom-1 w-px bg-[#e7e8e9]" />
                <div className="flex items-center justify-between gap-4 mb-6">
                  <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#5f5e61]">
                    Revenue
                  </span>
                  <IndianRupee className="w-5 h-5 text-[#5f5e61]" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[48px] lg:text-[56px] leading-[1.1] tracking-[-0.03em] font-normal text-[#191c1d] tabular-nums">
                    ₹{Number(data.revenue).toLocaleString('en-IN')}
                  </span>
                  <span className="text-sm text-[#5f5e61]">{data.openTickets} open support tickets</span>
                </div>
              </div>
            </div>
          </section>

          <div className="hidden sm:block h-px w-full bg-[#e7e8e9]" />

          {/* Recent Orders (7 cols) & Recent Users (5 cols) */ }
                                                                  < section className = "grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 py-6 sm:py-12" >
                                                                  <div className="lg:col-span-7 flex flex-col">
                                                                    <div className="flex items-baseline justify-between gap-4 mb-5">
                                                                      <h2 className="text-2xl sm:text-[32px] leading-[1.2] tracking-[-0.02em] font-medium text-[#191c1d]">
                                                                        Recent Orders
                                                                      </h2>
                                                                      <Link
                                                                        to="/admin/orders"
                                                                        className="text-sm text-[#5f5e61] hover:text-[#191c1d] transition-colors inline-flex items-center gap-1.5 group"
                                                                      >
                                                                        <span>View all</span>
                                                                        <span className="text-lg leading-none group-hover:translate-x-0.5 transition-transform">
                                                                          →
                                                                        </span>
                                                                      </Link>
                                                                    </div>

                                                                    {data.recentOrders.length === 0 ? (
                                                                      <div className="flex-1 bg-[#ffffff] rounded-2xl border border-[#e7e8e9] flex flex-col items-center justify-center py-16 px-6 text-center gap-4 min-h-[280px]">
                                                                        <div className="w-12 h-12 rounded-full bg-[#f3f4f5] flex items-center justify-center text-[#5f5e61]">
                                                                          <ShoppingBag className="w-5 h-5" />
                                                                        </div>
                                                                        <p className="text-sm text-[#5f5e61]">No orders placed yet.</p>
                                                                      </div>
                                                                    ) : (
                                                                      <div className="flex flex-col">
                                                                        {data.recentOrders.map((ord, idx) => (
                                                                          <React.Fragment key={ord.id}>
                                                                            {idx > 0 && <div className="h-px w-full bg-[#e7e8e9]" />}
                                                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 px-3 -mx-3 rounded-lg hover:bg-[#f3f4f5] transition-colors">
                                                                              <div className="flex flex-col gap-0.5 min-w-0">
                                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                                  <span className="font-mono text-sm sm:text-base text-[#191c1d] font-medium">
                                                                                    #{ord.orderNumber}
                                                                                  </span>
                                                                                  <span className="text-[#5f5e61]">·</span>
                                                                                  <span className="text-sm sm:text-base text-[#191c1d] truncate">
                                                                                    {ord.userName || ord.userEmail || 'Customer'}
                                                                                  </span>
                                                                                </div>
                                                                                  <div className="flex items-center gap-2 text-sm text-[#5f5e61]">
                                                                                    <span className="font-mono text-[#191c1d]">
                                                                                      ₹{Number(ord.totalAmount).toLocaleString('en-IN')}
                                                                                    </span>
                                                                                    <span>·</span>
                                                                                    <span>{new Date(ord.createdAt).toLocaleDateString('en-IN')}</span>
                                                                                  </div>
                                                                                </div>
                                                                                <StatusBadge status={ord.orderStatus} />
                                                                              </div>
                                                                          </React.Fragment>
                                                                        ))}
                                                                      </div>
                                                                )}
                                                            </div>

                                                                <div className="lg:col-span-5 flex flex-col">
                                                                  <div className="flex items-baseline justify-between gap-4 mb-5">
                                                                    <h2 className="text-2xl sm:text-[32px] leading-[1.2] tracking-[-0.02em] font-medium text-[#191c1d]">
                                                                      Recent Users
                                                                    </h2>
                                                                    <Link
                                                                      to="/admin/users"
                                                                      className="text-sm text-[#5f5e61] hover:text-[#191c1d] transition-colors inline-flex items-center gap-1.5 group"
                                                                    >
                                                                      <span>View all</span>
                                                                      <span className="text-lg leading-none group-hover:translate-x-0.5 transition-transform">
                                                                        →
                                                                      </span>
                                                                    </Link>
                                                                  </div>

                                                                  {data.recentUsers.length === 0 ? (
                <div className="flex-1 bg-[#ffffff] rounded-2xl border border-[#e7e8e9] flex flex-col items-center justify-center py-16 px-6 text-center gap-4 min-h-[280px]">
                  <div className="w-12 h-12 rounded-full bg-[#f3f4f5] flex items-center justify-center text-[#5f5e61]">
                    <Users className="w-5 h-5" />
                  </div>
                  <p className="text-sm text-[#5f5e61]">No registered users found.</p>
                </div>
              ) : (
                <div className="flex flex-col">
                  {data.recentUsers.map((u, idx) => (
                    <React.Fragment key={u.id}>
                      {idx > 0 && <div className="h-px w-full bg-[#e7e8e9]" />}
                      <div className="flex items-center justify-between gap-4 py-4 px-3 -mx-3 rounded-lg hover:bg-[#f3f4f5] transition-colors">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#e7e8e9] text-[#191c1d] flex items-center justify-center text-xs font-medium tracking-[0.08em] shrink-0">
                            {getInitials(u.name, u.email)}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm sm:text-base text-[#191c1d] font-medium truncate">
                              {u.name}
                            </span>
                            <div className="flex items-center gap-2 text-xs sm:text-sm text-[#5f5e61] truncate">
                              <span className="font-mono truncate">{u.email}</span>
                              <span>·</span>
                              <span className="shrink-0">{u.systemRole}</span>
                            </div>
                          </div>
                        </div>
                        <StatusBadge status={u.status} />
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
                                                                </section>
                                                              </>
      )}
                                                          </div>
                                                          );
}
