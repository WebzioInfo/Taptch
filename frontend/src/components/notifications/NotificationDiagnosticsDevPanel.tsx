import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import {
  fetchPushSubscriptions,
  fetchVapidPublicKey,
  sendDevTestPush,
  type DevTestPushResult,
} from '../../services/notifications';
import {
  doesSubscriptionMatchVapidKey,
  getActiveBrowserPushSubscription,
  getPushSupportInfo,
  getSafeSubscriptionHost,
  getServiceWorkerDiagnostics,
} from '../../lib/push/webPush';

type ServiceWorkerDiagnostics = Awaited<ReturnType<typeof getServiceWorkerDiagnostics>>;

type CheckStatus = 'Passed' | 'Failed' | 'Pending' | 'Not supported';

interface DiagnosticsSnapshot {
  permission: NotificationPermission | 'unsupported';
  browserSupported: boolean;
  sw: ServiceWorkerDiagnostics;
  hasSubscription: boolean;
  subscriptionHost: string | null;
  vapidConfigured: boolean | null;
  vapidMatched: boolean | null;
  backendReachable: boolean | null;
  backendSubscriptionCount: number | null;
  backendError: string | null;
}

function StatusBadge({ status }: { status: CheckStatus }) {
  const styles: Record<CheckStatus, string> = {
    Passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Failed: 'bg-red-50 text-red-700 border-red-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    'Not supported': 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function NotificationDiagnosticsDevPanel({
  lastRegistrationResult,
  onSubscriptionStateChange,
}: {
  lastRegistrationResult: string | null;
  onSubscriptionStateChange?: (subscribed: boolean) => void;
}) {
  const [snapshot, setSnapshot] = useState<DiagnosticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [testingPush, setTestingPush] = useState(false);
  const [lastTestResult, setLastTestResult] = useState<DevTestPushResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const runDiagnostics = useCallback(async () => {
    setLoading(true);
    try {
      const support = getPushSupportInfo();
      const [sw, browserSub, vapidRes, subsRes] = await Promise.all([
        getServiceWorkerDiagnostics(),
        getActiveBrowserPushSubscription(),
        fetchVapidPublicKey().then(
          (data) => ({ ok: true as const, data }),
          (err: unknown) => ({
            ok: false as const,
            error: err instanceof Error ? err.message : 'VAPID check failed',
          }),
        ),
        fetchPushSubscriptions().then(
          (data) => ({ ok: true as const, data }),
          (err: unknown) => ({
            ok: false as const,
            error: err instanceof Error ? err.message : 'Subscription list failed',
          }),
        ),
      ]);

      const vapidConfigured = vapidRes.ok ? vapidRes.data.configured : null;
      const vapidPublicKey = vapidRes.ok ? vapidRes.data.publicKey : null;
      const vapidMatched =
        browserSub && vapidPublicKey
          ? doesSubscriptionMatchVapidKey(browserSub, vapidPublicKey)
          : null;

      onSubscriptionStateChange?.(Boolean(browserSub));

      setSnapshot({
        permission: support.permission,
        browserSupported: support.supported,
        sw,
        hasSubscription: Boolean(browserSub),
        subscriptionHost: getSafeSubscriptionHost(browserSub),
        vapidConfigured,
        vapidMatched,
        backendReachable: vapidRes.ok && subsRes.ok,
        backendSubscriptionCount: subsRes.ok ? subsRes.data.length : null,
        backendError: !vapidRes.ok
          ? vapidRes.error
          : !subsRes.ok
            ? subsRes.error
            : null,
      });
    } finally {
      setLoading(false);
    }
  }, [onSubscriptionStateChange]);

  useEffect(() => {
    void runDiagnostics();
  }, [runDiagnostics]);

  const handleTestPush = async () => {
    setTestingPush(true);
    setTestError(null);
    try {
      const result = await sendDevTestPush();
      setLastTestResult(result);
    } catch (err) {
      setTestError(err instanceof Error ? err.message : 'Failed to send test device push.');
    } finally {
      setTestingPush(false);
      void runDiagnostics();
    }
  };

  if (!import.meta.env.DEV) {
    return null;
  }

  const rows: Array<{ label: string; status: CheckStatus; detail: string }> = snapshot
    ? [
        {
          label: 'Browser support',
          status: snapshot.browserSupported ? 'Passed' : 'Not supported',
          detail: snapshot.browserSupported
            ? 'Notification, ServiceWorker, and PushManager available'
            : 'Required Web Push APIs are unavailable in this browser',
        },
        {
          label: 'Notification permission',
          status:
            snapshot.permission === 'granted'
              ? 'Passed'
              : snapshot.permission === 'denied'
                ? 'Failed'
                : snapshot.permission === 'unsupported'
                  ? 'Not supported'
                  : 'Pending',
          detail: `Notification.permission = "${snapshot.permission}"`,
        },
        {
          label: 'Service Worker',
          status: !snapshot.sw.swSupported
            ? 'Not supported'
            : snapshot.sw.activeState === 'activated'
              ? 'Passed'
              : snapshot.sw.registrationState === 'registered'
                ? 'Pending'
                : 'Failed',
          detail: `registration=${snapshot.sw.registrationState}, active=${snapshot.sw.activeState ?? 'none'}, scope=${snapshot.sw.scope ?? 'none'}`,
        },
        {
          label: 'PushManager & subscription',
          status: !snapshot.sw.pushManagerAvailable
            ? 'Not supported'
            : snapshot.hasSubscription
              ? 'Passed'
              : 'Pending',
          detail: snapshot.hasSubscription
            ? `Subscribed (host: ${snapshot.subscriptionHost ?? 'unknown'})`
            : 'No active browser push subscription',
        },
        {
          label: 'VAPID public key match',
          status:
            snapshot.vapidMatched === true
              ? 'Passed'
              : snapshot.vapidMatched === false
                ? 'Failed'
                : 'Pending',
          detail:
            snapshot.vapidMatched === true
              ? 'Browser applicationServerKey matches backend VAPID public key'
              : snapshot.vapidMatched === false
                ? 'Mismatch between browser subscription key and backend VAPID key'
                : 'Requires active browser subscription and backend VAPID key',
        },
        {
          label: 'Backend VAPID & API connectivity',
          status:
            snapshot.backendReachable && snapshot.vapidConfigured
              ? 'Passed'
              : snapshot.backendReachable === false || snapshot.vapidConfigured === false
                ? 'Failed'
                : 'Pending',
          detail: snapshot.backendReachable
            ? `API reachable; VAPID configured=${String(snapshot.vapidConfigured)}; saved device subscriptions=${snapshot.backendSubscriptionCount ?? 0}`
            : snapshot.backendError ?? 'Unable to reach notification API',
        },
      ]
    : [];

  return (
    <section
      aria-label="Notification Diagnostics (Dev Only)"
      className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6178]">
            Development Diagnostics
          </p>
          <h2 className="text-sm font-semibold text-[#202C3F]">
            Local Web Push Inspection (Dev Only)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void runDiagnostics()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE2EA] bg-white px-3.5 min-h-[34px] text-xs font-medium text-[#202C3F] hover:bg-[#F3F4F6] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void handleTestPush()}
            disabled={testingPush}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#202C3F] text-[#F3F4F6] px-4 min-h-[34px] text-xs font-medium hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testingPush ? 'Sending...' : 'Test Device Notification'}</span>
          </button>
        </div>
      </div>

      <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#202C3F]">{row.label}</p>
              <p className="text-[11px] text-[#64748B] break-words">{row.detail}</p>
            </div>
            <StatusBadge status={row.status} />
          </div>
        ))}
      </div>

      {lastRegistrationResult && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs text-[#334155]">
          <span className="font-medium text-[#202C3F]">Last registration attempt: </span>
          {lastRegistrationResult}
        </div>
      )}

      {testError && (
        <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#991b1b]">
          <span className="font-medium">Last test push error: </span>
          {testError}
        </div>
      )}

      {lastTestResult && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs text-[#334155] space-y-1">
          <p className="font-medium text-[#202C3F]">
            Last test push result: {lastTestResult.sent}/{lastTestResult.subscriptionCount} accepted
            {lastTestResult.removed > 0 ? `, ${lastTestResult.removed} stale removed` : ''}
            {lastTestResult.failed > 0 ? `, ${lastTestResult.failed} failed` : ''}
          </p>
          {lastTestResult.subscriptionCount === 0 && (
            <p className="text-[11px] text-[#64748B]">
              No active backend push subscriptions were found for this user. Enable notifications first.
            </p>
          )}
          {lastTestResult.results.map((entry, idx) => (
            <p key={entry.subscriptionId || idx} className="text-[11px] text-[#64748B]">
              {entry.host || 'unknown host'} — {entry.ok ? 'accepted' : 'failed'}
              {entry.statusCode ? ` (HTTP ${entry.statusCode})` : ''}
              {entry.error ? `: ${entry.error}` : ''}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
