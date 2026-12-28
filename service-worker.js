// 離線快取：B1 收訊不好時也能開啟。改版時請更新 CACHE_VERSION。
const CACHE_VERSION = 'v1.15.4';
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
  './images/check/panel-small.jpg',
  './images/check/water-switch.jpg',
  './images/check/panel-fan.jpg',
  './images/check/mic-w12.jpg',
  './images/check/mic-w34.jpg',
  './images/check/door-small.jpg',
  './images/check/ac-unit.jpg',
  './images/check/rack-power.jpg',
  './images/check/ac-panel.jpg',
  './images/check/shutter-big.jpg',
  './images/check/lock-big.jpg',
  './images/check/panel-big.jpg',
  './images/check/door-back-out.jpg',
  './images/check/door-back-in.jpg',
  './images/check/door-small-green.jpg',
  './images/check/door-small-mesh.jpg',
  './images/check/tap-clean-f.jpg',
  './images/check/tap-sink-f.jpg',
  './images/check/tap-clean-m.jpg',
  './images/check/tap-sink-m.jpg',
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

// 先抓網路上的最新版（等最多 4 秒），抓到就存起來；沒網路或太慢才用手機裡存的版本（B1 收訊差也能開）。
const NET_TIMEOUT = 4000;

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const network = fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NET_TIMEOUT));
      const res = await Promise.race([network, timeout]);
      if (res) return res;
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) {
        event.waitUntil(network); // 背景繼續抓，抓到就存起來
        return cached;
      }
      return (await network) || cache.match('./index.html');
    })
  );
});
