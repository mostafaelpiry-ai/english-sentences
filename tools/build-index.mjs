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
  airport: '🛫', transport: '🚌', housing: '🏠', interview: '🗣️', email: '📧',
  social: '🎉', sports: '⚽', technology: '💻', cooking: '🍳', beauty: '💅',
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
  'airport','transport','housing','interview','email','social','sports','technology','cooking','beauty'];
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
