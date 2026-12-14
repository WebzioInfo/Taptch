import {
  registerPushSubscription,
  unsubscribePushByEndpoint,
} from '../../services/notifications';

export interface PushSupportInfo {
  supported: boolean;
  requiresHomeScreenInstall: boolean;
  permission: NotificationPermission | 'unsupported';
  reason?: string;
}

export function getPushSupportInfo(): PushSupportInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      supported: false,
      requiresHomeScreenInstall: false,
      permission: 'unsupported',
      reason: 'Notifications are only available in a browser environment.',
    };
  }

  const ua = navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;

  if (isIos && !isStandalone) {
    return {
      supported: false,
      requiresHomeScreenInstall: true,
      permission: 'Notification' in window ? Notification.permission : 'unsupported',
      reason:
        'On iPhone and iPad, install Taptch to your Home Screen first (Share → Add to Home Screen) to enable device push notifications.',
    };
  }

  if (
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return {
      supported: false,
      requiresHomeScreenInstall: false,
      permission: 'unsupported',
      reason: 'This browser does not support Web Push notifications.',
    };
  }

  return {
    supported: true,
    requiresHomeScreenInstall: false,
    permission: Notification.permission,
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectDeviceName(): string {
  if (typeof navigator === 'undefined') return 'Browser';
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android Device';
  if (/Edg\//i.test(ua)) return 'Microsoft Edge';
  if (/Chrome\//i.test(ua)) return 'Google Chrome';
  if (/Firefox\//i.test(ua)) return 'Mozilla Firefox';
  if (/Safari\//i.test(ua)) return 'Safari';
  return 'Web Browser';
}

export function doesSubscriptionMatchVapidKey(
  subscription: PushSubscription | null,
  vapidPublicKey: string | null | undefined,
): boolean {
  if (!subscription || !vapidPublicKey) return false;
  if (!subscription.options?.applicationServerKey) return true;
  try {
    const targetKey = urlBase64ToUint8Array(vapidPublicKey);
    const existingBytes = new Uint8Array(subscription.options.applicationServerKey);
    return (
      existingBytes.length === targetKey.length &&
      existingBytes.every((b, idx) => b === targetKey[idx])
    );
  } catch {
    return false;
  }
}

export function getSafeSubscriptionHost(subscription: PushSubscription | null): string | null {
  if (!subscription?.endpoint) return null;
  try {
    return new URL(subscription.endpoint).host;
  } catch {
    return null;
  }
}

export async function getActiveBrowserPushSubscription(): Promise<PushSubscription | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration('/');
    if (!registration?.pushManager) return null;
    return registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function getServiceWorkerDiagnostics(): Promise<{
  swSupported: boolean;
  registrationState: 'registered' | 'unregistered' | 'unsupported';
  activeState: string;
  scope: string | null;
  pushManagerAvailable: boolean;
}> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return {
      swSupported: false,
      registrationState: 'unsupported',
      activeState: 'unsupported',
      scope: null,
      pushManagerAvailable: false,
    };
  }

  try {
    let registration = await navigator.serviceWorker.getRegistration('/');
    if (!registration) {
      registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    }
    return {
      swSupported: true,
      registrationState: registration ? 'registered' : 'unregistered',
      activeState: registration?.active?.state || registration?.installing?.state || registration?.waiting?.state || 'none',
      scope: registration?.scope || null,
      pushManagerAvailable: Boolean(registration && 'pushManager' in registration && 'PushManager' in window),
    };
  } catch {
    return {
      swSupported: true,
      registrationState: 'unregistered',
      activeState: 'error',
      scope: null,
      pushManagerAvailable: 'PushManager' in window,
    };
  }
}

export async function enableDevicePushNotifications(
  vapidPublicKeyOrLoader: string | (() => Promise<string | null>),
): Promise<{
  permission: NotificationPermission;
  subscribed: boolean;
}> {
  const support = getPushSupportInfo();
  if (!support.supported) {
    throw new Error(support.reason || 'Web Push is not supported on this device.');
  }

  // Request permission IMMEDIATELY inside the user gesture before any async network call
  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    return { permission, subscribed: false };
  }

  const vapidPublicKey =
    typeof vapidPublicKeyOrLoader === 'function'
      ? await vapidPublicKeyOrLoader()
      : vapidPublicKeyOrLoader;

  if (!vapidPublicKey) {
    throw new Error('Server VAPID public key is not configured.');
  }

  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;

  const targetKey = urlBase64ToUint8Array(vapidPublicKey);
  let subscription = await registration.pushManager.getSubscription();
  if (subscription && !doesSubscriptionMatchVapidKey(subscription, vapidPublicKey)) {
    await subscription.unsubscribe().catch(() => undefined);
    subscription = null;
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: targetKey,
    });
  }

  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!subscription.endpoint || !p256dh || !auth) {
    throw new Error('Browser returned an incomplete push subscription.');
  }

  await registerPushSubscription({
    endpoint: subscription.endpoint,
    keys: { p256dh, auth },
    deviceName: detectDeviceName(),
  });

  return { permission, subscribed: true };
}

export async function disableDevicePushNotifications(): Promise<void> {
  const subscription = await getActiveBrowserPushSubscription();
  if (!subscription) return;

  const endpoint = subscription.endpoint;
  try {
    await subscription.unsubscribe();
  } finally {
    await unsubscribePushByEndpoint(endpoint).catch(() => undefined);
  }
}
