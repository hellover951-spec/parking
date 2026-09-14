/* 停車定位 Service Worker — 離線快取 */
const CACHE = 'parking-v1.01';
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // 導覽請求：先網路（拿最新版），離線時退回快取；404 等異常不寫入快取
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            // waitUntil 確保 SW 不會在寫入完成前被終止（iOS 殺 SW 很快）
            e.waitUntil(caches.open(CACHE).then((c) => c.put('./index.html', copy)));
            return res;
          }
          /* 404 / 5xx 對 fetch 來說也算「成功」，不會走到下面的 catch。
             站台被刪、Pages 被關或 GitHub 出錯時，寧可給快取裡還能用的版本，也不要丟一張錯誤頁給使用者 */
          return caches.match('./index.html').then((hit) => hit || res);
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 其他資源：先快取，沒有再抓網路並寫入快取
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok && new URL(req.url).origin === location.origin) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)));
        }
        return res;
      });
    })
  );
});
