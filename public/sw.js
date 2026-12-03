self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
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
    // Keep the default notification payload.
  }
  event.waitUntil(self.registration.showNotification(payload.title, {
    body: payload.message,
    icon: '/assets/bv-icon.png',
    badge: '/assets/bv-icon.png',
    data: { requestId: payload.requestId },
    tag: payload.requestId ? `request-${payload.requestId}` : 'bv-hub',
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      if (clients.length) {
        const client = clients[0];
        if ('navigate' in client) {
          return client.navigate('/');
        }
        return client.focus();
      }
      return self.clients.openWindow('/');
    }),
  );
});
