const CACHE_NAME = 'alsaeed-offline-v2';
const CORE_ASSETS = ['/', '/index.html'];
const OPTIONAL_ASSETS = ['/school_logo.png', '/school_logo.jpg'];

// تخزين الملفات الأساسية فور التثبيت دون إفشال التثبيت بسبب ملف ثانوي
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);
      await Promise.all(
        OPTIONAL_ASSETS.map(async (assetUrl) => {
          try {
            const response = await fetch(assetUrl);
            if (response && response.ok) {
              await cache.put(assetUrl, response);
            }
          } catch {
            // تجاهل الملف الاختياري إذا لم يكن متاحاً حالياً
          }
        })
      );
    })
  );
});

// تفعيل فوري وحذف أي كاش قديم
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// اعتراض الطلبات مع استراتيجية مناسبة للعمل أوفلاين وتجنب تعارض Supabase
self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // تجاهل طلبات Supabase وواجهات API الخارجية من كاش الملفات الثابتة
  if (
    url.hostname.includes('supabase.co') ||
    url.protocol === 'chrome-extension:'
  ) {
    return;
  }

  // طلبات التنقل (الصفحات): Network First مع الرجوع إلى الكاش عند انقطاع الشبكة
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('/index.html', copy);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          const cachedIndex = await caches.match('/index.html');
          return cachedIndex || caches.match('/');
        })
    );
    return;
  }

  // الملفات الثابتة (JS, CSS, الصور، الخطوط): قراءة من الكاش مع تحديث خلفي آمن
  event.respondWith(
    caches.match(request).then(async (cachedResponse) => {
      const networkFetch = fetch(request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic'
          ) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, copy);
            });
          }
          return networkResponse;
        })
        .catch(() => null);

      if (cachedResponse) {
        return cachedResponse;
      }

      const freshResponse = await networkFetch;
      if (freshResponse) {
        return freshResponse;
      }

      return new Response('', {
        status: 503,
        statusText: 'Service Unavailable (Offline)'
      });
    })
  );
});
