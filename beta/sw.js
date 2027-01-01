/* سجل الحلقة: حفظ الصفحة ومكتباتها على الجهاز للعمل دون اتصال */
const V = 'halaqa-beta-64';
const LOCAL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './mushaf-c855f125e5.json', './poems.json', './qr.js'];
const REMOTE = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js',
  'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@700&family=Noto+Naskh+Arabic:wght@400;500;600;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
];
/* خط المصحف (مجمع الملك فهد) يُطلب بوضع CORS حتى يعمل من الذاكرة دون اتصال */
const FONTS = ['https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@281dbbe8eed1370daa5a023b6cd81655cbfd6473/hafs/font/hafs.18.woff2'];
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

/* ---------- رفع الصادر والتطبيق مغلق (أندرويد: Background Sync) ----------
   يقرأ ما لم يُؤكد وصوله من قاعدة halaqa-out، ويكتب في الخادم الحقول التي تغيّرت فقط، ولا يكتب فوق ما هو أحدث منه. */
const obDB = () => new Promise((ok, no) => { const r = indexedDB.open('halaqa-out', 1); r.onupgradeneeded = () => r.result.createObjectStore('o', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const obRun = (d, mode, fn) => new Promise((ok, no) => { const t = d.transaction('o', mode), q = fn(t.objectStore('o')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); });
const enc = v => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const num = f => f ? +(f.integerValue || f.doubleValue || 0) : 0;
const Q_F = ['sheikhId', 'sheikhName', 'surah', 'esurah', 'from', 'to', 'dur', 'qerr', 'qabs', 'qts'], P_F = ['psheikhId', 'psheikhName', 'poem', 'pfrom', 'pto', 'verses', 'pdur', 'ptest', 'ptres', 'perr', 'pabs', 'pts'];
async function obUpload() {
  /* التطبيق مفتوح أمام المستخدم: مكتبة Firebase ترفع بنفسها */
  const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (cl.some(c => c.visibilityState === 'visible')) return { sent: 0, left: 0, open: 1 };
  const d = await obDB(), all = ((await obRun(d, 'readonly', o => o.getAll())) || []).filter(x => !x.up).sort((a, b) => a.t - b.t), by = {};
  all.forEach(x => (by[x.p] = by[x.p] || []).push(x));
  let left = 0, sent = 0;
  for (const p of Object.keys(by)) {
    const L = by[p], api = L[0].api, key = L[0].key, url = api + '/' + p.split('/').map(encodeURIComponent).join('/') + '?key=' + key;
    let done = false;
    for (let k = 0; k < 3 && !done; k++) {
      const v = Object.assign({}, ...L.map(x => x.v)), g = await fetch(url, { cache: 'no-store' });
      if (!g.ok && g.status !== 404) { if (g.status >= 500 || g.status === 429) throw new Error('server ' + g.status); break; }
      const cur = g.ok ? await g.json() : null, f = (cur && cur.fields) || {};
      if (!cur && L.every(x => x.upd)) { done = true; break; }
      const oldQ = v.qts && num(f.qts) > v.qts, oldP = v.pts && num(f.pts) > v.pts;
      if (oldQ) Q_F.forEach(n => delete v[n]); if (oldP) P_F.forEach(n => delete v[n]);
      if ((oldQ && !v.pts) || (oldP && !v.qts)) { delete v.present; delete v.ts; }
      if (v.pnext && f.pnext && f.pnext.mapValue && ((f.pnext.mapValue.fields || {}).d || {}).stringValue > v.pnext.d) delete v.pnext;
      const names = Object.keys(v); if (!names.length || (!v.qts && !v.pts && !v.pnext && L.some(x => x.v.qts || x.v.pts))) { done = true; break; }
      const r = await fetch(api + ':commit?key=' + key, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [{
        update: { name: api.slice(api.indexOf('projects/')) + '/' + p, fields: Object.fromEntries(names.map(n => [n, enc(v[n])])) },
        updateMask: { fieldPaths: names }, currentDocument: cur ? { updateTime: cur.updateTime } : { exists: false } }] }) });
      if (r.ok) done = true; else if (r.status >= 500 || r.status === 429) throw new Error('server ' + r.status);
      /* 400 أو 409: تغيّرت الوثيقة بين القراءة والكتابة، فتُعاد المقارنة */
    }
    if (done) await obRun(d, 'readwrite', o => { L.forEach(x => o.put({ ...x, up: 1 })); sent++; }); else left++;
  }
  d.close();
  if (left) throw new Error('left ' + left);
  return { sent, left };
}
self.addEventListener('sync', e => { if (e.tag === 'halaqa-up') e.waitUntil(obUpload()); });
self.addEventListener('periodicsync', e => { if (e.tag === 'halaqa-up') e.waitUntil(obUpload().catch(() => {})); });

/* ---------- إشعار تأخر الرفع ----------
   يصل عند عودة الإنترنت. نحاول الرفع أولا، ثم نعرض النتيجة (الآيفون يشترط إظهار إشعار عند كل رسالة). */
self.addEventListener('push', e => e.waitUntil((async () => {
  let r = null; try { r = await Promise.race([obUpload(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 20000))]); } catch (_) { }
  let t = ''; try { t = e.data.json().t; } catch (_) { }
  const body = t === 'test' ? 'هذا إشعار تجربة. التنبيه يعمل على هذا الهاتف.' : r && r.open ? 'التطبيق مفتوح، وتُرفع تسجيلاتك تلقائيا.' : !r ? 'عندك تسجيلات لم تُرفع بعد. افتح التطبيق وأنت متصل بالإنترنت ليكتمل رفعها.'
    : r.sent ? 'رُفعت تسجيلات الدرس من هاتفك، ووصلت إلى بقية المشايخ.'
      : 'لم يتصل هذا الهاتف منذ الدرس. إن كنت سجّلت فيه شيئا، فافتح التطبيق ليُرفع.';
  await self.registration.showNotification('سجل الحلقة', { body, lang: 'ar', dir: 'rtl', tag: 'halaqa-up', icon: './icon-192.png', badge: './icon-192.png' });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => { const L = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), c = L.find(x => x.url.startsWith(self.registration.scope)); if (c) return c.focus(); return self.clients.openWindow('./#mine'); })()); });
