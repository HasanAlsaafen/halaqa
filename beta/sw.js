/* سجل الحلقة: حفظ الصفحة ومكتباتها على الجهاز للعمل دون اتصال */
const V = 'halaqa-beta-49';
const LOCAL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './quran.json', './poems.json', './qr.js'];
const REMOTE = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js',
  'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@700&family=Noto+Naskh+Arabic:wght@400;500;600;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
];
/* خط المصحف (مجمع الملك فهد) يُطلب بوضع CORS حتى يعمل من الذاكرة دون اتصال */
const FONTS = ['https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/hafs/font/hafs.18.woff2'];
const CACHEABLE = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.all(LOCAL.map(u => c.add(u).catch(() => {})));
    await Promise.all(REMOTE.map(u => fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)).catch(() => {})));
    await Promise.all(FONTS.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const pre = V.replace(/\d+$/, '');
    for (const k of await caches.keys()) if (k !== V && k.startsWith(pre)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  /* اتصالات قاعدة البيانات تتولاها مكتبة Firebase نفسها */
  if (url.hostname.endsWith('googleapis.com') && url.hostname !== 'fonts.googleapis.com') return;

  /* الصفحة: من الشبكة أولا لتصل التحديثات، ومن الجهاز عند انقطاع الاتصال */
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const c = await caches.open(V);
      try {
        const r = await fetch(req);
        const key = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
        if (r.ok) c.put(key, r.clone());
        return r;
      } catch (_) {
        const key = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
        return (await c.match(key)) || (await c.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  /* المكتبات والخطوط وملفات الموقع: من الجهاز فورا، مع تحديثها في الخلفية */
  if (url.origin === location.origin || CACHEABLE.includes(url.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(V);
      const hit = await c.match(req, { ignoreSearch: url.origin === location.origin });
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || Response.error();
    })());
  }
});
