// Union Path service worker: works offline, refreshes files in the background.
const CORE = 'union-path-core-v15';
const IMG = 'union-path-img-v1';
const CORE_FILES = ['./', './index.html', './content.js', './map.js', './bank-euk.js', './bank-digcomp.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CORE).then(c => c.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CORE && k !== IMG).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isImg = url.origin === location.origin && url.pathname.includes('/img/');
  const cacheName = isImg ? IMG : CORE;
  // Images: cache first. Everything else: serve cache, refresh in background.
  e.respondWith(caches.open(cacheName).then(async cache => {
    const hit = await cache.match(req);
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { if (!isImg) e.waitUntil(net); return hit; }
    const res = await net;
    return res || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
  }));
});
