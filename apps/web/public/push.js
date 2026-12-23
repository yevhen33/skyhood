// The part of the service worker for weather warnings (#74), loaded by the one that Workbox builds.
// The notifications come from api/push-check.ts.

self.addEventListener('push', event => {
  const { title, body, tag, url } = event.data?.json() ?? {};
  // Browsers take the permission away from a site that gets a push and shows nothing.
  event.waitUntil(
    self.registration.showNotification(title ?? 'Skyhood', {
      body,
      tag,
      // Without it a warning that replaces another one comes without a sound.
      renotify: Boolean(tag),
      icon: '/pwa-192x192.png',
      data: { url }
    })
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? '/', self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async windows => {
      const open = windows.find(client => new URL(client.url).pathname === url.pathname);
      if (open) await open.focus();
      else await self.clients.openWindow(url.href);
    })
  );
});
