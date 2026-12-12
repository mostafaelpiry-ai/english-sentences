#!/usr/bin/env node
// مصنع المحتوى — الخطوة 1: توليد مسودة جمل لموضوع معيّن.
// الاستخدام: node tools/generate.mjs --topic travel --count 40 --level A2
// المفتاح من متغير البيئة ANTHROPIC_API_KEY، والموديل من MODEL. مفيش مفاتيح في الكود.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
// نفس الحدود اللي في validate.mjs
const LIMITS = { en: 120, pron: 200, grammar: 190, usage: 190 };
const FIELDS = ['en', 'ar', 'ipa', 'pron', 'grammar', 'usage', 'level'];

function die(msg) { console.error('✗ ' + msg); process.exit(1); }
function arg(name, def = null) {
  const i = process.argv.indexOf('--' + name);
  return i === -1 ? def : process.argv[i + 1];
}

const topic = arg('topic');
const count = parseInt(arg('count', '20'), 10);
const level = arg('level', 'A2');
if (!topic) die('لازم تحدد الموضوع: --topic travel');
if (!LEVELS.includes(level)) die(`--level لازم يكون واحد من ${LEVELS.join('|')}`);
if (!Number.isFinite(count) || count < 1 || count > 40) die('--count لازم يكون من 1 لـ 40 جملة في الدفعة الواحدة');

const file = join(root, 'data', `${topic}.json`);
if (!existsSync(file)) die(`مفيش ملف للموضوع ده: data/${topic}.json`);

const apiKey = process.env.ANTHROPIC_API_KEY;
const model = process.env.MODEL || 'claude-sonnet-4-5';
if (!apiKey) {
  die('مفيش ANTHROPIC_API_KEY في البيئة. حطّه كده:\n  export ANTHROPIC_API_KEY=sk-ant-...\nوبعدها شغّل نفس الأمر تاني. (المفتاح مش بيتخزن في الكود ولا في الملفات.)');
}

const topicFile = JSON.parse(readFileSync(file, 'utf8'));
const existing = topicFile.sentences || [];
const examples = existing.slice(0, 3);
const existingEn = existing.map(s => s.en);

const prompt = `اكتب ${count} جملة إنجليزي جديدة عن موضوع "${topicFile.title}" (${topicFile.titleEn || topic}) بمستوى ${level}.

شكل كل عنصر لازم يكون بالحروف دي بالظبط:
${FIELDS.map(f => `  - ${f}`).join('\n')}

القواعد:
- en: جملة إنجليزي طبيعية من الحياة الحقيقية، تبدأ بحرف كابيتال وتنتهي بـ . أو ? أو !، وأقل من ${LIMITS.en} حرف.
- ar: ترجمة بالعامية المصرية (زي ملفات المشروع بالظبط، مش فصحى).
- ipa: النطق بين سلاش بالنطق الأمريكي العام (General American) لأن الصوت الافتراضي en-US: /ɑ/ مش /ɒ/، /oʊ/ مش /əʊ/، والـ r بعد الحرف المتحرك بتتكتب (/ˈmɔrnɪŋ/)، زي /haɪ haʊ ɑr ju/ — ممنوع أي حرف عربي.
- pron: شرح بالعربي للكلمات الصعبة (حرف سايلنت، أو نطق مختلف عن الكتابة) — أقل من ${LIMITS.pron} حرف.
- grammar: القاعدة بشكل قصير وواضح بالعربي — أقل من ${LIMITS.grammar} حرف.
- usage: امتى تقولها ولمين، رسمي ولا عامي — أقل من ${LIMITS.usage} حرف.
- level: ${level} بالظبط.

أمثلة من نفس الملف (نفس الأسلوب):
${examples.map(s => JSON.stringify({ en: s.en, ar: s.ar, ipa: s.ipa, pron: s.pron, grammar: s.grammar, usage: s.usage, level: s.level || level })).join('\n')}

الجمل الموجودة بالفعل (ممنوع تكرارها أو تكرار معناها):
${existingEn.join('\n') || '(مفيش)'}

رجّع JSON بس، من غير أي كلام قبله أو بعده، بالشكل ده:
{"sentences":[{"en":"...","ar":"...","ipa":"...","pron":"...","grammar":"...","usage":"...","level":"${level}"}]}`;

function extractJson(text) {
  const cleaned = String(text).replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try { return JSON.parse(cleaned.slice(start, end + 1)); } catch (e) { return null; }
}

async function callApi(userPrompt) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 8000,
      system: 'انت كاتب محتوى تعليم إنجليزي للمصريين. بترد بـ JSON صافي بس، من غير شرح ولا ماركداون.',
      messages: [{ role: 'user', content: userPrompt }],
    }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`API ${res.status}: ${body.slice(0, 300)}`);
  const data = JSON.parse(body);
  const text = (data.content || []).filter(p => p.type === 'text').map(p => p.text).join('\n');
  return text;
}

let parsed = null;
for (let attempt = 1; attempt <= 3 && !parsed; attempt++) {
  const extra = attempt === 1 ? '' : '\n\nمهم: ردك السابق مكانش JSON سليم. رجّع JSON صافي بس، من غير أي كلام أو ماركداون.';
  try {
    const text = await callApi(prompt + extra);
    const json = extractJson(text);
    if (json && Array.isArray(json.sentences) && json.sentences.length) parsed = json;
    else console.error(`⚠ محاولة ${attempt}: الرد مش JSON سليم.`);
  } catch (err) {
    console.error(`⚠ محاولة ${attempt}: ${err.message}`);
    if (attempt === 3) die('فشل الاتصال بالـAPI 3 مرات. راجع المفتاح والموديل والشبكة.');
  }
}
if (!parsed) die('الموديل رجّع رد مش JSON سليم 3 مرات. المسودة مش اتكتبت.');

const sentences = parsed.sentences.slice(0, count).map((s, i) => ({
  id: `tmp-${i + 1}`,
  en: String(s.en || '').trim(),
  ar: String(s.ar || '').trim(),
  ipa: String(s.ipa || '').trim(),
  pron: String(s.pron || '').trim(),
  grammar: String(s.grammar || '').trim(),
  usage: String(s.usage || '').trim(),
  level: LEVELS.includes(s.level) ? s.level : level,
}));

const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const outDir = join(root, 'data', '_drafts');
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, `${topic}-${ts}.json`);
writeFileSync(outFile, JSON.stringify({
  topic,
  level,
  source: 'api',          // merge.mjs بيشيل الحقل ده وقت الدمج
  model,
  generatedAt: new Date().toISOString(),
  sentences,
}, null, 2) + '\n');

console.log(`✓ ${sentences.length} جملة اتكتبت في data/_drafts/${topic}-${ts}.json`);
console.log('الخطوة اللي بعدها: node tools/check-draft.mjs data/_drafts/' + `${topic}-${ts}.json`);
