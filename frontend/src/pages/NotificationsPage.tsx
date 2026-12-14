import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  CheckCheck,
  Loader2,
  Trash2,
} from 'lucide-react';
import {
  deleteNotification,
  fetchNotifications,
  fetchVapidPublicKey,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from '../services/notifications';
import {
  enableDevicePushNotifications,
  getActiveBrowserPushSubscription,
  getPushSupportInfo,
} from '../lib/push/webPush';
import { CategoryIcon, formatRelativeTime } from '../components/notifications/NotificationProvider';
import { NotificationDiagnosticsDevPanel } from '../components/notifications/NotificationDiagnosticsDevPanel';
import { SkeletonLines } from '../components/user/UserPrimitives';

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'orders', label: 'Orders' },
  { value: 'payments', label: 'Payments' },
  { value: 'support', label: 'Support' },
  { value: 'cards', label: 'Cards' },
  { value: 'account', label: 'Account' },
];

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [readFilter, setReadFilter] = useState<'all' | 'unread'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [deviceSubscribed, setDeviceSubscribed] = useState(false);
  const [checkingSubscription, setCheckingSubscription] = useState(true);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const supportInfo = getPushSupportInfo();

  useEffect(() => {
    getActiveBrowserPushSubscription()
      .then((sub) => setDeviceSubscribed(Boolean(sub)))
      .finally(() => setCheckingSubscription(false));
  }, []);

  const { data: notificationsData, isLoading: loadingList } = useQuery({
    queryKey: ['user-notifications', 'page', page, readFilter, categoryFilter],
    queryFn: () =>
      fetchNotifications({
        page,
        pageSize: 20,
        filter: readFilter,
        category: categoryFilter,
      }),
  });

  const { data: vapidConfig } = useQuery({
    queryKey: ['vapid-public-key'],
    queryFn: fetchVapidPublicKey,
    enabled: supportInfo.supported && !deviceSubscribed,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['user-notifications'] });
    queryClient.invalidateQueries({ queryKey: ['user-notifications-unread-count'] });
  };

  const handleOpenNotification = async (item: NotificationItem) => {
    if (!item.isRead) {
      await markNotificationRead(item.id).catch(() => undefined);
      invalidateAll();
    }
    if (item.actionUrl) {
      navigate(item.actionUrl);
    }
  };

  const handleEnableNotifications = async () => {
    setPushFeedback(null);
    setPushBusy(true);
    try {
      const config = vapidConfig?.publicKey ? vapidConfig : await fetchVapidPublicKey();
      if (!config?.configured || !config.publicKey) {
        setPushFeedback({
          type: 'error',
          message: 'Unable to enable device notifications right now. Please try again later.',
        });
        return;
      }

      const result = await enableDevicePushNotifications(config.publicKey);
      if (result.subscribed) {
        setDeviceSubscribed(true);
        setPushFeedback({
          type: 'success',
          message: 'Notifications enabled on this device.',
        });
      } else if (result.permission === 'denied') {
        setPushFeedback({
          type: 'error',
          message:
            'Notifications are blocked in your browser. Allow notifications in site settings to receive alerts.',
        });
      }
    } catch {
      setPushFeedback({
        type: 'error',
        message: 'Unable to enable notifications on this device. Please try again.',
      });
    } finally {
      setPushBusy(false);
    }
  };

  const items = notificationsData?.items ?? [];
  const totalCount = notificationsData?.totalCount ?? 0;
  const unreadCount = notificationsData?.unreadCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / 20));

  return (
    <div className="min-h-full w-full px-4 sm:px-8 lg:px-12 py-6 sm:py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-medium tracking-[-0.025em] text-[#202C3F] leading-tight">
              Notifications
            </h1>
            <p className="text-sm text-[#3B475B] mt-0.5">
              Real-time updates for your orders, payments, support tickets, and NFC cards.
            </p>
          </div>

          {!checkingSubscription && supportInfo.supported && !deviceSubscribed && supportInfo.permission !== 'denied' && (
            <button
              type="button"
              disabled={pushBusy}
              onClick={handleEnableNotifications}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#202C3F] text-white text-sm font-medium px-5 min-h-[42px] hover:bg-[#151E2C] disabled:opacity-60 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
            >
              {pushBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
              <span>{pushBusy ? 'Enabling...' : 'Enable Notifications'}</span>
            </button>
          )}
        </header>

        {/* Simple Device Notification Confirmation / Guidance */}
        {!checkingSubscription && deviceSubscribed && (
          <div
            role="status"
            className="rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] px-4 py-2.5 text-sm text-[#166534] flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>Notifications enabled on this device.</span>
          </div>
        )}

        {!checkingSubscription && supportInfo.requiresHomeScreenInstall && (
          <div className="rounded-xl bg-white border border-[#DCE2EA] px-4 py-3 text-xs sm:text-sm text-[#3B475B]">
            Add Taptch to your Home Screen (Share &rarr; Add to Home Screen) to enable device notifications.
          </div>
        )}

        {!checkingSubscription && supportInfo.permission === 'denied' && !deviceSubscribed && (
          <div className="rounded-xl bg-white border border-[#DCE2EA] px-4 py-3 text-xs sm:text-sm text-[#3B475B]">
            Notifications are blocked in your browser. Allow notifications in site settings to receive alerts on this device.
          </div>
        )}

        {pushFeedback && pushFeedback.type === 'error' && (
          <div
            role="alert"
            className="rounded-xl px-4 py-2.5 text-sm bg-[#fef2f2] text-[#ba1a1a] border border-[#fecaca]"
          >
            {pushFeedback.message}
          </div>
        )}

        {/* Filters Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setReadFilter('all');
                setPage(1);
              }}
              className={`rounded-full px-3.5 min-h-[34px] text-xs font-medium border transition-colors cursor-pointer ${
                readFilter === 'all'
                  ? 'bg-[#202C3F] text-white border-[#202C3F]'
                  : 'bg-white text-[#3B475B] border-[#DCE2EA] hover:text-[#202C3F]'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => {
                setReadFilter('unread');
                setPage(1);
              }}
              className={`rounded-full px-3.5 min-h-[34px] text-xs font-medium border transition-colors cursor-pointer ${
                readFilter === 'unread'
                  ? 'bg-[#202C3F] text-white border-[#202C3F]'
                  : 'bg-white text-[#3B475B] border-[#DCE2EA] hover:text-[#202C3F]'
              }`}
            >
              Unread ({unreadCount})
            </button>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-full bg-white border border-[#DCE2EA] px-3.5 min-h-[34px] text-xs font-medium text-[#202C3F] focus:outline-none focus:border-[#202C3F]"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={async () => {
                await markAllNotificationsRead();
                invalidateAll();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2EA] bg-white px-4 min-h-[36px] text-xs font-medium text-[#202C3F] hover:bg-[#F8F9FB] self-start sm:self-auto cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all as read</span>
            </button>
          )}
        </div>

        {/* Notification List */}
        <div className="rounded-2xl bg-white border border-[#DCE2EA] overflow-hidden">
          {loadingList ? (
            <div className="p-6">
              <SkeletonLines rows={4} />
            </div>
          ) : items.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-2">
              <Bell className="w-7 h-7 text-[#94A3B8] mx-auto" />
              <p className="text-sm font-medium text-[#202C3F]">No notifications yet</p>
              <p className="text-xs text-[#5F6178]">
                {readFilter === 'unread'
                  ? 'You have read all your notifications.'
                  : 'Updates about orders, payments, support tickets, and cards will appear here.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E7EB]">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`flex items-start gap-3 p-4 sm:px-5 transition-colors ${
                    item.isRead ? 'bg-white' : 'bg-[#F8FAFC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenNotification(item)}
                    className="flex items-start gap-3.5 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <span className="relative w-10 h-10 rounded-xl bg-[#F3F4F6] text-[#202C3F] flex items-center justify-center shrink-0 mt-0.5">
                      <CategoryIcon category={item.category} className="w-4 h-4" />
                      {!item.isRead && (
                        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#202C3F] ring-2 ring-white" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#202C3F]">
                          {item.title}
                        </span>
                        <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#5F6178]">
                          {item.category}
                        </span>
                      </span>
                      <span className="block text-xs sm:text-sm text-[#475569] mt-0.5">
                        {item.message}
                      </span>
                      <span className="block text-[11px] text-[#64748B] mt-1">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </span>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={async () => {
                          await markNotificationRead(item.id);
                          invalidateAll();
                        }}
                        aria-label="Mark as read"
                        title="Mark as read"
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5F6178] hover:text-[#202C3F] hover:bg-[#F3F4F6] cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteNotification(item.id);
                        invalidateAll();
                      }}
                      aria-label="Delete notification"
                      title="Delete notification"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-[#ba1a1a] hover:bg-[#fef2f2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {import.meta.env.DEV && (
          <NotificationDiagnosticsDevPanel
            lastRegistrationResult={pushFeedback?.message ?? null}
            onSubscriptionStateChange={setDeviceSubscribed}
          />
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-full border border-[#DCE2EA] bg-white px-4 min-h-[38px] text-xs font-medium text-[#202C3F] disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="text-xs text-[#5F6178]">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-full border border-[#DCE2EA] bg-white px-4 min-h-[38px] text-xs font-medium text-[#202C3F] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
