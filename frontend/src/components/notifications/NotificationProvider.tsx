import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bell, CreditCard, Headphones, Package, ShieldCheck, X } from 'lucide-react';
import { env } from '../../config/env';
import { useSession } from '../../lib/auth/client';
import { markNotificationRead, type NotificationItem } from '../../services/notifications';

interface NotificationContextValue {
  connected: boolean;
}

const NotificationContext = createContext<NotificationContextValue>({ connected: false });

export function useNotificationStreamStatus() {
  return useContext(NotificationContext);
}

function resolveApiUrl(endpoint: string): string {
  const base = (env.apiUrl || '').replace(/\/+$/, '');
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  if (!base) return cleanEndpoint;
  if (base.endsWith('/api') && cleanEndpoint.startsWith('/api/')) {
    return `${base.slice(0, -4)}${cleanEndpoint}`;
  }
  return `${base}${cleanEndpoint}`;
}

export function formatRelativeTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString();
}

export function CategoryIcon({ category, className = 'w-4 h-4' }: { category: string; className?: string }) {
  switch (category) {
    case 'orders':
      return <Package className={className} />;
    case 'payments':
      return <CreditCard className={className} />;
    case 'support':
      return <Headphones className={className} />;
    case 'account':
    case 'cards':
      return <ShieldCheck className={className} />;
    default:
      return <Bell className={className} />;
  }
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [connected, setConnected] = useState(false);
  const [toasts, setToasts] = useState<NotificationItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (item: NotificationItem) => {
      setToasts((prev) => {
        if (prev.some((existing) => existing.id === item.id)) return prev;
        return [item, ...prev].slice(0, 3);
      });
      const timer = window.setTimeout(() => {
        dismissToast(item.id);
      }, 5500);
      timersRef.current.set(item.id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (!session?.user?.id) {
      setConnected(false);
      return;
    }

    let cancelled = false;
    let reconnectAttempt = 0;
    let reconnectTimer: number | null = null;
    let controller: AbortController | null = null;

    const handleSseEvent = (eventName: string, rawData: string) => {
      if (!rawData) return;
      try {
        const parsed = JSON.parse(rawData);
        if (eventName === 'connected' || eventName === 'unread_count') {
          if (typeof parsed?.unreadCount === 'number') {
            queryClient.setQueryData(['user-notifications-unread-count'], {
              unreadCount: parsed.unreadCount,
            });
          }
          return;
        }
        if (eventName === 'notification' && parsed?.id) {
          queryClient.invalidateQueries({ queryKey: ['user-notifications'] });
          queryClient.invalidateQueries({ queryKey: ['user-notifications-unread-count'] });
          pushToast(parsed as NotificationItem);
        }
      } catch {
        // Ignore malformed SSE payloads
      }
    };

    const connect = async () => {
      if (cancelled) return;
      controller = new AbortController();
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('taptch_session_token') : null;

      try {
        const response = await fetch(resolveApiUrl('/api/v1/notifications/stream'), {
          method: 'GET',
          headers: {
            Accept: 'text/event-stream',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          credentials: 'include',
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`Stream failed (${response.status})`);
        }

        reconnectAttempt = 0;
        setConnected(true);

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            if (!frame.trim() || frame.startsWith(':')) continue;
            let eventName = 'message';
            const dataLines: string[] = [];
            for (const line of frame.split(/\r?\n/)) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim());
              }
            }
            if (dataLines.length > 0) {
              handleSseEvent(eventName, dataLines.join('\n'));
            }
          }
        }
      } catch {
        // Reconnect below unless unmounted
      } finally {
        setConnected(false);
        if (!cancelled) {
          const delayMs = Math.min(30_000, 2000 * Math.pow(2, reconnectAttempt));
          reconnectAttempt += 1;
          reconnectTimer = window.setTimeout(connect, delayMs);
        }
      }
    };

    void connect();

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      controller?.abort();
    };
  }, [session?.user?.id, queryClient, pushToast]);

  const handleToastClick = async (item: NotificationItem) => {
    dismissToast(item.id);
    if (!item.isRead) {
      await markNotificationRead(item.id).catch(() => undefined);
      queryClient.invalidateQueries({ queryKey: ['user-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['user-notifications-unread-count'] });
    }
    navigate(item.actionUrl || '/notifications');
  };

  return (
    <NotificationContext.Provider value={{ connected }}>
      {children}

      {/* Real-time in-app notification popups (max 3 stacked, non-intrusive) */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="New notifications"
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-[120] flex flex-col gap-2.5 w-[340px] max-w-[calc(100vw-32px)] pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto rounded-2xl bg-white border border-[#DCE2EA] shadow-xl p-3.5 flex items-start gap-3 text-[#202C3F] font-['Geist',sans-serif] animate-in slide-in-from-bottom-3 duration-200"
            >
              <button
                type="button"
                onClick={() => handleToastClick(toast)}
                className="flex items-start gap-3 flex-1 min-w-0 text-left cursor-pointer"
              >
                <span className="w-8 h-8 rounded-xl bg-[#F3F4F6] text-[#202C3F] flex items-center justify-center shrink-0 mt-0.5">
                  <CategoryIcon category={toast.category} className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[#202C3F] truncate">
                    {toast.title}
                  </span>
                  <span className="block text-[11px] text-[#5F6178] mt-0.5 line-clamp-2">
                    {toast.message}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="w-6 h-6 rounded-lg flex items-center justify-center text-[#858384] hover:text-[#202C3F] hover:bg-[#F3F4F6] shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </NotificationContext.Provider>
  );
}
