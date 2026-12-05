import React, { useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiClient } from '../services/api';
import { BrandLogo } from '../components/brand';
import { brandConfig } from '../config/brand';
import { useSession, performCompleteLogout } from '../lib/auth/client';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { UserModal } from '../components/user/UserPrimitives';
import { PersonalNfcUrlBanner } from '../components/user/PersonalNfcUrlBanner';
import {
  LayoutDashboard,
  CreditCard,
  Package,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Headphones,
  ShoppingBag,
  Users,
  Building2,
  ClipboardList,
  Layers,
  LayoutTemplate,
  BarChart3,
  IdCard,
  Bell,
  Ticket,
  Truck,
  Receipt,
  Search,
  HelpCircle,
  MoreHorizontal,
} from 'lucide-react';
import { PwaInstallPrompt } from '../components/pwa/PwaInstallPrompt';

export interface SidebarItem {
  to: string;
  label: string;
  mobileLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles?: string[];
}

export const USER_NAV_ITEMS: SidebarItem[] = [
  { to: '/dashboard', label: 'Profiles', mobileLabel: 'Profiles', icon: LayoutDashboard },
  { to: '/dashboard/nfc-shop', label: 'Purchase NFC Cards', mobileLabel: 'Shop', icon: ShoppingBag },
  { to: '/dashboard/my-nfc-cards', label: 'My NFC Cards', mobileLabel: 'Cards', icon: CreditCard },
  { to: '/orders', label: 'Orders', mobileLabel: 'Orders', icon: Package },
  { to: '/support', label: 'Support', mobileLabel: 'Support', icon: Headphones },
];

export const ADMIN_SIDEBAR_ROLES = ['super_admin', 'admin', 'support_admin'];

export const ADMIN_NAV_ITEMS: SidebarItem[] = [
  {
    to: '/admin',
    label: 'Overview',
    icon: BarChart3,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/profiles',
    label: 'Profiles',
    icon: IdCard,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/cards',
    label: 'NFC Cards',
    icon: CreditCard,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/orders',
    label: 'Orders',
    icon: ClipboardList,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/products',
    label: 'Products',
    icon: ShoppingBag,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/coupons',
    label: 'Coupons',
    icon: Ticket,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/shipping',
    label: 'Shipping & Delivery',
    icon: Truck,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/tax',
    label: 'Tax & GST Settings',
    icon: Receipt,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/users',
    label: 'Users',
    icon: Users,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/plans',
    label: 'Plans and Subscriptions',
    icon: Layers,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/templates',
    label: 'Templates',
    icon: LayoutTemplate,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/tickets',
    label: 'Support Tickets',
    icon: Headphones,
    allowedRoles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    to: '/admin/roles',
    label: 'Roles and Permissions',
    icon: ShieldCheck,
    allowedRoles: ['super_admin', 'admin'],
  },
];

export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [avatarSheetOpen, setAvatarSheetOpen] = useState(false);
  const [adminQuickSearch, setAdminQuickSearch] = useState('');

  const userRole = session?.user?.systemRole || 'user';
  const isAdminRole = ADMIN_SIDEBAR_ROLES.includes(userRole);

  const { data: notifications = [], refetch: refetchNotifications } = useQuery<
    Array<{
      id: string;
      title: string;
      message: string;
      isRead: boolean;
      createdAt: string;
    }>
  >({
    queryKey: ['user-notifications'],
    queryFn: () => ApiClient.get('/api/v1/notifications'),
    enabled: Boolean(session?.user?.id) && !isAdminRole,
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markNotificationRead = async (id: string) => {
    try {
      await ApiClient.patch(`/api/v1/notifications/${encodeURIComponent(id)}/read`, {});
      refetchNotifications();
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    performCompleteLogout(queryClient, navigate, '/');
  };

  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const isBusinessAccount = session?.user?.accountType?.toLowerCase() === 'business';

  const visibleNavItems = isAdminRole
    ? ADMIN_NAV_ITEMS.filter((item) => !item.allowedRoles || item.allowedRoles.includes(userRole))
    : isBusinessAccount
    ? [
      USER_NAV_ITEMS[0],
      { to: '/dashboard/company', label: 'Company', mobileLabel: 'Company', icon: Building2 },
      { to: '/dashboard/teams', label: 'Teams', mobileLabel: 'Teams', icon: Users },
      ...USER_NAV_ITEMS.slice(1),
    ]
    : USER_NAV_ITEMS;

  const primaryMobileNavItems = isBusinessAccount ? visibleNavItems.slice(0, 4) : visibleNavItems;
  const secondaryMobileNavItems = isBusinessAccount ? visibleNavItems.slice(4) : [];

  const isNavItemActive = (to: string) => {
    if (to === '/dashboard') {
      return location.pathname === '/dashboard' || location.pathname === '/settings';
    }
    if (to === '/admin') {
      return location.pathname === '/admin' || location.pathname === '/admin/dashboard';
    }
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const isMoreActive = secondaryMobileNavItems.some((item) => isNavItemActive(item.to));

  const userInitials = (session?.user?.name || 'U')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const renderNavLink = (item: SidebarItem, onClick?: () => void) => {
    const Icon = item.icon;
    const isActive = isNavItemActive(item.to);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={onClick}
        aria-current={isActive ? 'page' : undefined}
        className={`relative flex items-center gap-3 px-3.5 min-h-[42px] py-2 rounded-full text-sm transition-all duration-150 ${isActive
          ? isAdminRole
            ? 'bg-[#000000] text-[#ffffff] font-medium'
            : 'bg-[var(--accent-tint)] text-[var(--accent-text)] font-semibold'
          : 'text-[#5f5e61] font-medium hover:text-[#191c1d] hover:bg-[#f3f4f5]'
          }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  const homeHref = isAdminRole ? '/admin' : '/dashboard';
  const brandWord = `${brandConfig.name.toLowerCase()}.`;

  if (!isAdminRole) {
    return (
      <ProtectedRoute>
        <div className="taptch-landing min-h-screen flex flex-col md:flex-row bg-[#f8f9fa] text-[#191c1d] overflow-x-clip">
          {/* Desktop 232px Solid Black Sidebar (>= 768px) */}
          <aside className="hidden md:flex w-[232px] bg-[#000000] text-[#ffffff] flex-col justify-between p-4 shrink-0 sticky top-0 h-screen">
            <div className="overflow-y-auto">
              <div className="px-3 pt-4 pb-8">
                <Link
                  to="/dashboard"
                  className="text-[24px] font-medium tracking-[-0.03em] lowercase text-[#ffffff] hover:opacity-85 transition-opacity"
                >
                  {brandWord}
                </Link>
              </div>

              <nav className="space-y-1.5" aria-label="Sidebar navigation">
                {
                  visibleNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = isNavItemActive(item.to);
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex items-center justify-between gap-2.5 px-3.5 min-h-[44px] py-2.5 rounded-xl text-sm transition-colors ${isActive
                          ? 'bg-[#181c22] text-[#ffffff] font-medium'
                          : 'text-[#80848b] hover:text-[#ffffff] hover:bg-white/5'
                          }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {isActive && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#ffffff] shrink-0" />
                        )}
                      </Link>
                    );
                  })
                }
              </nav>
            </div>

            {/* Bottom User Block with Logout */}
            <div className="pt-4 mt-4 border-t border-white/10 shrink-0">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#181c22] text-[#f3f4f5] flex items-center justify-center text-xs font-medium shrink-0">
                    {userInitials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#ffffff] truncate">
                      {session?.user?.name || 'My Account'}
                    </p>
                    <p className="text-[11px] text-[#80848b] truncate">
                      {session?.user?.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign Out"
                  aria-label="Sign Out"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#80848b] hover:text-[#ffffff] hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </aside>

          {/* Main Column */}
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Mobile Top Bar (< 768px) */}
            <header className="md:hidden sticky top-0 z-40 h-16 px-5 bg-[#f8f9fa]/90 backdrop-blur-md flex items-center justify-between">
              <Link
                to="/dashboard"
                className="text-[24px] font-medium tracking-[-0.03em] lowercase text-[#000000]"
              >
                {brandWord}
              </Link>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((v) => !v)}
                    aria-label="Notifications"
                    className="relative w-11 h-11 rounded-full hover:bg-[#edeeef] flex items-center justify-center text-[#191c1d] transition-colors cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#000000]" />
                    )}
                  </button>
                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-[#ffffff] border border-[#e1e3e4] shadow-xl z-50 p-4 space-y-2">
                      <div className="flex items-center justify-between pb-2 border-b border-[#e1e3e4]">
                        <span className="text-xs font-semibold text-[#000000]">Notifications</span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={async () => {
                              await ApiClient.patch('/api/v1/notifications/read-all', {});
                              refetchNotifications();
                            }}
                            className="text-[11px] font-medium text-[#000000] underline underline-offset-2"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      {notifications.length === 0 ? (
                        <p className="text-xs text-[#5f5e61] py-3 text-center">
                          No notifications yet.
                        </p>
                      ) : (
                        <div className="max-h-64 overflow-y-auto divide-y divide-[#e1e3e4]">
                          {notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => markNotificationRead(n.id)}
                              className={`w-full text-left py-2.5 px-1.5 rounded hover:bg-[#f3f4f5] ${n.isRead ? 'opacity-65' : ''}`}
                            >
                              <div className="text-xs font-semibold text-[#000000]">{n.title}</div>
                              <div className="text-[11px] text-[#5f5e61] mt-0.5">{n.message}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setAvatarSheetOpen(true)}
                  aria-label="Open account menu"
                  className="w-11 h-11 rounded-full bg-[#000000] text-[#ffffff] flex items-center justify-center text-xs font-medium cursor-pointer"
                >
                  {userInitials}
                </button>
              </div>
            </header>

            {/* Desktop Top-Right Utility Row */}
            <div className="hidden md:flex items-center justify-end gap-2 px-8 lg:px-12 pt-5 pb-1">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Notifications"
                  className="relative w-10 h-10 rounded-full hover:bg-[#edeeef] flex items-center justify-center text-[#191c1d] transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#000000]" />
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#ffffff] border border-[#e1e3e4] shadow-xl z-50 p-4 space-y-2">
                    <div className="flex items-center justify-between pb-2 border-b border-[#e1e3e4]">
                      <span className="text-xs font-semibold text-[#000000]">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            await ApiClient.patch('/api/v1/notifications/read-all', {});
                            refetchNotifications();
                          }}
                          className="text-[11px] font-medium text-[#000000] underline underline-offset-2"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[#5f5e61] py-3 text-center">
                        No notifications yet.
                      </p>
                    ) : (
                      <div className="max-h-64 overflow-y-auto divide-y divide-[#e1e3e4]">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className={`w-full text-left py-2.5 px-1.5 rounded hover:bg-[#f3f4f5] ${n.isRead ? 'opacity-65' : ''}`}
                          >
                            <div className="text-xs font-semibold text-[#000000]">{n.title}</div>
                            <div className="text-[11px] text-[#5f5e61] mt-0.5">{n.message}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setAvatarSheetOpen(true)}
                aria-label="Account details"
                className="w-9 h-9 rounded-full bg-[#000000] text-[#ffffff] flex items-center justify-center text-xs font-medium cursor-pointer"
              >
                {userInitials}
              </button>
            </div>

            <main
              data-scroll-container="true"
              className="flex-1 min-w-0 overflow-y-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-12"
            >
              {session?.user?.accountType !== 'business' && <PersonalNfcUrlBanner />}
              <Outlet />
            </main>
          </div>

          {/* Mobile Fixed Black Bottom Tab Bar (< 768px) */}
          <nav
            aria-label="Mobile bottom navigation"
            className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#181c22] pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(0,0,0,0.18)]"
          >
              <div className="grid grid-cols-5 min-h-[60px] py-1.5 px-1">
                {
                    primaryMobileNavItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = isNavItemActive(item.to);
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileMoreOpen(false)}
                          aria-current={isActive ? 'page' : undefined}
                      className={`relative min-w-0 flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors ${isActive ? 'text-[#f8f9fa] font-medium' : 'text-[#80848b] hover:text-[#f8f9fa]'
                            }`}
                        >
                            <Icon className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] shrink-0" />
                            <span className="font-label-caps text-[10px] leading-none uppercase tracking-wider whitespace-nowrap truncate max-w-full px-0.5">
                              {item.mobileLabel || item.label}
                            </span>
                            {isActive && (
                        <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#f8f9fa]" />
                            )}
                        </Link>
                      );
                    })
                  }
              { isBusinessAccount && secondaryMobileNavItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMobileMoreOpen((prev) => !prev)}
                        aria-expanded={mobileMoreOpen}
                        aria-label="More navigation"
                        className={`relative min-w-0 flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${isMoreActive || mobileMoreOpen
                          ? 'text-[#f8f9fa] font-medium'
                          : 'text-[#80848b] hover:text-[#f8f9fa]'
                          }`}
                      >
                        <MoreHorizontal className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] shrink-0" />
                        <span className="font-label-caps text-[10px] leading-none uppercase tracking-wider whitespace-nowrap truncate max-w-full px-0.5">
                          More
                        </span>
                        {(isMoreActive || mobileMoreOpen) && (
                          <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#f8f9fa]" />
                        )}
                      </button>
                    )}
              </div>
          </nav>

          {/* Business Mobile Secondary Navigation Sheet */}
          {isBusinessAccount && secondaryMobileNavItems.length > 0 && (
            <UserModal
              open={mobileMoreOpen}
              onClose={() => setMobileMoreOpen(false)}
              title="More"
              subtitle="Additional workspace sections"
              maxWidthClass="max-w-[420px]"
            >
              <div className="flex flex-col gap-1.5">
                {secondaryMobileNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = isNavItemActive(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMoreOpen(false)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-colors ${isActive
                        ? 'bg-[#000000] text-[#ffffff] font-medium'
                        : 'bg-[#f8f9fa] text-[#191c1d] hover:bg-[#e7e8e9] font-medium'
                        }`}
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </UserModal>
          )}

          {/* Avatar Account Sheet */}
          <UserModal
            open={avatarSheetOpen}
            onClose={() => setAvatarSheetOpen(false)}
            title={session?.user?.name || 'My Account'}
            subtitle={session?.user?.email || undefined}
            maxWidthClass="max-w-[420px]"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between py-3 border-y border-[#e1e3e4] text-sm">
                <span className="text-[#5f5e61]">Account type</span>
                <span className="font-medium text-[#000000] capitalize">
                  {session?.user?.accountType || 'Personal'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-3.5 px-6 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#1c1b1c] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </div>
          </UserModal>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div
        data-theme="light"
        className="min-h-screen flex flex-col lg:flex-row bg-[#f8f9fa] text-[#191c1d] font-body selection:bg-[#000000] selection:text-white overflow-x-clip"
      >
        {/* Mobile/Tablet Top Header (< lg) */}
        <header className="lg:hidden flex items-center justify-between px-4 h-14 bg-white border-b border-[#ececef] sticky top-0 z-40 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-[#3A3A36] hover:text-[#111111] rounded-lg transition-colors"
              aria-label="Toggle Navigation Menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              to={homeHref}
              className="text-[22px] font-medium tracking-[-0.03em] lowercase text-[#111111] hover:opacity-80 transition-opacity"
            >
              {brandWord}
            </Link>
            {isAdminRole && (
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#111111] bg-[#f1f2f4] px-2 py-0.5 rounded-md">
                ADMIN
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!isAdminRole && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Notifications"
                  className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#3A3A36] hover:bg-[var(--bg-raised)]"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF6A00]" />
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl bg-white border border-[var(--border)] shadow-xl z-50 p-3 space-y-2">
                    <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                      <span className="text-xs font-bold text-[var(--ink)]">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            await ApiClient.patch('/api/v1/notifications/read-all', {});
                            refetchNotifications();
                          }}
                          className="text-[11px] font-semibold text-[#FF6A00] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[var(--ink-muted)] py-3 text-center">
                        No notifications yet.
                      </p>
                    ) : (
                      <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border)]">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className={`w-full text-left py-2 px-1.5 rounded hover:bg-[var(--bg-raised)] ${n.isRead ? 'opacity-65' : ''}`}
                          >
                            <div className="text-xs font-semibold text-[var(--ink)]">{n.title}</div>
                            <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                              {n.message}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            <span className="text-xs font-medium text-[var(--ink-muted)] hidden sm:inline truncate max-w-[160px]">
              {session?.user?.name}
            </span>
          </div>
        </header>

        {/* Slide-in Drawer (< lg) */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] bg-[var(--bg-surface)] h-full border-r border-[var(--border)] shadow-2xl flex flex-col justify-between p-4 z-10 overflow-y-auto">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#ececef]">
                  <Link
                    to={homeHref}
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-[24px] font-medium tracking-[-0.03em] lowercase text-[#111111] hover:opacity-80 transition-opacity"
                  >
                    {brandWord}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close Navigation Menu"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#3A3A36] hover:text-[#111111] rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {isAdminRole && (
                  <div className="px-3 pt-4 pb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-subtle)]">
                    ADMIN CONSOLE
                  </div>
                )}

                <nav className="mt-2 space-y-1" aria-label="Mobile drawer navigation">
                  {visibleNavItems.map((item) =>
                    renderNavLink(item, () => setMobileMenuOpen(false)),
                  )}
                </nav>
              </div>

              <div className="border-t border-[var(--border)] pt-3 mt-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--ink)] truncate">
                    {session?.user?.name || 'My Account'}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] truncate">
                    {session?.user?.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--danger)] text-white text-xs font-semibold hover:opacity-90 transition-opacity shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Exit</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Desktop Sidebar (>= lg) */}
        <aside className="hidden lg:flex w-64 border-r border-[#e1e3e4]/80 bg-white flex-col justify-between p-4 flex-shrink-0 sticky top-0 h-screen">
          <div className="flex flex-col gap-5 overflow-hidden">
            <Link
              to={homeHref}
              className="flex items-center gap-3 px-2.5 pt-1 pb-1 hover:opacity-85 transition-opacity"
            >
              <div className="w-8 h-8 rounded-full bg-[#000000] text-[#ffffff] flex items-center justify-center font-bold text-sm tracking-tight shrink-0">
                {brandConfig.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-base font-bold tracking-tight text-[#191c1d] leading-tight truncate">
                  {brandConfig.name}
                </span>
                <span className="text-[11px] text-[#5f5e61] tracking-wide">
                  Admin Console
                </span>
              </div>
            </Link>

            <nav className="space-y-1 overflow-y-auto no-scrollbar pr-0.5" aria-label="Sidebar navigation">
              {visibleNavItems.map((item) => renderNavLink(item))}
            </nav>
          </div>

          {/* Desktop User Footer */}
          <div className="border-t border-[#e1e3e4]/70 pt-4 mt-4 shrink-0">
            <div className="flex items-center justify-between px-1.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#000000] text-[#ffffff] flex items-center justify-center font-semibold text-xs shrink-0">
                  {userInitials}
                </div>
                <div className="truncate">
                  <p className="text-xs font-semibold text-[#191c1d] truncate">
                    {session?.user?.name || 'Admin'}
                  </p>
                  <p className="text-[11px] text-[#5f5e61] truncate">
                    {session?.user?.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5f5e61] hover:text-[#ba1a1a] hover:bg-[#ffdad6]/50 transition-colors rounded-full"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Area — Stitch Top Bar + Padded Container */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#f8f9fa]">
          <header className="hidden lg:flex h-16 px-8 items-center justify-between gap-4 bg-[#f8f9fa]/95 backdrop-blur-md border-b border-[#e1e3e4]/60 sticky top-0 z-30 shrink-0">
            <div className="flex items-center gap-4 min-w-0">
              <span className="text-sm font-semibold text-[#191c1d] whitespace-nowrap">
                {brandConfig.name} Admin
              </span>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = adminQuickSearch.trim();
                  if (!q) return;
                  navigate(`/admin/templates?q=${encodeURIComponent(q)}`);
                }}
                className="relative w-72"
              >
                <Search className="w-3.5 h-3.5 text-[#77777b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={adminQuickSearch}
                  onChange={(e) => setAdminQuickSearch(e.target.value)}
                  placeholder="Jump to template, order, or user..."
                  aria-label="Admin quick search"
                  className="w-full h-9 pl-9 pr-4 rounded-full bg-[#edeeef] border-transparent text-xs text-[#191c1d] placeholder:text-[#77777b] focus:bg-white focus:border-[#c7c6ca]"
                />
              </form>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigate('/admin/tickets')}
                aria-label="Support & Alerts"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#5f5e61] hover:bg-[#edeeef] hover:text-[#191c1d] transition-colors"
              >
                <Bell className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/roles')}
                aria-label="Admin Help & Permissions"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#5f5e61] hover:bg-[#edeeef] hover:text-[#191c1d] transition-colors"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              <div className="w-8 h-8 rounded-full bg-[#edeeef] text-[#191c1d] flex items-center justify-center text-xs font-semibold ml-1">
                {userInitials}
              </div>
            </div>
          </header>

          <main
            data-scroll-container="true"
            className="flex-1 min-w-0 overflow-y-auto bg-[var(--bg-page)] text-[var(--ink)]"
          >
            <div className="admin-page-container">
              <Outlet />
            </div>
          </main>
        </div>

        {/* PWA Smart Install Prompt */}
        <PwaInstallPrompt />

        {/* Mobile Bottom Navigation Bar — Normal Users Only */}
        {!isAdminRole && (
          <nav
            aria-label="Mobile bottom navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-40 w-full bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border)] grid grid-cols-4 pb-[env(safe-area-inset-bottom)]"
          >
            {
              visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = isNavItemActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex flex-col items-center justify-center h-14 px-1 min-w-0 text-[11px] leading-none gap-1 whitespace-nowrap transition-colors ${isActive
                      ? 'text-[var(--accent-text)] font-semibold'
                      : 'text-[#3A3A36] font-medium hover:text-[var(--ink)]'
                      }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="truncate max-w-full">{item.mobileLabel}</span>
                  </Link>
                );
              })
            }
          </nav>
        )}
      </div>
    </ProtectedRoute>
  );
}
