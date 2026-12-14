import React, { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Loader2, RefreshCw, X } from 'lucide-react';
import { useSession } from '../../lib/auth/client';
import { fetchPushSubscriptions, fetchVapidPublicKey } from '../../services/notifications';
import {
  doesSubscriptionMatchVapidKey,
  enableDevicePushNotifications,
  getActiveBrowserPushSubscription,
  getPushSupportInfo,
} from '../../lib/push/webPush';

const SESSION_DISMISS_KEY = 'taptch_push_prompt_dismissed';

export function NotificationPermissionModal() {
  const { data: session, isPending } = useSession();
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<'prompt' | 'enabled' | 'denied' | 'error'>('prompt');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const evaluateEnrollment = useCallback(async () => {
    if (typeof window === 'undefined' || !session?.user?.id) return;
    if (sessionStorage.getItem(SESSION_DISMISS_KEY) === '1') return;

    const support = getPushSupportInfo();
    if (!support.supported) {
      return;
    }

    if (support.permission === 'denied') {
      setState('denied');
      setOpen(true);
      return;
    }

    const [browserSub, vapid, backendSubs] = await Promise.all([
      getActiveBrowserPushSubscription(),
      fetchVapidPublicKey().catch(() => null),
      fetchPushSubscriptions().catch(() => []),
    ]);

    if (vapid?.configured && vapid.publicKey) {
      setVapidPublicKey(vapid.publicKey);
    }

    const hasValidBrowserSub =
      Boolean(browserSub) &&
      (!vapid?.publicKey || doesSubscriptionMatchVapidKey(browserSub, vapid.publicKey));

    const hasBackendSub = Array.isArray(backendSubs) && backendSubs.some((s) => s.isActive);

    if (support.permission === 'granted' && hasValidBrowserSub && hasBackendSub) {
      setOpen(false);
      return;
    }

    setState('prompt');
    setOpen(true);
  }, [session?.user?.id]);

  useEffect(() => {
    if (isPending || !session?.user?.id) return;
    void evaluateEnrollment();
  }, [isPending, session?.user?.id, evaluateEnrollment]);

  const handleMaybeLater = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(SESSION_DISMISS_KEY, '1');
    }
    setOpen(false);
  };

  const handleAllowNotifications = async () => {
    setBusy(true);
    setErrorMessage(null);

    try {
      const result = await enableDevicePushNotifications(async () => {
        if (vapidPublicKey) return vapidPublicKey;
        const fresh = await fetchVapidPublicKey();
        if (fresh?.configured && fresh.publicKey) {
          setVapidPublicKey(fresh.publicKey);
          return fresh.publicKey;
        }
        return null;
      });

      if (result.subscribed) {
        queryClient.invalidateQueries({ queryKey: ['push-subscriptions'] });
        setState('enabled');
        window.setTimeout(() => {
          setOpen(false);
        }, 1400);
        return;
      }

      if (result.permission === 'denied') {
        setState('denied');
        return;
      }

      handleMaybeLater();
    } catch (err) {
      setState('error');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not enable device notifications. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRetryDenied = async () => {
    setErrorMessage(null);
    const support = getPushSupportInfo();
    if (support.permission === 'denied') {
      setErrorMessage(
        'Notifications are still blocked in Chrome. Set Notifications to Allow in site settings, then click Retry.',
      );
      return;
    }
    await handleAllowNotifications();
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="push-permission-title"
      className="fixed inset-0 z-[150] flex items-center justify-center bg-[#202C3F]/45 backdrop-blur-xs p-4 font-['Geist',sans-serif]"
    >
      <div className="relative w-full max-w-[420px] rounded-2xl bg-white border border-[#DCE2EA] shadow-2xl p-6 text-[#202C3F] space-y-5">
        <button
          type="button"
          onClick={handleMaybeLater}
          aria-label="Close"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[#5F6178] hover:text-[#202C3F] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {state === 'enabled' ? (
          <div className="py-4 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center mx-auto">
              <Check className="w-6 h-6" />
            </div>
            <h2 id="push-permission-title" className="text-lg font-semibold text-[#202C3F]">
              Notifications Enabled
            </h2>
            <p className="text-sm text-[#5F6178]">
              You will now receive instant updates on this device.
            </p>
          </div>
        ) : state === 'denied' ? (
          <div className="space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-[#fef2f2] text-[#ba1a1a] flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h2 id="push-permission-title" className="text-lg font-semibold text-[#202C3F]">
                Notifications Blocked in Browser
              </h2>
              <p className="text-sm text-[#5F6178] leading-relaxed">
                Click the site settings icon in Chrome&apos;s address bar, set{' '}
                <strong className="text-[#202C3F]">Notifications</strong> to{' '}
                <strong className="text-[#202C3F]">Allow</strong>, then click Retry.
              </p>
            </div>
            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2 text-xs text-[#ba1a1a]"
              >
                {errorMessage}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleRetryDenied}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] rounded-full bg-[#202C3F] text-white text-sm font-medium px-5 hover:bg-[#151E2C] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                <span>Retry</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleMaybeLater}
                className="inline-flex items-center justify-center min-h-[44px] rounded-full border border-[#DCE2EA] bg-white text-[#3B475B] text-sm font-medium px-5 hover:bg-[#F3F4F6] transition-colors cursor-pointer"
              >
                Maybe Later
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="w-11 h-11 rounded-2xl bg-[#F3F4F6] text-[#202C3F] flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>

            <div className="space-y-1.5">
              <h2 id="push-permission-title" className="text-xl font-semibold tracking-tight text-[#202C3F]">
                Never Miss an Update!
              </h2>
              <p className="text-sm text-[#5F6178] leading-relaxed">
                Stay updated with your orders, payments, card activations and support replies
                through instant notifications.
              </p>
            </div>

            {state === 'error' && errorMessage && (
              <div
                role="alert"
                className="rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2.5 text-xs text-[#ba1a1a]"
              >
                {errorMessage}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={handleAllowNotifications}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] rounded-full bg-[#202C3F] text-white text-sm font-medium px-5 hover:bg-[#151E2C] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{busy ? 'Enabling...' : 'Allow Notifications'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleMaybeLater}
                className="inline-flex items-center justify-center min-h-[44px] rounded-full border border-[#DCE2EA] bg-white text-[#3B475B] text-sm font-medium px-5 hover:bg-[#F3F4F6] hover:text-[#202C3F] disabled:opacity-60 transition-colors cursor-pointer"
              >
                Maybe Later
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
