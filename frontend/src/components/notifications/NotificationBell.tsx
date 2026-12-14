import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import {
  deleteNotification,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from '../../services/notifications';
import { useSession } from '../../lib/auth/client';
import { CategoryIcon, formatRelativeTime } from './NotificationProvider';

export function NotificationBell({
  buttonClassName = 'relative w-10 h-10 rounded-full hover:bg-[#E5E7EB] flex items-center justify-center text-[#202C3F] transition-colors cursor-pointer',
}: {
  buttonClassName?: string;
}) {
  const { data: session } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const enabled = Boolean(session?.user?.id);

  const { data: unreadData } = useQuery<{ unreadCount: number }>({
    queryKey: ['user-notifications-unread-count'],
    queryFn: fetchUnreadNotificationCount,
    enabled,
    refetchInterval: 60_000,
  });

  const { data: listData, isLoading } = useQuery({
    queryKey: ['user-notifications', 'bell'],
    queryFn: () => fetchNotifications({ page: 1, pageSize: 8 }),
    enabled: enabled && open,
  });

  const unreadCount = unreadData?.unreadCount ?? listData?.unreadCount ?? 0;
  const items = listData?.items ?? [];

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['user-notifications'] });
    queryClient.invalidateQueries({ queryKey: ['user-notifications-unread-count'] });
  };

  const handleOpenItem = async (item: NotificationItem) => {
    setOpen(false);
    if (!item.isRead) {
      await markNotificationRead(item.id).catch(() => undefined);
      invalidate();
    }
    navigate(item.actionUrl || '/notifications');
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead().catch(() => undefined);
    invalidate();
  };

  const handleDelete = async (event: React.MouseEvent, id: string) => {
    event.stopPropagation();
    await deleteNotification(id).catch(() => undefined);
    invalidate();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        aria-expanded={open}
        className={buttonClassName}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#202C3F] text-white text-[10px] font-semibold flex items-center justify-center leading-none tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Recent notifications"
          className="absolute right-0 mt-2 w-[340px] max-w-[calc(100vw-24px)] rounded-2xl bg-white border border-[#DCE2EA] shadow-xl z-50 overflow-hidden font-['Geist',sans-serif]"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#202C3F]">Notifications</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-semibold text-[#202C3F] tabular-nums">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#202C3F] hover:underline px-1.5 py-1 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all</span>
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#F1F5F9]">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-10 rounded-lg bg-[#F3F4F6] animate-pulse" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="py-8 px-4 text-center space-y-1">
                <Bell className="w-5 h-5 text-[#94A3B8] mx-auto" />
                <p className="text-xs font-medium text-[#202C3F]">All caught up</p>
                <p className="text-[11px] text-[#5F6178]">No notifications yet.</p>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-start gap-2.5 px-3.5 py-3 hover:bg-[#F8F9FB] transition-colors ${
                    item.isRead ? 'opacity-70' : 'bg-[#F8FAFC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenItem(item)}
                    className="flex items-start gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <span className="relative w-8 h-8 rounded-xl bg-[#F3F4F6] text-[#202C3F] flex items-center justify-center shrink-0 mt-0.5">
                      <CategoryIcon category={item.category} className="w-4 h-4" />
                      {!item.isRead && (
                        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#202C3F]" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#202C3F] truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] text-[#64748B] shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </span>
                      <span className="block text-[11px] text-[#475569] mt-0.5 line-clamp-2">
                        {item.message}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, item.id)}
                    aria-label="Delete notification"
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-[#ba1a1a] hover:bg-[#fef2f2] shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-[#E5E7EB] px-4 py-2.5 bg-[#F8F9FB]">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="block text-center text-xs font-medium text-[#202C3F] hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
