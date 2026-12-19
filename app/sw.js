// Keeps the app's own files so it opens offline. Server data is never cached. Bump VERSION with every release.
const VERSION = 'glow-web-2.1.0';
const FILES = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'icons/logo.png', 'icons/icon-192.png', ...['app', 'ui', 'data', 'site', 'team'].map((f) => `js/${f}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('glow-web-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then((x) => x.put(e.request, c)); } return r; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && await caches.match('index.html')) || Response.error()));
});
self.addEventListener('push', (e) => { let m = {}; try { m = e.data.json(); } catch { /* shown without text */ } e.waitUntil(self.registration.showNotification(m.title || 'Prestigious Glow', { body: m.body || '', tag: m.tag, renotify: !!m.tag, icon: 'icons/icon-192.png', data: m.url })); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const route = String(e.notification.data || '').split('#')[1] || 'team';
  // News is for customers: it opens on the website.
  if (route === 'news') { e.waitUntil(self.clients.openWindow(new URL('../#news', self.registration.scope))); return; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => { const w = ws.find((x) => x.url.startsWith(self.registration.scope)); if (!w) return self.clients.openWindow(`${self.registration.scope}#/${route}`); w.postMessage({ route }); return w.focus(); }));
});
