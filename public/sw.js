const CACHE_NAME = 'bv-hub-v4';
const navigationPaths = new Set(['/', '/politica-de-privacidade', '/termos-de-servico']);
const publicFiles = ['/', '/404.html', '/manifest.webmanifest', '/assets/bv-icon.png', '/assets/bv-app-192.png', '/assets/bv-app-512.png'];

function canCache(response) {
  return response.ok && !response.redirected
    && !/\b(?:private|no-store)\b/i.test(response.headers.get('Cache-Control') ?? '');
}

function fetchPublic(path) {
  return fetch(path, { credentials: 'omit', cache: 'no-cache' });
}

async function refreshPublicFile(cache, path) {
  const response = await fetchPublic(path);
  if (canCache(response)) await cache.put(path, response);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(publicFiles.map(path => refreshPublicFile(cache, path)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => ['bv-hub-v2', 'bv-hub-v3'].includes(key)).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('Authorization')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname === '/api' || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    const isPublicPage = navigationPaths.has(url.pathname);
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        // Keep the public fallback current using a separate request without cookies.
        if (isPublicPage && !url.search && canCache(response)) {
          event.waitUntil(caches.open(CACHE_NAME)
            .then(cache => refreshPublicFile(cache, url.pathname))
            .catch(() => undefined));
        }
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        const cached = isPublicPage && await cache.match(url.pathname);
        return cached || await cache.match('/404.html') || Response.error();
      }
    })());
    return;
  }

  if (url.search || !url.pathname.startsWith('/assets/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetchPublic(url.pathname).catch(() => null);
    if (response && canCache(response)) {
      event.waitUntil(cache.put(url.pathname, response.clone()));
      return response;
    }
    return fetch(request);
  })());
});

self.addEventListener('push', event => {
  let payload = {
    title: 'BV Creative Hub',
    message: 'Sua demanda foi atualizada.',
    requestId: null,
  };
  try {
    payload = event.data ? event.data.json() : payload;
  } catch {
    payload = {
      title: 'BV Creative Hub',
      message: 'Sua demanda foi atualizada.',
      requestId: null,
    };
  }
  if (!payload || typeof payload.title !== 'string' || typeof payload.message !== 'string') {
    payload = { title: 'BV Creative Hub', message: 'Sua demanda foi atualizada.', requestId: null };
  }
  const notificationData = {
    requestId: typeof payload.requestId === 'string' ? payload.requestId : null,
  };
  event.waitUntil(self.registration.showNotification(payload.title, {
    body: payload.message,
    icon: '/assets/bv-app-192.png',
    badge: '/assets/bv-mark-hd.png',
    data: notificationData,
    tag: notificationData.requestId ? `request-${notificationData.requestId}` : 'bv-hub',
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      if (clients.length) {
        const client = clients[0];
        const requestId = event.notification.data?.requestId;
        const target = requestId ? `/?request=${encodeURIComponent(requestId)}` : '/';
        if ('navigate' in client) {
          return client.navigate(target).then(navigated => navigated ? navigated.focus() : client.focus());
        }
        return client.focus();
      }
      const requestId = event.notification.data?.requestId;
      return self.clients.openWindow(requestId ? `/?request=${encodeURIComponent(requestId)}` : '/');
    }),
  );
});
