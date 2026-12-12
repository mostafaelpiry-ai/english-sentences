const CACHE = 'eng6k-v192';
const SHELL = ['./', './index.html', './styles.css?v=202612156a', './video.js?v=202612156a', './cast-photo.js?v=202612156a', './app.js?v=202612156a', './manifest.webmanifest', './data/index.json', './data/search.json', './data/pron/pairs.json', './audio/manifest.json', './data/words.json', './data/videos/interview.json', './img/cast/mia.webp', './img/cast/mia-eyes.png', './img/cast/leo.webp', './img/cast/salma.webp', './img/cast/tiago.webp', './img/cast/hazem.webp', './img/cast/nadia.webp', './img/cast/adam2.webp', './img/cast/fatma.webp', './img/cast/hassan.webp', './img/cast/laila.webp', './img/cast/fares.webp', './img/cast/nagwa.webp', './img/cast/tyrese.webp', './img/cast/mei.webp', './img/cast/rami.webp', './img/cast/zoe.webp', './img/cast/youssef.webp', './data/cast-assets.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

/* بنجيب الملف من الشبكة ومتجاهلين كاش المتصفح (cache: 'reload') وبعدين نخزنه.
   من غير كده addAll ممكن يسدّد من كاش HTTP الطويل بتاع جيت هاب، فتتخزن بايتات قديمة
   جوه الكاش الجديد، وتفضل الصور القديمة ظاهرة مهما غيّرنا اسم الكاش. */
async function putFresh(cache, url) {
  const res = await fetch(new Request(url, { cache: 'reload' }));
  if (res && res.ok) await cache.put(url, res);
  return res;
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map((url) => putFresh(cache, url).catch(() => {})));
    // كل ملفات المواضيع تتخزن من أول تشغيل، ولو ملف فشل التثبيت بيكمّل عادي
    try {
      const res = await fetch('./data/index.json', { cache: 'no-cache' });
      const idx = await res.json();
      const files = (idx.topics || []).map(t => './' + t.file);
      await Promise.all(files.map(f => putFresh(cache, f).catch(() => {})));
    } catch (err) { /* مفيش نت أو الملف مش موجود — التطبيق هيشتغل باللي اتخزن */ }
    // ملفات قسم المقابلات زي المواضيع بالظبط
    try {
      const res = await fetch('./data/interview/index.json', { cache: 'no-cache' });
      const ivIdx = await res.json();
      const ivFiles = ['./data/interview/index.json', ...(ivIdx.categories || []).map(c => './' + c.file)];
      await Promise.all(ivFiles.map(f => putFresh(cache, f).catch(() => {})));
    } catch (err) { /* نفس الكلام: نكمّل باللي اتخزن */ }
    // القصص: الفهرس والقصص تتخزن من أول تشغيل
    try {
      const res = await fetch('./data/stories/index.json', { cache: 'no-cache' });
      const sIdx = await res.json();
      const sFiles = ['./data/stories/index.json', ...(sIdx.stories || []).map(t => './' + t.file)];
      await Promise.all(sFiles.map(f => putFresh(cache, f).catch(() => {})));
    } catch (err) { /* نكمّل باللي اتخزن */ }
    // نصوص القراءة: الفهرس والنصوص تتخزن من أول تشغيل
    try {
      const res = await fetch('./data/reading/index.json', { cache: 'no-cache' });
      const rIdx = await res.json();
      const rFiles = ['./data/reading/index.json', ...(rIdx.texts || []).map(t => './' + t.file)];
      await Promise.all(rFiles.map(f => putFresh(cache, f).catch(() => {})));
    } catch (err) { /* نكمّل باللي اتخزن */ }
    // مسار الدروس: الفهرس وملفات الدروس تتخزن من أول تشغيل
    try {
      const res = await fetch('./data/lessons/index.json', { cache: 'no-cache' });
      const lIdx = await res.json();
      const lFiles = ['./data/lessons/index.json', ...(lIdx.lessons || []).map(l => './' + l.file)];
      await Promise.all(lFiles.map(f => putFresh(cache, f).catch(() => {})));
    } catch (err) { /* نكمّل باللي اتخزن */ }
    // دروس النحو زي المواضيع: تتخزن كلها من أول تشغيل
    try {
      const res = await fetch('./data/grammar/index.json', { cache: 'no-cache' });
      const gIdx = await res.json();
      const gFiles = ['./data/grammar/index.json', ...(gIdx.lessons || []).map(l => './' + l.file)];
      await Promise.all(gFiles.map(f => putFresh(cache, f).catch(() => {})));
    } catch (err) { /* نكمّل باللي اتخزن */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => /^eng6k-v\d+$/.test(k) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* التطبيق بيسأل: إنت شغال بأنهي كاش؟ بنرد عشان يظهر رقم النسخة في الإعدادات */
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'sw-version') return;
  if (e.source) e.source.postMessage({ type: 'sw-version', cache: CACHE });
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

  // مقاطع الصوت: كاش التنزيل الكامل الأول، بعدين كاش أول تشغيل، بعدين النت
  if (url.pathname.includes('/audio/')) {
    e.respondWith((async () => {
      // طلب تنزيل كامل من الإعدادات: متخزّنوش هنا، التطبيق بيحفظه في كاش منفصل
      if (req.headers.get('x-offline-dl')) return fetch(req);
      const key = new Request(url.origin + url.pathname);
      const dl = await caches.open('eng6k-audio');
      const hitDl = await dl.match(key);
      if (hitDl) return hitDl;
      const cache = await caches.open(CACHE);
      const hit = await cache.match(key);
      if (hit) return hit;
      const res = await fetch(key);
      if (res && res.status === 200) {
        const copy = res.clone();
        cache.put(key, copy).catch(() => {});
      }
      return res;
    })().catch(() => Response.error()));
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
