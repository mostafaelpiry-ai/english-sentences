/* ---------- فيديو الدروس: مشغّل أنيميشن جوه التطبيق ----------
   بيقرا data/videos/<topic>.json، بيعرض الشخصية + الجملة + الترجمة،
   وبيشغّل صوت الجملة الحقيقي من ملفات التطبيق، مع طبقة رمشة اختيارية للشخصية. */
(function () {
  let box = null, audio = null, data = null, idx = 0, timer = null, paused = false;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function settings() {
    try { return JSON.parse(localStorage.getItem('eng6k.settings') || '{}') || {}; } catch (e) { return {}; }
  }
  function voice() {
    const s = settings();
    return s.appVoice || 'sara';
  }
  function ext() {
    return 'm4a';
  }
  function clipUrl(id) {
    const topic = String(id).startsWith('iv-') ? 'interview' : 'x';
    return 'audio/' + voice() + '/' + topic + '/' + id + '.' + ext();
  }

  function build() {
    box = document.createElement('div');
    box.className = 'vid';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', data.title || 'فيديو');
    box.innerHTML = `
      <div class="vid-stage">
        <div class="vid-glow"></div>
        <div class="vid-top"><span class="vid-badge">${esc(data.title || '')}</span>
          <span class="vid-step"></span></div>
        <div class="vid-cast"></div>
        <div class="vid-caption">
          <p class="vid-en"></p>
          <p class="vid-ar"></p>
          <p class="vid-tip"></p>
        </div>
      </div>
      <div class="vid-bar">
        <button class="vid-btn" id="vidPlay" aria-label="تشغيل/إيقاف">⏸</button>
        <div class="vid-prog"><i></i></div>
        <span class="vid-time">0:00</span>
        <button class="vid-btn" id="vidPrev" aria-label="اللي فات">⏮</button>
        <button class="vid-btn" id="vidNext" aria-label="اللي بعده">⏭</button>
        <button class="vid-btn vid-x" id="vidClose" aria-label="إغلاق">✕</button>
      </div>`;
    document.body.appendChild(box);
    document.body.classList.add('vid-open');
    audio = new Audio();
    audio.preload = 'auto';
    box.querySelector('#vidPlay').onclick = () => toggle();
    box.querySelector('#vidNext').onclick = () => go(idx + 1);
    box.querySelector('#vidPrev').onclick = () => go(idx - 1);
    box.querySelector('#vidClose').onclick = () => close();
    audio.onended = () => { if (!paused) go(idx + 1); };
  }

  let blinkTimer = null;

  function mountPortrait(pres) {
    const host = box.querySelector('.vid-cast');
    if (!host) return;
    host.classList.add('photo');
    const src = pres.base || pres.img;
    let html = '<div class="vid-photo"><img class="vp-base" src="' + src + '" alt="">';
    if (pres.eyesImg) html += '<img class="vp-eyes" src="' + pres.eyesImg + '" alt="" aria-hidden="true">';
    html += '</div>';
    host.innerHTML = html;
    if (pres.eyesImg) startBlink();
  }

  function startBlink() {
    clearTimeout(blinkTimer);
    const el = box && box.querySelector('.vp-eyes');
    if (!el) return;
    const loop = () => {
      if (!box) return;
      el.classList.add('on');
      setTimeout(() => { if (el) el.classList.remove('on'); }, 130);
      blinkTimer = setTimeout(loop, 2600 + Math.random() * 3200);
    };
    blinkTimer = setTimeout(loop, 1600 + Math.random() * 1800);
  }

  function paint() {
    const sc = data.scenes[idx] || {};
    const castEl = box.querySelector('.vid-cast');
    const en = box.querySelector('.vid-en');
    const ar = box.querySelector('.vid-ar');
    const tip = box.querySelector('.vid-tip');
    const step = box.querySelector('.vid-step');
    box.querySelector('.vid-prog i').style.width = Math.round(((idx + 1) / data.scenes.length) * 100) + '%';
    const lines = data.scenes.filter(s => s.type === 'line');
    if (sc.type === 'title' || sc.type === 'outro') {
      castEl.classList.add('wide');
      en.textContent = sc.title || '';
      ar.textContent = sc.sub || '';
      tip.textContent = '';
      step.textContent = '';
      mountPortrait(data.presenter);
    } else {
      castEl.classList.remove('wide');
      en.textContent = sc.en || '';
      ar.textContent = sc.ar || '';
      tip.textContent = sc.tip || '';
      step.textContent = (lines.findIndex(s => s.id === sc.id) + 1) + ' / ' + lines.length;
      mountPortrait(data.presenter);
    }
    box.classList.remove('swap');
    void box.offsetWidth;
    box.classList.add('swap');
    const secs = Number(sc.sec) || 9;
    box.querySelector('.vid-time').textContent = '0:' + String(Math.min(59, secs)).padStart(2, '0');
  }

  function go(i) {
    clearTimeout(timer);
    if (!data) return;
    if (i >= data.scenes.length) return finish();
    idx = Math.max(0, i);
    paint();
    const sc = data.scenes[idx];
    try { audio.pause(); } catch (e) {}
    if (sc.type === 'line' && sc.id) {
      audio.src = clipUrl(sc.id);
      const p = audio.play();
      if (p && p.catch) p.catch(() => { timer = setTimeout(() => go(idx + 1), (Number(sc.sec) || 9) * 1000); });
      timer = setTimeout(() => { if (idx < data.scenes.length) go(idx + 1); }, Math.max(6, Number(sc.sec) || 9) * 1000 + 1500);
    } else {
      audio.removeAttribute('src');
      timer = setTimeout(() => go(idx + 1), (Number(sc.sec) || 6) * 1000);
    }
  }

  function finish() {
    clearTimeout(timer);
    try { audio.pause(); } catch (e) {}
    idx = data.scenes.length - 1;
    paint();
    box.querySelector('.vid-en').textContent = 'خلص الفيديو';
    box.querySelector('.vid-ar').textContent = 'تقدر ترجع لأي جملة من قسم المقابلات';
  }

  function toggle() {
    paused = !paused;
    box.querySelector('#vidPlay').textContent = paused ? '▶' : '⏸';
    if (paused) { try { audio.pause(); } catch (e) {} clearTimeout(timer); }
    else { if (audio.src) { const p = audio.play(); if (p && p.catch) p.catch(() => {}); } timer = setTimeout(() => go(idx + 1), (Number((data.scenes[idx] || {}).sec) || 9) * 1000); }
  }

  function close() {
    clearTimeout(timer);
    clearTimeout(blinkTimer);
    try { audio.pause(); } catch (e) {}
    if (box && box.parentNode) box.parentNode.removeChild(box);
    document.body.classList.remove('vid-open');
    box = null; audio = null; data = null; idx = 0; paused = false;
  }

  async function open(topicId) {
    if (box) close();
    const id = topicId || 'interview';
    const res = await fetch('data/videos/' + id + '.json', { cache: 'no-cache' });
    if (!res.ok) return;
    data = await res.json();
    if (!data || !data.presenter || !Array.isArray(data.scenes) || !data.scenes.length) return;
    idx = 0; paused = false;
    build();
    go(0);
  }

  window.VideoKit = { open: open, close: close, isOpen: () => !!box };
})();
