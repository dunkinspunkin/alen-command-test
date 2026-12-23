// Service worker for "Alen's Daily Routine": seamless auto-updates + Web Push notifications.
const SW_VERSION = 'v20261222-210000';
const CACHE_NAME = 'alen-command-test-shell-' + SW_VERSION;
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon.png',
  './avatars/birthday-flork.png',
  './avatars/alen-neutral.webp',
  './avatars/alen-happy.webp',
  './avatars/alen-sad.webp',
  './avatars/alen-proud.webp',
  './avatars/pokemon/magikarp.png',
  './avatars/pokemon/pidgey.png',
  './avatars/pokemon/charmander.png',
  './avatars/pokemon/pikachu.png',
  './avatars/pokemon/gengar.png',
  './avatars/pokemon/charizard.png',
  './avatars/pokemon/gyarados.png',
  './avatars/pokemon/mewtwo.png',
  './avatars/icon-coby.png?v=10',
  './avatars/icon-mia.png?v=10',
  './avatars/icon-kayla.png?v=13',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('alen-command-test-shell-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never cache cross-origin requests
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  const isNav = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  const isStaticAsset = /\.(webmanifest|png|webp|jpg|jpeg|svg|ico)$/i.test(url.pathname);
  if (!isNav && !isStaticAsset) return;

  // Network-first: always pull fresh deployed updates when online; fall back to cache offline.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || (isNav ? caches.match('./index.html') : undefined))),
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json() || {};
    } catch (e) {
      data = { body: event.data.text() };
    }
  }
  const title = data.title || "Alen's Daily Routine";
  const options = {
    body: data.body || '',
    icon: './icon-192.png',
    badge: './favicon.png',
    tag: data.tag || 'alen-command',
    data: { url: data.url || './' },
  };
  event.waitUntil(
    self.registration.showNotification(title, options).then(() =>
      // Tell any open app windows so they can play the Pokemon chime.
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
        for (const client of list) {
          try { client.postMessage({ type: 'PUSH_RECEIVED', title, body: options.body, tag: options.tag }); } catch (e) {}
        }
      }),
    ).catch(() => {}),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    }),
  );
});
