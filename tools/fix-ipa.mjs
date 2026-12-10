#!/usr/bin/env node
// تحويل النطق في بيانات الجمل للنطق الأمريكي العام (General American) لأن الصوت الافتراضي en-US.
// الاستخدام: node tools/fix-ipa.mjs [--dry]
// بيشتغل على كل ملفات data/<topic>.json (مش المسودات)، وبيطبع كل تغيير.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'data');
const dry = process.argv.includes('--dry');

// الترتيب مهم: المركّبات الأول
const RULES = [
  ['ɜːr', 'ɝ'], ['ɜː', 'ɝ'],
  ['ɑːr', 'ɑr'], ['ɔːr', 'ɔr'],
  ['ɪər', 'ɪr'], ['eər', 'er'], ['ʊər', 'ʊr'],
  ['əʊ', 'oʊ'],
  ['ɒ', 'ɑ'],
  ['ɑː', 'ɑ'], ['ɔː', 'ɔ'], ['iː', 'i'], ['uː', 'u'], ['ɜ', 'ɝ'],
];

function toGenAm(ipa) {
  let out = ipa;
  for (const [from, to] of RULES) out = out.split(from).join(to);
  return out;
}

const files = readdirSync(dataDir).filter(f => f.endsWith('.json') && f !== 'index.json' && f !== 'search.json').sort();
let totalChanged = 0;
for (const file of files) {
  const path = join(dataDir, file);
  const data = JSON.parse(readFileSync(path, 'utf8'));
  let changed = 0;
  for (const s of (data.sentences || [])) {
    let touched = false;
    for (const field of ['ipa', 'pron', 'grammar', 'usage']) {
      if (typeof s[field] !== 'string') continue;
      const next = toGenAm(s[field]);
      if (next !== s[field]) {
        console.log(`${s.id}.${field}: ${s[field]} → ${next}`);
        s[field] = next;
        touched = true;
      }
    }
    if (touched) changed++;
  }
  if (changed) {
    totalChanged += changed;
    if (!dry) writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
    console.log(`— ${file}: ${changed} جملة`);
  }
}
console.log(dry ? `\n(تجربة بس) ${totalChanged} جملة محتاجة تعديل` : `\n✓ ${totalChanged} جملة اتعدل نطقها للنطق الأمريكي`);
