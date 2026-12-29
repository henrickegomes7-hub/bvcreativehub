const CACHE_NAME = 'bv-hub-v7-public-pages';
const navigationPaths = new Set(['/', '/politica-de-privacidade', '/termos-de-servico']);
const brandFiles = new Set([
  'logos/bv-creative-hub-blue.png', 'logos/bv-creative-hub-white.png',
  'symbols/bv-symbol-blue.png', 'symbols/bv-symbol-white.png',
  'icons/favicon.ico', 'icons/favicon.svg', 'icons/favicon-32x32.png', 'icons/apple-touch-icon.png',
  'icons/icon-192x192.png', 'icons/icon-512x512.png', 'icons/icon-1024x1024.png',
  'icons/maskable-192x192.png', 'icons/maskable-512x512.png', 'icons/monochrome-192x192.png',
].map(path => '/brand/' + path + '?v=20261218'));
const publicFiles = ['/assets/typography/brand.css', '/assets/typography/barricada-regular.ttf', '/assets/typography/baloo2-bold.ttf', '/', '/404.html', '/manifest.webmanifest', '/favicon.ico', '/assets/bv-estudio.png', ...brandFiles];

function canCache(response) {
  return response.ok && !response.redirected
    && !/\b(?:private|no-store)\b/i.test(response.headers.get('Cache-Control') ?? '');
}

function fetchPublic(path) {
  return fetch(path, { credentials: 'omit', cache: 'no-cache' });
}

async function refreshPublicFile(cache, path) {
  const response = await fetchPublic(path);
  if (!canCache(response)) throw new Error('Falha no pré-cache de ' + path);
  await cache.put(path, response);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(Array.from(new Set([...publicFiles, ...navigationPaths]), path => refreshPublicFile(cache, path)));
    // Cache the current public entry points before replacing an older offline shell.
    const shell = await cache.match('/');
    if (!shell) throw new Error('Página inicial indisponível');
    const html = await shell.text();
    const paths = new Set([...html.matchAll(/(?:src|href)="(\/assets\/[a-zA-Z0-9_.-]+\.(?:js|css|woff2))"/g)].map(match => match[1]));
    await Promise.all([...paths].map(path => refreshPublicFile(cache, path)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => ['bv-hub-v2', 'bv-hub-v3', 'bv-hub-v4', 'bv-hub-v5-brand-20261218', 'bv-hub-v6-typography'].includes(key)).map(key => caches.delete(key))))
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

  const path = url.pathname + url.search;
  if (path === '/manifest.webmanifest' || path === '/favicon.ico') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(request, { cacheName: CACHE_NAME })) || Response.error()));
    return;
  }
  if (!brandFiles.has(path) && (url.search || !url.pathname.startsWith('/assets/'))) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetchPublic(path).catch(() => null);
    if (response && canCache(response)) {
      event.waitUntil(cache.put(path, response.clone()));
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
    icon: '/brand/icons/icon-192x192.png?v=20261218',
    badge: '/brand/icons/monochrome-192x192.png?v=20261218',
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
