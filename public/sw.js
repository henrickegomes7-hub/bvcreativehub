self.addEventListener('install', event => {
  event.waitUntil(
    caches.open('bv-hub-v3').then(cache =>
      cache.addAll(['/', '/manifest.webmanifest', '/assets/bv-icon.png', '/assets/bv-app-192.png', '/assets/bv-app-512.png']),
    ).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key === 'bv-hub-v2').map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        const copy = response.clone();
        caches.open('bv-hub-v3').then(cache => cache.put('/', copy));
        return response;
      }).catch(async () => {
        const cached = await caches.match('/');
        return cached || Response.redirect('/404.html', 302);
      }),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok && url.pathname.startsWith('/assets/')) {
        const copy = response.clone();
        caches.open('bv-hub-v3').then(cache => cache.put(request, copy));
      }
      return response;
    })),
  );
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
