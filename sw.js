const CACHE = 'eng6k-v42';
const SHELL = ['./', './index.html', './styles.css?v=20261210an', './app.js?v=20261210an', './manifest.webmanifest', './data/index.json', './data/search.json', './data/pron/pairs.json', './data/words.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    // كل ملفات المواضيع تتخزن من أول تشغيل، ولو ملف فشل التثبيت بيكمّل عادي
    try {
      const res = await fetch('./data/index.json', { cache: 'no-cache' });
      const idx = await res.json();
      const files = (idx.topics || []).map(t => './' + t.file);
      await Promise.all(files.map(f => cache.add(f).catch(() => {})));
    } catch (err) { /* مفيش نت أو الملف مش موجود — التطبيق هيشتغل باللي اتخزن */ }
    // ملفات قسم المقابلات زي المواضيع بالظبط
    try {
      const res = await fetch('./data/interview/index.json', { cache: 'no-cache' });
      const ivIdx = await res.json();
      const ivFiles = ['./data/interview/index.json', ...(ivIdx.categories || []).map(c => './' + c.file)];
      await Promise.all(ivFiles.map(f => cache.add(f).catch(() => {})));
    } catch (err) { /* نفس الكلام: نكمّل باللي اتخزن */ }
    // دروس النحو زي المواضيع: تتخزن كلها من أول تشغيل
    try {
      const res = await fetch('./data/grammar/index.json', { cache: 'no-cache' });
      const gIdx = await res.json();
      const gFiles = ['./data/grammar/index.json', ...(gIdx.lessons || []).map(l => './' + l.file)];
      await Promise.all(gFiles.map(f => cache.add(f).catch(() => {})));
    } catch (err) { /* نكمّل باللي اتخزن */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // data files: serve from cache instantly, refresh in background
  if (url.pathname.includes('/data/')) {
    e.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
        return hit || (await net) || new Response('{}', { headers: { 'Content-Type': 'application/json' } });
      })
    );
    return;
  }

  // مقاطع الصوت: من الكاش أول مرة تتشغّل، وبعد كده بتشتغل أوفلاين
  if (url.pathname.includes('/audio/')) {
    e.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => Response.error())
    );
    return;
  }

  // app shell: cache first, network fallback, then cached index.html for navigations
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
