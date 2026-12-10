#!/usr/bin/env node
// مصنع المحتوى — الخطوة 4: دمج مسودة (أو ملف المقبول من review.html) في ملف الموضوع.
// الاستخدام: node tools/merge.mjs data/_drafts/travel-2026-12-10T02-00-00.json
// بيدّي أرقام نهائية مكمّلة لترقيم الموضوع، وبيشغّل build-index و validate، ولو الفحص فشل بيرجّع الملف زي ما كان.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { norm } from './lib/checks.mjs';
import { QUESTION_FIELDS } from './lib/interview-checks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const draftPath = process.argv[2];
if (!draftPath) {
  console.error('✗ حدد ملف المسودة: node tools/merge.mjs data/_drafts/travel-....json');
  process.exit(1);
}

const draft = JSON.parse(readFileSync(draftPath, 'utf8'));

/* ---------- دمج مسودات المقابلات ---------- */
if (draft.kind === 'interview') {
  const catId = draft.category;
  const path = join(root, 'data/interview', `${catId}.json`);
  const before = readFileSync(path, 'utf8');
  const cat = JSON.parse(before);
  const isPhrases = catId === 'phrases';
  const list = (isPhrases ? cat.phrases : cat.questions) || [];
  const incoming = (isPhrases ? draft.phrases : draft.questions) || [];
  const maxNum = list.reduce((max, s) => {
    const m = new RegExp(`^iv-${catId}-(\\d+)$`).exec(s.id || '');
    return m ? Math.max(max, parseInt(m[1], 10)) : max;
  }, 0);
  const seen = new Set(list.map(s => norm(s.q || s.en)));
  const added = [];
  let next = maxNum + 1;
  for (const it of incoming) {
    const key = norm(it.q || it.en);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const base = { id: `iv-${catId}-${String(next).padStart(3, '0')}` };
    if (isPhrases) {
      added.push({ ...base, en: it.en, ar: it.ar, ipa: it.ipa, usage: it.usage });
    } else {
      const q = { ...base };
      for (const f of QUESTION_FIELDS.slice(1)) q[f] = it[f];
      added.push(q);
    }
    next++;
  }
  if (!added.length) { console.log('مفيش جديد يتضاف. الملف زي ما هو.'); process.exit(0); }
  cat[isPhrases ? 'phrases' : 'questions'] = [...list, ...added];
  writeFileSync(path, JSON.stringify(cat, null, 2) + '\n');
  console.log(`+ ${added.length} في ${catId} (${added[0].id} … ${added[added.length - 1].id})`);
  try {
    execFileSync(process.execPath, [join(root, 'tools/build-index.mjs')], { encoding: 'utf8' });
    const out = execFileSync(process.execPath, [join(root, 'tools/validate-interview.mjs')], { encoding: 'utf8' });
    console.log(out.split('\n').slice(-2).join('\n').trim());
    console.log(`✓ اتدمج في data/interview/${catId}.json`);
  } catch (err) {
    writeFileSync(path, before);
    const msg = (err.stdout || '') + (err.stderr || '') + (err.message || '');
    console.error('✗ الفحص فشل، والملف رجع زي ما كان.');
    console.error(msg.split('\n').filter(l => l.trim()).slice(-25).join('\n'));
    process.exit(1);
  }
  process.exit(0);
}

const topicId = draft.topic;
if (!topicId) {
  console.error('✗ المسودة مفيهاش "topic".');
  process.exit(1);
}
const topicPath = join(root, 'data', `${topicId}.json`);
const before = readFileSync(topicPath, 'utf8');
const topicFile = JSON.parse(before);
const list = topicFile.sentences || [];

const maxNum = list.reduce((max, s) => {
  const m = new RegExp(`^${topicId}-(\\d+)$`).exec(s.id || '');
  return m ? Math.max(max, parseInt(m[1], 10)) : max;
}, 0);

const seen = new Set(list.map(s => norm(s.en)));
const incoming = draft.sentences || [];
const added = [];
const skipped = [];
let next = maxNum + 1;

for (const s of incoming) {
  const key = norm(s.en);
  if (!key || seen.has(key)) { skipped.push(s.en || s.id || '?'); continue; }
  seen.add(key);
  // بنبني العنصر من الحقول المعروفة بس — أي حقل زيادة زي "source" بيتشال هنا
  added.push({
    id: `${topicId}-${String(next).padStart(3, '0')}`,
    en: String(s.en || '').trim(),
    ar: String(s.ar || '').trim(),
    ipa: String(s.ipa || '').trim(),
    pron: String(s.pron || '').trim(),
    grammar: String(s.grammar || '').trim(),
    usage: String(s.usage || '').trim(),
    ...(s.level ? { level: s.level } : {}),
  });
  next++;
}

if (!added.length) {
  console.log(`مفيش جديد يتضاف (${skipped.length} جملة موجودة بالفعل). الملف زي ما هو.`);
  process.exit(0);
}

topicFile.sentences = [...list, ...added];
writeFileSync(topicPath, JSON.stringify(topicFile, null, 2) + '\n');
console.log(`+ ${added.length} جملة (${added[0].id} … ${added[added.length - 1].id})${skipped.length ? ` · اتجاهل ${skipped.length} مكرر` : ''}`);

function run(cmd, args) {
  return execFileSync(process.execPath, [join(root, cmd), ...args], { encoding: 'utf8' });
}

try {
  console.log(run('tools/build-index.mjs', []).trim());
  const out = run('tools/validate.mjs', []);
  console.log(out.split('\n').slice(-2).join('\n').trim());
  console.log(`✓ اتدمج في data/${topicId}.json`);
} catch (err) {
  writeFileSync(topicPath, before);
  const msg = (err.stdout || '') + (err.stderr || '') + (err.message || '');
  console.error('✗ الفحص فشل، وملف الموضوع رجع زي ما كان.');
  console.error(msg.split('\n').filter(l => l.trim()).slice(-25).join('\n'));
  process.exit(1);
}
