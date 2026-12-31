// Service worker for app notifications. It only shows notifications and opens the app when one is tapped;
// it doesn't cache pages, so updates to the app still show up straight away.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'ÜG Route Setting', {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || undefined,
    data: { url: d.url || './' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(wins => {
    for (const w of wins) {
      if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
        return (w.navigate ? w.navigate(url) : Promise.resolve()).then(() => w.focus());
      }
    }
    return self.clients.openWindow(url);
  }));
});
