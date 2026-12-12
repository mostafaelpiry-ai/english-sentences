// Builds data/index.json from the topic files. Run after adding or growing a topic file.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'data');
const ICONS = {
  greetings: '👋', smalltalk: '☕', polite: '🙏', travel: '✈️', hotel: '🏨',
  restaurant: '🍽️', shopping: '🛍️', money: '🏦', doctor: '🩺', phone: '📞',
  work: '💼', directions: '🧭', emergency: '🚨', feelings: '💬', complaints: '😤',
  time: '🕒', family: '👨‍👩‍👧', numbers: '🔢', weather: '🌤️', study: '📚',
  airport: '🛫', transport: '🚌', housing: '🏠', email: '📧',
  social: '🎉', sports: '⚽', technology: '💻', cooking: '🍳', beauty: '💅',
  'c1-opinion': '🗣️', 'c1-work': '📊', 'c1-media': '📰',
};

const files = readdirSync(dataDir).filter(f => f.endsWith('.json') && f !== 'index.json').sort();
const topics = [];
for (const file of files) {
  const t = JSON.parse(readFileSync(join(dataDir, file), 'utf8'));
  // الموضوع الفاضي مش بيظهر في التطبيق لحد ما يبقى فيه جمل
  if (!(t.sentences || []).length) continue;
  const levels = {};
  for (const s of (t.sentences || [])) {
    if (s && typeof s.level === 'string') levels[s.level] = (levels[s.level] || 0) + 1;
  }
  topics.push({
    id: t.id,
    title: t.title,
    titleEn: t.titleEn || '',
    icon: ICONS[t.id] || '💬',
    file: `data/${file}`,
    count: (t.sentences || []).length,
    levels,
  });
}
const ORDER = ['greetings','smalltalk','polite','travel','hotel','restaurant','shopping','money','doctor','phone','work','directions','emergency','feelings','complaints','time','family','numbers','weather','study',
  'airport','transport','housing','email','social','sports','technology','cooking','beauty',
  'c1-opinion','c1-work','c1-media'];
const rank = id => { const i = ORDER.indexOf(id); return i === -1 ? 999 : i; };
topics.sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
const total = topics.reduce((n, t) => n + t.count, 0);
writeFileSync(join(dataDir, 'index.json'), JSON.stringify({ version: 1, total, topics }, null, 2) + '\n');
console.log(`index.json: ${topics.length} topics, ${total} sentences`);

// فهرس بحث جاهز: [id, topic, enN, arN] — مصفوفات مش كائنات، أصغر وأسرع
const normArNode = (s) => String(s)
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
const searchRows = [];
for (const topic of topics) {
  const t = JSON.parse(readFileSync(join(dataDir, topic.file.replace(/^data\//, '')), 'utf8'));
  for (const s of (t.sentences || [])) {
    searchRows.push([s.id, topic.id, String(s.en || '').toLowerCase(), normArNode(s.ar || '')]);
  }
}
writeFileSync(join(dataDir, 'search.json'), JSON.stringify(searchRows));
console.log(`search.json: ${searchRows.length} rows`);

// فهرس المقابلات: عدد كل قسم وعدد كل مسار
const ivDir = join(dataDir, 'interview');
const ivFiles = readdirSync(ivDir).filter(f => f.endsWith('.json') && f !== 'index.json').sort();
const TRACKS = [
  ['general', 'عام'], ['accounting', 'محاسبة'], ['developer', 'مبرمج'],
  ['sales', 'مبيعات'], ['customer-service', 'خدمة عملاء'],
];
const ivCats = [];
const trackCounts = Object.fromEntries(TRACKS.map(([id]) => [id, 0]));
for (const file of ivFiles) {
  const c = JSON.parse(readFileSync(join(ivDir, file), 'utf8'));
  const isPhrases = c.id === 'phrases';
  const items = (isPhrases ? c.phrases : c.questions) || [];
  if (!isPhrases) for (const q of items) for (const t of (q.tracks || [])) if (t in trackCounts) trackCounts[t]++;
  ivCats.push({ id: c.id, title: c.title, titleEn: c.titleEn || '', count: items.length, kind: isPhrases ? 'phrases' : 'questions', file: `data/interview/${file}` });
}
const ivTotal = ivCats.reduce((n, c) => n + c.count, 0);
writeFileSync(join(ivDir, 'index.json'), JSON.stringify({
  version: 1,
  total: ivTotal,
  tracks: TRACKS.map(([id, title]) => ({ id, title, count: trackCounts[id] })),
  categories: ivCats,
}, null, 2) + '\n');
console.log(`interview/index.json: ${ivCats.length} categories, ${ivTotal} items`);

// فهرس دروس النحو: الترتيب هو ترتيب المنهج
const GRAMMAR_ORDER = [
  'verb-to-be', 'present-simple', 'present-continuous', 'past-simple', 'past-continuous',
  'present-perfect', 'past-perfect', 'future-forms', 'questions', 'negatives', 'articles',
  'countable-uncountable', 'prepositions', 'comparatives-superlatives', 'modals',
  'conditionals', 'passive', 'relative-clauses', 'reported-speech', 'gerunds-infinitives',
  'phrasal-verbs', 'adverbs', 'connectors',
];
const gDir = join(dataDir, 'grammar');
const gFiles = readdirSync(gDir).filter(f => f.endsWith('.json') && f !== 'index.json');
const gById = new Map();
for (const file of gFiles) {
  const l = JSON.parse(readFileSync(join(gDir, file), 'utf8'));
  gById.set(l.id, l);
}
const gLessons = [];
for (const id of GRAMMAR_ORDER) {
  const l = gById.get(id);
  if (!l) continue;
  gLessons.push({
    id: l.id, title: l.title, titleAr: l.titleAr, level: l.level, icon: l.icon || '📘',
    what: l.what, file: `data/grammar/${l.id}.json`,
    examples: (l.examples || []).length, quiz: (l.quiz || []).length,
    match: l.match || '', link: l.link !== false,
  });
}
// أي درس موجود ومش في ترتيب المنهج بيتحط في الآخر بدل ما يختفي
for (const [id, l] of gById) {
  if (GRAMMAR_ORDER.includes(id)) continue;
  gLessons.push({
    id: l.id, title: l.title, titleAr: l.titleAr, level: l.level, icon: l.icon || '📘',
    what: l.what, file: `data/grammar/${l.id}.json`,
    examples: (l.examples || []).length, quiz: (l.quiz || []).length,
    match: l.match || '', link: l.link !== false,
  });
}
gLessons.forEach((l, i) => { l.order = i + 1; });
writeFileSync(join(gDir, 'index.json'), JSON.stringify({ version: 1, total: gLessons.length, lessons: gLessons }, null, 2) + '\n');
console.log(`grammar/index.json: ${gLessons.length} lessons`);
