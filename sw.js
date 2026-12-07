// Service worker: uygulama kabuğunu önbelleğe alır, yeni sürümü "Güncelleme hazır" bandıyla bekletir.
// Kod her değiştiğinde VERSION ve js/config.js içindeki APP_VERSION birlikte artırılır.
const VERSION = '1.2.0';
const CACHE = `yds-${VERSION}`;
const SHELL = [
  './',
  './index.html',
  './kurulum.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/main.js',
  './js/app.js',
  './js/config.js',
  './js/core/auth.js',
  './js/core/bulut.js',
  './js/core/dates.js',
  './js/core/dictionary.js',
  './js/core/errors.js',
  './js/core/migrate.js',
  './js/core/grading.js',
  './js/core/progress.js',
  './js/core/repo.js',
  './js/core/richtext.js',
  './js/core/store.js',
  './js/core/stats.js',
  './js/core/sync.js',
  './js/core/timer.js',
  './js/core/validate.js',
  './js/ui/calendar.js',
  './js/ui/charts.js',
  './js/ui/common.js',
  './js/ui/day.js',
  './js/ui/dictionary.js',
  './js/ui/dom.js',
  './js/ui/errorbook.js',
  './js/ui/exam.js',
  './js/ui/exercise.js',
  './js/ui/study.js',
  './js/ui/today.js',
  './js/ui/icons.js',
  './js/ui/login.js',
  './js/ui/progress-screen.js',
  './js/ui/settings.js',
  './js/ui/speech.js',
  './js/ui/router.js',
  './js/ui/status.js',
  './js/ui/theme.js',
];

self.addEventListener('install', (event) => {
  // GitHub Pages dosyaları tarayıcıda ve CDN'de 10 dk önbellekte tutar. Sürüm ekli adres hiçbir önbellekte
  // bulunmadığı için dosya taze gelir; böylece yeni sw.js'in yanına eski bir dosya girmez.
  event.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(SHELL.map(async (u) => {
      const res = await fetch(new Request(`${u}?v=${VERSION}`, { cache: 'reload' }));
      if (!res.ok) throw new Error(`${u} indirilemedi (${res.status})`);
      await c.put(u, res);
    }));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // GitHub API'ye karışma
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      // Önbellekteki sayfa (ör. kurulum.html) → yoksa ağdan → ağ yoksa uygulama kabuğu.
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      try {
        return await fetch(req);
      } catch {
        return (await cache.match('./index.html')) || Response.error();
      }
    }
    return (await cache.match(req, { ignoreSearch: true })) || fetch(req);
  })());
});
