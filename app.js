/* جمل إنجليزي — تطبيق تعلّم جمل إنجليزي بالعربي */
'use strict';

const LS = {
  fav: 'eng6k.fav', learned: 'eng6k.learned', settings: 'eng6k.settings',
  srs: 'eng6k.srs', streak: 'eng6k.streak', interview: 'eng6k.interview',
  grammar: 'eng6k.grammar', lessons: 'eng6k.lessons', reading: 'eng6k.reading', mine: 'eng6k.mine', pron: 'eng6k.pron', errors: 'eng6k.errors', challenge: 'eng6k.challenge', stats: 'eng6k.stats', goal: 'eng6k.goal', place: 'eng6k.place', last: 'eng6k.last',
};

const state = {
  index: [],
  topics: {},        // topicId -> {meta, sentences}
  order: [],         // topic ids in display order
  fav: new Set(),
  learned: new Set(),
  settings: { voiceURI: '', appVoice: '', rate: 1, newPerDay: 10, reverse: false, level: 'all' },
  audio: { voices: [], byText: new Map(), el: null, ext: 'm4a' },
  srs: {},           // sentenceId -> {box, due, seen, lapses}
  streak: {},        // {current, best, lastDay, todayCount, goal}
  voices: [],
  speechOK: false,
  englishVoice: false,
  loadingTopics: 0,
  searchQuery: '',
  searchIdx: [],     // [id, topic, enN, arN] من data/search.json
  topicMap: new Map(),
  iv: { index: null, cats: {}, loading: false },
  ivMock: null,          // جلسة المقابلة التجريبية الجارية (في الذاكرة بس)
  ivSetup: { count: 5, seconds: 90 },
  interview: { track: 'general', answers: {}, ready: [], fav: [], sessions: [] },
  gr: { index: null, lessons: {}, progress: {}, loading: false },
  lessonIndex: null, lessonCache: {}, lessons: { done: [], last: '' }, lessonsLoaded: false,
  reading: { index: null, texts: {}, done: {}, loaded: false },
  mine: [],           // جمل المستخدم نفسه — في localStorage بس، مش في data/
  pron: { index: null, progress: {}, loading: false },
  playRate: 1,        // سرعة النطق الحالية (0.7 / 1 / 1.25)
  red: null,          // قاموس الاختصارات
  errors: [],         // دفتر الغلط: {id, mode, given, correct, at} — آخر 300
  review: { queue: [], i: 0, revealed: false },
  practice: { mode: 'listen', source: 'review', item: null, challenge: null },
  challenge: { day: '', best: 0, last: null, history: [], week: { start: '', count: 0, goal: 30 } },
  stats: { modes: {}, days: {} },
  goal: { date: '', label: '', daily: 0 },
  place: { done: false, level: '', score: 0, at: '', result: '' },
  expanded: new Set(),
};

const $ = (s, r = document) => r.querySelector(s);

/* ---------- install (PWA) ---------- */
let installPrompt = null;      // the deferred beforeinstallprompt event
const inAppBrowser = /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|Twitter/i.test(navigator.userAgent);
function isStandalone() {
  if (new URLSearchParams(location.search).get('installed') === '1') return true; // بريفيو للاختبار بس
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  if (location.hash.startsWith('#/install')) renderInstall();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  if (location.hash.startsWith('#/install')) renderInstall();
});
const main = $('#main');

/* ---------- storage ---------- */
function loadStorage() {
  try {
    state.fav = new Set(JSON.parse(localStorage.getItem(LS.fav) || '[]'));
    state.learned = new Set(JSON.parse(localStorage.getItem(LS.learned) || '[]'));
    const s = JSON.parse(localStorage.getItem(LS.settings) || '{}');
    if (s && typeof s === 'object') {
      if (typeof s.voiceURI === 'string') state.settings.voiceURI = s.voiceURI;
      if (typeof s.appVoice === 'string') state.settings.appVoice = s.appVoice;
      if (typeof s.rate === 'number') state.settings.rate = Math.min(1.3, Math.max(0.5, s.rate));
      if (typeof s.newPerDay === 'number') state.settings.newPerDay = Math.min(50, Math.max(1, Math.round(s.newPerDay)));
      if (typeof s.reverse === 'boolean') state.settings.reverse = s.reverse;
      if (typeof s.level === 'string' && ['all', 'A1', 'A2', 'B1', 'B2', 'C1'].includes(s.level)) state.settings.level = s.level;
    }
    const iv = JSON.parse(localStorage.getItem(LS.interview) || '{}');
    if (iv && typeof iv === 'object') {
      if (typeof iv.track === 'string' && IV_TRACKS.some(t => t.id === iv.track)) state.interview.track = iv.track;
      if (iv.answers && typeof iv.answers === 'object') state.interview.answers = iv.answers;
      if (Array.isArray(iv.ready)) state.interview.ready = iv.ready;
      if (Array.isArray(iv.fav)) state.interview.fav = iv.fav;
      if (Array.isArray(iv.sessions)) state.interview.sessions = iv.sessions;
    }
    const mine = JSON.parse(localStorage.getItem(LS.mine) || '[]');
    if (Array.isArray(mine)) state.mine = mine.filter(x => x && typeof x === 'object' && typeof x.en === 'string' && typeof x.ar === 'string' && typeof x.id === 'string').map(x => ({ ...x, source: 'mine' }));
    chLoad();
    stLoad();
    goalLoad();
    plLoad();
    const errs = JSON.parse(localStorage.getItem(LS.errors) || '[]');
    if (Array.isArray(errs)) state.errors = errs.filter(e => e && typeof e === 'object' && typeof e.mode === 'string').slice(0, ERR_CAP);
    const pr = JSON.parse(localStorage.getItem(LS.pron) || '{}');
    if (pr && typeof pr === 'object' && !Array.isArray(pr)) state.pron.progress = pr;
    const gr = JSON.parse(localStorage.getItem(LS.grammar) || '{}');
    if (gr && typeof gr === 'object' && !Array.isArray(gr)) state.gr.progress = gr;
    const last = localStorage.getItem(LS.last) || '';
    if (last) state.lastTopic = last;
  } catch (e) { /* ignore corrupt storage */ }
}
function saveFav() { localStorage.setItem(LS.fav, JSON.stringify([...state.fav])); }
function saveLearned() { localStorage.setItem(LS.learned, JSON.stringify([...state.learned])); }
function saveSettings() { localStorage.setItem(LS.settings, JSON.stringify(state.settings)); }
function saveInterview() { localStorage.setItem(LS.interview, JSON.stringify(state.interview)); }
function saveGrammar() { localStorage.setItem(LS.grammar, JSON.stringify(state.gr.progress)); }
function saveMine() { localStorage.setItem(LS.mine, JSON.stringify(state.mine)); }

/* ---------- قسم المقابلات ---------- */
const IV_TRACKS = [
  { id: 'general', title: 'عام' },
  { id: 'accounting', title: 'محاسبة' },
  { id: 'developer', title: 'مبرمج' },
  { id: 'sales', title: 'مبيعات' },
  { id: 'customer-service', title: 'خدمة عملاء' },
];
function ivTrackTitle(id) { const t = IV_TRACKS.find(x => x.id === id); return t ? t.title : id; }
async function loadIvCategory(id) {
  if (state.iv.cats[id]) return state.iv.cats[id];
  const res = await fetch(`data/interview/${id}.json`);
  if (!res.ok) throw new Error('interview ' + id);
  const data = await res.json();
  state.iv.cats[id] = data;
  for (const q of (data.questions || [])) registerAudioText(q.q, q.id);
  for (const p of (data.phrases || [])) registerAudioText(p.en, p.id);
  return data;
}
async function loadInterview() {
  if (state.iv.index) return state.iv.index;
  if (!state.iv.loading) {
    state.iv.loading = true;
    try {
      const res = await fetch('data/interview/index.json');
      if (!res.ok) throw new Error('interview index');
      state.iv.index = await res.json();
      await Promise.all(state.iv.index.categories.map(c => loadIvCategory(c.id).catch(() => null)));
    } catch (e) {
      state.iv.index = { categories: [], tracks: [], total: 0 };
    } finally {
      state.iv.loading = false;
    }
  }
  return state.iv.index;
}
function ivCategoryItems(catId) {
  const c = state.iv.cats[catId];
  if (!c) return [];
  return c.id === 'phrases' ? (c.phrases || []) : (c.questions || []);
}
function ivItemsForTrack(catId, track) {
  const items = ivCategoryItems(catId);
  if (catId === 'phrases') return items;
  return items.filter(q => (q.tracks || []).includes(track));
}
function ivReadyIn(catId, track) {
  const ready = new Set(state.interview.ready);
  return ivItemsForTrack(catId, track).filter(q => ready.has(q.id)).length;
}
function ivTotalForTrack(track) {
  const idx = state.iv.index;
  if (!idx) return 0;
  return idx.categories.reduce((n, c) => n + ivItemsForTrack(c.id, track).length, 0);
}

/* ---------- helpers ---------- */
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/* تطبيع النص العربي للبحث: نشيل التشكيل والتطويل ونوحّد الحروف المتشابهة */
const AR_MAP = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ة': 'ه', 'ى': 'ي', 'ؤ': 'و', 'ئ': 'ي' };
function normAr(s) {
  return String(s)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱةىؤئ]/g, c => AR_MAP[c]);
}

function topicTitle(id) {
  const m = state.index.find(t => t.id === id);
  return m ? m.title : '';
}
function allSentences() {
  const out = [];
  for (const id of state.order) {
    const t = state.topics[id];
    if (t) for (const s of t.sentences) out.push({ ...s, topic: id });
  }
  return out;
}
function totalCount() {
  return state.index.reduce((n, t) => n + (state.topics[t.id] ? state.topics[t.id].sentences.length : t.count || 0), 0);
}
function loadedCount() {
  return state.order.reduce((n, id) => n + (state.topics[id] ? state.topics[id].sentences.length : 0), 0);
}
function levelMatch(s) {
  const lvl = state.settings.level;
  return !lvl || lvl === 'all' || !s.level || s.level === lvl;
}
function topicVisibleCount(t) {
  const lvl = state.settings.level;
  if (!lvl || lvl === 'all') return state.topics[t.id] ? state.topics[t.id].sentences.length : (t.count || 0);
  const data = state.topics[t.id];
  if (data) return data.sentences.filter(levelMatch).length;
  return (t.levels && t.levels[lvl]) || 0;
}
function learnedIn(topicId) {
  const t = state.topics[topicId];
  if (!t) return 0;
  return t.sentences.filter(s => state.learned.has(s.id)).length;
}

/* ---------- speech ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(navigator.userAgent);
function voiceInstallSteps() {
  if (isIOS) {
    return 'ثبّت صوت إنجليزي من: الإعدادات ← إمكانية الوصول ← المحتوى المنطوق ← الأصوات ← English، وبعدين افتح التطبيق تاني.';
  }
  if (isAndroid) {
    return 'ثبّت صوت إنجليزي من: الإعدادات ← النظام ← اللغات ← تحويل النص إلى كلام ← ثبّت English، وبعدين افتح التطبيق تاني.';
  }
  return 'مفيش صوت إنجليزي على الجهاز ده. ثبّت صوت إنجليزي من إعدادات النظام (الأصوات أو تحويل النص إلى كلام)، وبعدين افتح التطبيق تاني.';
}
function initSpeech() {
  if (!('speechSynthesis' in window)) { state.speechOK = false; updateVoiceWarn(); return; }
  state.speechOK = true;
  const pick = () => {
    const all = window.speechSynthesis.getVoices() || [];
    state.voices = all.filter(v => /^en([-_]|$)/i.test(v.lang || ''));
    state.englishVoice = state.voices.length > 0;
    renderVoiceSelect();
    updateVoiceWarn();
  };
  pick();
  window.speechSynthesis.onvoiceschanged = pick;
  setTimeout(pick, 600);
}
function currentVoice() {
  if (!state.voices.length) return null;
  const want = state.settings.voiceURI;
  return state.voices.find(v => v.voiceURI === want) || state.voices.find(v => /en[-_]US/i.test(v.lang)) || state.voices[0];
}
/* ---------- صوت التطبيق: ملفات جاهزة، وصوت الجهاز بديل ---------- */
function registerAudioText(text, id) {
  const t = String(text || '').trim();
  if (t && id) state.audio.byText.set(t, id);
}
function clipUrl(id) {
  const v = state.settings.appVoice;
  if (!v || !id) return null;
  const topic = String(id).startsWith('iv-') ? 'interview' : topicOfId(id);
  if (!topic) return null;
  return `audio/${v}/${topic}/${id}.${state.audio.ext || 'm4a'}`;
}
function audioEl() {
  if (!state.audio.el) {
    const a = new Audio();
    a.preload = 'none';
    state.audio.el = a;
  }
  return state.audio.el;
}
async function loadAudioIndex() {
  loadAudioManifest().catch(() => {});
  try {
    const res = await fetch('audio/index.json', { cache: 'no-cache' });
    const data = await res.json();
    state.audio.voices = Array.isArray(data.voices) ? data.voices : [];
    if (typeof data.ext === 'string') state.audio.ext = data.ext;
    if (!state.settings.appVoice && data.default) state.settings.appVoice = data.default;
  } catch (e) { state.audio.voices = []; }
}
function setMouthTalking(on) {
  const list = document.querySelectorAll('.mouth');
  for (let i = 0; i < list.length; i++) list[i].classList.toggle('talking', !!on);
  const chars = document.querySelectorAll('.pron-char-img');
  for (let i = 0; i < chars.length; i++) chars[i].classList.toggle('talking', !!on);
  castSpeak(!!on);
}
function playClip(url, text, btn, rate) {
  const a = audioEl();
  try { a.pause(); } catch (e) {}
  setMouthTalking(false);
  a.onended = a.onerror = null;
  a.src = url;
  a.playbackRate = Math.min(2, Math.max(0.5, rate || state.settings.rate || 1));
  a.preservesPitch = true;
  if (btn) btn.classList.add('on');
  let failed = false;
  const fail = () => {
    if (failed) return;
    failed = true;
    setMouthTalking(false);
    if (btn) btn.classList.remove('on');
    a.onerror = null;
    if (text) speakDevice(text, btn, rate); // الملف مش موجود أو الشبكة قطعت
  };
  a.onended = () => { if (btn) btn.classList.remove('on'); setMouthTalking(false); };
  a.onerror = fail;
  a.onpause = () => setMouthTalking(false);
  setMouthTalking(true);
  const p = a.play();
  if (p && p.catch) p.catch(fail);
}
function speak(text, btn, rate) {
  const id = state.audio.byText.get(String(text || '').trim());
  const url = clipUrl(id);
  if (url) return playClip(url, text, btn, rate);
  return speakDevice(text, btn, rate);
}
function speakDevice(text, btn, rate) {
  if (!state.speechOK) return;
  if (!state.englishVoice) { updateVoiceWarn(true); return; }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = currentVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = 'en-US'; }
    u.rate = rate || state.settings.rate;
    u.pitch = 1;
    if (btn) btn.classList.add('on');
    u.onstart = () => setMouthTalking(true);
    u.onend = u.onerror = () => { setMouthTalking(false); if (btn) btn.classList.remove('on'); };
    window.speechSynthesis.speak(u);
  } catch (e) { /* device refused speech */ }
}
function updateVoiceWarn(flash) {
  const el = $('#voiceWarn');
  if (!state.speechOK) {
    el.hidden = false;
    el.textContent = 'المتصفح ده مش بيدعم النطق الآلي، بس الصوت هيشتغل عادي من ملفات التطبيق الجاهزة.';
    return;
  }
  if (!state.englishVoice) {
    el.hidden = false;
    el.textContent = 'صوت الجهاز مش متاح على المتصفح ده، بس التطبيق بيشغّل الصوت من ملفاته الجاهزة — كل جملة عندها ملف صوت. (لو عايز تسمع بصوت الجهاز كمان: ' + voiceInstallSteps() + ')';
    return;
  }
  el.hidden = true;
  if (flash) {
    el.hidden = false;
    el.textContent = 'مش لاقي صوت إنجليزي دلوقتي. جرّب تقفل التطبيق وتفتحه تاني.';
    setTimeout(() => { el.hidden = true; }, 5000);
  }
}
function renderVoiceSelect() {
  const sel = $('#voiceSelect');
  if (!sel) return;
  if (!state.speechOK) { sel.innerHTML = '<option>النطق مش متاح على الجهاز</option>'; sel.disabled = true; return; }
  if (!state.voices.length) { sel.innerHTML = '<option>مفيش صوت إنجليزي</option>'; sel.disabled = true; return; }
  sel.disabled = false;
  const cur = currentVoice();
  sel.innerHTML = state.voices.map(v =>
    `<option value="${esc(v.voiceURI)}"${cur && v.voiceURI === cur.voiceURI ? ' selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`
  ).join('');
}

/* ---------- data loading ---------- */
async function boot() {
  loadStorage();
  loadSrs();
  loadStreak();
  initSpeech();
  const photos = window.PhotoCast?.load().catch(() => null);
  try {
    const res = await fetch('data/index.json', { cache: 'no-cache' });
    const data = await res.json();
    state.index = data.topics || [];
    state.order = state.index.map(t => t.id);
    try {
      const sres = await fetch('data/search.json', { cache: 'no-cache' });
      state.searchIdx = await sres.json();
      if (!Array.isArray(state.searchIdx)) state.searchIdx = [];
      state.topicMap = new Map(state.searchIdx.map(r => [r[0], r[1]]));
    } catch (e) { state.searchIdx = []; }
    ensureMineTopic();
    await loadGrammarIndex();
    await loadAudioIndex();
    loadTotals().catch(() => {});
  } catch (e) {
    main.innerHTML = '<div class="empty"><span class="big">⚠️</span>مش قادر أحمّل البيانات. اتأكد إن النت شغال وافتح التطبيق تاني.</div>';
    return;
  }
  await photos;
  render();
  // باقي المواضيع بتتحمّل في الخلفية وقت ما المتصفح فاضي، مش على حساب أول رسمة
  idleLoadTopics();
}

/* ---------- تحميل على الطلب ---------- */
function topicOfId(id) {
  const i = String(id).lastIndexOf('-');
  return i > 0 ? String(id).slice(0, i) : null;
}
async function ensureTopicsFor(topicIds) {
  const uniq = [...new Set(topicIds.filter(Boolean))]
    .filter(t => state.index.some(m => m.id === t) && !state.topics[t]);
  if (!uniq.length) return;
  await Promise.all(uniq.map(t => loadTopic(t)));
}
function idleLoadTopics() {
  const pending = state.index.map(t => t.id);
  let i = 0;
  const schedule = () => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(step, { timeout: 2000 });
    else setTimeout(step, 150);
  };
  const step = () => {
    while (i < pending.length && state.topics[pending[i]]) i++;
    if (i >= pending.length) return;
    const id = pending[i++];
    loadTopic(id).then(() => {
      if (location.hash === '' || location.hash === '#/' || location.hash === '#') renderHomeCounts();
      schedule();
    }).catch(() => schedule());
  };
  schedule();
}

async function loadTopic(id) {
  if (state.topics[id]) return state.topics[id];
  const meta = state.index.find(t => t.id === id);
  if (!meta) return null;
  try {
    const res = await fetch(meta.file, { cache: 'no-cache' });
    const data = await res.json();
    state.topics[id] = {
      meta,
      sentences: (data.sentences || []).map(s => ({ ...s, _arN: normAr(s.ar), _enN: String(s.en).toLowerCase() })),
    };
    for (const s of state.topics[id].sentences) registerAudioText(s.en, s.id);
    return state.topics[id];
  } catch (e) {
    state.topics[id] = { meta, sentences: [], failed: true };
    return state.topics[id];
  }
}

/* ---------- رسم على دفعات ---------- */
function renderBatched(container, items, cardFn, opts = {}) {
  const chunk = opts.chunk || 40;
  let shown = 0, loading = false, io = null;
  container.innerHTML = '<div class="batch-list"></div><div class="batch-sentinel"></div>';
  const listEl = container.querySelector('.batch-list');
  const sentinel = container.querySelector('.batch-sentinel');
  const append = async () => {
    if (loading || shown >= items.length) return;
    loading = true;
    const slice = items.slice(shown, shown + chunk);
    if (opts.prepare) { try { await opts.prepare(slice); } catch (e) { /* كمّل باللي متحمّل */ } }
    listEl.insertAdjacentHTML('beforeend', slice.map(cardFn).join(''));
    shown += slice.length;
    loading = false;
    wireSentenceCards(listEl);
    if (shown >= items.length) {
      if (io) io.disconnect();
      if (sentinel.parentNode) sentinel.remove();
    }
  };
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      if (entries.some(e => e.isIntersecting)) append();
    }, { rootMargin: '400px' });
    io.observe(sentinel);
  }
  append();
  return { append, shown: () => shown };
}
function topicOf(id) {
  return state.topicMap.get(id) || topicOfId(id);
}

/* ---------- rendering ---------- */
function setHeader(title, sub, showBack) {
  $('#screenTitle').textContent = title;
  $('#screenSub').textContent = sub;
  $('#backBtn').hidden = !showBack;
  const logo = document.querySelector('.logo');
  if (logo) logo.style.display = showBack ? 'none' : 'grid';
}
function setTab(tab) {
  document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
}
function render() {
  const hash = location.hash || '#/';
  if (state.ivMock && !hash.startsWith('#/interview/mock')) ivMockLeave();
  const parts = hash.replace(/^#\/?/, '').split('/');
  const view = parts[0] || '';
  window.scrollTo(0, 0);
  const mEl = document.querySelector('main');
  if (mEl) { mEl.classList.remove('page-in'); void mEl.offsetWidth; mEl.classList.add('page-in'); }
  if (view === 'topic' && parts[1]) return renderTopic(decodeURIComponent(parts[1]));
  if (view === 'search') return renderSearch();
  if (view === 'fav') return renderFav();
  if (view === 'review') return renderReview();
  if (view === 'practice') return renderPractice();
  if (view === 'interview') return renderInterview(parts.slice(1).join('/'));
  if (view === 'grammar') return renderGrammar(parts.slice(1));
  if (view === 'path') return renderPath();
  if (view === 'reading') return renderReadingRoute(parts.slice(1));
  if (view === 'stories') return renderStoriesRoute(parts.slice(1));
  if (view === 'lesson' && parts[1]) return renderLessonRoute(decodeURIComponent(parts[1]));
  if (view === 'mine') return renderMineRoute(parts.slice(1));
  if (view === 'pron') return renderPronRoute(parts.slice(1));
  if (view === 'fast') return renderFastRoute(parts.slice(1));
  if (view === 'mistakes') return renderMistakes();
  if (view === 'challenge') return renderChallenge();
  if (view === 'stats') return renderStats();
  if (view === 'place') return renderPlace();
  if (view === 'install') return renderInstall();
  return renderHome();
}

function goalPct() {
  const g = state.streak.goal || 10;
  return Math.min(100, Math.round(((state.streak.todayCount || 0) / g) * 100));
}
async function loadTotals() {
  try {
    const [li, ri, si] = await Promise.all([
      fetch('data/lessons/index.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => null),
      fetch('data/reading/index.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => null),
      fetch('data/stories/index.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => null),
    ]);
    state.totals = {
      lessons: (li && (li.lessons || []).length) || 0,
      reading: (ri && (ri.texts || []).length) || 0,
      stories: (si && (si.stories || []).length) || 0,
    };
    if (!location.hash || location.hash === '#/') renderHome();
  } catch (e) { /* الأرقام هتفضل على الافتراضي */ }
}
function totals() { return state.totals || { lessons: 16, reading: 3, stories: 2 }; }
function journeyLine() {
  const ls = lessonsState();
  const rd = readingState();
  const doneL = (ls.done || []).length;
  const doneR = Object.keys(rd.done || {}).filter(k => /^R/.test(k)).length;
  const doneS = Object.keys(rd.done || {}).filter(k => /^S/.test(k)).length;
  return `<a class="journey" href="#/path">
    <span class="j-line"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h5v13H4z"/><path d="M9.5 5.5h5v14h-5z"/><path d="M15 7h5v12h-5z"/></svg> الدروس <b>${doneL}</b>/${totals().lessons}</span>
    <span class="j-dot">·</span>
    <span class="j-line"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6a2 2 0 0 1 2-2h5v14H6a2 2 0 0 0-2 2z"/><path d="M20 6a2 2 0 0 0-2-2h-5v14h5a2 2 0 0 1 2 2z"/></svg> القراءة <b>${doneR}</b>/${totals().reading}</span>
    <span class="j-dot">·</span>
    <span class="j-line"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4.5h12v15H6z"/><path d="M15 4.5v6l-2-1.6-2 1.6v-6"/></svg> القصص <b>${doneS}</b>/${totals().stories}</span>
  </a>`;
}
function renderHome() {
  setHeader('جمل إنجليزي', 'جمل من الحياة الحقيقية بالعربي', false);
  setTab('home');
  const learned = state.learned.size;
  const total = totalCount();
  const pct = total ? Math.round((learned / total) * 100) : 0;
  main.innerHTML = `
    ${castStage('home', { caption: mascotLine() })}
    <a class="btn-primary" href="${continueHash()}">كمّل من آخر جملة</a>
    <div class="home-chips">
      <span class="hchip"><b id="streakN">${state.streak.current || 0}</b> يوم</span>
      <span class="hchip"><b id="goalTxt">${state.streak.todayCount || 0}/${state.streak.goal || 10}</b> النهارده</span>
      <span class="hchip"><b id="dueN">${dueToday()}</b> مراجعة</span>
    </div>
    <div class="goal-line"><i id="goalFill" style="width:${goalPct()}%"></i></div>
    <h2 class="sec">المواضيع (${visibleTopics().length})</h2>
    <div class="topics" id="topicGrid">${visibleTopics().map(topicCard).join('')}</div>
    <h2 class="sec">المزيد</h2>
    <div class="more-stack">
      ${mineHomeCard()}
      ${lessonHomeCard()}
      ${readingHomeCard()}
      ${storiesHomeCard()}
      ${grammarHomeCard()}
      ${goalHomeCard()}
      ${chHomeCard()}
      ${mistakesHomeCard()}
      <a class="gram-card" href="#/fast/glossary">
        <span class="gc-icon">🏃</span>
        <span class="gc-body">
          <span class="gc-title">الاختصارات والكلام السريع</span>
          <span class="gc-sub">gonna · wanna · gotta · lemme · didja — وتمرين بالسرعة الطبيعية</span>
        </span>
        <span class="gc-arrow">›</span>
      </a>
    </div>
    <p class="sticky-note">اضغط على أي موضوع تشوف جمله. علامة ✓ معناها اتعلمتها، والنجمة تحفظها في المفضلة. وفي أي جملة، دوس على الكلمة الإنجليزية اللي مش عارفها يطلعلك معناها ونطقها.</p>
  `;
}
let pendingSearch = '';
const TOPIC_ICONS = {
  greetings: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h16v11H12l-5 4v-4H4z"/></svg>',
  smalltalk: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M16 9.5h2.5a2.5 2.5 0 0 1 0 5H16"/></svg>',
  polite: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/></svg>',
  travel: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 4.5 12 3l1.5 1.5v4L21 12v2l-7.5-1.5v4L16 19v2l-4-1.5L8 21v-2l2.5-2.5v-4L3 14v-2l7.5-3.5z"/></svg>',
  airport: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v9"/><path d="M8.5 7.5 12 4l3.5 3.5"/><path d="M4 17l8 3 8-3"/></svg>',
  hotel: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18V8"/><path d="M3 14h18v4"/><path d="M21 14v-3"/><path d="M6.5 14v-3h5v3"/></svg>',
  restaurant: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v7a2 2 0 0 0 4 0V3"/><path d="M10 10v11"/><path d="M16 3v18"/><path d="M16 3c2 1.5 2 5 0 6"/></svg>',
  shopping: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  market: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h16l-1.6 10H5.6z"/><path d="M8.5 9 11 4"/><path d="M15.5 9 13 4"/><path d="M9.5 12.5v3.5"/><path d="M14.5 12.5v3.5"/></svg>',
  money: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
  doctor: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4.5 9 4l1.8 4-2 1.5a10 10 0 0 0 5.7 5.7L16 13.4l4 1.8-.5 2.5a2 2 0 0 1-2.2 1.6C10.6 18.4 5.6 13.4 4.9 6.7A2 2 0 0 1 6.5 4.5z"/></svg>',
  work: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7.5" width="18" height="12" rx="2"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5"/><path d="M3 12.5h18"/></svg>',
  directions: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>',
  emergency: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 21 20H3z"/><path d="M12 10v5"/><circle cx="12" cy="17.4" r=".7"/></svg>',
  feelings: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2"/><circle cx="9.5" cy="10" r=".7"/><circle cx="14.5" cy="10" r=".7"/></svg>',
  complaints: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h16v11H12l-5 4v-4H4z"/><path d="M12 8.5v4"/><circle cx="12" cy="14.6" r=".7"/></svg>',
  time: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.5 2"/></svg>',
  transport: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4.5" width="16" height="12" rx="2"/><path d="M4 11h16"/><circle cx="8" cy="19" r="1.6"/><circle cx="16" cy="19" r="1.6"/></svg>',
  housing: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/></svg>',
  email: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/></svg>',
};
function topicIcon(id) { return TOPIC_ICONS[id] || TOPIC_ICONS.greetings; }

function topicCard(t) {
  const n = topicVisibleCount(t);
  const d = learnedIn(t.id);
  const pct = n ? Math.round((d / n) * 100) : 0;
  return `<a class="topic" href="#/topic/${encodeURIComponent(t.id)}">
    <span class="ring" style="transform:scaleY(${pct / 100})"></span>
    <span class="emoji">${topicIcon(t.id)}</span>
    <span class="name">${esc(t.title)}</span>
    <span class="count">${n} جملة${d ? ` · <span class="done">اتعلمت ${d}</span>` : ''}</span>
  </a>`;
}
function visibleTopics() {
  return state.index.filter(t => t.id !== MINE_TOPIC && topicVisibleCount(t) > 0);
}
function renderHomeCounts() {
  const grid = $('#topicGrid');
  if (grid) {
    grid.innerHTML = visibleTopics().map(topicCard).join('');
    if (!grid.dataset.tapBound) {
      grid.dataset.tapBound = '1';
      grid.addEventListener('pointerdown', (e) => {
        const t = e.target.closest('.topic');
        if (!t) return;
        t.classList.remove('tapped');
        void t.offsetWidth;
        t.classList.add('tapped');
        setTimeout(() => t.classList.remove('tapped'), 460);
      });
    }
  }
  const l = $('#learnedN'), tt = $('#totalN'), p = $('#pctN'), b = $('#barFill');
  if (l && tt && p && b) {
    const total = totalCount(), learned = state.learned.size;
    l.textContent = learned; tt.textContent = total;
    const pct = total ? Math.round((learned / total) * 100) : 0;
    p.textContent = pct + '%'; b.style.width = pct + '%';
  }
  const dn = $('#dueN'), nn = $('#newN');
  if (dn) dn.textContent = dueToday();
  if (nn) nn.textContent = Math.min(newLeft(), state.settings.newPerDay || 10);
  const sn = $('#streakN'), gt = $('#goalTxt'), gf = $('#goalFill');
  if (sn) sn.textContent = state.streak.current || 0;
  if (gt) gt.textContent = `${state.streak.todayCount || 0}/${state.streak.goal || 10}`;
  if (gf) gf.style.width = goalPct() + '%';
}

async function renderTopic(id) {
  const meta = state.index.find(t => t.id === id);
  if (!meta) { location.hash = '#/'; return; }
  setTab('');
  const data = state.topics[id] || await loadTopic(id);
  const list = data.sentences.filter(levelMatch);
  state.lastTopic = id;
  try { localStorage.setItem(LS.last, id); } catch (e) { /* تخزين ممتلئ */ }
  setHeader(meta.title, `${list.length} جملة · ${learnedIn(id)} اتعلمتها`, true);
  if (!list.length) {
    main.innerHTML = '<div class="empty"><span class="big">🔎</span>مفيش جمل بالمستوى ده في الموضوع ده.</div>';
    return;
  }
  main.innerHTML = `${castStage(id)}<div id="sentList"></div>`;
  renderBatched($('#sentList'), list, s => sentenceCard(s, id));
}

function sentenceCard(s, topicId) {
  const learned = state.learned.has(s.id);
  const fav = state.fav.has(s.id);
  const open = state.expanded.has(s.id) || isLeech(s.id) || isSuspended(s.id);
  return `<article class="sent${learned ? ' learned' : ''}" data-id="${esc(s.id)}">
    <div class="sent-head">
      <div class="sent-txt" data-act="toggle">
        <div class="en" dir="ltr">${wordify(s.en)}</div>
        <div class="ar">${esc(s.ar)}${s.level ? ` <span class="tag lvl">${esc(s.level)}</span>` : ''}</div>
      </div>
      <div class="sent-actions">
        <button class="mini play" data-act="play" aria-label="اسمع النطق" ${state.englishVoice ? '' : 'disabled'}>🔊</button>
        <button class="mini rate" data-act="rate" aria-label="سرعة النطق">${rateLabel()}</button>
        <button class="mini${fav ? ' on' : ''}" data-act="fav" aria-label="المفضلة">${fav ? '★' : '☆'}</button>
        <button class="mini${learned ? ' on' : ''}" data-act="learned" aria-label="اتعلمتها">${learned ? '✓' : '○'}</button>
        ${isMine(s) ? '<button class="mini del" data-act="del" aria-label="امسح الجملة">🗑</button>' : ''}
      </div>
    </div>
    <div class="detail" ${open ? '' : 'hidden'}>
      ${s.ipa ? `<div class="note"><h4>النطق</h4><p class="ipa" dir="ltr">${esc(s.ipa)}</p></div>` : ''}
      ${s.pron ? `<div class="note"><h4>كلمات صعبة</h4><p>${esc(s.pron)}</p></div>` : ''}
      ${(s.grammar || lessonLinkHTML(s.en)) ? `<div class="note"><h4>القاعدة</h4>${s.grammar ? `<p>${esc(s.grammar)}</p>` : ''}${lessonLinkHTML(s.en)}</div>` : ''}
      ${s.usage ? `<div class="note"><h4>امتى تقولها</h4><p>${esc(s.usage)}</p></div>` : ''}
      ${SR ? `<div class="mic-row">
        <button class="mini mic" data-act="mic" aria-label="جرّب نطقك">🎤</button>
        <span class="mic-hint">جرّب تنطقها — المتصفح هو اللي بيسمع، وممكن يحتاج نت</span>
      </div>
      <div class="mic-result"></div>` : ''}
      ${shadowHTML(s.en)}
      ${fastOf(s.en) ? `<div class="note fast-note"><h4>بسرعة</h4><p class="fast-en" dir="ltr">${esc(fastOf(s.en))}</p><button class="mini play" data-act="playfast" aria-label="اسمع بسرعة">🔊</button></div>` : ''}
      ${isMine(s) ? '' : `<span class="tag">${esc(topicTitle(topicId) || '')}</span>`}${isMine(s) ? '<span class="tag mine">من عندك</span>' : ''}
      ${isMine(s) ? '' : `<a class="lesson-link copy-link" href="#/mine/new" data-act="copy">خدها من هنا وابدأ منها</a>`}
      ${leechHTML(s.id)}
    </div>
  </article>`;
}

function wireSentenceCards(root = document) {
  root.querySelectorAll('.sent').forEach(card => {
    if (card.dataset.wired) return;
    card.dataset.wired = '1';
    wireShadow(card);
    card.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const id = card.dataset.id;
      const act = btn.dataset.act;
      const sent = findSentence(id);
      if (!sent) return;
      if (act === 'play') { speak(sent.en, btn, state.playRate); return; }
      if (act === 'playfast') { speak(fastOf(sent.en) || sent.en, btn, 1.25); return; }
      if (act === 'rate') { cycleRate(); speak(sent.en, null, state.playRate); return; }
      if (act === 'copy') {
        minePrefill = { en: sent.en, ar: sent.ar, ipa: sent.ipa, pron: sent.pron, grammar: sent.grammar, usage: sent.usage, level: sent.level || '' };
        return;
      }
      if (act === 'del') {
        if (!confirm('تمسح الجملة دي من عندك؟ هتتشال من المراجعة والمفضلة كمان.')) return;
        deleteMineSentence(id);
        if (location.hash.startsWith('#/mine')) render();
        return;
      }
      if (act === 'word') { openWordSheet(btn.dataset.w); return; }
      if (act === 'suspend') { suspendSentence(id); toast('شلناها من المراجعة'); render(); return; }
      if (act === 'unsuspend') { unsuspendSentence(id); toast('رجّعناها للمراجعة'); render(); return; }
      if (act === 'restart') { resetSentenceProgress(id); toast('هتبدأ من الأول'); render(); return; }
      if (act === 'mic') { startListen(card, sent, btn); return; }
      if (act === 'fav') {
        if (state.fav.has(id)) state.fav.delete(id); else state.fav.add(id);
        saveFav();
        btn.classList.toggle('on', state.fav.has(id));
        btn.textContent = state.fav.has(id) ? '★' : '☆';
        return;
      }
      if (act === 'learned') {
        if (state.learned.has(id)) state.learned.delete(id); else state.learned.add(id);
        saveLearned();
        const on = state.learned.has(id);
        btn.classList.toggle('on', on);
        btn.textContent = on ? '✓' : '○';
        card.classList.toggle('learned', on);
        if (location.hash.startsWith('#/review')) { nextReview(); }
        return;
      }
      if (act === 'toggle') {
        const d = card.querySelector('.detail');
        if (!d) return;
        d.hidden = !d.hidden;
        if (d.hidden) state.expanded.delete(id); else state.expanded.add(id);
      }
    });
  });
}

/* ---------- تمرين النطق ---------- */
function startListen(card, s, btn) {
  if (!SR) return;
  const box = card.querySelector('.mic-result');
  if (!box) return;
  // تنبيه واضح قبل إذن الميكروفون: المتصفح هو اللي بيسمع، وممكن يحتاج نت
  box.innerHTML = '<p class="hint">المتصفح هيفتح الميكروفون ويسمع الجملة، والتعرّف على الكلام ممكن يحتاج نت. الدروس نفسها شغالة أوفلاين، الصوت لأ.</p>';
  let rec;
  try {
    rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
  } catch (e) { box.innerHTML = '<p class="hint">المتصفح مش قادر يفتح الميكروفون.</p>'; return; }
  btn.classList.add('on');
  rec.onresult = (ev) => {
    const heard = (ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript) || '';
    showSpeechScore(box, s.en, heard);
  };
  rec.onerror = (ev) => {
    const err = ev && ev.error;
    let msg;
    if (err === 'not-allowed' || err === 'service-not-allowed') {
      msg = 'التطبيق محتاج إذن الميكروفون. اسمح له من إعدادات المتصفح.';
    } else if (err === 'network') {
      msg = 'مفيش نت أو خدمة التعرّف على الكلام مش متاحة دلوقتي. التمرين ده محتاج نت، والجمل نفسها شغالة أوفلاين.';
    } else if (err === 'no-speech' || err === 'audio-capture') {
      msg = 'المتصفح مش سامع حاجة. قرّب الموبايل واتكلم تاني في مكان هادي.';
    } else {
      msg = 'المتصفح مقدرش يسمعك دلوقتي. جرّب تاني — ده مش تقييم لنطقك.';
    }
    box.innerHTML = `<p class="hint">${msg}</p>`;
  };
  rec.onend = () => { btn.classList.remove('on'); };
  try { rec.start(); } catch (e) { btn.classList.remove('on'); box.innerHTML = '<p class="hint">جرّب تاني بعد لحظة.</p>'; }
}
function showSpeechScore(box, target, heard) {
  const tw = wordsOf(target).map(normWord);
  const hw = wordsOf(heard).map(normWord);
  const ok = lcsMatched(tw, hw);
  const right = ok.filter(Boolean).length;
  const pct = tw.length ? Math.round((right / tw.length) * 100) : 0;
  box.innerHTML = `
    <div class="words-check" dir="ltr">${wordsOf(target).map((w, i) => `<span class="${ok[i] ? 'w-ok' : 'w-bad'}">${esc(w)}</span>`).join(' ')}</div>
    <p class="hint">سمعتك: <b dir="ltr">${esc(heard || '—')}</b></p>
    <p class="hint">نسبة الكلمات اللي المتصفح سمعها: <b>${pct}%</b> — دي مش دقة نطقك، دي بس اللي اتعرّف عليه.</p>${pct === 0
      ? '<p class="hint">المتصفح سمع كلام مختلف خالص: يا إما النطق بعيد، يا إما سمع كلمة تانية. جرّب تبطّأ.</p>' : ''}`;
}

function findSentence(id) {
  for (const tid of state.order) {
    const t = state.topics[tid];
    if (!t) continue;
    const s = t.sentences.find(x => x.id === id);
    if (s) return { ...s, topic: tid };
  }
  return null;
}

function renderSearch() {
  setHeader('بحث', 'بالعربي أو الإنجليزي', false);
  setTab('search');
  main.innerHTML = `
    <div class="searchbox"><input id="q" type="search" placeholder="اكتب كلمة… مثلاً sorry أو آسف" value="${esc(state.searchQuery)}" aria-label="بحث"></div>
    <p class="sticky-note" id="qinfo"></p>
    <div id="qres"></div>`;
  const input = $('#q');
  const run = () => { state.searchQuery = input.value; runSearch(); };
  let searchTimer = null;
  input.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(run, 150);
  });
  input.focus();
  if (pendingSearch) { input.value = pendingSearch; state.searchQuery = pendingSearch; pendingSearch = ''; }
  runSearch();
}
async function runSearch() {
  const raw = state.searchQuery.trim();
  const res = $('#qres'), info = $('#qinfo');
  if (!raw) { res.innerHTML = ''; info.textContent = 'اكتب كلمة إنجليزي أو عربي وهتلاقي كل الجمل اللي فيها.'; return; }
  const qEn = raw.toLowerCase();
  const qAr = normAr(raw);
  let hits;
  if (state.searchIdx.length) {
    // البحث بيشتغل من فهرس جاهز، من غير ما نحمّل كل المواضيع
    hits = state.searchIdx
      .filter(r => String(r[2] || '').includes(qEn) || String(r[3] || '').includes(qAr))
      .map(r => ({ id: r[0], topic: r[1] }));
  } else {
    hits = allSentences()
      .filter(s => (s._enN || String(s.en).toLowerCase()).includes(qEn) || (s._arN || normAr(s.ar)).includes(qAr))
      .map(s => ({ id: s.id, topic: s.topic }));
  }
  if (!hits.length) {
    info.textContent = '0 نتيجة';
    res.innerHTML = '<div class="empty"><span class="big">🤷</span>مفيش جملة فيها الكلمة دي. جرّب كلمة تانية.</div>';
    return;
  }
  info.textContent = `${hits.length} نتيجة`;
  renderBatched(res, hits, h => {
    const s = findSentence(h.id);
    return s ? sentenceCard(s, h.topic) : '';
  }, { prepare: (chunk) => ensureTopicsFor(chunk.map(h => h.topic)) });
}

function renderFav() {
  setHeader('المفضلة', `${state.fav.size} جملة محفوظة`, false);
  setTab('fav');
  const ids = [...state.fav];
  if (!ids.length) {
    main.innerHTML = '<div class="empty"><span class="big">⭐</span>لسه مفيش جمل في المفضلة. دوس على النجمة جنب أي جملة تحب ترجع لها.</div>';
    return;
  }
  main.innerHTML = '<div id="sentList"></div>';
  renderBatched($('#sentList'), ids, id => {
    const s = findSentence(id);
    return s ? sentenceCard(s, topicOf(id)) : '';
  }, { prepare: (chunk) => ensureTopicsFor(chunk.map(topicOf)) });
}

/* ---------- التكرار المتباعد (لايتنر) ---------- */
/* جدولة المراجعة: مبنية على فكرة FSRS (استقرار + صعوبة + احتمال التذكّر) من غير أي مكتبة.
   s = الاستقرار بالأيام (تقريباً المدة اللي بعدها احتمال تذكّرك 90%)
   d = صعوبة البطاقة من 1 لـ 10، بتزيد لما تنسى وبتقل لما تعرفها */
const SRS_TARGET_R = 0.9;
const SRS_FACTOR = 19 / 81;
const SRS_DECAY = -0.5;
const SRS_START_S = { forgot: 0.6, hard: 1.6, know: 3 };
const SRS_LEGACY_INTERVALS = [0, 1, 3, 7, 14, 30];

function srsRetrievability(elapsedDays, s) {
  if (!(s > 0)) return 0;
  return Math.pow(1 + SRS_FACTOR * (Math.max(0, elapsedDays) / s), SRS_DECAY);
}
function srsInterval(s) {
  const i = (s / SRS_FACTOR) * (Math.pow(SRS_TARGET_R, 1 / SRS_DECAY) - 1);
  return Math.max(1, Math.min(365, Math.round(i)));
}
function daysBetween(a, b) {
  const [y1, m1, d1] = String(a).split('-').map(Number);
  const [y2, m2, d2] = String(b).split('-').map(Number);
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
}
function srsNormalize(e) {
  if (!e || typeof e !== 'object') return null;
  if (typeof e.s === 'number') return { ...e };
  const s = Math.max(0.6, SRS_LEGACY_INTERVALS[e.box] || (e.box >= 5 ? 30 : 1));
  return { s, d: 5, due: e.due, seen: e.seen || 0, lapses: e.lapses || 0, last: e.due || null, box: e.box };
}
function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return todayKey(new Date(y, m - 1, d + n));
}
function saveSrs() { localStorage.setItem(LS.srs, JSON.stringify(state.srs)); }
function loadSrs() {
  try { state.srs = JSON.parse(localStorage.getItem(LS.srs) || '{}') || {}; } catch (e) { state.srs = {}; }
  // ترحيل: كل جملة كانت متعلمة في النظام القديم تبقى صندوق 5 (مش بنمسح حاجة)
  const t = todayKey();
  let changed = false;
  for (const id of state.learned) {
    if (!state.srs[id]) { state.srs[id] = { s: 30, d: 5, due: t, seen: 1, lapses: 0, last: t }; changed = true; }
  }
  if (changed) saveSrs();
}
function rateSentence(id, kind, logMode) {
  const t = todayKey();
  const prev = srsNormalize(state.srs[id]);
  const e = prev || { s: 0, d: 5, due: t, seen: 0, lapses: 0, last: null };
  const grade = kind === 'forgot' ? 1 : kind === 'hard' ? 2 : 3;
  const elapsed = e.last ? Math.max(0, daysBetween(e.last, t)) : 0;
  const R = srsRetrievability(elapsed, e.s);

  e.seen = (e.seen || 0) + 1;
  e.d = Math.min(10, Math.max(1, (e.d || 5) + (grade === 1 ? 1.2 : grade === 2 ? 0.3 : -0.6)));

  if (grade === 1) {
    // نسيتها: البطاقة ترجع بكرة تقريباً، حتى لو كانت قوية
    e.lapses = (e.lapses || 0) + 1;
    e.s = Math.max(0.4, Math.min(2, (e.s || 0) * 0.1));
    if (logMode !== false && typeof logError === 'function') logError({ id, mode: logMode || 'review' });
  } else if (!(e.s > 0)) {
    e.s = SRS_START_S[kind];
  } else {
    const easyBonus = 1 + (11 - e.d) / 20;
    const recallBonus = 1 + Math.max(0, 1 - R) * 0.6;
    const gain = (grade === 3 ? 2.0 : 1.2) * easyBonus * recallBonus;
    e.s = Math.min(365, Math.max(1, e.s * gain));
  }
  e.due = addDays(t, srsInterval(e.s));
  e.last = t;
  state.srs[id] = e;
  saveSrs();
  if (e.s >= 21) { state.learned.add(id); saveLearned(); }
  if (typeof bumpStreak === 'function') bumpStreak();
  return e;
}
/* ---------- السلسلة والهدف اليومي ---------- */
function saveStreak() { localStorage.setItem(LS.streak, JSON.stringify(state.streak)); }
function loadStreak() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LS.streak) || '{}') || {}; } catch (e) { s = {}; }
  const t = todayKey();
  s.current = s.current || 0;
  s.best = s.best || 0;
  s.goal = s.goal || 10;
  s.todayCount = s.todayCount || 0;
  s.lastDay = s.lastDay || t;
  if (s.lastDay !== t) {
    const y = addDays(t, -1);
    const finishedYesterday = s.lastDay === y && s.todayCount >= s.goal;
    if (!finishedYesterday) s.current = 0;
    s.todayCount = 0;
  }
  state.streak = s;
  saveStreak();
}
function bumpStreak() {
  if (!state.streak || typeof state.streak !== 'object') {
    state.streak = { current: 0, best: 0, goal: 10, todayCount: 0, lastDay: '' };
  }
  const s = state.streak;
  const t = todayKey();
  if (s.lastDay !== t) { s.lastDay = t; s.todayCount = 0; }
  s.todayCount++;
  if (s.todayCount === s.goal) {
    s.current = (s.current || 0) + 1;
    s.best = Math.max(s.best || 0, s.current);
  }
  saveStreak();
}
function dueToday() {
  const t = todayKey();
  return Object.keys(state.srs).filter(id => (state.srs[id].due || t) <= t).length;
}
function newLeft() { return Math.max(0, totalCount() - Object.keys(state.srs).length); }
async function buildReviewQueue() {
  const t = todayKey();
  // المستحق: بنحمّل بس المواضيع اللي فيها جمل مستحقة
  const dueIds = Object.keys(state.srs).filter(id => !state.srs[id].suspended && (state.srs[id].due || t) <= t);
  await ensureTopicsFor(dueIds.map(topicOfId));
  const due = dueIds.filter(id => { const s = findSentence(id); return s && levelMatch(s); });
  // الجديد: بنلف على المواضيع بالترتيب ونحمّل بس اللي محتاجينه لحد السقف اليومي
  const cap = Math.max(1, state.settings.newPerDay || 10);
  const fresh = [];
  for (const meta of state.index) {
    if (fresh.length >= cap) break;
    const data = await loadTopic(meta.id);
    for (const s of data.sentences) {
      if (!state.srs[s.id] && levelMatch(s)) fresh.push(s.id);
      if (fresh.length >= cap) break;
    }
  }
  return [...shuffle(due), ...fresh];
}

async function renderReview() {
  setHeader('مراجعة', 'اللي مستحق النهارده', false);
  setTab('review');
  if (!state.review.queue.length) state.review.queue = await buildReviewQueue();
  const id = state.review.queue[0];
  if (!id) {
    main.innerHTML = `<div class="empty"><span class="big">🎉</span>${loadedCount() < totalCount()
      ? 'بحمّل باقي المواضيع…'
      : 'مفيش حاجة مستحقة النهارده. ارجع بكرة، أو جرّب تاب «تمرين».'}</div>`;
    return;
  }
  const s = findSentence(id);
  if (!s) { state.review.queue.shift(); return renderReview(); }
  const srsNow = srsNormalize(state.srs[id]);
  const strength = srsNow ? Math.round(srsNow.s) : 0;
  const leechy = isLeech(id) || isSuspended(id);
  const revealed = !!state.review.revealed || leechy;
  const reverse = !!state.settings.reverse;
  main.innerHTML = `
    <p class="sticky-note">${state.review.queue.length} جملة في الطابور · ${dueToday()} مستحقة النهارده${strength ? ` · قوة الحفظ ${strength} يوم` : ' · أول مرة'}${state.errors.length ? ` · <a href="#/mistakes" class="err-badge">دفتر الغلط (${state.errors.length})</a>` : ''}</p>
    <article class="sent review-card" data-id="${esc(s.id)}">
      <div class="sent-head">
        <div class="sent-txt">
          <div class="review-prompt ${reverse ? 'ar-prompt' : ''}" dir="${reverse ? 'rtl' : 'ltr'}">${esc(reverse ? s.ar : s.en)}</div>
          <p class="hint" style="margin:6px 0 0">${reverse ? 'قولها بالإنجليزي في دماغك، وبعدين اظهر الإجابة.' : 'افتكر معناها، وبعدين اظهر الإجابة.'}</p>
        </div>
        <div class="sent-actions">
          <button class="mini play" data-act="play" aria-label="اسمع" ${state.englishVoice ? '' : 'disabled'}>🔊</button>
        </div>
      </div>
      <div class="detail" ${revealed ? '' : 'hidden'}>
        <div class="note"><h4>${reverse ? 'بالإنجليزي' : 'المعنى'}</h4>
          <p class="${reverse ? 'en-answer' : ''}" dir="${reverse ? 'ltr' : 'rtl'}">${esc(reverse ? s.en : s.ar)}</p></div>
        <div class="note"><h4>النطق</h4><p class="ipa" dir="ltr">${esc(s.ipa)}</p></div>
        <div class="note"><h4>كلمات صعبة</h4><p>${esc(s.pron)}</p></div>
        <div class="note"><h4>القاعدة</h4><p>${esc(s.grammar)}</p>${lessonLinkHTML(s.en)}</div>
        <div class="note"><h4>امتى تقولها</h4><p>${esc(s.usage)}</p></div>
        ${leechHTML(id)}
      </div>
    </article>
    ${revealed ? '' : '<button class="btn inst-btn" id="revealBtn">اظهر المعنى</button>'}
    <div class="sheet-actions rate-row" ${revealed ? '' : 'hidden'}>
      <button class="btn ghost" id="forgotBtn">نسيتها</button>
      <button class="btn ghost" id="hardBtn">صعبة</button>
      <button class="btn" id="knowBtn">عارفها ✓</button>
    </div>
    ${state.errors.length ? `<p class="hint" style="text-align:center"><a class="lesson-link" href="#/mistakes">افتح دفتر الغلط (${state.errors.length}) ›</a></p>` : ''}`;
  wireSentenceCards(main);
  const revealBtn = $('#revealBtn');
  if (revealBtn) revealBtn.onclick = () => { state.review.revealed = true; renderReview(); };
  const rate = (kind) => {
    rateSentence(id, kind);
    bumpMode('review', kind !== 'forgot');
    flashReact(kind);
    state.review.queue.shift();
    state.review.revealed = false;
    setTimeout(renderReview, kind === 'forgot' ? 420 : 260);
  };
  $('#forgotBtn').onclick = () => rate('forgot');
  $('#hardBtn').onclick = () => rate('hard');
  $('#knowBtn').onclick = () => rate('know');
}
function flashReact(kind) {
  const good = kind !== 'forgot';
  const el = document.createElement('div');
  el.className = 'react-flash ' + (good ? 'good' : 'bad');
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = (good ? parrotSVG('cheer', 'small') : catSVG('sad', 'small')) +
    `<span class="txt">${good ? 'تمام!' : 'معلش، هنرجعلها'}</span>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 700);
}
function nextReview() { state.review.queue.shift(); state.review.revealed = false; renderReview(); }
function lcsMatched(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ok = new Array(m).fill(false);
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) { ok[i] = true; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return ok;
}
function shuffle(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/* ---------- قسم المقابلات ---------- */
function renderInterview(sub) {
  setTab('interview');
  if (sub === 'c' || sub.startsWith('c/')) { /* بيتغطى تحت */ }
  const idx = state.iv.index;
  if (!idx) {
    setHeader('المقابلات', 'أسئلة وأجوبة بالإنجليزي', false);
    main.innerHTML = '<div class="empty"><span class="big">💼</span>بنجهّز أسئلة المقابلات…</div>';
    loadInterview().then(() => { if (location.hash.startsWith('#/interview')) render(); });
    return;
  }
  if (sub === 'c') { /* مسار قديم */ }
  const rest = sub.split('/');
  if (rest[0] === 'c' && rest[1]) return renderInterviewCategory(decodeURIComponent(rest[1]));
  if (rest[0] === 'q' && rest[1]) return renderInterviewQuestion(decodeURIComponent(rest[1]));
  if (rest[0] === 'mock') return renderIvMock();
  renderInterviewHome();
}

function renderInterviewHome() {
  setHeader('المقابلات', 'أسئلة وأجوبة بالإنجليزي', false);
  setTab('interview');
  const track = state.interview.track;
  const cats = state.iv.index.categories.filter(c => ivItemsForTrack(c.id, track).length > 0);
  const total = ivTotalForTrack(track);
  const ready = new Set(state.interview.ready);
  const readyN = cats.reduce((n, c) => n + ivReadyIn(c.id, track), 0);
  const pct = total ? Math.round((readyN / total) * 100) : 0;

  main.innerHTML = `
    <div class="progress-card iv-card">
      <div class="row"><span>جاهز <b>${readyN}</b> من <b>${total}</b> سؤال</span><span>${pct}%</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <p class="batch-note">المقابلات قسم لوحده، مش من المواضيع. كل سؤال فيه إجابة بسيطة وإجابة أقوى وليه بيسألوه.</p>
    </div>
    <button class="btn iv-start" id="ivStart"${total ? '' : ' disabled'}>🎬 ابدأ مقابلة تجريبية</button>
    <button class="btn ghost iv-video" id="ivVideo">▶ فيديو المقابلات (دقيقتين)</button>
    <h2 class="sec">اختار المسار</h2>
    <div class="chips" id="ivTracks">
      ${IV_TRACKS.map(t => `<button class="chip${t.id === track ? ' on' : ''}" data-iv-track="${t.id}">${esc(t.title)}</button>`).join('')}
    </div>
    <h2 class="sec">الأقسام (${cats.length})</h2>
    ${total ? `<div class="topics">${cats.map(c => ivCategoryCard(c, track)).join('')}</div>`
      : `<div class="empty"><span class="big">💼</span>أسئلة المسار ده لسه بتتجهز. جرّب مسار تاني.</div>`}
    <p class="sticky-note">كل قسم فيه أسئلة بالإنجليزي والعربي، ونطق، وإجابة نموذجية، وأخطاء شائعة.</p>`;

  $('#ivTracks').addEventListener('click', (e) => {
    const b = e.target.closest('[data-iv-track]');
    if (!b) return;
    state.interview.track = b.dataset.ivTrack;
    saveInterview();
    renderInterviewHome();
  });
  $('#ivStart').onclick = () => { location.hash = '#/interview/mock'; };
  const ivVid = $('#ivVideo');
  if (ivVid) ivVid.onclick = () => { if (window.VideoKit) window.VideoKit.open('interview'); };
}

function ivCategoryCard(c, track) {
  const items = ivItemsForTrack(c.id, track);
  const n = items.length;
  const done = ivReadyIn(c.id, track);
  const pct = n ? Math.round((done / n) * 100) : 0;
  const icon = c.id === 'phrases' ? '💬' : '❓';
  return `<a class="topic iv-topic" href="#/interview/c/${encodeURIComponent(c.id)}">
    <span class="ring" style="transform:scaleY(${pct / 100})"></span>
    <span class="emoji">${icon}</span>
    <span class="name">${esc(c.title)}</span>
    <span class="count">${n} ${c.id === 'phrases' ? 'عبارة' : 'سؤال'}${done ? ` · <span class="done">جاهز ${done}</span>` : ''}</span>
  </a>`;
}

function renderInterviewCategory(catId) {
  const cat = state.iv.cats[catId];
  const track = state.interview.track;
  if (!cat) { location.hash = '#/interview'; return; }
  const items = ivItemsForTrack(catId, track);
  setHeader(cat.title, `${items.length} ${catId === 'phrases' ? 'عبارة' : 'سؤال'} · ${esc(ivTrackTitle(track))}`, true);
  setTab('interview');
  if (!items.length) {
    main.innerHTML = '<div class="empty"><span class="big">💼</span>مفيش حاجة في القسم ده للمسار اللي مختاره.</div>';
    return;
  }
  main.innerHTML = `<div class="iv-list">${items.map(it => `
    <a class="iv-item" href="#/interview/q/${encodeURIComponent(it.id)}">
      <span class="iv-q">${esc(it.q || it.en)}</span>
      <span class="iv-ar">${esc(it.ar)}</span>
      ${state.interview.ready.includes(it.id) ? '<span class="iv-ready">✓ جاهز</span>' : ''}
    </a>`).join('')}</div>`;
}

function findIvItem(id) {
  for (const catId of Object.keys(state.iv.cats)) {
    const cat = state.iv.cats[catId];
    const isPhrases = catId === 'phrases';
    const items = isPhrases ? (cat.phrases || []) : (cat.questions || []);
    const item = items.find(x => x.id === id);
    if (item) return { catId, cat, item, isPhrases };
  }
  return null;
}

function ivHighlight(text, phrases) {
  let html = esc(text);
  for (const p of (phrases || [])) {
    const safe = esc(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!safe) continue;
    html = html.replace(new RegExp(safe, 'gi'), m => `<mark class="iv-mark">${m}</mark>`);
  }
  return html;
}

function renderInterviewQuestion(id) {
  const found = findIvItem(id);
  if (!found) { location.hash = '#/interview'; return; }
  const { catId, cat, item, isPhrases } = found;
  const track = state.interview.track;
  setHeader(cat.title, isPhrases ? 'عبارة جاهزة' : `${ivTrackTitle(track)} · سؤال مقابلة`, true);
  setTab('interview');
  const isFav = state.interview.fav.includes(id);
  const isReady = state.interview.ready.includes(id);

  if (isPhrases) {
    main.innerHTML = `
      <div class="iv-qhead">
        <p class="iv-qbig en">${esc(item.en)}</p>
        <p class="iv-qar">${esc(item.ar)}</p>
        <p class="ipa">${esc(item.ipa)}</p>
        <div class="iv-qacts">
          <button class="btn ghost iv-speak" data-say="${esc(item.en)}">🔊 اسمعها</button>
          <button class="mini iv-fav${isFav ? ' on' : ''}" id="ivFav" aria-label="مفضلة">${isFav ? '★' : '☆'}</button>
          <button class="btn ${isReady ? 'ghost' : ''}" id="ivReady">${isReady ? '✓ جاهز' : 'جاهز للعبارة دي ✓'}</button>
        </div>
      </div>
      <div class="iv-sec-open"><h4>امتى تقولها</h4><p>${esc(item.usage)}</p></div>`;
  } else {
    main.innerHTML = `
      <div class="iv-qhead">
        <p class="iv-qbig en">${esc(item.q)}</p>
        <p class="iv-qar">${esc(item.ar)}</p>
        <p class="ipa">${esc(item.ipa)}</p>
        <div class="iv-qacts">
          <button class="btn ghost iv-speak" data-say="${esc(item.q)}">🔊 اسمع السؤال</button>
          <button class="mini iv-fav${isFav ? ' on' : ''}" id="ivFav" aria-label="مفضلة">${isFav ? '★' : '☆'}</button>
          <button class="btn ${isReady ? 'ghost' : ''}" id="ivReady">${isReady ? '✓ جاهز' : 'جاهز للسؤال ده ✓'}</button>
        </div>
      </div>
      <details class="iv-sec" open>
        <summary>ليه بيسألوه</summary>
        <p>${esc(item.why)}</p>
      </details>
      <details class="iv-sec">
        <summary>إجابة بسيطة <button class="mini play" data-say="${esc(item.answerBasic)}" aria-label="اسمع">🔊</button></summary>
        <p class="iv-answer en">${ivHighlight(item.answerBasic, item.keyPhrases)}</p>
      </details>
      <details class="iv-sec">
        <summary>إجابة قوية <button class="mini play" data-say="${esc(item.answerStrong)}" aria-label="اسمع">🔊</button></summary>
        <p class="iv-answer en">${ivHighlight(item.answerStrong, item.keyPhrases)}</p>
        <p class="iv-answer-ar">${esc(item.answerAr)}</p>
      </details>
      <details class="iv-sec">
        <summary>العبارات المهمة (${(item.keyPhrases || []).length})</summary>
        <div class="iv-phrases">${(item.keyPhrases || []).map(p => `<button class="iv-phrase" data-say="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      </details>
      <details class="iv-sec">
        <summary>أخطاء شائعة</summary>
        <p>${esc(item.mistakes)}</p>
      </details>
      <details class="iv-sec">
        <summary>أسئلة ممكن تيجي بعده (${(item.followUps || []).length})</summary>
        ${(item.followUps || []).length ? `<ul class="iv-follow">${item.followUps.map(f => `<li><span class="en">${esc(f)}</span></li>`).join('')}</ul>` : '<p>مفيش.</p>'}
      </details>
      <div id="ivAnswerBox"></div>`;

    if (item.followUps && item.followUps.length) {
      main.querySelectorAll('.iv-follow li').forEach((li, i) => {
        li.insertAdjacentHTML('beforeend', ` <button class="mini play" data-say="${esc(item.followUps[i])}" aria-label="اسمع">🔊</button>`);
      });
    }
  }

  main.querySelectorAll('[data-say]').forEach(b => {
    b.addEventListener('click', (e) => { e.preventDefault(); speak(b.dataset.say, b); });
  });
  const favBtn = $('#ivFav');
  if (favBtn) favBtn.onclick = () => {
    const set = new Set(state.interview.fav);
    if (set.has(id)) set.delete(id); else set.add(id);
    state.interview.fav = [...set];
    saveInterview();
    renderInterviewQuestion(id);
  };
  const readyBtn = $('#ivReady');
  if (readyBtn) readyBtn.onclick = () => {
    const set = new Set(state.interview.ready);
    if (set.has(id)) set.delete(id); else set.add(id);
    state.interview.ready = [...set];
    saveInterview();
    renderInterviewQuestion(id);
  };
  if (!isPhrases) renderIvAnswerBox(id, item);
}

/* ---------- اكتب إجابتك ---------- */
const STAR_PARTS = [
  ['s', 'S · الموقف', 'Situation', 'كان فين وامتى، وإيه اللي كان بيحصل.'],
  ['t', 'T · المهمة', 'Task', 'كانت مهمتك انت إيه بالظبط في الموقف ده.'],
  ['a', 'A · اللي عملته', 'Action', 'عملت إيه انت شخصياً، خطوة خطوة.'],
  ['r', 'R · النتيجة', 'Result', 'النتيجة بالأرقام أو بالتغيير اللي حصل.'],
];
function ivWords(t) { return String(t || '').trim().split(/\s+/).filter(Boolean).length; }
function ivReadTime(words) { return Math.round((words / 130) * 60); }
function ivTimeLabel(sec) {
  if (!sec) return '';
  if (sec < 60) return `${sec} ثانية`;
  return `${Math.floor(sec / 60)} دقيقة${sec % 60 ? ` و${sec % 60} ثانية` : ''}`;
}

function renderIvAnswerBox(id, item) {
  const box = $('#ivAnswerBox');
  if (!box) return;
  const saved = state.interview.answers[id] || null;
  const isStar = !!item.star;
  const text = (saved && saved.text) || '';
  const parts = (saved && saved.star) || {};
  const words = ivWords(text);
  const sec = ivReadTime(words);
  const timeClass = !words ? '' : sec < 40 ? 'iv-time-short' : sec > 100 ? 'iv-time-long' : 'iv-time-ok';
  const timeNote = !words ? 'اكتب إجابتك وهنحسب الوقت.'
    : sec < 40 ? 'قصيرة شوية. المقابلة بتحب إجابة من 60 لـ 90 ثانية.'
    : sec > 100 ? 'طويلة شوية. اختصرها لحد 90 ثانية.'
    : 'الطول تمام للمقابلة.';

  box.innerHTML = `
    <details class="iv-sec"${saved ? '' : ''}>
      <summary>✍️ اكتب إجابتك${saved ? ' · محفوظة' : ''}</summary>
      ${isStar ? `<div class="iv-star">
        ${STAR_PARTS.map(([k, label, en, hint]) => `
          <label class="iv-star-part">
            <span><b>${label}</b> <i class="en">${en}</i></span>
            <textarea data-star-part="${k}" rows="2" placeholder="${esc(hint)}">${esc(parts[k] || '')}</textarea>
            <small>${esc(hint)}</small>
          </label>`).join('')}
        <button class="btn ghost" id="ivStarJoin">اجمعهم في إجابة واحدة</button>
      </div>` : ''}
      <div class="iv-answer-edit">
        <textarea id="ivMyAnswer" rows="${isStar ? 5 : 4}" placeholder="اكتب هنا بالكلمات بتاعتك…" dir="ltr">${esc(text)}</textarea>
        <div class="iv-meter"><span id="ivWordCount">${words} كلمة</span><span id="ivReadTime" class="${timeClass}">${ivTimeLabel(sec)}</span></div>
        <p class="hint" id="ivTimeNote">${timeNote}</p>
        <div class="iv-qacts">
          <button class="btn ghost" id="ivSayMine">🔊 اسمع إجابتك</button>
          <button class="btn" id="ivSaveMine">احفظ</button>
        </div>
        <p class="hint" id="ivSavedNote">${saved ? 'آخر تعديل: ' + new Date(saved.updatedAt).toLocaleDateString('ar-EG') : ''}</p>
      </div>
    </details>`;

  const ta = $('#ivMyAnswer');
  const updMeter = () => {
    const w = ivWords(ta.value);
    const s = ivReadTime(w);
    $('#ivWordCount').textContent = `${w} كلمة`;
    $('#ivReadTime').textContent = ivTimeLabel(s);
    $('#ivReadTime').className = !w ? '' : s < 40 ? 'iv-time-short' : s > 100 ? 'iv-time-long' : 'iv-time-ok';
    $('#ivTimeNote').textContent = !w ? 'اكتب إجابتك وهنحسب الوقت.'
      : s < 40 ? 'قصيرة شوية. المقابلة بتحب إجابة من 60 لـ 90 ثانية.'
      : s > 100 ? 'طويلة شوية. اختصرها لحد 90 ثانية.'
      : 'الطول تمام للمقابلة.';
  };
  ta.addEventListener('input', updMeter);

  const joinBtn = $('#ivStarJoin');
  if (joinBtn) joinBtn.onclick = () => {
    const picked = STAR_PARTS.map(([k]) => (parts[k] || '').trim()).filter(Boolean);
    if (!picked.length) return;
    ta.value = picked.join(' ');
    updMeter();
    ta.focus();
  };
  box.querySelectorAll('[data-star-part]').forEach(el => {
    el.addEventListener('input', () => { parts[el.dataset.starPart] = el.value; });
  });
  $('#ivSayMine').onclick = () => {
    const t = ta.value.trim();
    if (!t) { ta.focus(); return; }
    speak(t, $('#ivSayMine'));
  };
  $('#ivSaveMine').onclick = () => {
    const t = ta.value.trim();
    if (!t) { ta.focus(); return; }
    state.interview.answers[id] = {
      text: t,
      star: isStar ? { ...parts } : {},
      updatedAt: new Date().toISOString(),
    };
    saveInterview();
    $('#ivSavedNote').textContent = 'اتحفظت ✓';
    renderInterviewQuestion(id);
  };
}

/* ---------- المقابلة التجريبية ---------- */
function ivAllQuestions(track) {
  const out = [];
  for (const c of (state.iv.index ? state.iv.index.categories : [])) {
    if (c.id === 'phrases') continue;
    for (const q of ivItemsForTrack(c.id, track)) out.push({ ...q, _cat: c.id, _catTitle: c.title });
  }
  return out;
}
function ivBuildQueue(track, count) {
  const ready = new Set(state.interview.ready);
  const byCat = new Map();
  for (const q of ivAllQuestions(track)) {
    if (!byCat.has(q._cat)) byCat.set(q._cat, { fresh: [], known: [] });
    byCat.get(q._cat)[ready.has(q.id) ? 'known' : 'fresh'].push(q);
  }
  const cats = shuffle([...byCat.keys()]);
  for (const c of cats) {
    const g = byCat.get(c);
    g.fresh = shuffle(g.fresh);
    g.known = shuffle(g.known);
  }
  // الأول الأسئلة اللي لسه مش جاهزة، وبعدها الجاهزة، وبنلف على الأقسام بالتبادل
  const picked = [];
  let guard = 0;
  while (picked.length < count && guard < 500) {
    guard++;
    let added = false;
    for (const c of cats) {
      const g = byCat.get(c);
      const next = g.fresh.shift() || g.known.shift();
      if (next) { picked.push(next.id); added = true; if (picked.length >= count) break; }
    }
    if (!added) break;
  }
  return picked;
}
function ivWeakIds() {
  const out = [];
  for (const s of state.interview.sessions) {
    for (const q of (s.questions || [])) if (q && q.weak && !out.includes(q.id)) out.push(q.id);
  }
  return out;
}
function ivMockStopMedia() {
  const m = state.ivMock;
  if (!m) return;
  if (m.timer) { clearInterval(m.timer); m.timer = null; }
  if (m.rec) { try { m.rec.stop(); } catch (e) { /* ignore */ } m.rec = null; }
  if (m.sr) { try { m.sr.stop(); } catch (e) { /* ignore */ } m.sr = null; }
  if (m.stream) { try { m.stream.getTracks().forEach(t => t.stop()); } catch (e) { /* ignore */ } m.stream = null; }
}
function ivMockLeave() {
  const m = state.ivMock;
  if (m && m.audioUrl) { try { URL.revokeObjectURL(m.audioUrl); } catch (e) { /* ignore */ } }
  ivMockStopMedia();
  state.ivMock = null;
}

function renderIvMock() {
  if (!state.iv.index) {
    setHeader('مقابلة تجريبية', 'اختار المسار وعدد الأسئلة والوقت', true);
    main.innerHTML = '<div class="empty"><span class="big">💼</span>بنجهّز…</div>';
    loadInterview().then(() => { if (location.hash.startsWith('#/interview/mock')) render(); });
    return;
  }
  const m = state.ivMock;
  if (!m || m.phase === 'setup') return renderIvMockSetup();
  if (m.phase === 'summary') return renderIvMockSummary();
  return renderIvMockQuestion();
}

function renderIvMockSetup() {
  setHeader('مقابلة تجريبية', 'اختار المسار وعدد الأسئلة والوقت', true);
  setTab('interview');
  const track = state.interview.track;
  const total = ivTotalForTrack(track);
  const weak = ivWeakIds();
  const past = (state.interview.sessions || []).slice(-4).reverse();
  main.innerHTML = `
    <h2 class="sec">المسار</h2>
    <div class="chips" id="ivmTrack">
      ${IV_TRACKS.map(t => `<button class="chip${t.id === track ? ' on' : ''}" data-ivm-track="${t.id}">${esc(t.title)}</button>`).join('')}
    </div>
    <h2 class="sec">عدد الأسئلة</h2>
    <div class="chips" id="ivmCount">
      ${[5, 10].map(n => `<button class="chip${state.ivSetup.count === n ? ' on' : ''}" data-ivm-count="${n}">${n} أسئلة</button>`).join('')}
    </div>
    <h2 class="sec">وقت الإجابة للسؤال</h2>
    <div class="chips" id="ivmTime">
      ${[60, 90, 120].map(n => `<button class="chip${state.ivSetup.seconds === n ? ' on' : ''}" data-ivm-time="${n}">${n} ثانية</button>`).join('')}
    </div>
    <button class="btn iv-start" id="ivmStart"${total ? '' : ' disabled'}>🎬 ابدأ المقابلة (${Math.min(state.ivSetup.count, total)} أسئلة)</button>
    ${total ? '' : '<p class="hint" style="text-align:center">أسئلة المسار ده لسه بتتجهز. جرّب مسار تاني.</p>'}
    ${weak.length ? `<button class="btn ghost iv-start" id="ivmWeak">🎯 راجع الأسئلة الضعيفة (${weak.length})</button>` : ''}
    <p class="hint">الأسئلة بتتختار من أقسام مختلفة، والأولوية للأسئلة اللي لسه معلمتهاش «جاهز».</p>
    ${past.length ? `<h2 class="sec">آخر مقابلات</h2><div class="iv-sessions">${past.map(s => `
      <div class="iv-session">
        <span>${new Date(s.date).toLocaleDateString('ar-EG')}</span>
        <span>${esc(ivTrackTitle(s.track))} · ${s.count} أسئلة</span>
        <b>${s.pct}%</b>
      </div>`).join('')}</div>` : ''}`;

  $('#ivmTrack').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ivm-track]');
    if (!b) return;
    state.interview.track = b.dataset.ivmTrack;
    saveInterview();
    renderIvMockSetup();
  });
  $('#ivmCount').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ivm-count]');
    if (!b) return;
    state.ivSetup.count = Number(b.dataset.ivmCount);
    renderIvMockSetup();
  });
  $('#ivmTime').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ivm-time]');
    if (!b) return;
    state.ivSetup.seconds = Number(b.dataset.ivmTime);
    renderIvMockSetup();
  });
  const startBtn = $('#ivmStart');
  if (startBtn) startBtn.onclick = () => {
    const queue = ivBuildQueue(state.interview.track, state.ivSetup.count);
    if (!queue.length) return;
    startIvMock(queue);
  };
  const weakBtn = $('#ivmWeak');
  if (weakBtn) weakBtn.onclick = () => {
    const ids = shuffle(ivWeakIds()).slice(0, state.ivSetup.count);
    if (ids.length) startIvMock(ids);
  };
}

function startIvMock(queue) {
  ivMockLeave();
  state.ivMock = {
    track: state.interview.track,
    seconds: state.ivSetup.seconds,
    queue,
    i: 0,
    phase: 'ask',
    results: [],
    text: '',
    left: state.ivSetup.seconds,
    timer: null,
    startedAt: Date.now(),
    audioUrl: null,
    recording: false,
  };
  renderIvMockQuestion();
}

function ivMockCurrent() {
  const m = state.ivMock;
  if (!m) return null;
  return findIvItem(m.queue[m.i]);
}

function renderIvMockQuestion() {
  const m = state.ivMock;
  const found = ivMockCurrent();
  if (!m || !found) { renderIvMockSummary(); return; }
  const { item, cat } = found;
  const n = m.i + 1;
  setHeader(`سؤال ${n} من ${m.queue.length}`, cat.title, true);
  setTab('interview');
  const mm = String(Math.floor(m.left / 60)).padStart(1, '0');
  const ss = String(m.left % 60).padStart(2, '0');

  if (m.phase === 'feedback') {
    const words = ivWords(m.text);
    const hits = ivPhraseHits(m.text, item.keyPhrases || []);
    const said = hits.filter(h => h.said).length;
    const pct = hits.length ? Math.round((hits.reduce((s, h) => s + h.cover, 0) / hits.length) * 100) : 0;
    const last = m.i === m.queue.length - 1;
    main.innerHTML = `
      <div class="iv-qhead">
        <p class="iv-qbig en">${esc(item.q)}</p>
        <p class="iv-qar">${esc(item.ar)}</p>
      </div>
      <div class="iv-fb">
        <div class="iv-fb-row"><span>العبارات المهمة</span><b>${said}/${hits.length} · ${pct}%</b></div>
        <div class="iv-phrases">${hits.map(h => `<span class="iv-phrase${h.said ? '' : ' iv-missed'}">${esc(h.p)}</span>`).join('')}</div>
        <div class="iv-fb-row"><span>كلامك</span><b>${words} كلمة · ${m.used || 0} ثانية</b></div>
        <p class="iv-answer en">${esc(m.text || '—')}</p>
        ${m.audioUrl ? `<audio controls src="${m.audioUrl}" class="iv-audio"></audio>` : ''}
        <details class="iv-sec" open>
          <summary>الإجابة القوية للمقارنة</summary>
          <p class="iv-answer en">${ivHighlight(item.answerStrong, item.keyPhrases)}</p>
          <p class="iv-answer-ar">${esc(item.answerAr)}</p>
        </details>
        <p class="hint">${pct >= 50 ? 'كمّل كده: استخدمت أغلب العبارات المهمة.' : 'جرّب تستخدم العبارات الرمادية في الإجابة الجاية.'}</p>
        <div class="iv-qacts">
          <button class="btn ghost" id="ivmHear">🔊 اسمع السؤال تاني</button>
          <button class="btn" id="ivmNext">${last ? 'خلص المقابلة ✓' : 'السؤال اللي بعده ›'}</button>
        </div>
      </div>`;
    $('#ivmHear').onclick = () => speak(item.q, $('#ivmHear'));
    $('#ivmNext').onclick = () => {
      if (m.audioUrl) { try { URL.revokeObjectURL(m.audioUrl); } catch (e) { /* ignore */ } m.audioUrl = null; }
      if (last) { m.phase = 'summary'; renderIvMockSummary(); return; }
      m.i++;
      m.phase = 'ask';
      m.text = '';
      m.left = m.seconds;
      m.used = 0;
      renderIvMockQuestion();
    };
    return;
  }

  // مرحلة السؤال
  main.innerHTML = `
    <div class="iv-qhead">
      <div class="iv-fb-row"><span>⏱ <b id="ivmClock">${mm}:${ss}</b></span><span class="iv-progress" dir="ltr">${n} / ${m.queue.length}</span></div>
      <p class="iv-qbig en">${esc(item.q)}</p>
      <p class="iv-qar">${esc(item.ar)}</p>
      <div class="iv-qacts">
        <button class="btn ghost" id="ivmSay">🔊 اسمع السؤال</button>
      </div>
    </div>
    <div class="iv-answer-edit">
      ${SR ? `<p class="hint">المتصفح هو اللي بيسمع إجابتك، والتعرّف على الكلام ممكن يحتاج نت.</p>
      <button class="btn ghost" id="ivmMic">🎤 اتكلم</button>` : ''}
      <textarea id="ivmText" rows="5" dir="ltr" placeholder="اكتب إجابتك أو اتكلم…">${esc(m.text)}</textarea>
      <div class="iv-meter"><span id="ivmWords">${ivWords(m.text)} كلمة</span><span>الوقت: <b id="ivmUsed">0</b> ثانية</span></div>
      <div class="iv-qacts">
        <button class="btn" id="ivmDone">خلصت الإجابة ✓</button>
      </div>
      <p class="hint" id="ivmMicNote"></p>
    </div>`;

  const ta = $('#ivmText');
  ta.addEventListener('input', () => {
    m.text = ta.value;
    $('#ivmWords').textContent = `${ivWords(ta.value)} كلمة`;
  });
  $('#ivmSay').onclick = () => speak(item.q, $('#ivmSay'));

  // المؤقت
  ivMockStopMedia();
  m.left = m.seconds;
  m.used = 0;
  m.timer = setInterval(() => {
    m.left--;
    m.used = m.seconds - m.left;
    const c = $('#ivmClock');
    if (c) c.textContent = `${Math.floor(Math.max(0, m.left) / 60)}:${String(Math.max(0, m.left) % 60).padStart(2, '0')}`;
    const u = $('#ivmUsed');
    if (u) u.textContent = m.used;
    if (m.left <= 0) { clearInterval(m.timer); m.timer = null; finishAnswer(); }
  }, 1000);

  const finishAnswer = () => {
    ivMockStopMedia();
    m.text = (ta.value || '').trim();
    m.phase = 'feedback';
    m.results.push({ id: item.id, pct: ivPhrasePct(m.text, item.keyPhrases || []) });
    renderIvMockQuestion();
  };
  $('#ivmDone').onclick = finishAnswer;

  // الميكروفون: نص بيظهر وهو بيتكلم
  if (SR) {
    const micBtn = $('#ivmMic');
    const note = $('#ivmMicNote');
    micBtn.onclick = () => {
      if (m.sr) { try { m.sr.stop(); } catch (e) { /* ignore */ } return; }
      let rec;
      try {
        rec = new SR();
        rec.lang = 'en-US';
        rec.interimResults = true;
        rec.continuous = true;
      } catch (e) { note.textContent = 'المتصفح مش قادر يفتح الميكروفون.'; return; }
      m.sr = rec;
      let finalText = ta.value ? ta.value.trim() + ' ' : '';
      micBtn.classList.add('on');
      micBtn.textContent = '⏹ وقّف';
      note.textContent = 'بسمعك… اتكلم عادي.';
      rec.onresult = (ev) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i];
          if (r.isFinal) finalText += r[0].transcript + ' ';
          else interim += r[0].transcript;
        }
        ta.value = (finalText + interim).trim();
        m.text = ta.value;
        $('#ivmWords').textContent = `${ivWords(ta.value)} كلمة`;
      };
      rec.onerror = (ev) => {
        const err = ev && ev.error;
        note.textContent = err === 'network'
          ? 'مفيش نت أو خدمة التعرّف مش متاحة. اكتب إجابتك بدل الكلام.'
          : err === 'not-allowed' || err === 'service-not-allowed'
            ? 'التطبيق محتاج إذن الميكروفون من إعدادات المتصفح.'
            : 'المتصفح مش سامعك دلوقتي. تقدر تكتب إجابتك.';
      };
      rec.onend = () => {
        micBtn.classList.remove('on');
        micBtn.textContent = '🎤 اتكلم';
        m.sr = null;
      };
      try { rec.start(); } catch (e) { micBtn.classList.remove('on'); micBtn.textContent = '🎤 اتكلم'; m.sr = null; }
    };
  }

  // تسجيل الصوت للسماع بعدين (في الذاكرة بس، مش بيتخزن)
  if (navigator.mediaDevices && window.MediaRecorder) {
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      if (!state.ivMock || state.ivMock !== m || m.phase !== 'ask') { stream.getTracks().forEach(t => t.stop()); return; }
      m.stream = stream;
      const chunks = [];
      let rec;
      try { rec = new MediaRecorder(stream); } catch (e) { stream.getTracks().forEach(t => t.stop()); return; }
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        try { stream.getTracks().forEach(t => t.stop()); } catch (e) { /* ignore */ }
        if (chunks.length) m.audioUrl = URL.createObjectURL(new Blob(chunks, { type: chunks[0].type || 'audio/webm' }));
      };
      try { rec.start(); m.rec = rec; } catch (e) { stream.getTracks().forEach(t => t.stop()); }
    }).catch(() => { /* المستخدم رفض الميكروفون، عادي */ });
  }
  speak(item.q);
}

function ivPhraseHits(text, phrases) {
  const words = new Set(wordsOf(text).map(normWord).filter(Boolean));
  return (phrases || []).map(p => {
    const pw = wordsOf(p).map(normWord).filter(Boolean);
    const got = pw.filter(w => words.has(w)).length;
    const cover = pw.length ? got / pw.length : 0;
    return { p, said: cover >= 0.99, cover };
  });
}
function ivPhrasePct(text, phrases) {
  const hits = ivPhraseHits(text, phrases);
  if (!hits.length) return 0;
  return Math.round((hits.reduce((s, h) => s + h.cover, 0) / hits.length) * 100);
}

function renderIvMockSummary() {
  const m = state.ivMock;
  if (!m) { location.hash = '#/interview/mock'; return; }
  const results = m.results;
  const pct = results.length ? Math.round(results.reduce((s, r) => s + r.pct, 0) / results.length) : 0;
  const weak = results.filter(r => r.pct < 50);
  if (!m.saved) {
    m.saved = true;
    state.interview.sessions.push({
      date: new Date().toISOString(),
      track: m.track,
      count: results.length,
      seconds: m.seconds,
      pct,
      questions: results.map(r => ({ id: r.id, pct: r.pct, weak: r.pct < 50 })),
    });
    if (state.interview.sessions.length > 50) state.interview.sessions = state.interview.sessions.slice(-50);
    saveInterview();
  }
  setHeader('خلصت المقابلة', `${results.length} أسئلة · ${pct}٪`, true);
  setTab('interview');
  main.innerHTML = `
    <div class="progress-card">
      <div class="row"><span>متوسط العبارات المهمة</span><b>${pct}%</b></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <p class="batch-note">${pct >= 70 ? 'مستوى كويس. جرّب مسار تاني أو أسئلة أصعب.' : pct >= 40 ? 'محتاج تشد شوية على العبارات المهمة. راجع الضعيف وبعدين عيد.' : 'ابدأ بالأقسام واقرا الإجابات القوية، وبعدين عيد المقابلة.'}</p>
    </div>
    <div class="iv-list">
      ${results.map(r => {
        const f = findIvItem(r.id);
        const q = f ? f.item : null;
        return `<a class="iv-item" href="#/interview/q/${encodeURIComponent(r.id)}">
          <span class="iv-q">${esc(q ? q.q : r.id)}</span>
          <span class="iv-ar">${r.pct}% من العبارات${r.weak ? ' · محتاج مراجعة' : ''}</span>
        </a>`;
      }).join('')}
    </div>
    ${weak.length ? `<p class="hint">الأسئلة اللي تحت 50% اتسجلت كضعيفة، وهتلاقيها في «راجع الأسئلة الضعيفة».</p>` : ''}
    <div class="iv-qacts">
      <button class="btn ghost" id="ivmAgain">مقابلة تانية</button>
      <button class="btn" id="ivmHome">رجوع للمقابلات</button>
    </div>`;
  $('#ivmAgain').onclick = () => { ivMockLeave(); location.hash = '#/interview/mock'; };
  $('#ivmHome').onclick = () => { ivMockLeave(); location.hash = '#/interview'; };
}

/* ---------- install tab ---------- */
function installSteps() {
  return `
    <div class="inst-card">
      <h3><span class="num">1</span> على أندرويد (كروم)</h3>
      <div class="inst-row">
        <div class="phone-mock" aria-hidden="true">
          <div class="pm-bar"><i></i><i></i><i></i></div>
          <div class="pm-body"><span></span><span></span><span class="short"></span></div>
          <div class="pm-arrow">↙</div>
        </div>
        <ol class="steps">
          <li>افتح التطبيق في <b>كروم</b> نفسه (مش من جوه واتساب).</li>
          <li>دوس على النقط التلاتة <b>⋮</b> اللي فوق على اليمين.</li>
          <li>اختار <b>«تثبيت التطبيق»</b> أو <b>«إضافة للشاشة الرئيسية»</b>.</li>
          <li>دوس <b>«تثبيت»</b> وخلاص.</li>
        </ol>
      </div>
    </div>
    <div class="inst-card">
      <h3><span class="num">2</span> على الآيفون (سفاري)</h3>
      <ol class="steps">
        <li>افتح التطبيق في <b>سفاري</b>.</li>
        <li>دوس على زرار المشاركة <b>⬆️</b> اللي تحت في النص.</li>
        <li>انزل واختار <b>«إضافة إلى الشاشة الرئيسية»</b>.</li>
        <li>دوس <b>«إضافة»</b> وخلاص.</li>
      </ol>
    </div>`;
}

function renderInstall() {
  setHeader('تثبيت التطبيق', 'خليه على شاشتك زي أي أبليكشن', true);
  setTab('');
  const standalone = isStandalone();
  const canPrompt = !!installPrompt && !standalone;
  main.innerHTML = `
    <div class="inst-hero">
      <div class="inst-icon">A</div>
      <div>
        <h2>جمل إنجليزي</h2>
        <p>يفتح من الشاشة الرئيسية زي أي أبليكشن، ويشتغل من غير نت، وتقدّمك محفوظ.</p>
      </div>
    </div>
    ${inAppBrowser && !standalone ? `<div class="inst-warn">انت فاتح التطبيق من جوه تطبيق تاني (واتساب أو فيسبوك). لازم تفتحه في <b>كروم</b> أو <b>سفاري</b> عشان تقدر تثبته.</div>` : ''}
    ${standalone
      ? `<div class="inst-state ok"><span class="tick">✓</span><div><b>التطبيق متثبت خلاص</b><p>انت فاتحه من الشاشة الرئيسية دلوقتي. مفيش حاجة تتعمل هنا.</p></div></div>`
      : canPrompt
        ? `<button class="btn inst-btn" id="installBtn">ثبّت التطبيق على الشاشة الرئيسية</button>
           <p class="hint" style="text-align:center">هتفتح نافذة كروم، دوس <b>Install</b> وجاهز.</p>`
        : `<div class="inst-state"><span class="bolt">⚡</span><div><b>التثبيت المباشر مش متاح دلوقتي</b><p>اتبع الخطوات اللي تحت، وخلّي بالك إن المتصفح لازم يكون كروم أو سفاري.</p></div></div>`}
    ${standalone ? '' : installSteps()}
    <p class="inst-foot">التثبيت مش بياخد مكان على الجهاز تقريباً، ومش بيمسح تقدّمك ولا المفضلة.</p>`;
  if (canPrompt) {
    $('#installBtn').onclick = async () => {
      const ev = installPrompt;
      installPrompt = null;
      try { ev.prompt(); await ev.userChoice; } catch (e) { /* المستخدم قفل النافذة */ }
      renderInstall();
    };
  }
}

/* ---------- جمل من عندي ---------- */
const MINE_TOPIC = 'mine';
function isMine(s) { return !!(s && (s.source === 'mine' || String(s.id || '').startsWith('mine-'))); }
function renderMineRoute(sub) {
  const a = sub && sub[0];
  if (a === 'new') return renderMineForm();
  if (a === 'import') return renderMineImport();
  return renderMine();
}
function normEn(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim(); }
function syncMineTopic() {
  state.topics[MINE_TOPIC] = {
    meta: { id: MINE_TOPIC, title: 'جمل من عندي', titleEn: 'My sentences', icon: '✍️' },
    sentences: state.mine.map(s => ({ ...s, _arN: normAr(s.ar), _enN: String(s.en).toLowerCase() })),
  };
  const meta = state.index.find(t => t.id === MINE_TOPIC);
  if (meta) {
    meta.count = state.mine.length;
    const levels = {};
    for (const s of state.mine) if (s.level) levels[s.level] = (levels[s.level] || 0) + 1;
    meta.levels = levels;
  }
  const rows = state.mine.map(s => [s.id, MINE_TOPIC, String(s.en || '').toLowerCase(), normAr(s.ar || '')]);
  state.searchIdx = (state.searchIdx || []).filter(r => r[1] !== MINE_TOPIC).concat(rows);
  state.topicMap = new Map(state.searchIdx.map(r => [r[0], r[1]]));
}
function ensureMineTopic() {
  if (!state.index.some(t => t.id === MINE_TOPIC)) {
    state.index.push({ id: MINE_TOPIC, title: 'جمل من عندي', titleEn: 'My sentences', icon: '✍️', file: '', count: 0, levels: {} });
  }
  if (!state.order.includes(MINE_TOPIC)) state.order.push(MINE_TOPIC);
  syncMineTopic();
}
// بيرجّع صف البحث المطابق لو الجملة موجودة بالفعل
function mineDuplicate(en) {
  const k = normEn(en);
  if (!k) return null;
  return (state.searchIdx || []).find(r => normEn(r[2]) === k) || null;
}
function newMineId() {
  let id = 'mine-' + Date.now();
  let n = 0;
  while (findSentence(id)) id = 'mine-' + Date.now() + '-' + (++n);
  return id;
}
function cleanIpa(v) {
  const t = String(v || '').trim();
  if (!t) return '';
  return t.startsWith('/') && t.endsWith('/') ? t : '/' + t.replace(/^\/+|\/+$/g, '') + '/';
}
function addMineSentence(obj) {
  const s = {
    id: newMineId(), source: 'mine',
    en: String(obj.en || '').trim(),
    ar: String(obj.ar || '').trim(),
    ipa: cleanIpa(obj.ipa),
    pron: String(obj.pron || '').trim(),
    grammar: String(obj.grammar || '').trim(),
    usage: String(obj.usage || '').trim(),
    level: ['A1', 'A2', 'B1', 'B2', 'C1'].includes(obj.level) ? obj.level : '',
    addedAt: new Date().toISOString().slice(0, 10),
  };
  state.mine.push(s);
  saveMine();
  syncMineTopic();
  return s;
}
function deleteMineSentence(id) {
  state.mine = state.mine.filter(s => s.id !== id);
  state.fav.delete(id);
  state.learned.delete(id);
  if (state.srs) delete state.srs[id];
  saveMine(); saveFav(); saveLearned(); saveSrs();
  syncMineTopic();
}
function mineHomeCard() {
  const n = state.mine.length;
  return `<a class="gram-card" href="#/mine">
    <span class="gc-icon">✍️</span>
    <span class="gc-body">
      <span class="gc-title">${n ? `جمل من عندي (${n})` : 'ضيف جمل من عندك'}</span>
      <span class="gc-sub">${n ? 'جملك داخلة المراجعة والتمارين والبحث' : 'من مقابلة أو شغل أو أي حاجة سمعتها'}</span>
    </span>
    <span class="gc-arrow">›</span>
  </a>`;
}
function renderMine() {
  setTab('');
  setHeader('جمل من عندي', `${state.mine.length} جملة خاصة بيك`, true);
  const list = state.mine;
  main.innerHTML = `
    <div class="mine-hero"><p>الجمل اللي بتضيفها هنا بتخش نفس المراجعة والتمارين والبحث، وبتفضل على جهازك بس. ومش بتختلط بجمل التطبيق الجاهزة.</p></div>
    <div class="mine-actions">
      <a class="btn" href="#/mine/new">＋ جملة جديدة</a>
      <a class="btn ghost" href="#/mine/import">استيراد قائمة</a>
    </div>
    ${list.length
      ? '<div id="mineList"></div><p class="sticky-note">علامة «من عندك» بتفرّق بين جملك وجمل التطبيق. لو مسحت جملة بتتشال من المراجعة والمفضلة كمان.</p>'
      : '<div class="empty"><span class="big">✍️</span>لسه مفيش جمل من عندك. ضيف جملة من مقابلة أو من شغلك، وهتلاقيها في المراجعة والتمارين والبحث.</div>'}
  `;
  if (list.length) {
    const box = $('#mineList');
    renderBatched(box, [...list].reverse(), s => sentenceCard(s, MINE_TOPIC));
  }
}
let minePrefill = null;
function renderMineForm() {
  setTab('');
  const p = minePrefill || {};
  setHeader('جملة جديدة', 'اكتبها زي ما سمعتها', true);
  const lvlOpt = (v, t) => `<option value="${v}"${(p.level || '') === v ? ' selected' : ''}>${t}</option>`;
  main.innerHTML = `
    <div class="form-card">
      <label class="field"><span>الإنجليزي <b>*</b></span>
        <textarea id="mEn" rows="2" dir="ltr" placeholder="Could you repeat that, please?">${esc(p.en || '')}</textarea></label>
      <label class="field"><span>المعنى بالعربي <b>*</b></span>
        <textarea id="mAr" rows="2" placeholder="ممكن تعيد تاني لو سمحت؟">${esc(p.ar || '')}</textarea></label>
      <details class="form-more"${p.en ? ' open' : ''}>
        <summary>تفاصيل زيادة (اختياري)</summary>
        <label class="field"><span>النطق IPA</span><input id="mIpa" dir="ltr" placeholder="/kʊd juː rɪˈpiːt ðæt/" value="${esc(p.ipa || '')}"></label>
        <label class="field"><span>كلمات صعبة</span><input id="mPron" placeholder="repeat التشديد على الجزء التاني" value="${esc(p.pron || '')}"></label>
        <label class="field"><span>القاعدة</span><input id="mGrammar" placeholder="could أأدب من can في الطلب" value="${esc(p.grammar || '')}"></label>
        <label class="field"><span>امتى تقولها</span><input id="mUsage" placeholder="لما مش سامع حد في مقابلة أو مكالمة" value="${esc(p.usage || '')}"></label>
        <label class="field"><span>المستوى</span><select id="mLevel">${lvlOpt('', 'مش محدد')}${lvlOpt('A1', 'A1 · مبتدئ')}${lvlOpt('A2', 'A2 · تحت المتوسط')}${lvlOpt('B1', 'B1 · متوسط')}${lvlOpt('B2', 'B2 · فوق المتوسط')}${lvlOpt('C1', 'C1 · متقدم')}</select></label>
      </details>
      <p class="form-err" id="mErr" hidden></p>
      <div class="sheet-actions">
        <a class="btn ghost" href="#/mine">إلغاء</a>
        <button class="btn" id="mSave">احفظ الجملة</button>
      </div>
    </div>`;
  const showErr = (msg) => { const el = $('#mErr'); el.textContent = msg; el.hidden = false; };
  $('#mSave').onclick = () => {
    const en = $('#mEn').value.trim();
    const ar = $('#mAr').value.trim();
    if (!en) return showErr('اكتب الجملة بالإنجليزي الأول.');
    if (!ar) return showErr('اكتب معنى الجملة بالعربي.');
    if (!/[\u0600-\u06FF]/.test(ar)) return showErr('المعنى لازم يكون مكتوب بالعربي.');
    const dup = mineDuplicate(en);
    if (dup) {
      const t = topicTitle(dup[1]) || dup[1];
      return showErr(`الجملة دي موجودة بالفعل في ${dup[1] === MINE_TOPIC ? 'جمل من عندي' : 'موضوع ' + t}. مش محتاج تضيفها تاني.`);
    }
    addMineSentence({
      en, ar,
      ipa: $('#mIpa').value, pron: $('#mPron').value,
      grammar: $('#mGrammar').value, usage: $('#mUsage').value,
      level: $('#mLevel').value,
    });
    minePrefill = null;
    location.hash = '#/mine';
  };
}
function parseMineList(text) {
  const raw = String(text || '').trim();
  if (!raw) return { items: [], bad: 0, json: false };
  if (raw.startsWith('[') || raw.startsWith('{')) {
    try {
      const data = JSON.parse(raw);
      const arr = Array.isArray(data) ? data : (Array.isArray(data.mine) ? data.mine : (Array.isArray(data.sentences) ? data.sentences : null));
      if (!arr) return { items: [], bad: 0, json: true, error: 'الملف مفيهوش قايمة جمل.' };
      const items = arr.filter(x => x && typeof x.en === 'string' && typeof x.ar === 'string')
        .map(x => ({ en: x.en, ar: x.ar, ipa: x.ipa || '', pron: x.pron || '', grammar: x.grammar || '', usage: x.usage || '', level: x.level || '' }));
      return { items, bad: arr.length - items.length, json: true };
    } catch (e) {
      return { items: [], bad: 0, json: true, error: 'الملف مش JSON سليم.' };
    }
  }
  const items = [];
  let bad = 0;
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const parts = t.split(/\s*\|\s*|\t+/);
    if (parts.length < 2 || !parts[0].trim() || !parts[1].trim()) { bad++; continue; }
    items.push({ en: parts[0].trim(), ar: parts.slice(1).join(' | ').trim() });
  }
  return { items, bad, json: false };
}
function renderMineImport() {
  setTab('');
  setHeader('استيراد جمل', 'سطر لكل جملة', true);
  main.innerHTML = `
    <div class="form-card">
      <p class="hint">سطر لكل جملة بالشكل ده: <b dir="ltr">English | عربي</b><br>أو الصق ملف JSON صادر من التطبيق (فيه <b dir="ltr">mine</b>).</p>
      <textarea id="mImp" rows="9" dir="auto" placeholder="Could you repeat that? | ممكن تعيد؟&#10;I'll get back to you. | هرجعلك."></textarea>
      <p class="form-err" id="mImpErr" hidden></p>
      <p class="hint" id="mImpInfo">لسه مفيش حاجة.</p>
      <div class="sheet-actions">
        <a class="btn ghost" href="#/mine">رجوع</a>
        <button class="btn" id="mImpGo" disabled>أضفهم</button>
      </div>
    </div>`;
  let parsed = { items: [], bad: 0 };
  const refresh = () => {
    parsed = parseMineList($('#mImp').value);
    const err = $('#mImpErr');
    if (parsed.error) { err.textContent = parsed.error; err.hidden = false; }
    else err.hidden = true;
    const n = parsed.items.length;
    const dupN = parsed.items.filter(it => mineDuplicate(it.en)).length;
    const add = n - dupN;
    $('#mImpInfo').textContent = n
      ? `اتقرأ ${n} جملة · هيتضاف ${add}${dupN ? ` · ${dupN} موجودين بالفعل` : ''}${parsed.bad ? ` · ${parsed.bad} سطر مش مفهوم` : ''}`
      : (parsed.bad ? `${parsed.bad} سطر مش مفهوم — لازم يكون فيه | بين الإنجليزي والعربي.` : 'لسه مفيش حاجة.');
    $('#mImpGo').disabled = add <= 0;
  };
  $('#mImp').addEventListener('input', refresh);
  $('#mImpGo').onclick = () => {
    let added = 0, skipped = 0;
    for (const it of parsed.items) {
      if (mineDuplicate(it.en)) { skipped++; continue; }
      addMineSentence(it);
      added++;
    }
    minePrefill = null;
    alert(`اتضاف ${added} جملة${skipped ? ` · ${skipped} كانوا موجودين` : ''}. هتلاقيهم في «جمل من عندي».`);
    location.hash = '#/mine';
  };
}
/* ---------- مدرب النطق ---------- */
function renderPronRoute(sub) {
  const a = sub && sub[0];
  if (a) return renderPronDrill(decodeURIComponent(a));
  return renderPronHome();
}
async function loadPron() {
  if (state.pron.index) return state.pron.index;
  if (!state.pron.loading) {
    state.pron.loading = true;
    try {
      const res = await fetch('data/pron/pairs.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('pron');
      state.pron.index = await res.json();
    } catch (e) {
      state.pron.index = { pairs: [] };
    } finally {
      state.pron.loading = false;
    }
  }
  return state.pron.index;
}
function savePron() { localStorage.setItem(LS.pron, JSON.stringify(state.pron.progress)); }
function shuffleArr(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
async function renderPronHome() {
  setTab('');
  await loadPron();
  const pairs = (state.pron.index && state.pron.index.pairs) || [];
  setHeader('مدرب النطق', 'الأصوات اللي المصريين بيلخبطوها', true);
  if (!pairs.length) {
    main.innerHTML = '<div class="empty"><span class="big">🎧</span>بنك الأصوات مش متاح دلوقتي. جرّب تفتح التطبيق تاني.</div>';
    return;
  }
  const done = pairs.filter(p => state.pron.progress[p.id] && state.pron.progress[p.id].best > 0).length;
  main.innerHTML = `
    <div class="mine-hero"><p>اسمع الكلمة، اختار اللي سمعته، وبعدين انطقها إنت. الأزواج دي هي الأصوات اللي بتفرّق بين كلمة وكلمة في الإنجليزي.</p></div>
    <p class="today-line">جرّبت ${done} من ${pairs.length} صوت</p>
    <div class="pron-list">${pairs.map((p, i) => pronRow(p, i)).join('')}</div>
    <p class="sticky-note">${SR
      ? 'التقييم الآلي بيقيس الكلمات اللي المتصفح سمعها، مش دقة نطقك بالظبط، ومحتاج نت. التسجيل والتظليل شغالين أوفلاين.'
      : 'المتصفح ده مش بيدعم التعرّف على الكلام، فالتقييم الآلي مش هيشتغل. التمرين بالسمع والتسجيل شغال عادي.'}</p>`;
}
function pronRow(p, i) {
  const g = state.pron.progress[p.id];
  const score = g && typeof g.best === 'number' ? `${g.best}/${g.total}` : '';
  return `<a class="gram-item${score ? ' done' : ''}" href="#/pron/${encodeURIComponent(p.id)}">
    <span class="gi-num">${i + 1}</span>
    <span class="gi-body">
      <span class="gi-title">${esc(p.ar)}</span>
      <span class="gi-sub" dir="ltr">${esc(p.label)} · ${p.words.length}</span>
    </span>
    <span class="gi-score">${score}</span>
  </a>`;
}
let pronState = null;

/* ---------- رسومات شكل الفم (SVG inline، من غير مكتبات) ---------- */
const MOUTH_INFO = {
  'p-b': ['bilabial', 'الشفايف بتتقفل وبعدها تنفتح. p فيها نفس هواء، وb من غير نفس.'],
  'f-v': ['labiodental', 'الشفة تحت بتلمس السنان العليا. v فيها صوت من الزور، f نفس بس.'],
  'th-s': ['dental', 'طرف اللسان بين السنان. th كده، وs اللسان ورا السنان شوية.'],
  'th-z': ['dental', 'نفس وضع th، بس z فيها صوت من الزور.'],
  'ng-n': ['velar', 'ورا اللسان بيلمس سقف الحلق. ng كده، وn اللسان قدام.'],
  'ship-sheep': ['vowelHigh', 'الشفايف مفرودة واللسان عالي. ship قصير، sheep طويل.'],
  'bed-bad': ['vowelMid', 'الفم مفتوح أكتر واللسان واطي. bad أوسع من bed.'],
  'zh-sh': ['postalveolar', 'اللسان أبعد شوية لورا. sh نفس، وzh صوت من الزور.'],
  'clusters': ['neutral', 'سواكن ورا بعض في آخر الكلمة، من غير حركة بينهم.'],
  'ed-endings': ['neutral', 'ed بتتقال t أو d أو id حسب الصوت اللي قبلها.'],
};
function mouthSVG(kind) {
  const A = 'var(--accent)';
  const P = {
    bilabial:     { dy: 0,  lips: 'closed',  tongue: 'rest',   tip: [230, 98] },
    labiodental:  { dy: 2,  lips: 'tuck',    tongue: 'rest',   tip: [230, 98] },
    dental:       { dy: 14, lips: 'open',    tongue: 'dental', tip: [296, 95] },
    alveolar:     { dy: 6,  lips: 'retract', tongue: 'alveolar', tip: [232, 75] },
    postalveolar: { dy: 16, lips: 'round',   tongue: 'curl',   tip: [214, 92] },
    velar:        { dy: 22, lips: 'open',    tongue: 'velar',  tip: [240, 116] },
    vowelHigh:    { dy: 10, lips: 'spread',  tongue: 'high',   tip: [214, 82] },
    vowelMid:     { dy: 26, lips: 'open',    tongue: 'low',    tip: [228, 120] },
  }[kind] || { dy: 16, lips: 'open', tongue: 'mid', tip: [222, 104] };
  const st = 'fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"';
  const TONGUE = {
    rest: 'M118,118 C124,104 152,94 186,92 C204,91 220,94 230,98 C222,110 196,118 166,122 C142,124 126,123 118,118 Z',
    dental: 'M118,118 C126,102 156,92 190,90 C216,88 244,91 288,93 C298,94 298,100 288,101 C252,105 220,110 194,116 C164,123 128,124 118,118 Z',
    alveolar: 'M118,118 C124,104 150,94 184,88 C202,84 220,78 232,75 C238,88 218,102 194,112 C164,122 128,124 118,118 Z',
    curl: 'M118,118 C124,104 150,94 184,89 C200,87 212,88 214,96 C206,108 188,115 170,119 C150,125 128,124 118,118 Z',
    velar: 'M118,122 C120,96 132,74 146,66 C158,59 170,64 170,80 C170,98 190,110 214,116 C230,120 242,119 250,115 C238,126 198,130 166,128 C140,126 122,126 118,122 Z',
    high: 'M118,118 C122,102 148,90 180,82 C198,78 212,78 218,86 C214,100 198,109 180,116 C156,124 128,124 118,118 Z',
    low: 'M118,124 C126,112 158,106 190,104 C208,103 222,105 228,110 C222,120 200,126 176,130 C150,134 126,132 118,124 Z',
    mid: 'M118,120 C126,108 156,100 188,98 C206,97 220,100 228,104 C220,116 198,122 170,126 C146,129 126,127 118,120 Z',
  };
  const teeth = (y) => `<path d="M224,${y} h18 v13 h-18 z M202,${y + 2} h18 v11 h-18 z" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-opacity=".65" stroke-width="1.6"/>`;
  const lipU = `<path d="M252,66 C234,54 212,52 202,60 C216,72 234,76 252,78 Z" fill="${A}" fill-opacity=".34" stroke="${A}" stroke-width="2.8" stroke-linejoin="round"/>`;
  const upper = `<path d="M250,74 C226,66 196,62 168,64 C138,67 114,78 104,96" ${st}/>`
    + `<path d="M104,96 C96,104 96,112 100,120" ${st}/>`
    + teeth(74) + (P.lips === 'closed' ? '' : lipU);
  let lipLow = '';
  if (P.lips === 'closed') {
    lipLow = `<path d="M252,64 C236,52 214,52 204,62 C214,84 214,102 204,118 C216,128 238,124 252,112 Z" fill="${A}" fill-opacity=".34" stroke="${A}" stroke-width="2.8" stroke-linejoin="round"/><path d="M252,88 C238,84 222,84 210,88 C222,92 238,94 252,92 Z" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-opacity=".5" stroke-width="1.6"/>`;
  } else if (P.lips === 'round') {
    lipLow = `<path d="M272,118 C256,130 230,132 218,124 C234,114 254,112 270,110 Z" fill="${A}" fill-opacity=".34" stroke="${A}" stroke-width="2.8" stroke-linejoin="round"/>`;
  } else if (P.lips === 'spread') {
    lipLow = `<path d="M246,110 C234,116 216,118 208,114 C220,106 234,104 246,102 Z" fill="${A}" fill-opacity=".34" stroke="${A}" stroke-width="2.8" stroke-linejoin="round"/>`;
  } else if (P.lips === 'retract') {
    lipLow = `<path d="M244,112 C232,120 214,122 206,116 C218,108 232,106 244,104 Z" fill="${A}" fill-opacity=".34" stroke="${A}" stroke-width="2.8" stroke-linejoin="round"/>`;
  } else if (P.lips === 'tuck') {
    lipLow = `<path d="M252,110 C240,112 230,98 228,86 C218,90 214,102 214,110 C226,120 240,120 252,110 Z" fill="${A}" fill-opacity=".34" stroke="${A}" stroke-width="2.8" stroke-linejoin="round"/>`;
  } else {
    lipLow = `<path d="M252,116 C236,128 214,130 204,120 C218,110 236,106 252,106 Z" fill="${A}" fill-opacity=".34" stroke="${A}" stroke-width="2.8" stroke-linejoin="round"/>`;
  }
  if (P.lips === 'round') {
    lipLow += `<path d="M272,72 C256,60 232,58 220,66 C236,76 254,78 270,80 Z" fill="${A}" fill-opacity=".34" stroke="${A}" stroke-width="2.8" stroke-linejoin="round"/>`;
  }
  const jaw = `<g class="jaw" style="--dy:${P.dy}px" transform="translate(0,${P.dy})">`
    + `<path d="${TONGUE[P.tongue]}" fill="${A}" fill-opacity=".55" stroke="${A}" stroke-width="3" stroke-linejoin="round"/>`
    + teeth(96) + lipLow
    + `<circle cx="${P.tip[0]}" cy="${P.tip[1]}" r="5.5" fill="${A}"/>`
    + `</g>`;
  const air = `<path d="M${P.lips === 'round' ? 292 : 278} 94 h${P.lips === 'round' ? 24 : 32}" stroke="${A}" stroke-width="2.5" stroke-dasharray="6 5" stroke-linecap="round"/><path d="M${P.lips === 'round' ? 308 : 302} 87 l8 7 -8 7" fill="none" stroke="${A}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const label = (x, y, t) => `<text x="${x}" y="${y}" fill="currentColor" fill-opacity=".55" font-size="12.5" text-anchor="middle">${t}</text>`;
  const marks = label(148, 44, 'سقف الحلق') + `<path d="M148,48 L156,64" stroke="currentColor" stroke-opacity=".3" stroke-width="1.4"/>`
    + label(226, 34, 'سنان') + `<path d="M226,38 L228,72" stroke="currentColor" stroke-opacity=".3" stroke-width="1.4"/>`
    + label(158, 194, 'لسان') + `<path d="M158,186 L176,${134 + P.dy}" stroke="currentColor" stroke-opacity=".3" stroke-width="1.4"/>`
    + label(296, 56, 'شفايف') + `<path d="M292,60 L${P.lips === 'round' ? 274 : 260},70" stroke="currentColor" stroke-opacity=".3" stroke-width="1.4"/>`;
  return `<svg class="mouth" viewBox="0 0 340 205" aria-hidden="true">`
    + upper + jaw + air + marks + '</svg>';
}
async function renderPronDrill(id) {
  setTab('');
  await loadPron();
  const pair = ((state.pron.index && state.pron.index.pairs) || []).find(p => p.id === id);
  if (!pair) { location.hash = '#/pron'; return; }
  if (!pronState || pronState.pairId !== id) {
    pronState = {
      pairId: id,
      items: shuffleArr(pair.words).slice(0, 8).map(w => ({ a: w[0], b: w[1], side: Math.random() < 0.5 ? 0 : 1 })),
      i: 0, right: 0, wrong: 0, chosen: null,
    };
  }
  const st = pronState;
  const total = st.items.length;
  const finished = st.i >= total;
  setHeader(pair.ar, `${pair.label} · ${Math.min(st.i + 1, total)}/${total}`, true);
  if (finished) {
    const pct = Math.round((st.right / total) * 100);
    const prev = state.pron.progress[id] || {};
    main.innerHTML = `
      <div class="quiz-result">
        ${qrScoreHTML(st.right, total)}
        <p class="qr-msg">${pct >= 80 ? 'ودنك ماسكة الفرق. جرّب تنطقها دلوقتي.' : pct >= 50 ? 'تمام، بس لسه فيه خلط. اسمع الزوجين تاني قبل ما تجاوب.' : 'الزوج ده محتاج تركيز. اسمع الفرق 3 مرات قبل ما تجاوب.'}</p>
        <button class="btn ghost" id="pronRetry">جرّب تاني</button>
      </div>
      <h2 class="sec">انطقها إنت</h2>
      ${SR ? pronScoreHTML(pair.words[0][st.right % 2]) : '<p class="hint">التقييم الآلي مش متاح على المتصفح ده. استخدم التظليل تحت.</p>'}
      <h2 class="sec">ظلّل الصوت</h2>
      ${shadowHTML(pair.words[0][0] + '. ' + pair.words[0][1] + '.')}
      <p class="sticky-note">التسجيل بيتم على جهازك ومش بيتحفظ. التقييم الآلي (لو ظاهر) بيحتاج نت.</p>
      <div class="lesson-nav"><a class="btn ghost" href="#/pron">كل الأصوات</a></div>`;
    wireQrScore(main);
    const prevBest = prev.best || 0;
    state.pron.progress[id] = {
      best: Math.max(prevBest, st.right), total,
      tries: (prev.tries || 0) + 1,
      at: new Date().toISOString().slice(0, 10),
    };
    savePron();
    $('#pronRetry').onclick = () => { pronState = null; renderPronDrill(id); };
    wirePronScore(main);
    wireShadow(main);
    return;
  }
  const item = st.items[st.i];
  const target = item.side === 0 ? item.a : item.b;
  const answered = st.chosen !== null;
  const pickCls = (side) => {
    let c = 'opt';
    if (answered) {
      if (side === item.side) c += ' ok';
      else if (side === st.chosen) c += ' bad';
    }
    return c;
  };
  main.innerHTML = `
    <div class="pron-tip"><b>الفرق:</b> ${esc(pair.tip)}</div>
    ${(()=>{const mi = MOUTH_INFO[pair.id] || ['neutral', ''];return `<div class="pron-char-card">
      <div class="pron-char-stage">
        <img class="pron-char-img" src="img/cast/mia.webp" alt="" width="441" height="877" decoding="async">
      </div>
      <p class="mouth-cap"><b>شكل الفم:</b> ${esc(mi[1])}</p>
    </div>`;})()}
    <div class="bar gram-bar"><i style="width:${Math.round((st.i / total) * 100)}%"></i></div>
    <div class="pron-card">
      <button class="pron-play" id="pronPlay" aria-label="اسمع الكلمة">🔊</button>
      <p class="hint">${answered ? 'اللي سمعته:' : 'اسمع واختار الكلمة اللي سمعتها'}</p>
      <div class="pron-opts">
        <button class="${pickCls(0)}" data-pick="0" dir="ltr"${answered ? ' disabled' : ''}>${esc(item.a)}</button>
        <button class="${pickCls(1)}" data-pick="1" dir="ltr"${answered ? ' disabled' : ''}>${esc(item.b)}</button>
      </div>
      <div class="pron-fb">${answered
        ? (st.chosen === item.side
          ? `<p class="q-why good">${mascotSVG('happy small')}صح — كانت <b dir="ltr">${esc(target)}</b>. اسمع الاتنين ورا بعض.</p>`
          : `<p class="q-why bad-w">${catSVG('sad', 'small')}لأ — كانت <b dir="ltr">${esc(target)}</b>. اسمع الاتنين ورا بعض وكرّر.</p>`)
        : ''}</div>
      ${answered ? '<button class="btn" id="pronNext">التالي</button>' : ''}
    </div>
    <h2 class="sec">ظلّل الصوت</h2>
    ${shadowHTML(item.a + '. ' + item.b + '.')}`;
  $('#pronPlay').onclick = () => speak(target);
  main.querySelectorAll('[data-pick]').forEach(b => {
    b.onclick = () => {
      if (answered) return;
      st.chosen = Number(b.dataset.pick);
      if (st.chosen === item.side) st.right++;
      else { st.wrong++; logError({ id: null, mode: 'pron', given: st.chosen === 0 ? item.a : item.b, correct: target }); }
      renderPronDrill(id);
      setTimeout(() => { speak(item.a); setTimeout(() => speak(item.b), 900); }, 150);
    };
  });
  const next = $('#pronNext');
  if (next) next.onclick = () => { st.i++; st.chosen = null; renderPronDrill(id); };
  wireShadow(main);
  if (!answered) setTimeout(() => { const b = $('#pronPlay'); if (b) b.click(); }, 350);
}
function pronScoreHTML(word) {
  return `<div class="pron-score" data-target="${esc(word)}">
    <div class="ps-row">
      <button class="mini mic" data-ps="mic" aria-label="انطق الكلمة">🎤</button>
      <span class="ps-word" dir="ltr">${esc(word)}</span>
    </div>
    <div class="ps-out"></div>
    <p class="hint">التقييم بيقيس الكلمات اللي المتصفح سمعها، مش دقة نطقك بالظبط. محتاج نت.</p>
  </div>`;
}
function wirePronScore(root) {
  root.querySelectorAll('.pron-score').forEach(box => {
    const btn = box.querySelector('[data-ps=mic]');
    if (!btn || btn.dataset.wired) return;
    btn.dataset.wired = '1';
    const word = box.dataset.target;
    const out = box.querySelector('.ps-out');
    btn.onclick = () => {
      if (!SR) { out.innerHTML = '<p class="hint">المتصفح ده مش بيدعم التعرّف على الكلام.</p>'; return; }
      let rec;
      try { rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 1; }
      catch (e) { out.innerHTML = '<p class="hint">المتصفح مش قادر يفتح الميكروفون.</p>'; return; }
      btn.classList.add('on');
      out.innerHTML = '<p class="hint">بسمعك…</p>';
      rec.onresult = (ev) => {
        const heard = (ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript) || '';
        showSpeechScore(out, word, heard);
      };
      rec.onerror = (ev) => {
        const err = ev && ev.error;
        out.innerHTML = `<p class="hint">${err === 'not-allowed' || err === 'service-not-allowed'
          ? 'التطبيق محتاج إذن الميكروفون. اسمح له من إعدادات المتصفح.'
          : err === 'network'
            ? 'التقييم محتاج نت، ومفيش نت دلوقتي. التمرين بالسمع والتسجيل شغال عادي.'
            : 'المتصفح مقدرش يسمعك. جرّب تاني — ده مش تقييم لنطقك.'}</p>`;
      };
      rec.onend = () => btn.classList.remove('on');
      try { rec.start(); } catch (e) { btn.classList.remove('on'); out.innerHTML = '<p class="hint">جرّب تاني بعد لحظة.</p>'; }
    };
  });
}
function shadowHTML(text) {
  return `<div class="shadow" data-shadow="${esc(text)}">
    <div class="shadow-actions">
      <button class="btn ghost" data-sh="rec">🎙 سجّل صوتك</button>
      <button class="btn ghost" data-sh="tts" disabled>🔊 النطق الأصلي</button>
    </div>
    <audio class="shadow-audio" controls hidden></audio>
    <p class="hint shadow-msg">سجّل، اسمع نفسك، وبعدين اسمع النطق الأصلي. التسجيل على جهازك بس ومش بيتحفظ.</p>
  </div>`;
}
function wireShadow(root) {
  root.querySelectorAll('[data-shadow]').forEach(box => {
    if (box.dataset.wired) return;
    box.dataset.wired = '1';
    const text = box.dataset.shadow;
    const recBtn = box.querySelector('[data-sh=rec]');
    const ttsBtn = box.querySelector('[data-sh=tts]');
    const audio = box.querySelector('.shadow-audio');
    const msg = box.querySelector('.shadow-msg');
    let rec = null, chunks = [], timer = null;
    ttsBtn.onclick = () => speak(text);
    recBtn.onclick = async () => {
      if (rec && rec.state === 'recording') { rec.stop(); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
        msg.textContent = 'المتصفح ده مش بيسجّل صوت. جرّب كروم أو سفاري.';
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = [];
        rec = new MediaRecorder(stream);
        rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = () => {
          stream.getTracks().forEach(t => t.stop());
          try {
            const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
            if (audio.src) URL.revokeObjectURL(audio.src);
            audio.src = URL.createObjectURL(blob);
            audio.hidden = false;
            ttsBtn.disabled = false;
            recBtn.textContent = '🎙 سجّل تاني';
            msg.textContent = 'اسمع نفسك، وبعدين اسمع النطق الأصلي. كرّرها لحد ما تقرب.';
          } catch (e) { msg.textContent = 'التسجيل اتقطع. جرّب تاني.'; }
          clearTimeout(timer);
        };
        rec.start();
        recBtn.textContent = '⏹ وقف التسجيل';
        msg.textContent = 'بيسجّل… اتكلم بصوت عادي.';
        timer = setTimeout(() => { try { if (rec && rec.state === 'recording') rec.stop(); } catch (e) { /* خلص لوحده */ } }, 8000);
      } catch (e) {
        msg.textContent = 'محتاج إذن الميكروفون عشان تسجّل. اسمح له من المتصفح وجرّب تاني.';
      }
    };
  });
}
/* ---------- الكلام السريع والاختصارات ---------- */
const FAST_RULES = [
  [/\bgoing to\b/gi, 'gonna'],
  [/\bwant to\b/gi, 'wanna'],
  [/\bhave to\b/gi, 'hafta'],
  [/\bgot to\b/gi, 'gotta'],
  [/\bkind of\b/gi, 'kinda'],
  [/\bsort of\b/gi, 'sorta'],
  [/\blet me\b/gi, 'lemme'],
  [/\bgive me\b/gi, 'gimme'],
  [/\bdid you\b/gi, 'didja'],
  [/\bwhat are you\b/gi, 'whaddya'],
  [/\bcome on\b/gi, "c'mon"],
  [/\bout of\b/gi, 'outta'],
  [/\bbecause\b/gi, "'cause"],
];
const CONTRACT_RULES = [
  [/\bI am\b/gi, "I'm"], [/\byou are\b/gi, "you're"], [/\bwe are\b/gi, "we're"],
  [/\bthey are\b/gi, "they're"], [/\bit is\b/gi, "it's"], [/\bthat is\b/gi, "that's"],
  [/\bdo not\b/gi, "don't"], [/\bdoes not\b/gi, "doesn't"], [/\bdid not\b/gi, "didn't"],
  [/\bI will\b/gi, "I'll"], [/\bwe will\b/gi, "we'll"], [/\bcan not\b/gi, "can't"],
  [/\bcannot\b/gi, "can't"], [/\bI have\b/gi, "I've"], [/\bwill not\b/gi, "won't"],
];
// بيرجّع الشكل السريع للجملة لو فيه اختصار حقيقي، وإلا null
function fastOf(en) {
  let out = String(en || '');
  let hits = 0;
  for (const [re, to] of FAST_RULES) {
    const before = out;
    out = out.replace(re, to);
    if (out !== before) hits++;
  }
  if (!hits) return null;
  for (const [re, to] of CONTRACT_RULES) out = out.replace(re, to);
  out = out.trim();
  // لو الجملة الأصلية بتبدأ بحرف كابيتال، خلي الشكل السريع كمان
  if (/^[A-Z]/.test(String(en).trim()) && out) out = out[0].toUpperCase() + out.slice(1);
  return out;
}
function rateLabel() { return state.playRate === 1 ? '1×' : state.playRate + '×'; }
function cycleRate() {
  const order = [0.7, 1, 1.25];
  const i = order.indexOf(state.playRate);
  state.playRate = order[(i + 1) % order.length];
  document.querySelectorAll('.mini.rate').forEach(b => { b.textContent = rateLabel(); });
  return state.playRate;
}
function renderFastRoute(sub) {
  const a = sub && sub[0];
  if (a === 'glossary') return renderFastGlossary();
  return renderFastDrill();
}
async function loadReductions() {
  if (state.red) return state.red;
  try {
    const res = await fetch('data/reductions.json', { cache: 'no-cache' });
    state.red = res.ok ? await res.json() : { items: [] };
  } catch (e) { state.red = { items: [] }; }
  return state.red;
}
function fastPool(items) {
  const pool = items.map(it => ({ slow: it.slowSentence, fast: it.fastSentence, ar: it.ar, tag: it.fast }));
  for (const s of allSentences()) {
    const f = fastOf(s.en);
    if (f) pool.push({ slow: s.en, fast: f, ar: s.ar, tag: 'من التطبيق', id: s.id });
  }
  return pool;
}
async function renderFastGlossary() {
  setTab('');
  await loadReductions();
  const items = (state.red && state.red.items) || [];
  setHeader('الاختصارات', 'اللي بيتشال من الكلام السريع', true);
  main.innerHTML = `
    <div class="mine-hero"><p>الإنجليزي في الكلام العادي بيتاكل شوية: gonna بدل going to. الجدول ده هو اللي هتسمعه في الأفلام والشغل والمكالمات.</p></div>
    <div class="gloss-list">${items.map(it => `<div class="gloss">
      <div class="gloss-head"><b dir="ltr">${esc(it.fast)}</b><span dir="ltr">${esc(it.slow)}</span><i>${esc(it.means)}</i></div>
      <div class="gloss-ex">
        <div><button class="mini play" data-gl="${esc(it.fastSentence)}" aria-label="اسمع السريع">🔊</button><span dir="ltr">${esc(it.fastSentence)}</span></div>
        <div class="gloss-slow"><span dir="ltr">${esc(it.slowSentence)}</span></div>
        <div class="gloss-ar">${esc(it.ar)}</div>
      </div>
      <p class="gloss-note">${esc(it.note)}</p>
    </div>`).join('')}</div>
    <div class="lesson-nav"><a class="btn ghost" href="#/fast">جرّب التمرين</a></div>`;
  main.querySelectorAll('[data-gl]').forEach(b => { b.onclick = () => speak(b.dataset.gl, b, 1.25); });
}
let fastState = null;
async function renderFastDrill() {
  setTab('');
  await loadReductions();
  const items = (state.red && state.red.items) || [];
  if (!items.length) {
    main.innerHTML = '<div class="empty"><span class="big">🏃</span>قاموس الاختصارات مش متاح دلوقتي.</div>';
    return;
  }
  if (!fastState) fastState = { mode: 'pick', items: null, i: 0, right: 0, chosen: null, typed: '', checked: false };
  if (!fastState.items) {
    const pool = fastPool(items);
    fastState.items = shuffleArr(pool).slice(0, 8).map(it => {
      const wrongs = shuffleArr(pool.filter(x => x.slow !== it.slow)).slice(0, 3).map(x => x.slow);
      return { ...it, options: shuffleArr([it.slow, ...wrongs]) };
    });
  }
  const st = fastState;
  const total = st.items.length;
  setHeader('الكلام السريع', `${st.mode === 'pick' ? 'اختار' : 'اكتب'} · ${Math.min(st.i + 1, total)}/${total}`, true);
  if (st.i >= total) {
    const pct = Math.round((st.right / total) * 100);
    main.innerHTML = `
      <div class="quiz-result">
        ${qrScoreHTML(st.right, total)}
        <p class="qr-msg">${pct >= 80 ? 'ودنك بقت ماسكة الكلام الطبيعي.' : pct >= 50 ? 'كويس، بس محتاج تسمع السريع أكتر.' : 'ابدأ بقاموس الاختصارات وارجع تاني.'}</p>
        <button class="btn ghost" id="fastRetry">جرّب تاني</button>
      </div>
      <div class="lesson-nav"><a class="btn ghost" href="#/fast/glossary">الاختصارات</a></div>`;
    wireQrScore(main);
    $('#fastRetry').onclick = () => { fastState = null; renderFastDrill(); };
    return;
  }
  const it = st.items[st.i];
  const answered = st.mode === 'pick' ? st.chosen !== null : st.checked;
  main.innerHTML = `
    <div class="chips">
      <button class="chip${st.mode === 'pick' ? ' on' : ''}" data-fm="pick">اختار</button>
      <button class="chip${st.mode === 'write' ? ' on' : ''}" data-fm="write">اكتبها</button>
    </div>
    <div class="bar gram-bar"><i style="width:${Math.round((st.i / total) * 100)}%"></i></div>
    <div class="pron-card">
      <button class="pron-play" id="fastPlay" aria-label="اسمع بسرعة">🔊</button>
      <p class="hint">اسمع الجملة بالسرعة الطبيعية${st.mode === 'write' ? ' واكتبها' : ' واختار اللي سمعته'}</p>
      ${st.mode === 'pick'
        ? `<div class="pron-opts">${it.options.map((o, oi) => {
            let cls = 'opt';
            if (answered) { if (o === it.slow) cls += ' ok'; else if (oi === st.chosen) cls += ' bad'; }
            return `<button class="${cls}" data-fo="${oi}" dir="ltr"${answered ? ' disabled' : ''}>${esc(o)}</button>`;
          }).join('')}</div>`
        : `<input class="fast-input" id="fastType" dir="ltr" placeholder="Type what you heard" value="${esc(st.typed)}"${answered ? ' disabled' : ''}>
           <button class="btn" id="fastCheck"${answered ? ' disabled' : ''}>اتأكد</button>`}
      <div class="pron-fb">${answered ? fastFeedback(it, st) : ''}</div>
      ${answered ? '<button class="btn" id="fastNext">التالي</button>' : ''}
    </div>
    <p class="sticky-note">الجملة بتتقرا بسرعة 1.25×. بعد ما تجاوب هتشوف الشكل الكامل والاختصارات اللي فيها.</p>`;
  $('#fastPlay').onclick = () => speak(it.fast, null, 1.25);
  main.querySelectorAll('[data-fm]').forEach(b => {
    b.onclick = () => { st.mode = b.dataset.fm; st.chosen = null; st.checked = false; st.typed = ''; renderFastDrill(); };
  });
  main.querySelectorAll('[data-fo]').forEach(b => {
    b.onclick = () => {
      if (answered) return;
      st.chosen = Number(b.dataset.fo);
      if (it.options[st.chosen] === it.slow) st.right++;
      renderFastDrill();
    };
  });
  const typeEl = $('#fastType');
  if (typeEl) {
    typeEl.addEventListener('input', () => { st.typed = typeEl.value; });
    const check = () => {
      st.typed = typeEl.value;
      st.checked = true;
      if (fastAnswerOk(st.typed, it)) st.right++;
      renderFastDrill();
    };
    $('#fastCheck').onclick = check;
    typeEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
  }
  const next = $('#fastNext');
  if (next) next.onclick = () => { st.i++; st.chosen = null; st.checked = false; st.typed = ''; renderFastDrill(); };
  setTimeout(() => { const b = $('#fastPlay'); if (b) b.click(); }, 350);
}
function fastAnswerOk(typed, it) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim();
  const t = norm(typed);
  if (!t) return false;
  return t === norm(it.slow) || t === norm(it.fast);
}
function fastFeedback(it, st) {
  const good = st.mode === 'pick' ? it.options[st.chosen] === it.slow : fastAnswerOk(st.typed, it);
  return `<p class="q-why ${good ? 'good' : 'bad-w'}">${good ? 'صح' : 'لأ'} — اللي سمعته هو <b dir="ltr">${esc(it.fast)}</b>${it.tag && it.tag !== 'من التطبيق' ? ` (<b dir="ltr">${esc(it.tag)}</b>)` : ''} يعني <b dir="ltr">${esc(it.slow)}</b> — ${esc(it.ar)}</p>`;
}
/* ---------- دفتر الغلط ---------- */
const ERR_CAP = 300;
const ERR_MODES = {
  review: 'مراجعة', listen: 'سمع', order: 'ترتيب', write: 'كتابة',
  pron: 'نطق', fast: 'كلام سريع', cloze: 'فراغات',
};
function saveErrors() { localStorage.setItem(LS.errors, JSON.stringify(state.errors)); }
function logError(entry) {
  if (!entry || (!entry.id && !entry.correct)) return;
  state.errors.unshift({
    id: entry.id || null,
    mode: ERR_MODES[entry.mode] ? entry.mode : 'review',
    given: String(entry.given == null ? '' : entry.given).slice(0, 160),
    correct: String(entry.correct || '').slice(0, 160),
    at: new Date().toISOString(),
  });
  if (state.errors.length > ERR_CAP) state.errors.length = ERR_CAP;
  saveErrors();
}
function errorCountFor(id) { return state.errors.filter(e => e.id === id).length; }
function errorsToday() {
  const t = todayKey();
  return state.errors.filter(e => String(e.at || '').slice(0, 10) === t).length;
}
function isLeech(id) { return errorCountFor(id) >= 3; }
function isSuspended(id) { const e = state.srs[id]; return !!(e && e.suspended); }
function suspendSentence(id) {
  const e = srsNormalize(state.srs[id]) || { s: 0, d: 5, due: todayKey(), seen: 0, lapses: 0 };
  e.suspended = true;
  state.srs[id] = e;
  saveSrs();
}
function unsuspendSentence(id) {
  const e = state.srs[id];
  if (!e) return;
  delete e.suspended;
  saveSrs();
}
function resetSentenceProgress(id) {
  const e = srsNormalize(state.srs[id]) || {};
  state.srs[id] = { ...e, s: 0.4, d: 5, due: todayKey(), suspended: false, lapses: 0 };
  saveSrs();
}
function leechHTML(id) {
  const n = errorCountFor(id);
  if (n < 3 && !isSuspended(id)) return '';
  return `<div class="leech">
    <p class="leech-txt">${isSuspended(id) ? 'الجملة دي متشالة من المراجعة.' : `غلطت في الجملة دي <b>${n}</b> مرات.`} ${n >= 3 && !isSuspended(id) ? 'أنصحك تبدأها من الأول أو تشيلها من المراجعة.' : ''}</p>
    <div class="leech-actions">
      ${isSuspended(id)
        ? `<button class="btn ghost" data-act="unsuspend">رجّعها للمراجعة</button>`
        : `<button class="btn ghost" data-act="restart">ابدأها من الأول</button><button class="btn ghost" data-act="suspend">شيلها من المراجعة</button>`}
    </div>
  </div>`;
}
function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 1700);
}
function mistakesHomeCard() {
  const n = state.errors.length, today = errorsToday();
  const flagged = Object.keys(state.srs).filter(id => isLeech(id)).length;
  return `<a class="gram-card" href="#/mistakes">
    <span class="gc-icon">🧾</span>
    <span class="gc-body">
      <span class="gc-title">دفتر الغلط</span>
      <span class="gc-sub">${n ? `${n} غلطة متسجلة${today ? ` · ${today} النهارده` : ''}${flagged ? ` · ${flagged} جملة محتاجة شغل` : ''}` : 'أي غلطة تغلط فيها تتسجل هنا لوحدها، وتقدر تدرسها لوحدها'}</span>
    </span>
    <span class="gc-arrow">›</span>
  </a>`;
}
function renderMistakes() {
  setTab('');
  const list = state.errors;
  setHeader('دفتر الغلط', list.length ? `${list.length} غلطة متسجلة` : 'لسه مفيش غلط', true);
  if (!list.length) {
    main.innerHTML = `<div class="mascot-row">${castPhoto('review', 'cast-body')}<p class="mascot-line">أنا ليو. مفيش غلط متسجل لحد دلوقتي — يعني إنت ماشي مظبوط.</p></div><div class="empty"><span class="big">🧾</span>أي حاجة تغلط فيها في المراجعة أو التمارين هتتسجل هنا لوحدها، وتقدر تدرسها لوحدها.</div>`;
    return;
  }
  const byMode = {};
  for (const e of list) (byMode[e.mode] = byMode[e.mode] || []).push(e);
  const recent = list.slice(0, 20);
  const drillIds = [...new Set(recent.map(e => e.id).filter(Boolean))];
  const counts = {};
  for (const e of list) if (e.id) counts[e.id] = (counts[e.id] || 0) + 1;
  main.innerHTML = `
    <div class="mascot-row">${castPhoto('review', 'cast-body')}<p class="mascot-line">أنا ليو. الغلط اللي هنا مش عيب — ده اللي هنشتغل عليه مع بعض.</p></div>
    <div class="mine-actions">
      <button class="btn" id="drillMistakes"${drillIds.length ? '' : ' disabled'}>ادرس غلطك (${drillIds.length})</button>
    </div>
    <p class="hint">آخر ${recent.length} غلطة، وكل نوع لوحده. «ادرس غلطك» بيفتح مراجعة بالجمل اللي غلطت فيها بس.</p>
    ${Object.keys(byMode).map(mode => `<h2 class="sec">${esc(ERR_MODES[mode] || mode)} (${byMode[mode].length})</h2>
      <div class="mist-list">${byMode[mode].slice(0, 20).map(e => {
        const s = e.id ? findSentence(e.id) : null;
        const flag = e.id && counts[e.id] >= 3 ? `<span class="mist-flag">غلطت فيها ${counts[e.id]} مرات</span>` : '';
        return `<div class="mist-row">
          <div class="mist-main" dir="ltr">${esc(s ? s.en : (e.correct || '—'))}</div>
          ${s ? `<div class="mist-ar">${esc(s.ar)}</div>` : ''}
          <div class="mist-meta">${e.given ? `<span>جاوبت: <b dir="auto">${esc(e.given)}</b></span>` : ''}<span>${esc(String(e.at || '').slice(0, 10))}</span>${flag}</div>
        </div>`;
      }).join('')}</div>`).join('')}
    <p class="sticky-note">الجمل اللي بتغلط فيها 3 مرات بتتفتح لوحدها بالشرح كله، وبتقدر تشيلها من المراجعة لو مش نافعة معاك دلوقتي.</p>`;
  const btn = $('#drillMistakes');
  if (btn) btn.onclick = () => {
    state.review.queue = drillIds;
    state.review.revealed = false;
    state.review.fromMistakes = true;
    location.hash = '#/review';
  };
}
/* ---------- الاختبار المبدئي ---------- */
const PL_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const PL_LEN = 20;
function plSave() { localStorage.setItem(LS.place, JSON.stringify(state.place)); }
function plLoad() {
  try {
    const d = JSON.parse(localStorage.getItem(LS.place) || '{}') || {};
    state.place = { done: false, level: '', score: 0, at: typeof d.at === 'string' ? d.at : '', result: typeof d.result === 'string' ? d.result : '' };
  } catch (e) { state.place = { done: false, level: '', score: 0, at: '', result: '' }; }
}
function plPool(level) {
  const lv = PL_LEVELS.includes(level) ? level : 'A2';
  let pool = allSentences().filter(s => s.level === lv && makeCloze(s));
  if (pool.length < 4) pool = allSentences().filter(s => makeCloze(s));
  return pool;
}
function plItem() {
  const p = state.place;
  const pool = plPool(p.level);
  if (!pool.length) return null;
  const s = pool[Math.floor(Math.random() * pool.length)];
  const c = makeCloze(s);
  return { id: s.id, level: s.level || '', cloze: c, choices: shuffle([c.word, ...clozeDistractors(c.norm)]), answered: false, chosen: null, correct: null };
}
function plStart() {
  state.place = { done: false, level: 'A2', score: 0, at: '', result: '', i: 0, streak: 0, item: null, marks: [] };
  plSave();
  location.hash = '#/place';
  render();
}
function renderPlace() {
  setTab('');
  const p = state.place;
  if (p.done) {
    setHeader('مستواك', 'نتيجة الاختبار المبدئي', true);
    main.innerHTML = `<div class="ch-card">
      <p class="ch-kicker">اختبار ${PL_LEN} سؤال</p>
      <p class="ch-score">${esc(p.level || '—')}</p>
      <p class="ch-acc">${esc(p.result || '')}</p>
      <p class="hint">المستوى ده اتحسب من إجاباتك (بيصعّب ويسهّل على حسب جاوبت إيه). تقدر تعتمد عليه كفلتر، أو تعيد الاختبار في أي وقت.</p>
      <div class="sheet-actions">
        <button class="btn ghost" id="plApply">اعتمد المستوى ده</button>
        <button class="btn" id="plAgain">أعد الاختبار</button>
      </div>
    </div>`;
    const ap = $('#plApply');
    if (ap) ap.onclick = () => {
      state.settings.level = PL_LEVELS.includes(p.level) ? p.level : 'all';
      saveSettings();
      toast('المستوى اتفعّل');
      location.hash = '#/';
      render();
    };
    const ag = $('#plAgain');
    if (ag) ag.onclick = plStart;
    return;
  }
  if (!p.item) p.item = plItem();
  if (!p.item) {
    // لسه الجمل ما اتحمّلتش: نستنى لحظة ونجرب تاني
    main.innerHTML = '<div class="empty"><span class="big">⏳</span>بحمّل الأسئلة…</div>';
    setTimeout(() => { if (state.place && !state.place.done) renderPlace(); }, 700);
    return;
  }
  const it = p.item;
  let s = findSentence(it.id);
  if (!s) {
    // الجملة في موضوع لسه ما اتحمّلش: نحمّله وبعدين نكمل
    main.innerHTML = '<div class="empty"><span class="big">⏳</span>بحمّل الأسئلة…</div>';
    ensureTopicsFor([topicOfId(it.id)]).then(() => { if (state.place && !state.place.done) renderPlace(); });
    return;
  }
  setHeader('اعرف مستواك', `سؤال ${(p.i || 0) + 1} من ${PL_LEN}`, true);
  const optCls = (w) => 'option' + (it.answered && normWord(w) === it.cloze.norm ? ' correct' : '') + (it.answered && it.chosen === w && normWord(w) !== it.cloze.norm ? ' wrong' : '');
  main.innerHTML = `
    <div class="bar gram-bar"><i style="width:${Math.round(((p.i || 0) / PL_LEN) * 100)}%"></i></div>
    <p class="sticky-note">اختار الكلمة اللي تكمّل الجملة. مفيش نتيجة بتتحسب على المراجعة هنا — ده بس عشان نعرف مستوىك.</p>
    <p class="cloze-line" dir="ltr">${esc(it.cloze.gapped)}</p>
    <p class="cloze-ar">${esc(s.ar)}</p>
    <div class="options">${it.choices.map(w => `<button class="${optCls(w)}" data-pl-word="${esc(w)}" dir="ltr"${it.answered ? ' disabled' : ''}>${esc(w)}</button>`).join('')}</div>
    ${it.answered ? `<div class="feedback ${it.correct ? 'ok' : 'bad'}">${it.correct ? 'صح ✓' : 'غلط ✗'} <span dir="ltr">${esc(s.en)}</span></div>
      <button class="btn full" id="plNext">${(p.i || 0) + 1 >= PL_LEN ? 'شوف مستواك ›' : 'اللي بعده ›'}</button>` : ''}`;
  document.querySelectorAll('[data-pl-word]').forEach(b => b.onclick = () => {
    if (it.answered) return;
    if (b.disabled) return;
    it.chosen = b.dataset.plWord;
    it.answered = true;
    it.correct = normWord(it.chosen) === it.cloze.norm;
    p.marks = p.marks || [];
    p.marks.push({ level: it.level || p.level, ok: it.correct });
    const idx = PL_LEVELS.indexOf(p.level);
    if (it.correct) {
      p.score = (p.score || 0) + 1;
      p.streak = (p.streak || 0) + 1;
      if (p.streak >= 2 && idx < PL_LEVELS.length - 1) { p.level = PL_LEVELS[idx + 1]; p.streak = 0; }
    } else {
      p.streak = 0;
      if (idx > 0) p.level = PL_LEVELS[idx - 1];
    }
    plSave();
    renderPlace();
  });
  const nx = $('#plNext');
  if (nx) nx.onclick = () => {
    p.i = (p.i || 0) + 1;
    p.item = null;
    if (p.i >= PL_LEN) {
      const marks = p.marks || [];
      let est = 'A1';
      for (const lv of PL_LEVELS) {
        const rows = marks.filter(m => m.level === lv);
        if (!rows.length) continue;
        const ok = rows.filter(m => m.ok).length;
        if (ok / rows.length >= 0.7) est = lv;
      }
      const total = marks.length;
      const right = marks.filter(m => m.ok).length;
      p.done = true;
      p.level = est;
      p.at = new Date().toISOString();
      p.result = `${right}/${total} صح — التقدير: ${est}`;
      plSave();
    }
    render();
  };
}
/* ---------- خطة الهدف ولوحة التقدّم ---------- */
const ST_MODE_AR = { review: 'مراجعة', listen: 'سمع', order: 'ترتيب', write: 'كتابة', cloze: 'فراغ', pron: 'نطق', fast: 'سريع' };
function stLoad() {
  try {
    const d = JSON.parse(localStorage.getItem(LS.stats) || '{}') || {};
    state.stats = {
      modes: d.modes && typeof d.modes === 'object' ? d.modes : {},
      days: d.days && typeof d.days === 'object' ? d.days : {},
    };
  } catch (e) { state.stats = { modes: {}, days: {} }; }
}
function stSave() { localStorage.setItem(LS.stats, JSON.stringify(state.stats)); }
function bumpMode(mode, ok) {
  if (!mode) return;
  const m = state.stats.modes[mode] || { r: 0, w: 0 };
  if (ok) m.r += 1; else m.w += 1;
  state.stats.modes[mode] = m;
  const t = todayKey();
  const d = state.stats.days[t] || { r: 0, w: 0 };
  if (ok) d.r += 1; else d.w += 1;
  state.stats.days[t] = d;
  stSave();
}
function goalLoad() {
  try {
    const g = JSON.parse(localStorage.getItem(LS.goal) || '{}') || {};
    state.goal = { date: typeof g.date === 'string' ? g.date : '', label: typeof g.label === 'string' ? g.label : '', daily: Number(g.daily) || 0 };
  } catch (e) { state.goal = { date: '', label: '', daily: 0 }; }
}
function goalSave() { localStorage.setItem(LS.goal, JSON.stringify(state.goal)); }
function goalDaysLeft() {
  if (!state.goal.date) return 0;
  return Math.max(0, daysBetween(todayKey(), state.goal.date));
}
function goalPerDay() {
  const left = Math.max(0, totalCount() - state.learned.size);
  const days = goalDaysLeft();
  if (!days) return 0;
  return Math.ceil(left / days);
}
function goalHomeCard() {
  const g = state.goal;
  if (!g.date) {
    return `<a class="gram-card" href="#/stats">
      <span class="gc-icon">📅</span>
      <span class="gc-body">
        <span class="gc-title">حدّد هدفك</span>
        <span class="gc-sub">لو وراك مقابلة أو ميعاد، قولّي التاريخ وأنا أحسبلك كل يوم كام جملة</span>
      </span>
      <span class="gc-arrow">›</span>
    </a>`;
  }
  const days = goalDaysLeft();
  const per = goalPerDay();
  const left = Math.max(0, totalCount() - state.learned.size);
  return `<a class="gram-card" href="#/stats">
    <span class="gc-icon">📅</span>
    <span class="gc-body">
      <span class="gc-title">${esc(g.label || 'هدفك')} — فاضل ${days} يوم</span>
      <span class="gc-sub">${left ? `عايز ${per} جملة في اليوم عشان تخلص الـ${left} الباقيين قبل ${esc(g.date)}` : 'خلصت كل الجمل. زوّد جمل جديدة من عندك!'}</span>
    </span>
    <span class="gc-arrow">›</span>
  </a>`;
}
function retentionBuckets() {
  const b = { 'أقل من يوم': 0, '1–3 أيام': 0, '3–7 أيام': 0, 'أسبوع–3 أسابيع': 0, 'أكتر من 3 أسابيع': 0 };
  for (const [id, raw] of Object.entries(state.srs)) {
    const e = srsNormalize(raw);
    if (!e) continue;
    if (e.suspended) continue;
    const s = e.s || 0;
    if (s < 1) b['أقل من يوم'] += 1;
    else if (s < 3) b['1–3 أيام'] += 1;
    else if (s < 7) b['3–7 أيام'] += 1;
    else if (s < 21) b['أسبوع–3 أسابيع'] += 1;
    else b['أكتر من 3 أسابيع'] += 1;
  }
  return b;
}
function weakTopics() {
  const byTopic = {};
  for (const e of state.errors) {
    if (!e.id) continue;
    const s = findSentence(e.id);
    if (!s) continue;
    byTopic[s.topic] = (byTopic[s.topic] || 0) + 1;
  }
  return Object.entries(byTopic).sort((a, b) => b[1] - a[1]).slice(0, 5);
}
function last14Days() {
  const out = [];
  for (let k = 13; k >= 0; k--) {
    const d = addDays(todayKey(), -k);
    const rec = state.stats.days[d] || { r: 0, w: 0 };
    out.push({ day: d, total: rec.r + rec.w });
  }
  return out;
}
function renderStats() {
  setTab('');
  setHeader('تقدّمك', 'كل رقم هنا من شغلك انت', true);
  const learned = state.learned.size, total = totalCount();
  const pct = total ? Math.round((learned / total) * 100) : 0;
  const modes = Object.entries(state.stats.modes).filter(([, v]) => v && (v.r + v.w) > 0);
  const buckets = retentionBuckets();
  const maxBucket = Math.max(1, ...Object.values(buckets));
  const weak = weakTopics();
  const days = last14Days();
  const maxDay = Math.max(1, ...days.map(d => d.total));
  const g = state.goal;
  const daysLeft = goalDaysLeft();
  main.innerHTML = `
    <div class="progress-card">
      <div class="row"><span>اتعلمت <b>${learned}</b> من <b>${total}</b></span><span>${pct}%</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <p class="today-line">النهارده: <b>${dueToday()}</b> مراجعة · <b>${Math.min(newLeft(), state.settings.newPerDay || 10)}</b> جديدة · <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s4.5 4 4.5 8a4.5 4.5 0 0 1-9 0c0-1.6.6-2.8 1.4-3.8"/><path d="M12 21a5 5 0 0 0 5-5c0-2.4-2-4-3-6"/></svg> <b>${state.streak.current || 0}</b> يوم</p>
    </div>
    <div class="rule-box">
      <b>مسار الدروس والقراءة</b>
      ${(() => {
        const ls2 = lessonsState();
        const rd2 = readingState();
        const dl = (ls2.done || []).length;
        const dr = Object.keys(rd2.done || {}).filter(k => /^R/.test(k)).length;
        const ds = Object.keys(rd2.done || {}).filter(k => /^S/.test(k)).length;
        const rr = Object.keys(rd2.done || {}).filter(k => /^R/.test(k)).map(k => rd2.done[k]);
        const avg = rr.length ? Math.round(rr.reduce((a, b) => a + (b.correct / Math.max(1, b.total)), 0) / rr.length * 100) : 0;
        const tt = totals();
        return `<div class="word-row"><span>الدروس</span><b>${dl} من ${tt.lessons}</b></div>
          <div class="word-row"><span>نصوص القراءة</span><b>${dr} من ${tt.reading}${dr ? ' · متوسط الفهم ' + avg + '%' : ''}</b></div>
          <div class="word-row"><span>القصص</span><b>${ds} من ${tt.stories}</b></div>`;
      })()}
      <a class="rule-link" href="#/path">افتح مسار الدروس ←</a>
    </div>

    <h2 class="sec">مستواك</h2>
    <p class="hint" style="margin:0 0 10px">${state.place.done ? `آخر اختبار: <b>${esc(state.place.level)}</b> · ${esc(state.place.result)}` : 'لسه معملتش الاختبار المبدئي (20 سؤال بيحددوا مستواك).'} <a class="lesson-link" href="#/place">${state.place.done ? 'أعد الاختبار ›' : 'ابدأ الاختبار ›'}</a></p>
    <h2 class="sec">خطة الهدف</h2>
    <div class="goal-box">
      ${g.date ? `<p class="goal-line">${esc(g.label || 'هدفك')} — <b dir="ltr">${esc(g.date)}</b> · فاضل <b>${daysLeft}</b> يوم</p>
        <p class="goal-line">عليك <b>${goalPerDay()}</b> جملة في اليوم عشان تخلص الـ<b>${Math.max(0, total - learned)}</b> الباقيين.</p>
        ${goalPerDay() > 25 ? `<p class="goal-line soft">الرقم ده كبير يا صاحبي. مش لازم تخلص كل حاجة قبل الميعاد — 20–25 جملة ثابتين كل يوم أقوى من 44 يومين وتوقف. ركّز على مواضيع المقابلة والشغل الأول.</p>` : ''}` : '<p class="goal-line">حدّد تاريخ هدفك (مقابلة، سفر، امتحان) وأنا أحسبلك المطلوب كل يوم.</p>'}
      <div class="goal-form">
        <input id="goalDate" type="date" value="${esc(g.date)}" dir="ltr">
        <input id="goalLabel" type="text" placeholder="اسم الهدف (مقابلة مثلًا)" value="${esc(g.label)}">
        <button class="btn" id="goalSaveBtn">احفظ الهدف</button>
      </div>
    </div>

    <h2 class="sec">دقتك في كل نوع تمرين</h2>
    ${modes.length ? `<div class="stat-list">${modes.map(([m, v]) => {
      const tot = v.r + v.w, acc = Math.round((v.r / tot) * 100);
      return `<div class="stat-row"><span class="stat-name">${esc(ST_MODE_AR[m] || m)}</span><span class="stat-bar"><i style="width:${acc}%"></i></span><b>${acc}%</b><span class="stat-sub">${tot} سؤال</span></div>`;
    }).join('')}</div>` : '<p class="hint">لسه مفيش تمارين متسجلة. أي إجابة في المراجعة أو التمرين بتتحسب هنا.</p>'}

    <h2 class="sec">آخر 14 يوم</h2>
    <div class="spark">${days.map(d => `<span class="spark-col" title="${esc(d.day)}: ${d.total}"><i style="height:${Math.round((d.total / maxDay) * 100)}%"></i></span>`).join('')}</div>

    <h2 class="sec">قوة الحفظ</h2>
    <div class="stat-list">${Object.entries(buckets).map(([k, v]) => `<div class="stat-row"><span class="stat-name">${esc(k)}</span><span class="stat-bar"><i style="width:${Math.round((v / maxBucket) * 100)}%"></i></span><b>${v}</b></div>`).join('')}</div>

    <h2 class="sec">أضعف مواضيعك</h2>
    ${weak.length ? `<div class="stat-list">${weak.map(([t, n]) => `<div class="stat-row"><span class="stat-name">${esc(topicTitle(t) || t)}</span><span class="stat-sub">${n} غلطة</span><a class="stat-go" href="#/topic/${encodeURIComponent(t)}">ذاكرها ›</a></div>`).join('')}</div>` : '<p class="hint">مفيش غلطات متسجلة لسه. حلو.</p>'}

    <p class="sticky-note">كل الأرقام دي محفوظة على جهازك بس، ومش بتطلع لأي مكان. التصدير من الإعدادات بياخدها معاه.</p>`;
  const btn = $('#goalSaveBtn');
  if (btn) btn.onclick = () => {
    const d = $('#goalDate').value;
    const l = $('#goalLabel').value.trim();
    if (!d) { toast('اختار تاريخ الهدف الأول'); return; }
    if (d <= todayKey()) { toast('اختار تاريخ بعد النهارده'); return; }
    state.goal.date = d;
    state.goal.label = l.slice(0, 40);
    goalSave();
    toast('الهدف اتحفظ');
    renderStats();
  };
}
/* ---------- تحدي النهارده والأرقام الشخصية ---------- */
const CH_LEN = 10;
const CH_MODES = ['listen', 'cloze', 'write', 'order'];
function chDayKey() { return todayKey(); }
function chSeed(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function chShuffle(arr, seed) {
  const a = arr.slice();
  let x = seed || 1;
  const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function chLoad() {
  try {
    const d = JSON.parse(localStorage.getItem(LS.challenge) || '{}') || {};
    state.challenge = {
      day: typeof d.day === 'string' ? d.day : '',
      best: Number(d.best) || 0,
      last: d.last && typeof d.last === 'object' ? d.last : null,
      history: Array.isArray(d.history) ? d.history.slice(0, 30) : [],
      week: d.week && typeof d.week === 'object' ? d.week : { start: '', count: 0, goal: 30 },
    };
  } catch (e) { state.challenge = { day: '', best: 0, last: null, history: [], week: { start: '', count: 0, goal: 30 } }; }
}
function chSave() { localStorage.setItem(LS.challenge, JSON.stringify(state.challenge)); }
function chTodayIds() {
  const pool = allSentences().filter(s => !isSuspended(s.id) && levelMatch(s));
  const ids = chShuffle(pool.map(s => s.id), chSeed('eng6k-' + chDayKey())).slice(0, CH_LEN);
  return ids;
}
function chDoneToday() {
  const c = state.challenge;
  return c.last && c.last.day === chDayKey();
}
function chWeekRoll() {
  const w = state.challenge.week;
  const t = chDayKey();
  const dow = new Date().getDay();
  const monday = addDays(t, -((dow + 6) % 7));
  if (!w.start || w.start !== monday) { w.start = monday; w.count = 0; }
  if (!w.goal) w.goal = 30;
}
function chBumpWeek() {
  chWeekRoll();
  state.challenge.week.count += 1;
  chSave();
}
function chStart() {
  state.practice.challenge = { day: chDayKey(), ids: chTodayIds(), i: 0, right: 0, wrong: 0, modes: [], done: false };
  state.practice.challenge.modes = state.practice.challenge.ids.map((_, k) => CH_MODES[k % CH_MODES.length]);
  state.practice.item = null;
  location.hash = '#/practice';
  render();
}
function chActive() { return !!(state.practice.challenge && !state.practice.challenge.done); }
function chNext() {
  const c = state.practice.challenge;
  if (!c) return;
  c.i += 1;
  state.practice.item = null;
  if (c.i >= c.ids.length) {
    c.done = true;
    const total = c.right + c.wrong;
    const acc = total ? Math.round((c.right / total) * 100) : 0;
    const ch = state.challenge;
    ch.day = c.day;
    ch.last = { day: c.day, right: c.right, wrong: c.wrong, acc, at: new Date().toISOString() };
    ch.history.unshift({ day: c.day, acc, right: c.right, total });
    ch.history = ch.history.slice(0, 30);
    if (acc > (ch.best || 0)) ch.best = acc;
    chSave();
  }
  render();
}
function chShareText() {
  const l = state.challenge.last;
  if (!l) return '';
  const total = l.right + l.wrong;
  return `تحدي إنجليزي — ${l.day}\n${l.right}/${total} صح (${l.acc}%)\nأحسن نتيجة: ${state.challenge.best}%\nمن تطبيق جمل إنجليزي`;
}
function chResultHTML() {
  const c = state.practice.challenge;
  const ch = state.challenge;
  const total = c.right + c.wrong;
  const acc = total ? Math.round((c.right / total) * 100) : 0;
  const isBest = acc > 0 && acc >= (ch.best || 0);
  return `<div class="ch-card">
    <p class="ch-kicker">تحدي ${esc(c.day)}</p>
    <p class="ch-score">${c.right}<span>/${total}</span></p>
    <p class="ch-acc">${acc}% صح${isBest ? ' · أحسن نتيجة ليك 🎉' : ` · أحسن نتيجة ${ch.best}%`}</p>
    <div class="ch-bar"><i style="width:${acc}%"></i></div>
    <pre class="ch-share" id="chShareText">${esc(chShareText())}</pre>
    <div class="sheet-actions">
      <button class="btn ghost" id="chCopy">انسخ النتيجة</button>
      <button class="btn" id="chAgain">تحدي تاني</button>
    </div>
    <p class="hint">التحدي بيتغير كل يوم الساعة 12 بالليل. هدف الأسبوع: ${state.challenge.week.count}/${state.challenge.week.goal} جملة.</p>
  </div>`;
}
function chHomeCard() {
  const ch = state.challenge;
  chWeekRoll();
  const done = chDoneToday();
  const pct = Math.min(100, Math.round((ch.week.count / (ch.week.goal || 30)) * 100));
  return `<a class="gram-card" href="#/challenge">
    <span class="gc-icon">🎯</span>
    <span class="gc-body">
      <span class="gc-title">تحدي النهارده</span>
      <span class="gc-sub">${done
        ? `خلصت بنتيجة ${ch.last.acc}% · أحسن نتيجة ${ch.best}%`
        : `${CH_LEN} أسئلة مختلطة · أحسن نتيجة ${ch.best || '—'}%`}</span>
      <span class="ch-week"><span class="ch-week-bar"><i style="width:${pct}%"></i></span>هدف الأسبوع ${ch.week.count}/${ch.week.goal}</span>
    </span>
    <span class="gc-arrow">›</span>
  </a>`;
}
function renderChallenge() {
  setTab('');
  setHeader('تحدي النهارده', `${CH_LEN} أسئلة مختلطة`, true);
  const ch = state.challenge;
  const done = chDoneToday();
  main.innerHTML = `
    <div class="ch-hero">
      <p class="ch-big">${done ? `${ch.last.acc}%` : 'جاهز؟'}</p>
      <p class="hint">${done
        ? `نتيجة النهارده: ${ch.last.right}/${ch.last.right + ch.last.wrong} صح. تقدر تعيده براحتك، أحسن نتيجة هي اللي بتتحسب.`
        : `${CH_LEN} أسئلة من كل الأنواع (سمع · فراغ · كتابة · ترتيب). نفس الأسئلة لكل الناس النهارده.`}</p>
    </div>
    <div class="mine-actions">
      <button class="btn" id="chStartBtn">${done ? 'أعد التحدي' : 'ابدأ التحدي'}</button>
    </div>
    <h2 class="sec">أرقامك</h2>
    <div class="ch-stats">
      <div class="ch-stat"><b>${ch.best || 0}%</b><span>أحسن نتيجة</span></div>
      <div class="ch-stat"><b>${ch.history.length}</b><span>تحدي خلصته</span></div>
      <div class="ch-stat"><b>${ch.week.count}</b><span>جملة الأسبوع</span></div>
      <div class="ch-stat"><b>${state.streak.current || 0}</b><span>يوم ورا بعض</span></div>
    </div>
    ${ch.history.length ? `<h2 class="sec">آخر النتائج</h2>
      <div class="ch-hist">${ch.history.slice(0, 10).map(h => `<div class="ch-hist-row"><span dir="ltr">${esc(h.day)}</span><b>${h.acc}%</b><span>${h.right}/${h.total}</span></div>`).join('')}</div>` : ''}
    <p class="sticky-note">التحدي مش امتحان: بيقيس نفسك بنفسك، وكل غلطة بتتسجل في دفتر الغلط لوحدها.</p>`;
  const b = $('#chStartBtn');
  if (b) b.onclick = chStart;
  const copy = $('#chCopy');
  if (copy) copy.onclick = () => copyText(chShareText());
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('اتنسخت'); }
  catch (e) { toast('المتصفح مش سامح بالنسخ'); }
}
/* ---------- املأ الفراغ (cloze) ---------- */
const CLOZE_STOP = new Set(("a an the and or but if so to of in on at for with from by as is am are was were be been being it its this that these those " +
  "i you he she we they me him her us them my your his our their do does did not no yes there here what who how when where why which " +
  "will would can could should may might must have has had i'm i'd i'll i've you're we're they're he's she's it's that's there's let's " +
  "don't doesn't didn't can't won't isn't aren't wasn't weren't very just also too than then now some any all one two three").split(' '));
function makeCloze(s) {
  const tokens = String(s.en).match(/[A-Za-z][A-Za-z'’-]*/g) || [];
  let best = null;
  for (const w of tokens) {
    const n = normWord(w);
    if (!n || n.length < 3 || CLOZE_STOP.has(n)) continue;
    if (!best || n.length > best.n.length) best = { w, n };
  }
  if (!best) return null;
  const safe = best.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const gapped = String(s.en).replace(new RegExp(`\\b${safe}\\b`), '____');
  return { word: best.w, norm: best.n, gapped };
}
function clozeDistractors(answer) {
  const pool = [];
  for (const s of allSentences()) {
    for (const w of (String(s.en).match(/[A-Za-z][A-Za-z'’-]*/g) || [])) {
      const n = normWord(w);
      if (n.length < 3 || n === answer || CLOZE_STOP.has(n)) continue;
      if (Math.abs(n.length - answer.length) > 2) continue;
      pool.push(w);
    }
  }
  const uniq = [...new Set(pool)];
  return shuffle(uniq).slice(0, 3);
}
function clozeSentenceHTML(s, word) {
  const safe = String(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return esc(s.en).replace(new RegExp(`\\b${safe}\\b`, 'i'), '<b>$&</b>');
}
/* ---------- طبقة الكلمات ---------- */
const POS_AR = { n: 'اسم', v: 'فعل', adj: 'صفة', adv: 'ظرف', pron: 'ضمير', prep: 'حرف جر', det: 'أداة', conj: 'رابط', aux: 'فعل مساعد', num: 'رقم', int: 'تعبير' };
let wordsCache = null;
function wordify(en) {
  return esc(en).replace(/[A-Za-z]+(?:['’][A-Za-z]+)?/g, m =>
    `<span class="wd" data-act="word" data-w="${esc(m.toLowerCase())}">${m}</span>`);
}
async function loadWords() {
  if (wordsCache) return wordsCache;
  try {
    const res = await fetch('data/words.json', { cache: 'force-cache' });
    wordsCache = await res.json();
  } catch (e) { wordsCache = { words: {} }; }
  return wordsCache;
}
function boldWord(text, w) {
  return esc(text).replace(new RegExp(`\\b(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`, 'gi'), '<b>$1</b>');
}
async function openWordSheet(raw) {
  const w = String(raw || '').toLowerCase();
  if (!w) return;
  let sheet = document.getElementById('wordSheet');
  if (!sheet) {
    sheet = document.createElement('div');
    sheet.id = 'wordSheet';
    sheet.className = 'ws-back';
    document.body.appendChild(sheet);
  }
  sheet.innerHTML = '<div class="ws"><p class="ws-loading">بيدوّر على الكلمة…</p></div>';
  sheet.classList.add('show');
  sheet.onclick = (e) => { if (e.target === sheet) closeWordSheet(); };
  const data = await loadWords();
  const e = (data.words || {})[w];
  const defined = !!(e && e.ar);
  const ex = (e && e.ex ? e.ex : []).map(id => findSentence(id)).filter(Boolean).slice(0, 3);
  sheet.innerHTML = `<div class="ws" role="dialog" aria-label="معنى الكلمة">
    <button class="ws-close" aria-label="اقفل">✕</button>
    <div class="ws-head">
      <span class="ws-word" dir="ltr">${esc(w)}</span>
      <button class="mini play" id="wsPlay" aria-label="اسمع الكلمة" ${state.englishVoice ? '' : 'disabled'}>🔊</button>
    </div>
    ${defined ? `
      <p class="ws-ipa" dir="ltr">${esc(e.ipa || '')}</p>
      <p class="ws-ar">${esc(e.ar)}</p>
      <div class="ws-tags">
        ${e.pos ? `<span class="tag">${esc(POS_AR[e.pos] || e.pos)}</span>` : ''}
        <span class="tag">اتكررت ${e.n} مرة في ${data.sentences || totalCount()} جملة</span>
        ${e.base ? `<span class="tag mine">أصلها: ${esc(e.base)}</span>` : ''}
      </div>` : `
      <p class="ws-ar">الكلمة دي لسه مش في القاموس.${e ? ` اتكررت ${e.n} مرة.` : ''} بس دي أمثلتها من الجمل:</p>`}
    ${ex.length ? `<h4 class="ws-h">أمثلة من التطبيق</h4>
      <div class="ws-ex">${ex.map(s => `<div class="ws-ex-row">
        <div class="ws-ex-en" dir="ltr">${boldWord(s.en, w)}</div>
        <div class="ws-ex-ar">${esc(s.ar)}</div>
        <div class="ws-ex-foot"><button class="mini play" data-wsay="${esc(s.id)}" aria-label="اسمع الجملة" ${state.englishVoice ? '' : 'disabled'}>🔊</button><a href="#/topic/${encodeURIComponent(s.topic)}" class="ws-go">الموضوع: ${esc(topicTitle(s.topic) || s.topic)} ›</a></div>
      </div>`).join('')}</div>` : ''}
    <p class="ws-hint">دوس على أي كلمة إنجليزية في أي جملة تشوف معناها ونطقها.${defined ? '' : ' القاموس بيزيد كل ما نضيف جمل.'}</p>
  </div>`;
  const close = sheet.querySelector('.ws-close');
  if (close) close.onclick = closeWordSheet;
  const play = sheet.querySelector('#wsPlay');
  if (play) play.onclick = () => speak(w, play);
  sheet.querySelectorAll('[data-wsay]').forEach(b => {
    b.onclick = () => { const s = findSentence(b.dataset.wsay); if (s) speak(s.en, b); };
  });
}
function closeWordSheet() {
  const sheet = document.getElementById('wordSheet');
  if (!sheet) return;
  sheet.classList.remove('show');
  setTimeout(() => { if (!sheet.classList.contains('show')) sheet.remove(); }, 220);
}
/* ---------- دروس النحو ---------- */
async function loadGrammarIndex() {
  if (state.gr.index) return state.gr.index;
  if (!state.gr.loading) {
    state.gr.loading = true;
    try {
      const res = await fetch('data/grammar/index.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('grammar index');
      state.gr.index = await res.json();
    } catch (e) {
      state.gr.index = { lessons: [], total: 0 };
    } finally {
      state.gr.loading = false;
    }
  }
  return state.gr.index;
}
async function loadLesson(id) {
  if (state.gr.lessons[id]) return state.gr.lessons[id];
  const res = await fetch(`data/grammar/${encodeURIComponent(id)}.json`);
  if (!res.ok) throw new Error('lesson ' + id);
  const data = await res.json();
  state.gr.lessons[id] = data;
  return data;
}
function grDone(id) { const p = state.gr.progress[id]; return !!(p && p.done); }
function grDoneCount() {
  const list = (state.gr.index && state.gr.index.lessons) || [];
  return list.filter(l => grDone(l.id)).length;
}
const grRegexCache = new Map();
function grRegex(src) {
  if (!src) return null;
  if (!grRegexCache.has(src)) {
    let re = null;
    try { re = new RegExp(src, 'gi'); } catch (e) { re = null; }
    grRegexCache.set(src, re);
  }
  return grRegexCache.get(src);
}
// أقرب درس بيوصف الجملة دي — بيستخدم في لينك الدرس جوه ملاحظة القاعدة
function lessonForSentence(en) {
  const list = (state.gr.index && state.gr.index.lessons) || [];
  let best = null, bestN = 0;
  for (const l of list) {
    if (l.link === false) continue;
    const re = grRegex(l.match);
    if (!re) continue;
    re.lastIndex = 0;
    const hits = String(en || '').match(re);
    const n = hits ? hits.length : 0;
    if (n > bestN) { bestN = n; best = l; }
  }
  return best;
}
function lessonLinkHTML(en) {
  const l = lessonForSentence(en);
  if (!l) return '';
  return `<a class="lesson-link" href="#/grammar/${encodeURIComponent(l.id)}">الدرس الكامل: ${esc(l.titleAr)}</a>`;
}
function grammarHomeCard() {
  const list = (state.gr.index && state.gr.index.lessons) || [];
  if (!list.length) return '';
  const done = grDoneCount();
  const next = list.find(l => !grDone(l.id));
  return `<h2 class="sec">دروس النحو (${done}/${list.length})</h2>
  <a class="gram-card" href="#/grammar">
    <span class="gc-icon">📘</span>
    <span class="gc-body">
      <span class="gc-title">${next ? 'الدرس الجاي: ' + esc(next.titleAr) : 'خلصت كل الدروس'}</span>
      <span class="gc-sub">${list.length} درس، من فعل be لحد أدوات الربط · أمثلة بصوت ونطق و5 أسئلة لكل درس</span>
    </span>
    <span class="gc-arrow">›</span>
  </a>`;
}
async function renderGrammar(sub) {
  await loadGrammarIndex();
  if (sub && sub[0]) return renderLesson(decodeURIComponent(sub[0]));
  setTab('');
  const list = (state.gr.index && state.gr.index.lessons) || [];
  if (!list.length) {
    setHeader('دروس النحو', '', true);
    main.innerHTML = '<div class="empty"><span class="big">📘</span>دروس النحو مش متاحة دلوقتي. جرّب تفتح التطبيق تاني.</div>';
    return;
  }
  const done = grDoneCount();
  setHeader('دروس النحو', `${list.length} درس · خلّصت ${done}`, true);
  const next = list.find(l => !grDone(l.id)) || list[0];
  main.innerHTML = `
    <a class="gram-next" href="#/grammar/${encodeURIComponent(next.id)}">
      <span class="gn-k">${done ? 'الدرس الجاي' : 'ابدأ من هنا'}</span>
      <span class="gn-t">${esc(next.titleAr)}</span>
      <span class="gn-s">${esc(next.what)}</span>
      <span class="gn-m">الدرس ${next.order} · ${esc(next.level)} <i>›</i></span>
    </a>
    <div class="bar gram-bar"><i style="width:${Math.round((done / list.length) * 100)}%"></i></div>
    <h2 class="sec">المنهج بالترتيب</h2>
    <div class="gram-list">${list.map(lessonRow).join('')}</div>
    <p class="sticky-note">كل درس: الشرح، التركيب، أمثلة بصوت ونطق، أخطاء شائعة، و5 أسئلة. تقدّمك بيتحفظ لوحده على الجهاز.</p>`;
}
function lessonRow(l) {
  const p = state.gr.progress[l.id];
  const done = !!(p && p.done);
  const score = p && typeof p.best === 'number' ? `${p.best}/${p.total || 5}` : '';
  return `<a class="gram-item${done ? ' done' : ''}" href="#/grammar/${encodeURIComponent(l.id)}">
    <span class="gi-num">${done ? '✓' : l.order}</span>
    <span class="gi-body">
      <span class="gi-title">${esc(l.titleAr)}</span>
      <span class="gi-sub">${esc(l.title)} · ${esc(l.level)}</span>
    </span>
    <span class="gi-score">${score}</span>
  </a>`;
}
async function renderLesson(id) {
  let l = null;
  try { l = await loadLesson(id); } catch (e) { l = null; }
  if (!l) {
    setHeader('دروس النحو', '', true);
    main.innerHTML = '<div class="empty"><span class="big">📘</span>الدرس ده مش موجود. ارجع للمنهج واختار درس تاني.</div>';
    return;
  }
  setTab('');
  const list = (state.gr.index && state.gr.index.lessons) || [];
  const idx = list.findIndex(x => x.id === id);
  const prev = idx > 0 ? list[idx - 1] : null;
  const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
  setHeader(l.titleAr, `${l.title} · ${l.level}`, true);
  main.innerHTML = `
    <div class="mascot-row">${castPhoto('teacher', 'cast-body')}<p class="mascot-line">أنا حازم. هشرحلك القاعدة على مهلي، وجملة جملة.</p></div>
    <div class="lesson-hero">
      <span class="lh-icon">${esc(l.icon || '📘')}</span>
      <p class="lh-what">${esc(l.what)}</p>
    </div>
    <div class="lesson-when"><h4>امتى تستخدمها</h4><p>${esc(l.when)}</p></div>
    <h2 class="sec">التركيب</h2>
    <div class="pats">${(l.patterns || []).map(p => `<div class="pat">
      <span class="pat-label">${esc(p.label)}</span>
      <span class="pat-form" dir="ltr">${esc(p.form)}</span>
      <span class="pat-note">${esc(p.note)}</span>
    </div>`).join('')}</div>
    <h2 class="sec">أمثلة</h2>
    <div class="exs">${(l.examples || []).map((e, i) => `<div class="ex">
      <div class="ex-row">
        <span class="ex-en" dir="ltr">${esc(e.en)}</span>
        <button class="mini play" data-ex="${i}" aria-label="اسمع النطق" ${state.englishVoice ? '' : 'disabled'}>🔊</button>
      </div>
      <div class="ex-ipa" dir="ltr">${esc(e.ipa)}</div>
      <div class="ex-ar">${esc(e.ar)}</div>
    </div>`).join('')}</div>
    <h2 class="sec">أخطاء شائعة</h2>
    <div class="mists">${(l.mistakes || []).map(m => `<div class="mist">
      <div class="mist-wrong" dir="ltr">✗ ${esc(m.wrong)}</div>
      <div class="mist-right" dir="ltr">✓ ${esc(m.right)}</div>
      <div class="mist-why">${esc(m.why)}</div>
    </div>`).join('')}</div>
    <h2 class="sec">رتّب الجملة</h2>
    <div id="grOrder"></div>
    <h2 class="sec">جرّب نفسك · ${(l.quiz || []).length} أسئلة</h2>
    <div id="quiz"></div>
    <div id="grRelated"></div>
    <div class="lesson-nav">
      ${prev ? `<a class="btn ghost" href="#/grammar/${encodeURIComponent(prev.id)}">‹ ${esc(prev.titleAr)}</a>` : ''}
      ${next ? `<a class="btn" href="#/grammar/${encodeURIComponent(next.id)}">${esc(next.titleAr)} ›</a>` : ''}
    </div>`;
  main.querySelectorAll('.ex .play').forEach(b => {
    b.onclick = () => speak(l.examples[Number(b.dataset.ex)].en, b);
  });
  renderQuiz(l);
  renderLessonOrder(l);
  renderRelated(l);
}
let grAnswers = {};   // lessonId -> [index|null] — في الذاكرة بس، مش بيتحفظ
function renderQuiz(l) {
  const box = $('#quiz');
  if (!box) return;
  const quiz = l.quiz || [];
  const ans = grAnswers[l.id] || (grAnswers[l.id] = quiz.map(() => null));
  const answered = ans.filter(a => a !== null).length;
  const score = ans.reduce((n, a, i) => n + (a === quiz[i].answer ? 1 : 0), 0);
  box.innerHTML = quiz.map((q, qi) => {
    const chosen = ans[qi];
    return `<div class="quiz-q">
      <p class="q-text" dir="auto"><span class="q-n">${qi + 1}</span>${esc(q.q)}</p>
      <div class="q-opts">${q.options.map((o, oi) => {
        let cls = 'opt';
        if (chosen !== null) {
          if (oi === q.answer) cls += ' ok';
          else if (oi === chosen) cls += ' bad';
        }
        return `<button class="${cls}" data-q="${qi}" data-o="${oi}" dir="ltr"${chosen !== null ? ' disabled' : ''}>${esc(o)}</button>`;
      }).join('')}</div>
      ${chosen !== null ? `<p class="q-why${chosen === q.answer ? ' good' : ' bad-w'}">${chosen === q.answer ? 'صح' : 'اللي بعده'} — ${esc(q.why)}</p>` : ''}
    </div>`;
  }).join('') + (answered === quiz.length && answered
    ? `<div class="quiz-result">
        ${qrScoreHTML(score, quiz.length)}
        <p class="qr-msg">${score === quiz.length ? 'كامل، مفيش غلطة.' : score >= Math.ceil(quiz.length * 0.6) ? 'تمام، راجع الغلطات اللي فوق ويثبت.' : 'الدرس ده محتاج قراية تانية. اقرأ الأمثلة تاني وجرّب.'}</p>
        <button class="btn ghost" id="grRetry">جرّب تاني</button>
      </div>`
    : `<p class="hint">جاوب الأسئلة وهتلاقي نتيجتك هنا.</p>`);
  wireQrScore(box);
  box.querySelectorAll('.opt').forEach(b => {
    b.onclick = () => {
      const qi = Number(b.dataset.q), oi = Number(b.dataset.o);
      if (ans[qi] !== null) return;
      ans[qi] = oi;
      if (ans.every(a => a !== null)) {
        const final = ans.reduce((n, a, i) => n + (a === quiz[i].answer ? 1 : 0), 0);
        const prev = state.gr.progress[l.id] || {};
        state.gr.progress[l.id] = {
          done: true,
          best: Math.max(prev.best || 0, final),
          total: quiz.length,
          at: new Date().toISOString().slice(0, 10),
        };
        saveGrammar();
      }
      renderQuiz(l);
    };
  });
  const retry = $('#grRetry');
  if (retry) retry.onclick = () => { grAnswers[l.id] = quiz.map(() => null); renderQuiz(l); };
}



/* ---------- شخصية متحركة (SVG + CSS، من غير مكتبات) ---------- */
/* كاست الشخصيات — SVG خالص، مفيش مكتبات */
const CH_CAST = {
  parrot: { name: 'كوكو', col: '#3ddc97', kind: 'بغبغان' },
  cat:    { name: 'مشمش', col: '#ffa94d', kind: 'قطة' },
  turtle: { name: 'تُرتو', col: '#6cb8ff', kind: 'سلحفاة' },
};

function chEyes(mood, col, cx1, cx2, cy, r) {
  const pupil = (x, y, pr) => `<circle class="ch-pupil" cx="${x}" cy="${y}" r="${pr}" fill="#0a1016"/>`;
  if (mood === 'happy' || mood === 'cheer') {
    const w = mood === 'cheer' ? 11 : 9;
    return `<path class="ch-eye-open" d="M${cx1 - w},${cy + 3} q${w},-${w} ${w * 2},0" fill="none" stroke="#0a1016" stroke-width="4" stroke-linecap="round"/>`
      + `<path class="ch-eye-open" d="M${cx2 - w},${cy + 3} q${w},-${w} ${w * 2},0" fill="none" stroke="#0a1016" stroke-width="4" stroke-linecap="round"/>`;
  }
  if (mood === 'sad') {
    return `<circle cx="${cx1}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".92"/><circle cx="${cx2}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".92"/>`
      + pupil(cx1 - 1, cy + 3, r * .5) + pupil(cx2 + 1, cy + 3, r * .5)
      + `<path d="M${cx1 - r - 1},${cy - r - 2} q${r},${-4} ${r * 2},2" fill="none" stroke="#0a1016" stroke-width="3" stroke-linecap="round"/>`
      + `<path d="M${cx2 - r + 1},${cy - r - 2} q${r},${-4} ${r * 2},-2" fill="none" stroke="#0a1016" stroke-width="3" stroke-linecap="round"/>`
      + `<path class="ch-tear" d="M${cx2 + r - 2},${cy + r} q4,7 0,10 q-5,-3 0,-10 Z" fill="#7fd7ff"/>`;
  }
  if (mood === 'think') {
    return `<circle cx="${cx1}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".92"/><circle cx="${cx2}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".92"/>`
      + pupil(cx1 + 3, cy - 2, r * .45) + pupil(cx2 + 3, cy - 2, r * .45)
      + `<path d="M${cx1 - r},${cy - 1} h${r * 2}" stroke="#0a1016" stroke-width="3" stroke-linecap="round"/>`
      + `<path d="M${cx2 - r - 2},${cy - r - 3} q${r + 2},-6 ${r * 2 + 4},-1" fill="none" stroke="#0a1016" stroke-width="3" stroke-linecap="round"/>`;
  }
  return `<circle class="ch-eye" cx="${cx1}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".94"/>`
    + `<circle class="ch-eye" cx="${cx2}" cy="${cy}" r="${r}" fill="#fff" fill-opacity=".94"/>`
    + pupil(cx1 + 1, cy + 1, r * .55) + pupil(cx2 + 1, cy + 1, r * .55)
    + `<circle cx="${cx1 - 1.5}" cy="${cy - 2.5}" r="1.6" fill="#fff"/><circle cx="${cx2 - 1.5}" cy="${cy - 2.5}" r="1.6" fill="#fff"/>`;
}
function chBlush(mood, cx1, cx2, cy) {
  if (mood !== 'happy' && mood !== 'cheer') return '';
  return `<ellipse cx="${cx1}" cy="${cy}" rx="7" ry="4" fill="#ff7d9c" opacity=".45"/><ellipse cx="${cx2}" cy="${cy}" rx="7" ry="4" fill="#ff7d9c" opacity=".45"/>`;
}

/* ============ كوكو البغبغان ============ */
function parrotSVG(mood = 'idle', cls = '') {
  const C = CH_CAST.parrot.col;
  const open = mood === 'cheer' || mood === 'happy';
  const beak = open
    ? `<path class="ch-beak" d="M80 62 C90 63 94 70 91 77 C88 83 84 86 80 86 C76 86 72 83 69 77 C66 70 70 62 80 62 Z" fill="#ffb84d" stroke="#d98a1f" stroke-width="2.6" stroke-linejoin="round"/>
       <path d="M73 78 q7 5 14 0" fill="none" stroke="#d98a1f" stroke-width="2" stroke-linecap="round" opacity=".7"/>`
    : `<path class="ch-beak" d="M80 62 C89 63 93 69 90 75 C87 81 84 84 80 84 C76 84 73 81 70 75 C67 69 71 63 80 62 Z" fill="#ffb84d" stroke="#d98a1f" stroke-width="2.6" stroke-linejoin="round"/>
       <path d="M80 69 v9" stroke="#d98a1f" stroke-width="1.8" stroke-linecap="round" opacity=".55"/>`;
  const sadMouth = mood === 'sad' ? `<path d="M72 82 q8 -5 16 0" fill="none" stroke="#d98a1f" stroke-width="2.6" stroke-linecap="round"/>` : '';
  return `<svg class="ch mascot ch-parrot${cls ? ' ' + cls : ''} m-${mood}" viewBox="0 0 160 160" aria-hidden="true">
  <ellipse class="ch-shadow" cx="80" cy="154" rx="27" ry="5" fill="#000" opacity=".18"/>
  <g class="ch-body">
    <g class="ch-tail">
      <path d="M74 136 C66 146 58 156 50 158 C56 148 62 140 68 134 Z" fill="${C}" fill-opacity=".5" stroke="${C}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M86 136 C94 146 102 156 110 158 C104 148 98 140 92 134 Z" fill="${C}" fill-opacity=".5" stroke="${C}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M80 140 C78 150 78 156 80 160 C82 156 82 150 80 140 Z" fill="${C}" fill-opacity=".55" stroke="${C}" stroke-width="2.4" stroke-linejoin="round"/>
    </g>
    <path class="ch-crest" d="M64 26 C54 16 56 4 68 2 C70 12 72 20 76 24 Z M80 18 C80 6 88 0 98 2 C94 10 91 17 88 22 Z M96 26 C104 16 114 14 122 19 C114 23 106 28 101 33 Z" fill="${C}" fill-opacity=".5" stroke="${C}" stroke-width="2.8" stroke-linejoin="round"/>
    <path class="ch-blob" d="M80 16 C100 16 116 31 116 50 C116 60 112 68 105 73 C124 81 134 97 134 114 C134 139 110 152 80 152 C50 152 26 139 26 114 C26 97 36 81 55 73 C48 68 44 60 44 50 C44 31 60 16 80 16 Z" fill="${C}" fill-opacity=".18" stroke="${C}" stroke-width="3.6"/>
    <ellipse cx="80" cy="55" rx="30" ry="26" fill="#ffffff" fill-opacity=".08"/>
    <ellipse cx="80" cy="120" rx="25" ry="22" fill="#ffffff" fill-opacity=".06"/>
    <g class="ch-wing ch-wing-l" style="transform-origin:44px 96px"><path d="M46 88 C30 92 24 112 30 128 C36 138 48 132 50 116 C51 106 50 94 46 88 Z" fill="${C}" fill-opacity=".5" stroke="${C}" stroke-width="3.2" stroke-linejoin="round"/></g>
    <g class="ch-wing ch-wing-r" style="transform-origin:116px 96px"><path d="M114 88 C130 92 136 112 130 128 C124 138 112 132 110 116 C109 106 110 94 114 88 Z" fill="${C}" fill-opacity=".5" stroke="${C}" stroke-width="3.2" stroke-linejoin="round"/></g>
    ${chBlush(mood, 58, 102, 60)}
    ${chEyes(mood, C, 66, 94, 48, 6.4)}
    ${beak}${sadMouth}
    ${mood === 'think' ? `<g class="ch-idea"><circle cx="128" cy="36" r="3" fill="${C}" opacity=".7"/><circle cx="134" cy="26" r="5" fill="${C}" opacity=".55"/></g>` : ''}
    ${mood === 'cheer' ? `<g class="ch-spark"><path d="M24 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#ffd166"/><path d="M136 44 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" fill="#ffd166"/></g>` : ''}
    <path d="M68 150 v7 M92 150 v7" stroke="#ffb84d" stroke-width="4" stroke-linecap="round"/>
  </g>
</svg>`;
}

/* ============ مشمش القطة ============ */
function catSVG(mood = 'idle', cls = '') {
  const C = CH_CAST.cat.col;
  const mouth = mood === 'sad'
    ? `<path d="M74 84 q6 -5 12 0" fill="none" stroke="#0a1016" stroke-width="2.6" stroke-linecap="round"/>`
    : mood === 'happy' || mood === 'cheer'
      ? `<path d="M70 80 q10 12 20 0" fill="none" stroke="#0a1016" stroke-width="2.8" stroke-linecap="round"/>`
      : `<path d="M74 82 q6 5 12 0" fill="none" stroke="#0a1016" stroke-width="2.6" stroke-linecap="round"/>`;
  return `<svg class="ch mascot ch-cat${cls ? ' ' + cls : ''} m-${mood}" viewBox="0 0 160 160" aria-hidden="true">
  <ellipse class="ch-shadow" cx="80" cy="153" rx="26" ry="5" fill="#000" opacity=".18"/>
  <g class="ch-body">
    <path class="ch-tail" d="M112 128 C132 124 142 108 136 96" fill="none" stroke="${C}" stroke-width="6" stroke-linecap="round"/>
    <path class="ch-torso" d="M80 84 C104 84 118 100 118 122 C118 142 102 154 80 154 C58 154 42 142 42 122 C42 100 56 84 80 84 Z" fill="${C}" fill-opacity=".16" stroke="${C}" stroke-width="3.6"/>
    <path class="ch-ear" d="M54 44 L50 18 L74 32 Z" fill="${C}" fill-opacity=".3" stroke="${C}" stroke-width="3.4" stroke-linejoin="round"/>
    <path class="ch-ear" d="M106 44 L110 18 L86 32 Z" fill="${C}" fill-opacity=".3" stroke="${C}" stroke-width="3.4" stroke-linejoin="round"/>
    <circle class="ch-head" cx="80" cy="62" r="34" fill="${C}" fill-opacity=".34" stroke="${C}" stroke-width="3.6"/>
    <ellipse cx="80" cy="72" rx="20" ry="14" fill="#ffffff" fill-opacity=".13"/>
    ${chBlush(mood, 56, 104, 74)}
    ${chEyes(mood, C, 67, 93, 58, 6.4)}
    <path d="M80 70 l4.5 3.5 -4.5 3 -4.5 -3 Z" fill="#e8823a"/>
    ${mouth}
    <g class="ch-whisk" stroke="${C}" stroke-width="2.2" stroke-linecap="round" opacity=".95">
      <path d="M54 68 l-15 -2 M54 74 l-16 3"/><path d="M106 68 l15 -2 M106 74 l16 3"/>
    </g>
    ${mood === 'think' ? `<g class="ch-idea"><circle cx="124" cy="36" r="3" fill="${C}" opacity=".7"/><circle cx="130" cy="26" r="5" fill="${C}" opacity=".55"/></g>` : ''}
    ${mood === 'cheer' ? `<g class="ch-spark"><path d="M24 44 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#ffd166"/><path d="M136 40 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" fill="#ffd166"/></g>` : ''}
  </g>
</svg>`;
}

/* ============ تُرتو السلحفاة ============ */
function turtleSVG(mood = 'idle', cls = '') {
  const C = CH_CAST.turtle.col;
  const D = '#2f7fbf';
  const mouth = mood === 'sad'
    ? `<path d="M74 60 q6 -4 12 0" fill="none" stroke="#0a1016" stroke-width="2.4" stroke-linecap="round"/>`
    : mood === 'happy' || mood === 'cheer'
      ? `<path d="M72 56 q8 9 16 0" fill="none" stroke="#0a1016" stroke-width="2.6" stroke-linecap="round"/>`
      : `<path d="M75 58 q5 4 10 0" fill="none" stroke="#0a1016" stroke-width="2.4" stroke-linecap="round"/>`;
  const specs = `<g class="ch-specs" fill="none" stroke="#e2f0ff" stroke-width="2.4">
      <circle cx="70" cy="42" r="9.5"/><circle cx="90" cy="42" r="9.5"/><path d="M79.5 42 h1"/>
      <path d="M60.5 40 l-6 -2 M99.5 40 l6 -2" stroke-linecap="round"/>
    </g>`;
  return `<svg class="ch mascot ch-turtle${cls ? ' ' + cls : ''} m-${mood}" viewBox="0 0 160 160" aria-hidden="true">
  <ellipse class="ch-shadow" cx="80" cy="152" rx="34" ry="5.5" fill="#000" opacity=".18"/>
  <g class="ch-body">
    <g class="ch-legs">
      <ellipse cx="46" cy="140" rx="11" ry="8" fill="${C}" fill-opacity=".4" stroke="${D}" stroke-width="3"/>
      <ellipse cx="114" cy="140" rx="11" ry="8" fill="${C}" fill-opacity=".4" stroke="${D}" stroke-width="3"/>
      <path d="M80 140 l-7 11 h14 z" fill="${C}" fill-opacity=".45" stroke="${D}" stroke-width="2.6" stroke-linejoin="round"/>
    </g>
    <path class="ch-neck" d="M69 50 h22 v34 h-22 Z" fill="${C}" fill-opacity=".45" stroke="${D}" stroke-width="3"/>
    <path class="ch-shell" d="M80 74 C114 74 138 94 138 118 C138 138 112 148 80 148 C48 148 22 138 22 118 C22 94 46 74 80 74 Z" fill="${C}" fill-opacity=".34" stroke="${D}" stroke-width="3.6"/>
    <g class="ch-shell-pattern" fill="none" stroke="${D}" stroke-width="2" opacity=".75">
      <path d="M80 88 l17 11 v20 l-17 11 -17 -11 v-20 z" fill="${C}" fill-opacity=".3"/>
      <path d="M63 99 l-15 -6 M97 99 l15 -6 M63 119 l-15 8 M97 119 l15 8"/>
    </g>
    <path d="M24 116 C28 136 50 146 80 146 C110 146 132 136 136 116" fill="none" stroke="${D}" stroke-width="3" opacity=".6"/>
    <g class="ch-front-legs">
      <ellipse cx="34" cy="132" rx="13" ry="9" fill="${C}" fill-opacity=".5" stroke="${D}" stroke-width="3"/>
      <ellipse cx="126" cy="132" rx="13" ry="9" fill="${C}" fill-opacity=".5" stroke="${D}" stroke-width="3"/>
    </g>
    <circle class="ch-head" cx="80" cy="40" r="25" fill="${C}" fill-opacity=".4" stroke="${D}" stroke-width="3.6"/>
    <ellipse cx="80" cy="46" rx="17" ry="13" fill="#ffffff" fill-opacity=".14"/>
    ${chBlush(mood, 61, 99, 52)}
    ${chEyes(mood, C, 70, 90, 42, 5.4)}
    ${specs}
    ${mouth}
    ${mood === 'think' ? `<g class="ch-idea"><circle cx="126" cy="30" r="3" fill="${C}" opacity=".7"/><circle cx="133" cy="20" r="5" fill="${C}" opacity=".55"/></g>` : ''}
    ${mood === 'cheer' ? `<g class="ch-spark"><path d="M22 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#ffd166"/><path d="M136 42 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" fill="#ffd166"/></g>` : ''}
  </g>
</svg>`;
}

/* الشخصية الرئيسية في التطبيق = كوكو */
function mascotSVG(cls) {
  const c = String(cls || '');
  const happy = /happy/.test(c);
  const small = /small/.test(c);
  return parrotSVG(happy ? 'cheer' : 'idle', small ? 'small' : '');
}
/* ---------- الكاست: الصور الجديدة ---------- */
function castPhoto(topic, cls) {
  const photo = window.PhotoCast;
  return photo ? photo.charIMG(photo.forTopic(topic), cls) : '';
}
/* مسرح الشخصية: بانل كبير فيه الشخصية واقفة على ظل بيضاوي */
function castStage(topic, opts) {
  const o = opts || {};
  const photo = window.PhotoCast;
  if (!photo) return '';
  const img = photo.charIMG(photo.forTopic(topic), 'cast-stage-img', { size: 168 });
  if (!img) return '';
  const cap = o.caption ? `<p class="cast-cap">${o.caption}</p>` : '';
  return `<div class="cast-hero"><div class="cast-stage"><span class="cast-ground" aria-hidden="true"></span>${img}</div>${cap}</div>`;
}
/* آخر موضوع فتحه المستخدم، وإلا أول موضوع فيه جمل لسه */
function continueHash() {
  const topics = visibleTopics();
  const ids = topics.map(t => t.id);
  if (state.lastTopic && ids.includes(state.lastTopic)) return `#/topic/${encodeURIComponent(state.lastTopic)}`;
  const next = topics.find(t => learnedIn(t.id) < topicVisibleCount(t)) || topics[0];
  return next ? `#/topic/${encodeURIComponent(next.id)}` : '#/practice';
}
let castCompanion = null;
function companionTopic() {
  const [, view, id] = location.hash.split('/');
  if (view === 'topic') return id;
  if (view === 'grammar') return 'teacher';
  if (view === 'interview') return 'presenter';
  if (view === 'lesson') return state.lessonCache[id]?.topic || 'teacher';
  if (view === 'review' || view === 'mistakes') return 'review';
  return 'home';
}
function castSpeak(on) {
  if (on) {
    // شاشة النطق عندها شخصيتها جوه البطاقة، مش محتاجة شخصية كمان تحت
    if ((location.hash.split('/')[1] || '') === 'pron') return;
    const topic = companionTopic();
    const portrait = castPhoto(topic, 'cast-companion-img');
    if (!portrait) return;
    if (!castCompanion) {
      castCompanion = document.createElement('div');
      castCompanion.className = 'cast-companion';
      castCompanion.setAttribute('aria-hidden', 'true');
      document.body.appendChild(castCompanion);
    }
    if (castCompanion.dataset.topic !== topic) {
      castCompanion.innerHTML = portrait;
      castCompanion.dataset.topic = topic;
    }
    const bar = document.querySelector('.tabbar');
    if (bar) document.documentElement.style.setProperty('--tabh', Math.round(bar.offsetHeight) + 'px');
    castCompanion.classList.add('on');
    document.body.classList.add('casting');
  } else if (castCompanion) {
    castCompanion.classList.remove('on');
    document.body.classList.remove('casting');
  }
}
function mascotLine() {
  const t = state.streak.todayCount || 0, g = state.streak.goal || 10;
  if (t >= g) return 'خلصت هدف النهارده. كمل بكرة وأنا معاك.';
  if (t > 0) return `فاضل ${g - t} جملة وتبقى خلصت النهارده.`;
  return 'يلا نبدأ بجملة واحدة، وأنا هوفّه عليك.';
}
/* ---------- نتيجة التمرين: عدّاد + علامة بتترسم + احتفال ---------- */
function qrBurstHTML() {
  let dots = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.3;
    const d = 46 + (i % 3) * 14;
    const x = Math.round(Math.cos(a) * d), y = Math.round(Math.sin(a) * d);
    dots += `<i style="--x:${x}px;--y:${y}px;--dl:${(i % 4) * 45}ms"></i>`;
  }
  return `<div class="qr-burst" aria-hidden="true">${dots}</div>`;
}
function qrScoreHTML(score, total) {
  const perfect = score === total;
  return `<div class="qr-wrap">${mascotSVG(perfect ? 'happy' : 'small')}`
    + `<div class="qr-score${perfect ? ' perfect' : ''}" data-final="${score}">${perfect ? ocCheckSVG() : ''}<span class="qr-num">0</span><span class="qr-of">/${total}</span></div>`
    + (perfect ? qrBurstHTML() : '')
    + `</div>`;
}
function wireQrScore(root) {
  (root || document).querySelectorAll('.qr-score[data-final]').forEach(el => {
    if (el.dataset.wired) return;
    el.dataset.wired = '1';
    const final = Number(el.dataset.final) || 0;
    const num = el.querySelector('.qr-num');
    if (!num) return;
    const t0 = performance.now(), dur = 600;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      num.textContent = String(Math.round(final * (1 - Math.pow(1 - k, 2))));
      if (k < 1) requestAnimationFrame(step); else num.textContent = String(final);
    };
    requestAnimationFrame(step);
  });
}
/* ---------- رتّب الجملة: سحب باللمس + بديل بالدوس ---------- */
let grOrderState = {};
function ocWords(en) { return en.replace(/[.?!]+$/, '').split(/\s+/).filter(Boolean); }
function ocIndexAt(zone, x, y) {
  const chips = [...zone.querySelectorAll('.oc-chip')];
  let idx = 0;
  chips.forEach((c) => {
    const r = c.getBoundingClientRect();
    const cy = r.top + r.height / 2, cx = r.left + r.width / 2;
    if (y > cy + r.height / 2) idx++;
    else if (Math.abs(y - cy) <= r.height / 2 && x > cx) idx++;
  });
  return Math.min(idx, chips.length);
}
function ocCheckSVG() {
  return `<svg class="oc-check" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15"/><path d="M10 18 l5 5 l10 -12"/></svg>`;
}
function renderLessonOrder(l) {
  const box = $('#grOrder');
  if (!box) return;
  const ex = (l.examples || []).filter(e => e && e.en).slice(0, 3);
  if (!ex.length) { box.innerHTML = '<p class="hint">مفيش أمثلة كفاية في الدرس ده.</p>'; return; }
  if (!grOrderState[l.id] || grOrderState[l.id].length !== ex.length) {
    grOrderState[l.id] = ex.map(e => ({ en: e.en, ar: e.ar || '', bank: shuffleArr(ocWords(e.en)), chosen: [], done: null }));
  }
  const st = grOrderState[l.id];
  box.innerHTML = st.map((it, i) => `<div class="order-card${it.done === true ? ' order-ok' : it.done === false ? ' order-bad' : ''}" data-oc="${i}">
      ${it.ar ? `<p class="oc-ar">${esc(it.ar)}</p>` : ''}
      <div class="answer-zone oc-zone" data-zone="${i}">${it.chosen.length
        ? it.chosen.map((w, j) => `<button class="word oc-chip" data-ci="${j}">${esc(w)}</button>`).join('')
        : '<span class="ph">اسحب الكلمات هنا بالترتيب، أو دوس عليها.</span>'}</div>
      <div class="word-bank oc-bank" data-bank="${i}">${it.bank.map((w, j) => `<button class="word oc-bankchip" data-bi="${j}">${esc(w)}</button>`).join('')}</div>
      ${it.done === true ? `<p class="oc-done">${ocCheckSVG()}${mascotSVG('happy small')} <bdi dir="ltr">${esc(it.en)}</bdi></p>`
        : it.done === false ? `<p class="oc-fix">${catSVG('sad', 'small')}<span>الترتيب الصح: <bdi dir="ltr">${esc(it.en)}</bdi></span></p>`
        : ''}
      ${it.done !== null ? `<button class="btn ghost oc-reset" data-reset="${i}">جرّب تاني</button>` : ''}
    </div>`).join('');
  box.querySelectorAll('[data-reset]').forEach(b => {
    b.onclick = () => {
      const i = Number(b.dataset.reset);
      st[i] = { en: st[i].en, ar: st[i].ar, bank: shuffleArr(ocWords(st[i].en)), chosen: [], done: null };
      renderLessonOrder(l);
    };
  });
  box.querySelectorAll('.oc-bankchip').forEach(el => {
    el.addEventListener('pointerdown', (ev) => ocDrag(ev, el, l, Number(el.closest('.order-card').dataset.oc), 'bank', Number(el.dataset.bi)));
  });
  box.querySelectorAll('.oc-chip').forEach(el => {
    el.addEventListener('pointerdown', (ev) => ocDrag(ev, el, l, Number(el.closest('.order-card').dataset.oc), 'chosen', Number(el.dataset.ci)));
  });
}
function ocCommit(l, i) {
  const it = grOrderState[l.id][i];
  if (!it.bank.length && it.chosen.length) {
    const attempt = it.chosen.join(' ');
    it.done = normSentence(attempt) === normSentence(it.en);
    if (it.done) {
      const prev = state.gr.progress[l.id] || {};
      state.gr.progress[l.id] = { ...prev, order: Math.max((prev.order || 0), 1), at: new Date().toISOString().slice(0, 10) };
      saveGrammar();
    }
  }
  renderLessonOrder(l);
}
function ocDrag(ev, el, l, i, kind, j) {
  ev.preventDefault();
  const st = grOrderState[l.id];
  const it = st[i];
  if (it.done !== null) return;
  const startX = ev.clientX, startY = ev.clientY;
  let ghost = null, moved = false;
  const move = (e) => {
    if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) > 7) {
      moved = true;
      ghost = el.cloneNode(true);
      ghost.className = 'word drag-ghost';
      document.body.appendChild(ghost);
      el.classList.add('dragging');
    }
    if (ghost) { ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; }
  };
  const up = (e) => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    document.removeEventListener('pointercancel', up);
    if (ghost) ghost.remove();
    el.classList.remove('dragging');
    const zone = document.querySelector(`.oc-zone[data-zone="${i}"]`);
    if (!moved) {
      if (kind === 'bank') { it.chosen.push(it.bank[j]); it.bank.splice(j, 1); }
      else { it.bank.push(it.chosen[j]); it.chosen.splice(j, 1); }
      ocCommit(l, i);
      return;
    }
    if (!zone) return;
    const r = zone.getBoundingClientRect();
    const inside = e.clientX >= r.left - 12 && e.clientX <= r.right + 12 && e.clientY >= r.top - 20 && e.clientY <= r.bottom + 20;
    if (kind === 'bank') {
      if (!inside) return;
      const word = it.bank[j];
      const at = ocIndexAt(zone, e.clientX, e.clientY);
      it.bank.splice(j, 1);
      it.chosen.splice(at, 0, word);
      ocCommit(l, i);
    } else {
      const word = it.chosen[j];
      if (!inside) {
        it.chosen.splice(j, 1);
        it.bank.push(word);
        ocCommit(l, i);
        return;
      }
      it.chosen.splice(j, 1);
      const at = ocIndexAt(zone, e.clientX, e.clientY);
      it.chosen.splice(at, 0, word);
      ocCommit(l, i);
    }
  };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', up);
}
async function renderRelated(l) {
  const box = $('#grRelated');
  if (!box || !l.match) return;
  const re = grRegex(l.match);
  if (!re) return;
  const rows = (state.searchIdx || []).filter(r => {
    re.lastIndex = 0;
    return re.test(String(r[2] || ''));
  }).slice(0, 5);
  if (!rows.length) return;
  await ensureTopicsFor(rows.map(r => r[1]));
  const items = rows.map(r => findSentence(r[0])).filter(Boolean);
  if (!items.length || !$('#grRelated')) return;
  $('#grRelated').innerHTML = `<h2 class="sec">جمل من التطبيق فيها القاعدة دي</h2>
    <div class="rel-list">${items.map(s => `<div class="rel-item">
      <div class="rel-en" dir="ltr">${esc(s.en)}</div>
      <div class="rel-ar">${esc(s.ar)}</div>
      <a class="rel-go" href="#/topic/${encodeURIComponent(s.topic)}">الموضوع: ${esc(topicTitle(s.topic) || s.topic)}</a>
    </div>`).join('')}</div>`;
}

/* ---------- تصدير واستيراد التقدّم ---------- */
let importData = null;

function exportProgress() {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    fav: [...state.fav],
    learned: [...state.learned],
    srs: state.srs || {},
    settings: state.settings,
    streak: state.streak || {},
    interview: state.interview,
    grammar: state.gr.progress || {},
    mine: state.mine,
    pron: state.pron.progress || {},
    errors: state.errors || [],
  };
}
function downloadProgress() {
  const data = exportProgress();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'english-sentences-progress.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function checkImportShape(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return 'الملف مش ملف تقدّم للتطبيق ده.';
  if (!Array.isArray(d.fav) || !Array.isArray(d.learned)) return 'الملف ناقص: مفيش فيه المفضلة أو الجمل المتعلمة.';
  if (!d.fav.every(x => typeof x === 'string') || !d.learned.every(x => typeof x === 'string')) return 'الملف فيه بيانات مش سليمة.';
  if (d.srs !== undefined && (typeof d.srs !== 'object' || d.srs === null || Array.isArray(d.srs))) return 'الملف فيه جزء المراجعة بشكل غلط.';
  if (d.settings !== undefined && (typeof d.settings !== 'object' || d.settings === null)) return 'الملف فيه جزء الإعدادات بشكل غلط.';
  if (d.streak !== undefined && (typeof d.streak !== 'object' || d.streak === null)) return 'الملف فيه جزء السلسلة بشكل غلط.';
  if (d.interview !== undefined && (typeof d.interview !== 'object' || d.interview === null || Array.isArray(d.interview))) return 'الملف فيه جزء المقابلات بشكل غلط.';
  if (d.grammar !== undefined && (typeof d.grammar !== 'object' || d.grammar === null || Array.isArray(d.grammar))) return 'الملف فيه جزء دروس النحو بشكل غلط.';
  if (d.pron !== undefined && (typeof d.pron !== 'object' || d.pron === null || Array.isArray(d.pron))) return 'الملف فيه جزء النطق بشكل غلط.';
  if (d.mine !== undefined && (!Array.isArray(d.mine) || d.mine.some(x => !x || typeof x !== 'object' || typeof x.en !== 'string' || typeof x.ar !== 'string'))) return 'الملف فيه جزء «جمل من عندي» بشكل غلط.';
  return '';
}
function applyImport(d, mode) {
  const incomingSrs = d.srs || {};
  if (mode === 'replace') {
    state.fav = new Set(d.fav);
    state.learned = new Set(d.learned);
    state.srs = { ...incomingSrs };
    if (d.streak) state.streak = { ...state.streak, ...d.streak };
    if (d.settings) {
      if (typeof d.settings.voiceURI === 'string') state.settings.voiceURI = d.settings.voiceURI;
      if (typeof d.settings.appVoice === 'string') state.settings.appVoice = d.settings.appVoice;
      if (typeof d.settings.rate === 'number') state.settings.rate = Math.min(1.3, Math.max(0.5, d.settings.rate));
      if (typeof d.settings.newPerDay === 'number') state.settings.newPerDay = d.settings.newPerDay;
      if (typeof d.settings.reverse === 'boolean') state.settings.reverse = d.settings.reverse;
      if (typeof d.settings.goal === 'number') state.settings.goal = d.settings.goal;
    }
  } else {
    d.fav.forEach(id => state.fav.add(id));
    d.learned.forEach(id => state.learned.add(id));
    state.srs = state.srs || {};
    for (const [id, e] of Object.entries(incomingSrs)) {
      const cur = state.srs[id];
      if (!e || typeof e !== 'object') continue;
      const a1 = srsNormalize(e), b1 = srsNormalize(cur);
      if (!b1 || (a1 && (a1.due || '') > (b1.due || ''))) state.srs[id] = a1 || { ...e };
    }
    if (d.streak) {
      const s = d.streak;
      state.streak.best = Math.max(state.streak.best || 0, s.best || 0);
      if ((s.current || 0) > (state.streak.current || 0) && (s.lastDay || '') >= (state.streak.lastDay || '')) {
        state.streak.current = s.current;
        state.streak.lastDay = s.lastDay;
      }
    }
  }
  if (Array.isArray(d.errors)) {
    const incoming = d.errors.filter(e => e && typeof e === 'object' && typeof e.mode === 'string');
    if (mode === 'replace') state.errors = incoming.slice(0, ERR_CAP);
    else {
      const seen = new Set(state.errors.map(e => `${e.at}|${e.mode}|${e.id || ''}`));
      for (const e of incoming) {
        const k = `${e.at}|${e.mode}|${e.id || ''}`;
        if (!seen.has(k)) { state.errors.push(e); seen.add(k); }
      }
      state.errors.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
      if (state.errors.length > ERR_CAP) state.errors.length = ERR_CAP;
    }
    saveErrors();
  }
  const iv = d.interview;
  if (iv && typeof iv === 'object') {
    if (mode === 'replace') {
      state.interview = {
        track: IV_TRACKS.some(t => t.id === iv.track) ? iv.track : state.interview.track,
        answers: (iv.answers && typeof iv.answers === 'object') ? iv.answers : {},
        ready: Array.isArray(iv.ready) ? iv.ready : [],
        fav: Array.isArray(iv.fav) ? iv.fav : [],
        sessions: Array.isArray(iv.sessions) ? iv.sessions : [],
      };
    } else {
      for (const [qid, ans] of Object.entries(iv.answers || {})) {
        if (!ans || typeof ans !== 'object') continue;
        const cur = state.interview.answers[qid];
        if (!cur || String(ans.updatedAt || '') > String(cur.updatedAt || '')) state.interview.answers[qid] = ans;
      }
      const mergeList = (a, b) => [...new Set([...(a || []), ...(Array.isArray(b) ? b : [])])];
      state.interview.ready = mergeList(state.interview.ready, iv.ready);
      state.interview.fav = mergeList(state.interview.fav, iv.fav);
      const seen = new Set(state.interview.sessions.map(s => s && s.date));
      for (const s of (Array.isArray(iv.sessions) ? iv.sessions : [])) if (s && !seen.has(s.date)) state.interview.sessions.push(s);
    }
    saveInterview();
  }
  const mineIn = Array.isArray(d.mine) ? d.mine.filter(x => x && typeof x.en === 'string' && typeof x.ar === 'string') : [];
  if (mineIn.length) {
    const clean = (x, id) => ({
      id, source: 'mine', en: x.en, ar: x.ar, ipa: cleanIpa(x.ipa), pron: x.pron || '',
      grammar: x.grammar || '', usage: x.usage || '', level: ['A1', 'A2', 'B1', 'B2', 'C1'].includes(x.level) ? x.level : '',
      addedAt: x.addedAt || new Date().toISOString().slice(0, 10),
    });
    if (mode === 'replace') {
      state.mine = mineIn.map(x => clean(x, typeof x.id === 'string' && x.id ? x.id : newMineId()));
    } else {
      const haveId = new Set(state.mine.map(x => x.id));
      const haveEn = new Set(state.mine.map(x => normEn(x.en)));
      for (const x of mineIn) {
        if (haveEn.has(normEn(x.en))) continue;
        const id = typeof x.id === 'string' && x.id && !haveId.has(x.id) ? x.id : newMineId();
        state.mine.push(clean(x, id));
        haveId.add(id); haveEn.add(normEn(x.en));
      }
    }
    saveMine();
    syncMineTopic();
  }
  const prIn = d.pron;
  if (prIn && typeof prIn === 'object' && !Array.isArray(prIn)) {
    if (mode === 'replace') state.pron.progress = { ...prIn };
    else for (const [pid, v] of Object.entries(prIn)) {
      if (!v || typeof v !== 'object') continue;
      const cur = state.pron.progress[pid] || {};
      state.pron.progress[pid] = { ...cur, ...v, best: Math.max(cur.best || 0, v.best || 0) };
    }
    savePron();
  }
  const gr = d.grammar;
  if (gr && typeof gr === 'object' && !Array.isArray(gr)) {
    if (mode === 'replace') state.gr.progress = { ...gr };
    else for (const [lid, p] of Object.entries(gr)) {
      if (!p || typeof p !== 'object') continue;
      const cur = state.gr.progress[lid] || {};
      state.gr.progress[lid] = {
        ...cur, ...p,
        done: !!(p.done || cur.done),
        best: Math.max(cur.best || 0, p.best || 0),
      };
    }
    saveGrammar();
  }
  saveFav(); saveLearned();
  if (typeof saveSrs === 'function') saveSrs();
  if (typeof saveStreak === 'function') saveStreak();
  saveSettings();
  return `${state.fav.size} مفضلة و${state.learned.size} جملة متعلمة`;
}

function wireImport() {
  $('#exportBtn').onclick = () => { downloadProgress(); };
  $('#importBtn').onclick = () => { $('#importFile').click(); };
  $('#importFile').onchange = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let parsed = null;
    try { parsed = JSON.parse(await file.text()); } catch (err) { parsed = null; }
    const problem = parsed ? checkImportShape(parsed) : 'مش قادر أقرا الملف. اتأكد إنه ملف JSON صادر من التطبيق.';
    if (problem) { alert(problem); return; }
    importData = parsed;
    $('#importInfo').textContent =
      `الملف فيه ${parsed.fav.length} مفضلة و${parsed.learned.length} جملة متعلمة` +
      (parsed.interview ? ` و${Object.keys(parsed.interview.answers || {}).length} إجابة مقابلة` : '') +
      (parsed.grammar ? ` و${Object.keys(parsed.grammar).length} درس نحو` : '') +
      (Array.isArray(parsed.mine) && parsed.mine.length ? ` و${parsed.mine.length} جملة من عندك` : '') +
      (parsed.exportedAt ? ` · اتصدّر في ${new Date(parsed.exportedAt).toLocaleDateString('ar-EG')}` : '');
    $('#importSheet').hidden = false;
  };
  const finish = (mode) => {
    if (!importData) return;
    const summary = applyImport(importData, mode);
    importData = null;
    $('#importSheet').hidden = true;
    $('#settingsSheet').hidden = true;
    state.review.queue = [];
    render();
    alert(`تم الاستيراد (${mode === 'replace' ? 'استبدال' : 'دمج'}): ${summary}`);
  };
  $('#importMerge').onclick = () => finish('merge');
  $('#importReplace').onclick = () => finish('replace');
  $('#importCancel').onclick = () => { importData = null; $('#importSheet').hidden = true; };
  $('#importSheet').addEventListener('click', (e) => { if (e.target.id === 'importSheet') { importData = null; $('#importSheet').hidden = true; } });
}

/* ---------- تاب التمرين ---------- */
function wordsOf(str) {
  return String(str).trim().split(/\s+/).filter(Boolean);
}
function normWord(w) { return String(w).toLowerCase().replace(/[^a-z0-9']/g, ''); }
function normSentence(str) { return wordsOf(str).map(normWord).filter(Boolean).join(' '); }

async function practicePool() {
  const all = allSentences();
  if (state.practice.source === 'fav') {
    await ensureTopicsFor([...state.fav].map(topicOfId));
    return allSentences().filter(s => state.fav.has(s.id) && levelMatch(s));
  }
  const ids = await buildReviewQueue();
  await ensureTopicsFor(ids.map(topicOfId));
  const pool = ids.map(id => findSentence(id)).filter(Boolean);
  return pool.length ? pool : allSentences().filter(s => !state.learned.has(s.id) && levelMatch(s));
}
async function pickPracticeItem() {
  const ch = state.practice.challenge;
  if (ch && !ch.done) {
    const id = ch.ids[ch.i];
    const s2 = id ? findSentence(id) : null;
    if (s2) {
      const item2 = { id: s2.id, mode: ch.modes[ch.i] || 'listen', answered: false, correct: null, chosen: null, typed: '', result: null };
      if (item2.mode === 'listen') {
        const others = shuffle(allSentences().filter(x => x.id !== s2.id)).slice(0, 3);
        item2.choices = shuffle([{ id: s2.id, ar: s2.ar }, ...others.map(o => ({ id: o.id, ar: o.ar }))]);
      }
      if (item2.mode === 'order') item2.words = shuffle(wordsOf(s2.en));
      if (item2.mode === 'cloze') {
        item2.cloze = makeCloze(s2);
        item2.listen = false;
        item2.choices = item2.cloze ? shuffle([item2.cloze.word, ...clozeDistractors(item2.cloze.norm)]) : [];
        if (!item2.cloze) item2.mode = 'write';
      }
      state.practice.item = item2;
      return item2;
    }
  }
  const pool = await practicePool();
  if (!pool.length) { state.practice.item = null; return null; }
  let s = pool[Math.floor(Math.random() * pool.length)];
  if (state.practice.mode === 'cloze') {
    // الفراغ محتاج جملة فيها كلمة محتوى؛ نختار من الجمل الصالحة بس
    const ok = pool.filter(x => makeCloze(x));
    if (ok.length) s = ok[Math.floor(Math.random() * ok.length)];
  }
  const item = { id: s.id, mode: state.practice.mode, answered: false, correct: null, chosen: null, typed: '', result: null };
  if (item.mode === 'listen') {
    const sameTopic = allSentences().filter(x => x.topic === s.topic && x.id !== s.id);
    const pool2 = sameTopic.length >= 3 ? sameTopic : allSentences().filter(x => x.id !== s.id);
    const others = shuffle(pool2).slice(0, 3);
    item.choices = shuffle([{ id: s.id, ar: s.ar }, ...others.map(o => ({ id: o.id, ar: o.ar }))]);
  }
  if (item.mode === 'order') item.words = shuffle(wordsOf(s.en));
  if (item.mode === 'cloze') {
    item.cloze = makeCloze(s);
    item.listen = !!state.practice.clozeListen;
    item.choices = item.cloze ? shuffle([item.cloze.word, ...clozeDistractors(item.cloze.norm)]) : [];
    if (!item.cloze) { item.mode = 'write'; }
  }
  state.practice.item = item;
  return item;
}

async function renderPractice() {
  setHeader('تمرين', 'اختبر نفسك بطرق مختلفة', false);
  setTab('practice');
  const p = state.practice;
  if (p.challenge && p.challenge.done) {
    setHeader('نتيجة التحدي', 'تحدي النهارده خلص', false);
    main.innerHTML = chResultHTML();
    const copy = $('#chCopy');
    if (copy) copy.onclick = () => copyText(chShareText());
    const again = $('#chAgain');
    if (again) again.onclick = chStart;
    return;
  }
  const chNow = chActive();
  const pool = await practicePool();
  if (!pool.length && !chNow) {
    main.innerHTML = `<div class="empty"><span class="big">🎯</span>مفيش جمل جاهزة للتمرين${p.source === 'fav' ? ' في المفضلة. علّم نجمة على أي جملة تحبها.' : '.'}</div>`;
    return;
  }
  if (!p.item || !findSentence(p.item.id) || (!chNow && p.item.mode !== p.mode)) await pickPracticeItem();
  const item = p.item;
  const s = findSentence(item.id);
  if (chNow && item.answered && !item.counted) {
    item.counted = true;
    if (item.correct) p.challenge.right += 1; else p.challenge.wrong += 1;
    chBumpWeek();
  }
  const modeChip = (m, label) => `<button class="chip${p.mode === m ? ' on' : ''}" data-mode="${m}">${label}</button>`;
  const srcChip = (v, label) => `<button class="chip${p.source === v ? ' on' : ''}" data-source="${v}">${label}</button>`;
  let body = '';
  if (item.mode === 'listen') {
    body = `
      <p class="sticky-note">اسمع الجملة واختار المعنى الصح.</p>
      <button class="btn inst-btn" id="playPractice" ${state.englishVoice ? '' : 'disabled'}>🔊 اسمع الجملة</button>
      <div class="options">
        ${item.choices.map(c => `<button class="option${item.answered && c.id === item.id ? ' correct' : ''}${item.answered && item.chosen === c.id && c.id !== item.id ? ' wrong' : ''}" data-choice="${esc(c.id)}">${esc(c.ar)}</button>`).join('')}
      </div>`;
  } else if (item.mode === 'order') {
    body = `
      <p class="sticky-note">رتّب الكلمات وجمّع الجملة الصح.</p>
      <div class="answer-zone" id="answerZone">${item.chosen ? item.chosen.map((w, i) => `<button class="word" data-remove="${i}">${esc(w)}</button>`).join('') : '<span class="ph">اضغط على الكلمات تحت…</span>'}</div>
      <div class="word-bank" id="wordBank">
        ${item.words.map((w, i) => `<button class="word${(item.chosen || []).includes(w + '§' + i) ? ' used' : ''}" data-word="${i}">${esc(w)}</button>`).join('')}
      </div>
      <button class="btn full" id="checkOrder">تحقق</button>`;
  } else if (item.mode === 'cloze') {
    const c = item.cloze;
    const optCls = (w) => 'option' + (item.answered && normWord(w) === c.norm ? ' correct' : '') + (item.answered && item.chosen === w && normWord(w) !== c.norm ? ' wrong' : '');
    body = `
      <p class="sticky-note">${item.listen ? 'اسمع الجملة واختار الكلمة الناقصة.' : 'اختار الكلمة اللي تكمّل الجملة.'}</p>
      <div class="chips">
        <button class="chip${item.listen ? '' : ' on'}" data-cloze-mode="read">قراءة</button>
        <button class="chip${item.listen ? ' on' : ''}" data-cloze-mode="listen">سمع</button>
      </div>
      ${item.listen
        ? `<button class="btn inst-btn" id="clozePlay" ${state.englishVoice ? '' : 'disabled'}>🔊 اسمع الجملة</button>`
        : `<p class="cloze-line" dir="ltr">${esc(c.gapped)}</p>
           <p class="cloze-ar">${esc(s.ar)}</p>`}
      <div class="options">
        ${item.choices.map(w => `<button class="${optCls(w)}" data-cloze-word="${esc(w)}" dir="ltr">${esc(w)}</button>`).join('')}
      </div>`;
  } else {
    body = `
      <p class="sticky-note">اكتب الجملة بالإنجليزي.</p>
      <div class="write-prompt">${esc(s.ar)}</div>
      <input class="write-input" id="writeInput" dir="ltr" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Type the English sentence" value="${esc(item.typed)}">
      <button class="btn full" id="checkWrite">تحقق</button>`;
  }
  const feedback = item.answered
    ? `<div class="feedback ${item.correct ? 'ok' : 'bad'}">${item.correct ? 'صح ✓' : 'غلط ✗'} <span dir="ltr">${esc(s.en)}</span></div>
       <div class="sheet-actions"><button class="btn" id="nextPractice">${chNow ? (p.challenge.i + 1 >= p.challenge.ids.length ? 'شوف نتيجتك ›' : 'اللي بعدها ›') : 'اللي بعدها ›'}</button></div>`
    : '';
  main.innerHTML = `
    ${castStage('practice')}
    ${chNow
      ? `<div class="ch-progress"><span>تحدي النهارده · سؤال ${p.challenge.i + 1} من ${p.challenge.ids.length}</span><span>${p.challenge.right} صح · ${p.challenge.wrong} غلط</span></div>
         <div class="bar gram-bar"><i style="width:${Math.round((p.challenge.i / p.challenge.ids.length) * 100)}%"></i></div>`
      : `<div class="chips wrap">${modeChip('listen', 'اسمع واختار')}${modeChip('order', 'رتّب الكلمات')}${modeChip('write', 'اكتبها')}${modeChip('cloze', 'فراغ')}</div>
    <div class="chips wrap"><a class="chip pron-chip" href="#/pron">🎤 تدريب النطق</a><a class="chip pron-chip" href="#/fast">🏃 الكلام السريع</a><a class="chip pron-chip" href="#/place">📊 اعرف مستواك</a></div>
    <div class="chips wrap">${srcChip('review', 'من المراجعة')}${srcChip('fav', 'من المفضلة')}</div>`}
    ${body}
    <div id="practiceResult">${item.result || ''}</div>
    ${feedback}`;

  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    state.practice.mode = b.dataset.mode; state.practice.item = null; renderPractice();
  });
  document.querySelectorAll('[data-source]').forEach(b => b.onclick = () => {
    state.practice.source = b.dataset.source; state.practice.item = null; renderPractice();
  });

  if (item.mode === 'listen') {
    const play = $('#playPractice');
    if (play) play.onclick = () => speak(s.en, play);
    document.querySelectorAll('[data-choice]').forEach(btn => btn.onclick = () => {
      if (item.answered) return;
      const picked = btn.dataset.choice;
      item.answered = true; item.chosen = picked; item.correct = picked === item.id;
      rateSentence(item.id, item.correct ? 'know' : 'forgot', false);
      bumpMode('listen', item.correct);
      if (!item.correct) logError({ id: item.id, mode: 'listen', given: (findSentence(picked) || {}).en || '', correct: s.en });
      renderPractice();
    });
  } else if (item.mode === 'cloze') {
    document.querySelectorAll('[data-cloze-mode]').forEach(b => b.onclick = () => {
      state.practice.clozeListen = b.dataset.clozeMode === 'listen';
      item.listen = state.practice.clozeListen;
      renderPractice();
    });
    const play = $('#clozePlay');
    if (play) play.onclick = () => speak(s.en, play);
    document.querySelectorAll('[data-cloze-word]').forEach(btn => btn.onclick = () => {
      if (item.answered) return;
      const picked = btn.dataset.clozeWord;
      item.answered = true; item.chosen = picked;
      item.correct = normWord(picked) === item.cloze.norm;
      item.result = `<p class="cloze-line" dir="ltr">${clozeSentenceHTML(s, item.cloze.word)}</p><p class="cloze-ar">${esc(s.ar)}</p>`;
      rateSentence(item.id, item.correct ? 'know' : 'forgot', false);
      bumpMode('cloze', item.correct);
      if (!item.correct) logError({ id: item.id, mode: 'cloze', given: picked, correct: item.cloze.word });
      renderPractice();
    });
    if (item.listen && !item.answered) setTimeout(() => { const b = $('#clozePlay'); if (b) b.click(); }, 400);
  } else if (item.mode === 'order') {
    item.chosen = item.chosen || [];
    document.querySelectorAll('[data-word]').forEach(btn => btn.onclick = () => {
      if (item.answered) return;
      const i = Number(btn.dataset.word);
      item.chosen.push(item.words[i] + '§' + i);
      renderPractice();
    });
    document.querySelectorAll('[data-remove]').forEach(btn => btn.onclick = () => {
      if (item.answered) return;
      item.chosen.splice(Number(btn.dataset.remove), 1);
      renderPractice();
    });
    const check = $('#checkOrder');
    if (check) check.onclick = () => {
      const attempt = item.chosen.map(w => w.split('§')[0]).join(' ');
      item.answered = true;
      item.correct = normSentence(attempt) === normSentence(s.en);
      rateSentence(item.id, item.correct ? 'know' : 'forgot', false);
      bumpMode('order', item.correct);
      if (!item.correct) logError({ id: item.id, mode: 'order', given: attempt, correct: s.en });
      renderPractice();
    };
  } else {
    const input = $('#writeInput');
    if (input) {
      input.oninput = (e) => { item.typed = e.target.value; };
      input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#checkWrite').click(); } };
    }
    const check = $('#checkWrite');
    if (check) check.onclick = () => {
      const target = wordsOf(s.en), typed = wordsOf(item.typed);
      const ok = lcsMatched(target.map(normWord), typed.map(normWord));
      const right = ok.filter(Boolean).length;
      const pct = target.length ? Math.round((right / target.length) * 100) : 0;
      item.answered = true;
      item.correct = pct >= 80;
      item.result = `<div class="words-check" dir="ltr">${target.map((w, i) => `<span class="${ok[i] ? 'w-ok' : 'w-bad'}">${esc(w)}</span>`).join(' ')}</div>
        <p class="hint">${pct}% من الكلمات صح.</p>`;
      rateSentence(item.id, item.correct ? 'know' : 'forgot', false);
      bumpMode('write', item.correct);
      if (!item.correct) logError({ id: item.id, mode: 'write', given: item.typed || '', correct: s.en });
      renderPractice();
    };
  }
  const next = $('#nextPractice');
  if (next) next.onclick = () => {
    if (chActive()) { chNext(); return; }
    state.practice.item = null; renderPractice();
  };
}

/* ---------- تنزيل الصوت كامل أوفلاين ---------- */
const AUDIO_DL_CACHE = 'eng6k-audio';
async function loadAudioManifest() {
  if (state.audio.manifest) return state.audio.manifest;
  try {
    const r = await fetch('audio/manifest.json', { cache: 'no-cache' });
    const d = await r.json();
    state.audio.manifest = Array.isArray(d.clips) ? d.clips : [];
    state.audio.manifestBytes = d.bytesPerVoice || {};
  } catch (e) { state.audio.manifest = []; }
  return state.audio.manifest;
}
function fmtMB(bytes) {
  const mb = (bytes || 0) / 1048576;
  return (mb >= 100 ? Math.round(mb) : Math.round(mb * 10) / 10) + ' ميجا';
}
async function countVoiceCached(v) {
  try {
    const c = await caches.open(AUDIO_DL_CACHE);
    const ks = await c.keys();
    return ks.filter(r => r.url.includes('/audio/' + v + '/')).length;
  } catch (e) { return 0; }
}
async function renderVoiceOffline() {
  const box = $('#voiceOffline');
  if (!box) return;
  const v = state.settings.appVoice;
  const vs = (state.audio.voices || []).find(x => x.id === v);
  if (!v || !vs) {
    box.innerHTML = '<p class="hint">اختر صوت من التطبيق الأول، وبعدها تقدر تنزّله كله يشتغل من غير نت.</p>';
    return;
  }
  const dl = state.audio.dl;
  if (dl && dl.voice === v && dl.running) {
    const pct = Math.round((dl.done / dl.total) * 100);
    box.innerHTML = `<div class="off-row"><b>بننزّل صوت ${esc(vs.name)}…</b><span>${dl.done} من ${dl.total}</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <p class="hint">${fmtMB(dl.bytes)} نزلوا لحد دلوقتي. سيب التطبيق مفتوح لحد ما يخلص.</p>
      <button class="btn ghost" id="voiceOfflinePause">وقّف مؤقت</button>`;
    const pz = $('#voiceOfflinePause');
    if (pz) pz.onclick = () => { state.audio.dl.running = false; };
    return;
  }
  const clips = await loadAudioManifest();
  const total = clips.length || vs.count || 0;
  const have = await countVoiceCached(v);
  if (total && have >= total) {
    box.innerHTML = `<div class="off-row"><b>✓ صوت ${esc(vs.name)} كامل على الجهاز</b><span>${have} مقطع</span></div>
      <p class="hint">كل الجمل بتشتغل من غير نت بالصوت ده.</p>
      <button class="btn ghost" id="voiceOfflineClear">امسح الصوت المنزّل</button>`;
    const clr = $('#voiceOfflineClear');
    if (clr) clr.onclick = () => clearVoiceOffline(v);
    return;
  }
  const size = fmtMB((state.audio.manifestBytes || {})[v] || vs.bytes || 0);
  box.innerHTML = `<p class="hint">الجمل اللي سمعتها بتتخزن لوحدها وبتشتغل من غير نت. لو عايز <b>كل</b> الجمل تشتغل من غير نت، نزّل الصوت كله مرة واحدة.</p>
    <button class="btn" id="voiceOfflineStart">${have ? 'كمّل تنزيل صوت ' + esc(vs.name) + ' (' + size + ')' : 'نزّل صوت ' + esc(vs.name) + ' كامل (' + size + ')'}</button>
    ${have && total ? '<p class="hint">نزّلت ' + have + ' من ' + total + ' مقطع لحد دلوقتي.</p>' : ''}`;
  const st = $('#voiceOfflineStart');
  if (st) st.onclick = () => downloadVoiceOffline(v);
}
async function downloadVoiceOffline(v) {
  const clips = await loadAudioManifest();
  if (!clips.length) { alert('مش قادر أحمّل قائمة المقاطع. اتأكد إنك على النت وافتح التطبيق تاني.'); return; }
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
  const ext = state.audio.ext || 'm4a';
  const urls = clips.map(c => 'audio/' + v + '/' + c.replace(/\.m4a$/, '.' + ext));
  state.audio.dl = { voice: v, done: 0, total: urls.length, bytes: 0, fail: 0, running: true };
  renderVoiceOffline();
  let i = 0;
  const cache = await caches.open(AUDIO_DL_CACHE);
  const one = async () => {
    while (i < urls.length && state.audio.dl.running) {
      const u = urls[i++];
      try {
        const hit = await cache.match(u);
        if (hit) {
          state.audio.dl.bytes += Number(hit.headers.get('content-length') || 0);
        } else {
          const res = await fetch(u, { cache: 'reload', headers: { 'x-offline-dl': '1' } });
          if (res && res.status === 200) {
            state.audio.dl.bytes += Number(res.headers.get('content-length') || 0);
            await cache.put(u, res.clone());
          } else { state.audio.dl.fail++; }
        }
      } catch (e) { state.audio.dl.fail++; }
      state.audio.dl.done++;
      if (state.audio.dl.done % 8 === 0 || state.audio.dl.done === urls.length) renderVoiceOffline();
    }
  };
  await Promise.all([one(), one(), one(), one()]);
  const dl = state.audio.dl;
  dl.running = false;
  if (dl.fail === 0 && dl.done >= dl.total) {
    state.settings.offlineVoice = state.settings.offlineVoice || {};
    state.settings.offlineVoice[v] = true;
    saveSettings();
  }
  renderVoiceOffline();
  if (dl.fail) alert('نزل ' + (dl.total - dl.fail) + ' مقطع، و' + dl.fail + ' فشلوا. جرّب تاني والناقص هيكمّل.');
}
async function clearVoiceOffline(v) {
  if (!confirm('نمسح الصوت المنزّل لصوت ' + v + '؟ هيرجع يتنزّل تاني لو عايز.')) return;
  try {
    const c = await caches.open(AUDIO_DL_CACHE);
    const ks = await c.keys();
    for (const r of ks) if (r.url.includes('/audio/' + v + '/')) await c.delete(r);
  } catch (e) {}
  state.settings.offlineVoice = state.settings.offlineVoice || {};
  delete state.settings.offlineVoice[v];
  saveSettings();
  renderVoiceOffline();
}

/* ---------- مسار الدروس ---------- */
function lessonsState() {
  if (!state.lessonsLoaded) {
    try { state.lessons = JSON.parse(localStorage.getItem(LS.lessons) || '{}') || {}; } catch (e) { state.lessons = {}; }
    state.lessons.done = Array.isArray(state.lessons.done) ? state.lessons.done : [];
    state.lessonsLoaded = true;
  }
  return state.lessons;
}
function saveLessons() { localStorage.setItem(LS.lessons, JSON.stringify(state.lessons)); }
async function loadLessonIndex() {
  if (state.lessonIndex) return state.lessonIndex;
  try {
    const r = await fetch('data/lessons/index.json', { cache: 'no-cache' });
    state.lessonIndex = await r.json();
  } catch (e) { state.lessonIndex = null; }
  return state.lessonIndex;
}
async function loadLessonFile(id) {
  if (state.lessonCache[id]) return state.lessonCache[id];
  try {
    const r = await fetch('data/lessons/' + encodeURIComponent(id) + '.json');
    state.lessonCache[id] = await r.json();
  } catch (e) { return null; }
  return state.lessonCache[id];
}
async function grammarMeta(gid) {
  try {
    if (!state.gr.index) {
      const r = await fetch('data/grammar/index.json');
      state.gr.index = await r.json();
    }
    return (state.gr.index.lessons || []).find(l => l.id === gid) || null;
  } catch (e) { return null; }
}
function lessonHomeCard() {
  const ls = lessonsState();
  const n = (ls.done || []).length;
  return `<a class="gram-card" href="#/path">
    <span class="gc-icon">📚</span>
    <span class="gc-body">
      <span class="gc-title">مسار الدروس</span>
      <span class="gc-sub">دروس مرتّبة: جمل + القاعدة + موقف من الحياة${n ? ' · خلصت ' + n : ''}</span>
    </span>
    <span class="gc-arrow">›</span>
  </a>`;
}
async function renderPath() {
  setTab('');
  setHeader('مسار الدروس', 'خطوة خطوة، من أول تحية لحد الكلام في الشغل', true);
  main.innerHTML = '<div class="empty">بحمّل…</div>';
  const idx = await loadLessonIndex();
  if (!idx || !Array.isArray(idx.lessons)) {
    main.innerHTML = '<div class="empty"><span class="big">📚</span>مش قادر أحمّل الدروس. اتأكد إنك على النت وافتح التطبيق تاني.</div>';
    return;
  }
  const ls = lessonsState();
  const done = new Set(ls.done || []);
  const lessons = idx.lessons;
  const doneN = lessons.filter(l => done.has(l.id)).length;
  const next = lessons.find(l => !done.has(l.id)) || lessons[0];
  const pct = lessons.length ? Math.round((doneN / lessons.length) * 100) : 0;
  main.innerHTML = `
    <div class="progress-card">
      <div class="row"><span>خلصت <b>${doneN}</b> من <b>${lessons.length}</b> دروس</span><span>${pct}%</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <p class="today-line">${doneN ? 'الجاي: ' + esc(next.title) : 'كل درس من ٦ لـ٨ دقايق: جمل + قاعدة + موقف.'}</p>
      <button class="btn" id="pathGo">${doneN ? 'كمّل من حيث ما وقفت' : 'ابدأ أول درس'}</button>
    </div>
    ${(idx.stages || []).map(st => `
      <h2 class="sec">${esc(st.title)}</h2>
      <p class="hint">${esc(st.desc || '')}</p>
      ${(st.units || []).map(u => `
        <div class="unit-block">
          <div class="unit-title">${esc(u.title)}</div>
          ${(u.lessons || []).map(id => {
            const l = lessons.find(x => x.id === id);
            if (!l) return '';
            const isDone = done.has(l.id);
            return `<a class="lesson-row${isDone ? ' done' : ''}" href="#/lesson/${encodeURIComponent(l.id)}">
              <span class="lstate">${isDone ? '✓' : '▶'}</span>
              <span class="lbody"><b>${esc(l.title)}</b>
                <span class="lsub lrow"><span class="lt">${esc(l.titleEn || '')}</span><span class="lm">${l.count} جملة · ${l.minutes} دقايق · ${esc(l.level)}</span></span></span>
              <span class="larrow">›</span>
            </a>`;
          }).join('')}
        </div>`).join('')}
    `).join('')}
    <p class="sticky-note">مفيش ترتيب إجباري، بس الأسهل تمشي بالترتيب. الدرس اللي بتخلصه بيتحفظ على جهازك.</p>`;
  const go = $('#pathGo');
  if (go) go.onclick = () => { location.hash = '#/lesson/' + encodeURIComponent(next.id); };
}
async function renderLessonRoute(id) {
  setTab('');
  main.innerHTML = '<div class="empty">بحمّل…</div>';
  const les = await loadLessonFile(id);
  const idx = await loadLessonIndex();
  if (!les) {
    setHeader('درس', '', true);
    main.innerHTML = '<div class="empty"><span class="big">📚</span>الدرس مش موجود. ارجع لمسار الدروس.</div>';
    return;
  }
  const meta = ((idx && idx.lessons) || []).find(l => l.id === id) || les;
  setHeader(les.title, `${les.level} · ${les.minutes} دقايق`, true);
  const data = state.topics[les.topic] || await loadTopic(les.topic);
  const byId = new Map(((data && data.sentences) || []).map(x => [x.id, x]));
  const sents = (les.sentences || []).map(x => byId.get(x)).filter(Boolean);
  const gm = les.grammar ? await grammarMeta(les.grammar) : null;
  const ls = lessonsState();
  const isDone = (ls.done || []).includes(les.id);
  main.innerHTML = `
    <div class="lesson-head">
      <div class="lmeta">${esc(les.titleEn || '')} · ${esc(les.level)} · ${les.minutes} دقايق${isDone ? ' · ✓ خلصته' : ''}</div>
      <p class="lgoal">${esc(les.goal || '')}</p>
    </div>
    <h2 class="sec">١ · الجمل (${sents.length})</h2>
    <div id="lessonSents"></div>
    <h2 class="sec">٢ · القاعدة</h2>
    <div class="rule-box">
      <b>${esc((gm && gm.titleAr) || les.grammar || '')}</b>
      <p>${esc((gm && gm.what) || '')}</p>
      ${gm ? `<a class="rule-link" href="#/grammar/${encodeURIComponent(gm.id)}">افتح درس القاعدة كامل ←</a>` : ''}
    </div>
    <h2 class="sec">٣ · موقف من الحياة</h2>
    <div class="dlg">
      <div class="dlg-title">${esc((les.dialogue && les.dialogue.title) || '')}</div>
      ${((les.dialogue && les.dialogue.lines) || []).map((ln, i) => `
        <div class="dlg-line ${ln.who === 'A' ? 'a' : 'b'}">
          <span class="dlg-who">${esc(ln.who)}</span>
          <div class="dlg-txt"><div class="en" dir="ltr">${esc(ln.en)}</div><div class="ar">${esc(ln.ar)}</div></div>
          <button class="dlg-play" data-i="${i}" aria-label="اسمع">▶</button>
        </div>`).join('')}
    </div>
    <p class="hint">${bidiText(les.tip)}</p>
    <h2 class="sec">٤ · اختبار الدرس</h2>
    <div id="lessonTest"></div>
    <h2 class="sec">٥ · انطق</h2>
    <div id="lessonPron"></div>
    <button class="btn" id="lessonFinish">${isDone ? 'خلصته قبل كده — رجّعني للمسار' : 'خلصت الدرس ✓'}</button>
    <p class="sticky-note">الجمل دي موجودة كمان في مواضيعها، فبترجع في المراجعة عادي.</p>`;
  const list = $('#lessonSents');
  if (list) renderBatched(list, sents, x => sentenceCard(x, les.topic));
  main.querySelectorAll('.dlg-play').forEach(b => {
    b.onclick = () => {
      const i = Number(b.getAttribute('data-i'));
      const ln = les.dialogue.lines[i];
      if (!ln) return;
      const v = state.settings.appVoice;
      if (v) playClip(`audio/${v}/lessons/${les.id}-${i + 1}.${state.audio.ext || 'm4a'}`, ln.en, b);
      else speak(ln.en, b);
    };
  });
  renderLessonTest(les, sents);
  const pronBox = $('#lessonPron');
  if (pronBox) {
    const picks = sents.slice(0, 3);
    pronBox.innerHTML = (SR
        ? picks.map(x => pronScoreHTML(x.en)).join('') + '<h2 class="sec">سجّل واسمع نفسك</h2>'
        : '<p class="hint">المتصفح ده مش بيدعم التعرّف على الكلام (زي سفاري على iPhone)، فالتقييم الآلي مش هيشتغل هنا. سجّل صوتك واسمع نفسك، وبعدها اسمع النطق الأصلي — ده بيشتغل على كل الأجهزة.</p>')
      + shadowHTML((picks[0] || {}).en || '');
    wirePronScore(pronBox);
    wireShadow(pronBox);
  }
  const fin = $('#lessonFinish');
  if (fin) fin.onclick = () => {
    const st = lessonsState();
    st.done = Array.from(new Set([...(st.done || []), les.id]));
    st.last = les.id;
    saveLessons();
    location.hash = '#/path';
  };
}

/* ---------- قسم القراءة ---------- */
function bidiText(t) {
  const raw = String(t || '');
  return raw.split(/(«[^»]*»)/).map(chunk => {
    if (/^«/.test(chunk)) return '<bdi>' + esc(chunk) + '</bdi>';
    return chunk.split(/([A-Za-z][A-Za-z0-9'’,.%\- ]*[A-Za-z0-9.%]?)/).map(part =>
      /^[A-Za-z]/.test(part) ? '<bdi>' + esc(part) + '</bdi>' : esc(part)
    ).join('');
  }).join('');
}


function readingState() {
  if (!state.reading.loaded) {
    try { state.reading.done = JSON.parse(localStorage.getItem(LS.reading) || '{}') || {}; } catch (e) { state.reading.done = {}; }
    state.reading.loaded = true;
  }
  return state.reading;
}
function saveReading() { localStorage.setItem(LS.reading, JSON.stringify(state.reading.done)); }
async function loadReadingIndex() {
  if (state.reading.index) return state.reading.index;
  try { state.reading.index = await (await fetch('data/reading/index.json', { cache: 'no-cache' })).json(); } catch (e) { state.reading.index = null; }
  return state.reading.index;
}
async function loadReadingText(id) {
  if (state.reading.texts[id]) return state.reading.texts[id];
  try { state.reading.texts[id] = await (await fetch('data/reading/' + encodeURIComponent(id) + '.json')).json(); } catch (e) { return null; }
  return state.reading.texts[id];
}
function readingHomeCard() {
  const st = readingState();
  const n = Object.keys(st.done || {}).length;
  return `<a class="gram-card" href="#/reading">
    <span class="gc-icon">📖</span>
    <span class="gc-body">
      <span class="gc-title">القراءة</span>
      <span class="gc-sub">نصوص قصيرة من الحياة + ترجمة كل فقرة + أسئلة فهم${n ? ' · خلصت ' + n : ''}</span>
    </span>
    <span class="gc-arrow">›</span>
  </a>`;
}
async function loadStoriesIndex() {
  if (state.reading.sindex) return state.reading.sindex;
  try { state.reading.sindex = await (await fetch('data/stories/index.json', { cache: 'no-cache' })).json(); } catch (e) { state.reading.sindex = null; }
  return state.reading.sindex;
}
async function loadStory(id) {
  if (state.reading.texts[id]) return state.reading.texts[id];
  try { state.reading.texts[id] = await (await fetch('data/stories/' + encodeURIComponent(id) + '.json')).json(); } catch (e) { return null; }
  return state.reading.texts[id];
}
function storiesHomeCard() {
  const st = readingState();
  const n = Object.keys(st.done || {}).filter(k => /^S/.test(k)).length;
  return `<a class="gram-card" href="#/stories">
    <span class="gc-icon">📚</span>
    <span class="gc-body">
      <span class="gc-title">قصص قصيرة</span>
      <span class="gc-sub">حكايات من الحياة، فقرة فقرة، بصوت وترجمة وأسئلة${n ? ' · خلصت ' + n : ''}</span>
    </span>
    <span class="gc-arrow">›</span>
  </a>`;
}
async function renderStoriesRoute(sub) {
  const id = sub && sub[0];
  if (id) return renderReadingText(decodeURIComponent(id), 'stories');
  setTab('');
  setHeader('قصص قصيرة', 'حكايات قصيرة بالصوت والترجمة وأسئلة فهم', true);
  main.innerHTML = '<div class="empty">بحمّل…</div>';
  const idx = await loadStoriesIndex();
  if (!idx || !Array.isArray(idx.stories)) {
    main.innerHTML = '<div class="empty"><span class="big">📚</span>مش قادر أحمّل القصص. اتأكد إنك على النت وافتح التطبيق تاني.</div>';
    return;
  }
  const st = readingState();
  main.innerHTML = idx.stories.map(t => {
    const sc = st.done[t.id];
    return `<a class="lesson-row${sc ? ' done' : ''}" href="#/stories/${encodeURIComponent(t.id)}">
      <span class="lstate">${sc ? Math.round((sc.correct / sc.total) * 100) + '%' : '▶'}</span>
      <span class="lbody"><b>${esc(t.title)}</b>
        <span class="lsub lrow"><span class="lt">${esc(t.titleEn)}</span><span class="lm">${t.level} · ${t.minutes} دقايق · ${t.qs} أسئلة</span></span></span>
      <span class="larrow">›</span>
    </a>`;
  }).join('') + '<p class="sticky-note">القصة أسهل من النص العادي لأنها حكاية: اقرأ الفقرة، اسمعها، وبعدين جاوب.</p>';
}
async function renderReadingRoute(sub) {
  const id = sub && sub[0];
  if (id) return renderReadingText(decodeURIComponent(id));
  setTab('');
  setHeader('القراءة', 'اقرأ نص قصير، اسمع الفقرة، وجاوب على أسئلة الفهم', true);
  main.innerHTML = '<div class="empty">بحمّل…</div>';
  const idx = await loadReadingIndex();
  if (!idx || !Array.isArray(idx.texts)) {
    main.innerHTML = '<div class="empty"><span class="big">📖</span>مش قادر أحمّل النصوص. اتأكد إنك على النت وافتح التطبيق تاني.</div>';
    return;
  }
  const st = readingState();
  main.innerHTML = idx.texts.map(t => {
    const sc = st.done[t.id];
    return `<a class="lesson-row${sc ? ' done' : ''}" href="#/reading/${encodeURIComponent(t.id)}">
      <span class="lstate">${sc ? Math.round((sc.correct / sc.total) * 100) + '%' : '▶'}</span>
      <span class="lbody"><b>${esc(t.title)}</b>
        <span class="lsub lrow"><span class="lt">${esc(t.titleEn)}</span><span class="lm">${t.level} · ${t.minutes} دقايق · ${t.qs} أسئلة</span></span></span>
      <span class="larrow">›</span>
    </a>`;
  }).join('') + '<p class="sticky-note">كل نص فيه ترجمة مصرية لكل فقرة، كلمات جديدة، وأسئلة بتصحح نفسها وتشرح ليه.</p>';
}
async function renderReadingText(id, kind) {
  kind = kind === 'stories' ? 'stories' : 'reading';
  state.reading.kind = kind;
  setTab('');
  main.innerHTML = '<div class="empty">بحمّل…</div>';
  const t = kind === 'stories' ? await loadStory(id) : await loadReadingText(id);
  if (!t) {
    setHeader(kind === 'stories' ? 'قصة' : 'قراءة', '', true);
    main.innerHTML = '<div class="empty"><span class="big">📖</span>النص مش موجود.</div>';
    return;
  }
  setHeader(t.title, `${t.level} · ${t.minutes} دقايق`, true);
  const st = readingState();
  const prev = st.done[t.id];
  main.innerHTML = `
    <div class="lesson-head">
      <div class="lmeta">${esc(t.titleEn)} · ${t.level}</div>
      <p class="lgoal">اقرأ الفقرة بالإنجليزي، بعدها دوس «الترجمة» لو احتجت، واسمعها بالصوت اللي اخترته.</p>
    </div>
    <div id="readParas">
      ${(t.paras || []).map((p, i) => `
        <div class="para">
          <div class="para-en" dir="ltr">${esc(p.en)}</div>
          <div class="para-ar" id="paraAr${i}" hidden>${esc(p.ar)}</div>
          <div class="para-acts">
            <button class="mini txt" data-play="${i}">اسمع</button>
            <button class="mini txt" data-tr="${i}">الترجمة</button>
          </div>
        </div>`).join('')}
    </div>
    <h2 class="sec">كلمات مهمة</h2>
    <div class="rule-box">
      ${(t.words || []).map(w => `<div class="word-row"><b dir="ltr">${esc(w.en)}</b><span>${esc(w.ar)}</span></div>`).join('')}
    </div>
    <h2 class="sec">أسئلة الفهم (${(t.qs || []).length})</h2>
    <div id="readQs"></div>
    ${prev ? `<p class="hint">آخر مرة: ${prev.correct} من ${prev.total} صح.</p>` : ''}
    <button class="btn full" id="readRestart">ابدأ الأسئلة من الأول</button>
    <p class="sticky-note">مش لازم تفهم كل كلمة. اقرأ الفقرة مرة بسرعة، بعدها مرة تانية وانت واقف على الكلمات اللي تحتها خط.</p>`;
  main.querySelectorAll('[data-tr]').forEach(b => {
    b.onclick = () => {
      const i = b.getAttribute('data-tr');
      const el = $('#paraAr' + i);
      if (!el) return;
      el.hidden = !el.hidden;
      b.textContent = el.hidden ? 'الترجمة' : 'إخفاء';
    };
  });
  main.querySelectorAll('[data-play]').forEach(b => {
    b.onclick = () => {
      const i = Number(b.getAttribute('data-play'));
      const v = state.settings.appVoice;
      if (v) playClip(`audio/${v}/${kind}/${t.id}-${i + 1}.${state.audio.ext || 'm4a'}`, (t.paras[i] || {}).en, b);
      else speakDevice((t.paras[i] || {}).en, b);
    };
  });
  renderReadingQuiz(t);
  const rs = $('#readRestart');
  if (rs) rs.onclick = () => { state.reading.cur = { id: t.id, i: 0, correct: 0, answered: false, pick: -1 }; renderReadingQuiz(t); };
}
function renderReadingQuiz(t) {
  const box = $('#readQs');
  if (!box) return;
  if (!state.reading.cur || state.reading.cur.id !== t.id) state.reading.cur = { id: t.id, i: 0, correct: 0, answered: false, pick: -1 };
  const cur = state.reading.cur;
  const qs = t.qs || [];
  if (cur.i >= qs.length) {
    const st = readingState();
    const prev = st.done[t.id];
    const best = prev && prev.correct >= cur.correct ? prev : { correct: cur.correct, total: qs.length };
    st.done[t.id] = best;
    saveReading();
    box.innerHTML = `<div class="rule-box"><b>خلصت النص ✓</b>
      <p>${cur.correct} من ${qs.length} صح.</p>
      <a class="rule-link" href="${state.reading.kind === 'stories' ? '#/stories' : '#/reading'}">${state.reading.kind === 'stories' ? 'ارجع لكل القصص' : 'ارجع لكل النصوص'} ←</a></div>`;
    return;
  }
  const q = qs[cur.i];
  box.innerHTML = `<div class="rule-box">
      <b dir="ltr" class="q-text">${esc(q.q)}</b>
      <div class="q-opts">${q.options.map((o, k) => {
        let cls = 'q-opt';
        if (cur.answered && k === q.a) cls += ' right';
        if (cur.answered && k === cur.pick && k !== q.a) cls += ' wrong';
        return `<button class="${cls}" data-k="${k}" dir="ltr">${esc(o)}</button>`;
      }).join('')}</div>
      ${cur.answered ? `<p class="q-why">${bidiText(q.why)}</p>
        <button class="mini txt" id="qNext">${cur.i + 1 === qs.length ? 'شوف النتيجة' : 'السؤال اللي بعده ›'}</button>` : ''}
      <p class="hint">سؤال ${cur.i + 1} من ${qs.length} · صح ${cur.correct}</p>
    </div>`;
  box.querySelectorAll('.q-opt').forEach(b => {
    b.onclick = () => {
      if (cur.answered) return;
      cur.pick = Number(b.getAttribute('data-k'));
      cur.answered = true;
      if (cur.pick === q.a) cur.correct++;
      renderReadingQuiz(t);
    };
  });
  const nx = $('#qNext');
  if (nx) nx.onclick = () => { cur.i++; cur.answered = false; cur.pick = -1; renderReadingQuiz(t); };
}

/* ---------- اختبار الدرس: فراغات وترتيب وكتابة ---------- */
function hashStr(t) { let h = 7; const s = String(t || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
function lessonTestPlan(les, sents) {
  const seed = hashStr(les.id);
  const types = ['cloze', 'order', 'type'];
  const items = [];
  sents.slice(0, 6).forEach((s, i) => {
    const type = types[(i + seed) % 3];
    const words = String(s.en).replace(/\s+/g, ' ').trim().split(' ');
    if (type === 'cloze') {
      const idx = 1 + ((seed + i * 3) % Math.max(1, words.length - 1));
      items.push({ type, s, words, idx, answer: words[idx] });
    } else if (type === 'order') {
      items.push({ type, s, words, answer: words.join(' ') });
    } else {
      items.push({ type, s, words, answer: String(s.en).trim() });
    }
  });
  return items;
}
function shuffled(arr, seed) {
  const a = arr.slice();
  let x = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) >>> 0;
    const j = x % (i + 1);
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function lessonTestState(les, sents) {
  if (!state.lessonTest || state.lessonTest.id !== les.id) {
    state.lessonTest = { id: les.id, items: lessonTestPlan(les, sents), i: 0, correct: 0, answered: false, ok: false, picked: [], typed: '' };
  }
  return state.lessonTest;
}
function renderLessonTest(les, sents) {
  const box = $('#lessonTest');
  if (!box || !sents.length) return;
  const st = lessonTestState(les, sents);
  const items = st.items;
  if (st.i >= items.length) {
    const pct = Math.round((st.correct / items.length) * 100);
    box.innerHTML = `<div class="rule-box"><b>${st.correct} من ${items.length} صح (${pct}%)</b>
      <p>${pct >= 80 ? 'تمام كده. الدرس ده قعد في دماغك.' : 'مش وحش. راجع الجمل تاني وبعدها جرّب الاختبار مرة كمان.'}</p>
      <button class="mini txt" id="ltAgain">جرّب تاني</button></div>`;
    const again = $('#ltAgain');
    if (again) again.onclick = () => { state.lessonTest = null; renderLessonTest(les, sents); };
    return;
  }
  const it = items[st.i];
  let body = '';
  if (it.type === 'cloze') {
    const shown = it.words.map((w, k) => k === it.idx ? '<b class="blank">____</b>' : esc(w)).join(' ');
    body = `<p class="lt-q" dir="ltr">${shown}</p>
      <p class="hint">اكتب الكلمة الناقصة</p>
      <input class="lt-input" id="ltInput" dir="ltr" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(st.typed)}">`;
  } else if (it.type === 'order') {
    body = `<p class="lt-q">رتّب الكلمات: <span class="lt-ar">${esc(it.s.ar)}</span></p>
      <div class="lt-built" dir="ltr">${st.picked.map((w, k) => `<button class="lt-chip" data-un="${k}">${esc(w)}</button>`).join('') || '<span class="hint">دوس الكلمات بالترتيب</span>'}</div>
      <div class="lt-pool" dir="ltr">${shuffled(it.words, hashStr(it.s.id)).map((w, k) => `<button class="lt-chip" data-add="${k}">${esc(w)}</button>`).join('')}</div>`;
  } else {
    body = `<p class="lt-q">اكتب الجملة بالإنجليزي:</p>
      <p class="lt-ar">${esc(it.s.ar)}</p>
      <input class="lt-input" id="ltInput" dir="ltr" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(st.typed)}">`;
  }
  box.innerHTML = `<div class="rule-box">
      ${body}
      ${st.answered ? `<p class="q-why">${st.ok ? mascotSVG('happy small') + ' صح' : catSVG('sad', 'small') + ' الصح: <bdi>' + esc(it.answer) + '</bdi>'}</p>
        <button class="mini txt" id="ltNext">${st.i + 1 === items.length ? 'شوف النتيجة' : 'اللي بعده ›'}</button>` : '<button class="mini txt" id="ltCheck">تحقّق</button>'}
      <p class="hint">سؤال ${st.i + 1} من ${items.length} · صح ${st.correct}</p>
    </div>`;
  const inp = $('#ltInput');
  if (inp) inp.oninput = () => { st.typed = inp.value; };
  const addChip = (w) => { st.picked.push(w); renderLessonTest(les, sents); };
  box.querySelectorAll('[data-add]').forEach(b => {
    b.onclick = () => {
      if (st.answered) return;
      const pool = shuffled(it.words, hashStr(it.s.id));
      addChip(pool[Number(b.getAttribute('data-add'))]);
    };
  });
  box.querySelectorAll('[data-un]').forEach(b => {
    b.onclick = () => {
      if (st.answered) return;
      st.picked.splice(Number(b.getAttribute('data-un')), 1);
      renderLessonTest(les, sents);
    };
  });
  const chk = $('#ltCheck');
  if (chk) chk.onclick = () => {
    let given = '';
    if (it.type === 'order') given = st.picked.join(' ');
    else given = (($('#ltInput') || {}).value || st.typed || '');
    const ok = normEn(given) === normEn(it.answer);
    st.ok = ok;
    st.answered = true;
    if (ok) st.correct++;
    else logError({ id: it.s.id, mode: it.type === 'order' ? 'order' : it.type === 'cloze' ? 'cloze' : 'write', given, correct: it.answer });
    renderLessonTest(les, sents);
  };
  const nx = $('#ltNext');
  if (nx) nx.onclick = () => { st.i++; st.answered = false; st.ok = false; st.picked = []; st.typed = ''; renderLessonTest(les, sents); };
}

function renderAppVoices() {
  const box = $('#appVoiceList');
  if (!box) return;
  const vs = state.audio.voices || [];
  if (!vs.length) {
    box.innerHTML = '<p class="hint">أصوات التطبيق لسه مش محمّلة. اتأكد إنك على النت وافتح التطبيق تاني.</p>';
    return;
  }
  const cur = state.settings.appVoice;
  box.innerHTML = vs.map(v => `
    <div class="voice-row${v.id === cur ? ' on' : ''}">
      <button class="voice-pick" data-pick="${esc(v.id)}">
        <span class="vname">${esc(v.name)}</span>
        <span class="vdesc">${esc(v.desc || '')}${v.count ? ' · ' + v.count + ' مقطع' : ''}</span>
      </button>
      <button class="voice-play" data-play="${esc(v.id)}" aria-label="اسمع ${esc(v.name)}">▶</button>
    </div>`).join('') + `
    <div class="voice-row${!cur ? ' on' : ''}">
      <button class="voice-pick" data-pick="">
        <span class="vname">صوت الجهاز</span>
        <span class="vdesc">صوت الموبايل الافتراضي — مش طبيعي زي أصوات التطبيق</span>
      </button>
    </div>`;
  box.querySelectorAll('[data-pick]').forEach(b => {
    b.onclick = () => {
      state.settings.appVoice = b.getAttribute('data-pick') || '';
      saveSettings();
      renderAppVoices();
      renderVoiceOffline();
    };
  });
  box.querySelectorAll('[data-play]').forEach(b => {
    b.onclick = () => {
      const v = b.getAttribute('data-play');
      playClip(`audio/${v}/greetings/greetings-001.${state.audio.ext || 'm4a'}`, '', b, 1);
    };
  });
  renderVoiceOffline();
}

/* ---------- settings ---------- */
/* سطر النسخة: رقم التطبيق من ?v= اللي في index.html، ورقم الكاش من الـ service worker نفسه */
function buildLineText(cache) {
  const m = (document.querySelector('link[href*="styles.css?v="]') || {}).href || '';
  const build = (m.match(/[?&]v=([\w.-]+)/) || [])[1] || '—';
  return 'نسخة التطبيق: ' + build + ' · كاش: ' + (cache || 'مش متاح');
}
function wireBuildLine() {
  const el = $('#buildLine');
  if (!el) return;
  el.textContent = buildLineText(window.__swCache);
  const sw = navigator.serviceWorker;
  if (!sw || !sw.controller) return;
  sw.addEventListener('message', (e) => {
    if (!e.data || e.data.type !== 'sw-version') return;
    window.__swCache = e.data.cache;
    const line = $('#buildLine');
    if (line) line.textContent = buildLineText(window.__swCache);
  });
  sw.controller.postMessage({ type: 'sw-version' });
}

function wireSettings() {
  $('#settingsBtn').onclick = () => {
    $('#settingsSheet').hidden = false;
    wireBuildLine();
    renderVoiceSelect();
    renderAppVoices();
    $('#rateRange').value = state.settings.rate;
    $('#newPerDay').value = state.settings.newPerDay;
    $('#reverseMode').checked = !!state.settings.reverse;
    $('#goalInput').value = state.streak.goal || 10;
    $('#levelSelect').value = state.settings.level || 'all';
    $('#rateVal').textContent = state.settings.rate.toFixed(1) + '×';
    $('#voiceHint').textContent = state.settings.appVoice
      ? 'بتسمع أصوات التطبيق الجاهزة. الجملة بتتخزن أول مرة تتشغّل وبتشتغل بعدها من غير نت؛ لو عايز كل الجمل أوفلاين نزّل الصوت من تحت. صوت الجهاز بيشتغل بديل لو الملف مش موجود.'
      : (state.englishVoice
        ? 'اخترت صوت الجهاز، فالنطق بييجي منه ومش طبيعي زي أصوات التطبيق.'
        : 'مفيش صوت إنجليزي متثبّت على الجهاز، فزرار الصوت مقفول. ' + voiceInstallSteps());
  };
  $('#closeSettings').onclick = () => { $('#settingsSheet').hidden = true; };
  $('#settingsSheet').addEventListener('click', (e) => { if (e.target.id === 'settingsSheet') $('#settingsSheet').hidden = true; });
  $('#voiceSelect').onchange = (e) => { state.settings.voiceURI = e.target.value; saveSettings(); };
  $('#levelSelect').onchange = (e) => {
    state.settings.level = e.target.value;
    saveSettings();
    state.review.queue = [];
    state.practice.item = null;
    render();
  };
  $('#goalInput').onchange = (e) => {
    const n = parseInt(e.target.value, 10);
    state.streak.goal = Number.isFinite(n) ? Math.min(100, Math.max(1, n)) : 10;
    e.target.value = state.streak.goal;
    saveStreak();
    if (location.hash === '' || location.hash === '#/') renderHomeCounts();
  };
  $('#reverseMode').onchange = (e) => {
    state.settings.reverse = e.target.checked;
    saveSettings();
    state.review.revealed = false;
  };
  $('#newPerDay').onchange = (e) => {
    const n = parseInt(e.target.value, 10);
    state.settings.newPerDay = Number.isFinite(n) ? Math.min(50, Math.max(1, n)) : 10;
    e.target.value = state.settings.newPerDay;
    saveSettings();
    state.review.queue = [];
  };
  $('#rateRange').oninput = (e) => {
    state.settings.rate = parseFloat(e.target.value);
    $('#rateVal').textContent = state.settings.rate.toFixed(1) + '×';
    saveSettings();
  };
  $('#resetProgress').onclick = () => {
    if (!confirm('هتمسح كل علامات «اتعلمتها» والمفضلة وتقدّم دروس النحو. متأكد؟')) return;
    state.learned.clear(); state.fav.clear(); state.gr.progress = {}; saveGrammar(); saveLearned(); saveFav();
    state.mine = []; saveMine(); syncMineTopic();
    state.pron.progress = {}; savePron();
    $('#settingsSheet').hidden = true;
    render();
  };
  $('#openMine').onclick = () => { $('#settingsSheet').hidden = true; location.hash = '#/mine'; };
  $('#openGrammar').onclick = () => { $('#settingsSheet').hidden = true; location.hash = '#/grammar'; };
  $('#openInstall').onclick = () => { $('#settingsSheet').hidden = true; location.hash = '#/install'; };
  $('#backBtn').onclick = () => { history.length > 1 ? history.back() : (location.hash = '#/'); };
}


/* ---------- بديل الإيموجي: أيقونات SVG مضمونة على كل جهاز ---------- */
const EMOJI_ICO = {
  '\u{1F3A4}': '<path d="M12 3.5a2.8 2.8 0 0 1 2.8 2.8v5.4a2.8 2.8 0 0 1-5.6 0V6.3A2.8 2.8 0 0 1 12 3.5z"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>',
  '\u{1F4D8}': '<path d="M5 5.6A2.6 2.6 0 0 1 7.6 3H19v14.5H7.6A2.6 2.6 0 0 0 5 20.1z"/><path d="M9 3v14.5"/>',
  '\u{1F9FE}': '<path d="M6.5 3h11v18l-2.8-1.8L12 21l-2.7-1.8L6.5 21z"/><path d="M9.5 8h5M9.5 12h5"/>',
  '\u{1F3AF}': '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="1"/>',
  '\u{1F4D6}': '<path d="M12 6.6C10 5.1 7.6 4.6 4 5.1v13c3.6-.5 6 0 8 1.5 2-1.5 4.4-2 8-1.5v-13c-3.6-.5-6 0-8 1.5z"/><path d="M12 6.6v13"/>',
  '\u{1F50E}': '<circle cx="11" cy="11" r="6.2"/><path d="M15.6 15.6 21 21"/>',
  '\u{1F4AC}': '<path d="M4 5.5h16v10.5H9.5L4 20z"/>',
  '\u{1F3C3}': '<circle cx="14.5" cy="4.6" r="1.9"/><path d="M9 21l3.2-5.6 2 1.8.9 3.8"/><path d="M6 12.4l4-3.2 3.2 3 3.3-1.1"/>',
  '\u{1F524}': '<path d="M4 7h7M4 12h9M4 17h6"/><path d="M15 6.5 19.5 12 15 17.5"/>',
  '\u{1F517}': '<path d="M9.5 14.5 14.5 9.5"/><path d="M8 12 6 14a3 3 0 0 0 4.2 4.2L12 16"/><path d="M16 12l2-2a3 3 0 0 0-4.2-4.2L12 8"/>',
  '\u{1F6AB}': '<circle cx="12" cy="12" r="8.5"/><path d="M6.2 17.8 17.8 6.2"/>',
  '\u{1F4CD}': '<path d="M12 21s6-5.4 6-10a6 6 0 1 0-12 0c0 4.6 6 10 6 10z"/><circle cx="12" cy="11" r="2.3"/>',
  '\u{1F501}': '<path d="M4 11a7 7 0 0 1 12-4.9L19 9"/><path d="M19 4.5V9h-4.5"/><path d="M20 13a7 7 0 0 1-12 4.9L5 15"/><path d="M5 19.5V15h4.5"/>',
  '\u{1F504}': '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.5h-4.5"/>',
  '\u{1F500}': '<path d="M4 7h4l8 10h4"/><path d="M4 17h4l8-10h4"/><path d="M17.5 4.5 20 7l-2.5 2.5"/><path d="M17.5 14.5 20 17l-2.5 2.5"/>',
  '\u{1F9E9}': '<path d="M10 4h4v2.5a1.5 1.5 0 0 0 3 0V4h3v4h-2.5a1.5 1.5 0 0 0 0 3H20v4h-3v-2.5a1.5 1.5 0 0 0-3 0V15h-4v-3H7.5a1.5 1.5 0 0 1 0-3H10z"/>',
  '\u{1F9F0}': '<rect x="3" y="8" width="18" height="11" rx="2"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 12.5h18"/>',
  '\u{1F9EE}': '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M8 8h8M8 12h2M12 12h2M16 12h.01M8 16h2M12 16h2M16 16h.01"/>',
  '\u{1F4C8}': '<path d="M4 18.5h16"/><path d="M4 15l5-5 4 3 7-7"/><path d="M15.5 6H20v4.5"/>',
  '\u{23ED}': '<path d="M6 6l7 6-7 6z"/><path d="M16 6v12"/>',
  '\u{23EA}': '<path d="M18 6l-7 6 7 6z"/><path d="M8 6v12"/>',
  '\u{23EE}': '<path d="M6 6l7 6-7 6z"/><path d="M18 6v12"/>',
  '\u{1FAA2}': '<path d="M8 6a4 4 0 0 1 8 0v3a4 4 0 0 1-8 0z"/><path d="M12 13v8"/><path d="M8 21h8"/>',
  '\u{1F9F7}': '<path d="M12 3.5 15 7l-3 3.5L9 7z"/><path d="M12 10.5V21"/>',
  '\u{1F7E2}': '<circle cx="12" cy="12" r="6"/>',
  '\u{1F4BC}': '<rect x="3" y="7.6" width="18" height="12" rx="2.2"/><path d="M9 7.6V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.6"/><path d="M3 12.6h18"/>',
};
const EMOJI_RE = new RegExp('[' + Object.keys(EMOJI_ICO).join('') + ']', 'u');
function icoEl(ch) {
  const span = document.createElement('span');
  span.className = 'ico';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = '<svg viewBox="0 0 24 24">' + EMOJI_ICO[ch] + '</svg>';
  return span;
}
function deEmojiTree(root) {
  if (!root) return;
  if (root.nodeType === 3) {
    const v = root.nodeValue;
    if (!v || !EMOJI_RE.test(v)) return;
    const frag = document.createDocumentFragment();
    let last = 0, m;
    const re = new RegExp(EMOJI_RE.source, 'gu');
    while ((m = re.exec(v))) {
      if (m.index > last) frag.appendChild(document.createTextNode(v.slice(last, m.index)));
      frag.appendChild(icoEl(m[0]));
      last = m.index + m[0].length;
    }
    if (last < v.length) frag.appendChild(document.createTextNode(v.slice(last)));
    if (root.parentNode) root.parentNode.replaceChild(frag, root);
    return;
  }
  if (root.nodeType !== 1) return;
  if (root.classList && (root.classList.contains('ico') || root.tagName === 'svg' || root.tagName === 'SCRIPT')) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(deEmojiTree);
}
function watchEmoji() {
  deEmojiTree(document.body);
  const ob = new MutationObserver((muts) => {
    for (const mu of muts) {
      if (mu.type === 'childList') { for (const n of mu.addedNodes) deEmojiTree(n); }
      else if (mu.type === 'characterData') deEmojiTree(mu.target);
    }
  });
  ob.observe(document.body, { childList: true, subtree: true, characterData: true });
}

/* ---------- start ---------- */
wireSettings();
wireImport();
window.addEventListener('hashchange', render);
watchEmoji();
/* ---------- نسخة جديدة: شريط تحديث من غير ما نقطع اللي بيعمله ---------- */
function wireUpdateBar() {
  const bar = $('#updateBar');
  if (!bar) return null;
  const show = () => { bar.hidden = false; document.body.classList.add('has-update'); };
  const hide = () => { bar.hidden = true; document.body.classList.remove('has-update'); };
  const go = $('#updateGo');
  const later = $('#updateLater');
  if (go) go.addEventListener('click', () => { try { location.reload(); } catch (e) {} });
  if (later) later.addEventListener('click', hide);
  return { show, hide };
}
if ('serviceWorker' in navigator) {
  const bar = wireUpdateBar();
  const hadController = !!navigator.serviceWorker.controller;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      // أول تشغيل مالوش لازمة يطلع شريط: لازم تكون فيه نسخة قديمة هي اللي شغالة
      if (bar) {
        navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) bar.show(); });
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) bar.show();
          });
        });
      }
      // رجوع المستخدم للتطبيق = فرصة نشوف لو فيه نسخة جديدة
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    }).catch(() => {});
  });
}
boot();
