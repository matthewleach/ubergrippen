// Keeps the last working version available when the Wi-Fi drops. Network first, and always checking for a newer file, so updates show right away.
const C = 'ugst-24';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('ugst-') && x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET') return; const u = new URL(e.request.url); if (u.origin !== location.origin && !/fonts\.g/.test(u.host)) return; e.respondWith(fetch(...(u.origin === location.origin ? [e.request.url, { cache: 'no-cache', credentials: 'same-origin' }] : [e.request])).then(r => { if (r.ok) { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./')))); });
