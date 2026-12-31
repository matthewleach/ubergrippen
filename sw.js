// UG Apps service worker: lets browsers install the dashboard as an app.
// Always uses the network (so data is never stale); shows the last saved home page if offline.
const CACHE = 'ug-apps-v1';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add('./')).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;          // only page loads; Supabase calls etc. go straight to the network
  e.respondWith(fetch(e.request).catch(() => caches.match('./')));
});
