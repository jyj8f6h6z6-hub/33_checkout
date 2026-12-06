// 離線快取：B1 收訊不好時也能開啟。改版時請更新 CACHE_VERSION。
const CACHE_VERSION = 'v1.10.0';
const CACHE = `checkout-${CACHE_VERSION}`;
const CORE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './images/check/front-timer.jpg',
  './images/check/front-switch.jpg',
  './images/check/door-big.jpg',
  './images/check/door-r12.jpg',
  './images/check/panel-small.jpg',
  './images/check/water-switch.jpg',
  './images/check/panel-fan.jpg',
];

self.addEventListener('install', (event) => {
  // cache: 'reload'：略過瀏覽器的暫存，確保抓到的是新版檔案
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(CORE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('checkout-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 先用快取開啟（快），同時到網路抓新版存起來，下次開啟就是新版。
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      const res = await network;
      return res || cache.match('./index.html');
    })
  );
});
