const CACHE_NAME = 'taptch-static-v3';
const STATIC_ASSETS = [
  '/',
  '/manifest.webmanifest',
];

// Install Event: Pre-cache core shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate Event: Purge old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Fetch Event: Safe caching strategy
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. NEVER CACHE NON-HTTP(S), API CALLS, AUTH SESSIONS, LEADS, OR SENSITIVE DATA
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/dq/') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/support') ||
    event.request.method !== 'GET'
  ) {
    return;
  }

  // 2. Static Assets & Fonts: Stale-While-Revalidate
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.woff2')
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.match(event.request).then((cachedResponse) => {
          const fetchPromise = fetch(event.request)
            .then((networkResponse) => {
              if (networkResponse.status === 200) {
                cache.put(event.request, networkResponse.clone());
              }
              return networkResponse;
            })
            .catch(() => cachedResponse);

          return cachedResponse || fetchPromise;
        });
      })
    );
    return;
  }

  // 3. Navigation HTML requests: Network-First with Cache Fallback
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => {
        return caches.match('/') || new Response(
          '<!DOCTYPE html><html><body style="background:#0A0A0C;color:#fff;font-family:sans-serif;padding:40px;text-align:center;"><h2>Offline</h2><p>Please check your internet connection and reload Taptch.</p></body></html>',
          { headers: { 'Content-Type': 'text/html' } }
        );
      })
    );
  }
});

// Web Push Event: Always display native OS/device notification (required for userVisibleOnly: true)
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'Taptch Notification', body: event.data.text() };
  }

  const title = payload.title || 'Taptch';
  const options = {
    body: payload.body || '',
    icon: payload.icon || '/assets/brand/icon-192.png',
    badge: payload.badge || '/favicon-32x32.png',
    tag: payload.tag || 'taptch-notification',
    renotify: true,
    data: {
      url: (payload.data && payload.data.url) || '/notifications',
      notificationId: payload.data && payload.data.notificationId,
      category: payload.data && payload.data.category,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Notification Click Event: Close notification and focus or open target Taptch route
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl = (event.notification.data && event.notification.data.url) || '/notifications';
  const targetUrl = rawUrl.startsWith('/') ? `${self.location.origin}${rawUrl}` : rawUrl;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          if ('navigate' in client) {
            return client
              .navigate(targetUrl)
              .then((navigated) => (navigated ? navigated.focus() : client.focus()))
              .catch(() => self.clients.openWindow(targetUrl));
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});

