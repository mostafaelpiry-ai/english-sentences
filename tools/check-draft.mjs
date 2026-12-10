#!/usr/bin/env node
// مصنع المحتوى — الخطوة 2: فحص مسودة قبل الدمج.
// الاستخدام: node tools/check-draft.mjs data/_drafts/travel-2026-12-10T02-00-00.json
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSentence, jaccard, norm } from './lib/checks.mjs';
import { checkQuestion, checkPhrase } from './lib/interview-checks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NEAR_DUP = 0.8;

const draftPath = process.argv[2];
if (!draftPath) {
  console.error('✗ حدد ملف المسودة: node tools/check-draft.mjs data/_drafts/travel-....json');
  process.exit(1);
}
if (!existsSync(draftPath)) {
  console.error(`✗ مفيش ملف بالمسار ده: ${draftPath}`);
  process.exit(1);
}

const draft = JSON.parse(readFileSync(draftPath, 'utf8'));

/* ---------- مسودات المقابلات ---------- */
if (draft.kind === 'interview') {
  const catId = draft.category;
  if (!catId) { console.error('✗ مسودة المقابلات مفيهاش "category".'); process.exit(1); }
  const file = join(root, 'data/interview', `${catId}.json`);
  if (!existsSync(file)) { console.error(`✗ مفيش قسم بالاسم ده: data/interview/${catId}.json`); process.exit(1); }
  const cat = JSON.parse(readFileSync(file, 'utf8'));
  const isPhrases = catId === 'phrases';
  const existing = (isPhrases ? cat.phrases : cat.questions) || [];
  const items = (isPhrases ? draft.phrases : draft.questions) || [];
  const valid = [], rejected = [], suspicious = [], seen = new Map();

  for (const it of items) {
    const res = isPhrases ? checkPhrase(it, { categoryId: catId, requireId: false }) : checkQuestion(it, { categoryId: catId, requireId: false });
    const problems = [...res.errors];
    const key = norm(it.q || it.en);
    if (key && seen.has(key)) problems.push(`مكرر جوه المسودة نفسها (زي ${seen.get(key)})`);
    if (key) seen.set(key, it.id || key);
    let worst = { score: 0, with: null };
    for (const e of [...existing, ...valid]) {
      const sc = jaccard(it.q || it.en, e.q || e.en);
      if (sc > worst.score) worst = { score: sc, with: e.q || e.en };
    }
    if (problems.length) rejected.push({ it, problems });
    else if (worst.score >= 0.8) suspicious.push({ it, score: worst.score, with: worst.with });
    else valid.push(it);
  }

  const pct = (n) => (n * 100).toFixed(0) + '%';
  console.log(`مسودة مقابلات: ${draftPath}`);
  console.log(`القسم: ${catId} · المصدر: ${draft.source || '—'} · الإجمالي: ${items.length}`);
  console.log(`سليم: ${valid.length} · مرفوض: ${rejected.length} · مشتبه في تكراره: ${suspicious.length}\n`);
  if (rejected.length) {
    console.log('✗ مرفوض:');
    for (const r of rejected) {
      console.log(`  ${r.it.id || '?'} — ${String(r.it.q || r.it.en || '').slice(0, 70)}`);
      r.problems.forEach(p => console.log(`      · ${p}`));
    }
    console.log('');
  }
  if (suspicious.length) {
    console.log('⚠ مشتبه في تكراره:');
    for (const s of suspicious) console.log(`  ${s.it.id || '?'} — ${String(s.it.q || s.it.en).slice(0, 70)} [${pct(s.score)}] زي: ${String(s.with || '').slice(0, 60)}`);
    console.log('');
  }
  if (valid.length) {
    console.log('✓ سليم:');
    valid.slice(0, 60).forEach(v => console.log(`  ${v.id || '?'} ${String(v.q || v.en || '').slice(0, 80)}`));
    console.log('');
  }
  process.exit(rejected.length ? 2 : 0);
}

const topicId = draft.topic;
const topicFile = join(root, 'data', `${topicId}.json`);
if (!existsSync(topicFile)) {
  console.error(`✗ المسودة لموضوع مش موجود: data/${topicId}.json`);
  process.exit(1);
}
const existing = (JSON.parse(readFileSync(topicFile, 'utf8')).sentences) || [];
const list = draft.sentences || [];

const valid = [];
const rejected = [];
const suspicious = [];
const seenEn = new Map();

for (const s of list) {
  const res = checkSentence(s, { topicId, requireId: false, checkIdPrefix: false });
  const problems = [...res.errors];
  const key = norm(s.en);
  if (key && seenEn.has(key)) problems.push(`مكرر جوه المسودة نفسها (زي ${seenEn.get(key)})`);
  if (key) seenEn.set(key, s.id || s.en);

  let worst = { score: 0, with: null };
  for (const e of existing) {
    const sc = jaccard(s.en, e.en);
    if (sc > worst.score) worst = { score: sc, with: e.en };
  }
  for (const v of valid) {
    const sc = jaccard(s.en, v.en);
    if (sc > worst.score) worst = { score: sc, with: v.en };
  }

  if (problems.length) rejected.push({ s, problems });
  else if (worst.score >= NEAR_DUP) suspicious.push({ s, score: worst.score, with: worst.with });
  else valid.push(s);
}

const pct = (n) => (n * 100).toFixed(0) + '%';
console.log(`مسودة: ${draftPath}`);
console.log(`الموضوع: ${topicId} · المستوى: ${draft.level || '—'} · الموديل: ${draft.model || '—'}`);
console.log(`إجمالي: ${list.length} · سليم: ${valid.length} · مرفوض: ${rejected.length} · مشتبه في تكراره: ${suspicious.length}\n`);

if (rejected.length) {
  console.log('✗ مرفوض:');
  for (const r of rejected) {
    console.log(`  ${r.s.id || '?'} — ${String(r.s.en || '').slice(0, 60)}`);
    r.problems.forEach(p => console.log(`      · ${p}`));
  }
  console.log('');
}
if (suspicious.length) {
  console.log('⚠ مشتبه في تكراره (تشابه ≥ ' + pct(NEAR_DUP) + '):');
  for (const x of suspicious) {
    console.log(`  ${x.s.id || '?'} — ${String(x.s.en || '').slice(0, 60)}  [${pct(x.score)}] زي: ${String(x.with || '').slice(0, 60)}`);
  }
  console.log('');
}
if (valid.length) {
  console.log('✓ سليم:');
  valid.slice(0, 60).forEach(v => console.log(`  ${v.id || '?'} [${v.level || '—'}] ${v.en}`));
  if (valid.length > 60) console.log(`  … و${valid.length - 60} كمان`);
  console.log('');
}
console.log(rejected.length || suspicious.length
  ? 'قبل الدمج: صلّح المرفوض، وراجع المشتبه فيه في tools/review.html.'
  : 'كله تمام. تقدر تفتحه في tools/review.html أو تدمجه على طول بـ tools/merge.mjs.');
process.exit(rejected.length ? 2 : 0);
