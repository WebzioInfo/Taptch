import { ApiClient } from './api';

export interface NotificationItem {
  id: string;
  userId: string;
  recipientRole: string;
  type: string;
  category: string;
  title: string;
  message: string;
  resourceType: string | null;
  resourceId: string | null;
  actionUrl: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  totalCount: number;
  unreadCount: number;
  page: number;
  pageSize: number;
}

export interface NotificationPreferences {
  userId: string;
  pushEnabled: boolean;
  inAppOrders: boolean;
  inAppPayments: boolean;
  inAppSupport: boolean;
  inAppAccount: boolean;
  pushOrders: boolean;
  pushPayments: boolean;
  pushSupport: boolean;
  pushAccount: boolean;
  pushConfigured: boolean;
  updatedAt: string;
}

export interface PushSubscriptionRecord {
  id: string;
  deviceName: string | null;
  userAgent: string | null;
  isActive: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export function fetchNotifications(params?: {
  page?: number;
  pageSize?: number;
  filter?: 'all' | 'unread';
  category?: string;
}): Promise<NotificationListResponse> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params?.filter) qs.set('filter', params.filter);
  if (params?.category && params.category !== 'all') qs.set('category', params.category);
  const query = qs.toString();
  return ApiClient.get<NotificationListResponse>(
    `/api/v1/notifications${query ? `?${query}` : ''}`,
  );
}

export function fetchUnreadNotificationCount(): Promise<{ unreadCount: number }> {
  return ApiClient.get<{ unreadCount: number }>('/api/v1/notifications/unread-count');
}

export function fetchVapidPublicKey(): Promise<{ configured: boolean; publicKey: string | null }> {
  return ApiClient.get<{ configured: boolean; publicKey: string | null }>(
    '/api/v1/notifications/vapid-public-key',
  );
}

export function markNotificationRead(id: string): Promise<{ success: boolean; unreadCount: number }> {
  return ApiClient.patch(`/api/v1/notifications/${encodeURIComponent(id)}/read`, {});
}

export function markAllNotificationsRead(): Promise<{ success: boolean; unreadCount: number }> {
  return ApiClient.patch('/api/v1/notifications/read-all', {});
}

export function deleteNotification(id: string): Promise<{ success: boolean; unreadCount: number }> {
  return ApiClient.delete(`/api/v1/notifications/${encodeURIComponent(id)}`);
}

export function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  return ApiClient.get<NotificationPreferences>('/api/v1/notifications/preferences');
}

export function updateNotificationPreferences(
  patch: Partial<Omit<NotificationPreferences, 'userId' | 'pushConfigured' | 'updatedAt'>>,
): Promise<NotificationPreferences> {
  return ApiClient.patch<NotificationPreferences>('/api/v1/notifications/preferences', patch);
}

export function fetchPushSubscriptions(): Promise<PushSubscriptionRecord[]> {
  return ApiClient.get<PushSubscriptionRecord[]>('/api/v1/notifications/subscriptions');
}

export function registerPushSubscription(payload: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  deviceName?: string;
}): Promise<PushSubscriptionRecord> {
  return ApiClient.post<PushSubscriptionRecord>('/api/v1/notifications/subscriptions', payload);
}

export function removePushSubscription(id: string): Promise<{ success: boolean }> {
  return ApiClient.delete(`/api/v1/notifications/subscriptions/${encodeURIComponent(id)}`);
}

export function unsubscribePushByEndpoint(endpoint: string): Promise<{ success: boolean }> {
  return ApiClient.post('/api/v1/notifications/subscriptions/unsubscribe', { endpoint });
}

export interface DevTestPushResult {
  notificationId: string;
  configured: boolean;
  subscriptionCount: number;
  sent: number;
  removed: number;
  failed: number;
  results: Array<{
    subscriptionId: string;
    host: string;
    ok: boolean;
    statusCode: number | null;
    removed: boolean;
    error?: string;
  }>;
}

export function sendDevTestPush(): Promise<DevTestPushResult> {
  return ApiClient.post<DevTestPushResult>('/api/v1/notifications/test-push', {});
}
