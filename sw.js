/* =========================================================
   SERVICE WORKER — NGHỆ NHÂN VIỆT (PWA CƠ BẢN & XEM NGOẠI TUYẾN)
   Đặt tệp này ở thư mục gốc website (cùng cấp index.html)
   ========================================================= */
const CACHE_NAME = 'nnv-pwa-v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './html/trai-nghiem.html',
  './html/nghe-nhan.html',
  './html/cau-chuyen-van-hoa.html',
  './html/thong-tin-chi-tiet.html',
  './html/toi.html',
  './js/content-data.js',
  './js/content-pages.js',
  './js/luutam.js',
  './js/web-apis.js'
];

// 1. Cài đặt: lưu trước các tệp cốt lõi vào bộ nhớ đệm (bỏ qua tệp không tồn tại)
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(
        CORE_ASSETS.map(url => cache.add(url).catch(() => null))
      )
    )
  );
  self.skipWaiting();
});

// 2. Kích hoạt: dọn dẹp bộ nhớ đệm phiên bản cũ
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// 3. Chặn yêu cầu mạng:
//    - Trang HTML: Network-first (ưu tiên bản mới, mất mạng thì lấy từ cache)
//    - Tài nguyên tĩnh (CSS, JS, ảnh): Stale-while-revalidate
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then(cached => cached || caches.match('./index.html'))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      const networkFetch = fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});