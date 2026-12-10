// يبني data/words.json من قاموس مكتوب بإيدي (data/glossary.json) + كل الجمل
// التطبيق نفسه بيقرا words.json بس ومش بيعمل أي بناء.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'data');

export const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'if', 'so', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'from', 'by', 'as', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being', 'it', 'its', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'we', 'they', 'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his', 'our', 'their', 'do', 'does', 'did', 'not', 'no', 'yes', 'there', 'here', 'what', 'who', 'how', 'when', 'where', 'why', 'which']);

export function tokenize(en) {
  const out = [];
  const re = /[A-Za-z]+(?:['’][A-Za-z]+)?/g;
  let m;
  while ((m = re.exec(en))) out.push(m[0].toLowerCase().replace(/’/g, "'"));
  return out;
}

function loadSentences() {
  const all = [];
  for (const f of readdirSync(dataDir)) {
    if (!f.endsWith('.json')) continue;
    if (['index.json', 'search.json', 'words.json', 'glossary.json'].includes(f)) continue;
    let parsed;
    try { parsed = JSON.parse(readFileSync(join(dataDir, f), 'utf8')); } catch (e) { continue; }
    const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.sentences) ? parsed.sentences : null);
    if (!list) continue;
    for (const s of list) if (s && typeof s.en === 'string' && typeof s.id === 'string') all.push(s);
  }
  return all;
}

const sentences = loadSentences();
const freq = new Map();
const examples = new Map();
for (const s of sentences) {
  for (const w of tokenize(s.en)) {
    freq.set(w, (freq.get(w) || 0) + 1);
    const ex = examples.get(w) || [];
    if (ex.length < 3 && !ex.includes(s.id)) ex.push(s.id);
    examples.set(w, ex);
  }
}

const glossaryPath = join(dataDir, 'glossary.json');
const glossary = existsSync(glossaryPath) ? JSON.parse(readFileSync(glossaryPath, 'utf8')) : {};
const g = glossary.words || {};

// أشكال الكلمة: لو مش في القاموس، جرّب أصلها
export function lemmaCandidates(w) {
  const c = [w];
  if (w.endsWith("'s")) c.push(w.slice(0, -2));
  if (w.endsWith('ies')) c.push(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) c.push(w.slice(0, -2));
  if (w.endsWith('s')) c.push(w.slice(0, -1));
  if (w.endsWith('ing')) { c.push(w.slice(0, -3), w.slice(0, -3) + 'e'); }
  if (w.endsWith('ed')) { c.push(w.slice(0, -2), w.slice(0, -1)); }
  if (w.endsWith('er')) { c.push(w.slice(0, -2), w.slice(0, -1)); }
  if (w.endsWith('ly')) c.push(w.slice(0, -2));
  if (w.endsWith('est')) c.push(w.slice(0, -3));
  return c;
}

const words = {};
for (const [w, n] of freq) {
  const hit = lemmaCandidates(w).find(c => g[c]);
  const entry = hit ? g[hit] : null;
  words[w] = {
    n,
    ex: examples.get(w) || [],
  };
  if (entry) {
    words[w].ipa = entry[0];
    words[w].ar = entry[1];
    if (entry[2]) words[w].pos = entry[2];
    if (hit !== w) words[w].base = hit;
  }
}

const out = {
  builtAt: new Date().toISOString().slice(0, 10),
  totalWords: Object.keys(words).length,
  defined: Object.values(words).filter(w => w.ar).length,
  sentences: sentences.length,
  words,
};
writeFileSync(join(dataDir, 'words.json'), JSON.stringify(out));
console.log(`words.json: ${out.totalWords} كلمة، ${out.defined} فيهم معنى (${sentences.length} جملة)`);
const missing = Object.entries(freq).sort((a, b) => b[1] - a[1]).filter(([w]) => !words[w].ar).slice(0, 40);
if (missing.length) console.log('أكتر كلمات ناقصة:', missing.map(([w, n]) => `${w}(${n})`).join(' '));
