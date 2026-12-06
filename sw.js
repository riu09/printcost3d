/*!
 * PRINT COST 3D – service worker: tải toàn bộ app về máy để chạy không cần mạng.
 * Khi cập nhật app: đổi VERSION bên dưới → lần mở app kế tiếp (có mạng) sẽ tự tải bản mới.
 */
var VERSION = '1.0.1';
var CACHE = 'printcost3d-' + VERSION;
// File chính: bắt buộc tải được thì mới coi là cài xong.
var CORE = [/*CORE*/'./', './index.html', './manifest.webmanifest'/*END*/];
// Icon: thiếu thì bỏ qua, không làm hỏng chế độ offline.
var EXTRA = [/*EXTRA*/'./icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'/*END*/];

function fresh(u) { return new Request(u, { cache: 'reload' }); }

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        return cache.addAll(CORE.map(fresh)).then(function () {
          return Promise.all(EXTRA.map(function (u) { return cache.add(fresh(u)).catch(function () { /* bỏ qua */ }); }));
        });
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) {
          return k.indexOf('printcost3d-') === 0 && k !== CACHE;
        }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Mở trang: luôn trả bản đã lưu trên máy (chạy được khi mất mạng).
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE).then(function (cache) {
        return cache.match('./index.html').then(function (hit) { return hit || fetch(req); });
      })
    );
    return;
  }

  // Tài nguyên: ưu tiên bản trên máy, chưa có thì tải và lưu lại.
  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
          return res;
        });
      });
    })
  );
});
