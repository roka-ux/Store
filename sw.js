// Service worker بدون تخزين: مبيحفظش أي ملفات ولا بيانات. كل مرة بيجيب أحدث نسخة من الموقع،
// عشان أي تحديث ترفعيه على GitHub يظهر على طول. موجود بس عشان المتصفح يسمح بتثبيت التطبيق.
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // Apps Script والخطوط تعدي زي ما هي
  e.respondWith(fetch(req, { cache: 'no-store' }));
});
