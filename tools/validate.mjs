#!/usr/bin/env node
// Validator for the sentence data files: every entry has all fields, ids are unique,
// no duplicate English sentences, Arabic is actually Arabic, notes are short.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSentence, norm } from './lib/checks.mjs';
import { runInterviewValidation } from './validate-interview.mjs';
import { runGrammarValidation } from './validate-grammar.mjs';
import { runPronValidation } from './validate-pron.mjs';
import { runReductionsValidation } from './validate-reductions.mjs';
import { runWordsValidation } from './validate-words.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const index = JSON.parse(readFileSync(join(root, 'data/index.json'), 'utf8'));
const errors = [];
const warnings = [];
const seenIds = new Map();
const seenEn = new Map();
let total = 0;

for (const topic of index.topics) {
  const file = JSON.parse(readFileSync(join(root, topic.file), 'utf8'));
  const list = file.sentences || [];
  if (typeof topic.count !== 'number') errors.push(`${topic.id}: index entry has no numeric count`);
  if (topic.count !== list.length) errors.push(`${topic.id}: index count ${topic.count} != ${list.length} sentences`);
  for (const s of list) {
    total++;
    const where = `${topic.id}/${s.id || '?'}`;
    const res = checkSentence(s, { topicId: topic.id });
    res.errors.forEach(e => errors.push(e));
    res.warnings.forEach(w => warnings.push(w));
    if (seenIds.has(s.id)) errors.push(`${where}: duplicate id (also in ${seenIds.get(s.id)})`);
    seenIds.set(s.id, topic.id);
    const key = norm(s.en);
    if (seenEn.has(key)) errors.push(`${where}: duplicate English sentence (also in ${seenEn.get(key)}): ${s.en}`);
    seenEn.set(key, where);
  }
  console.log(`${String(list.length).padStart(4)}  ${topic.id.padEnd(14)} ${topic.title}`);
}

const sum = index.topics.reduce((n, t) => n + t.count, 0);
if (sum !== total) errors.push(`index total ${sum} != actual ${total}`);

// قسم المقابلات
const iv = runInterviewValidation(root);
iv.errors.forEach(e => errors.push(`interview: ${e}`));
iv.warnings.forEach(w => warnings.push(`interview: ${w}`));
iv.lines.forEach(l => console.log(l));

// دروس النحو
const gr = runGrammarValidation(root);
gr.errors.forEach(e => errors.push(e));
gr.warnings.forEach(w => warnings.push(w));
gr.lines.forEach(l => console.log(l));

// بنك أزواج النطق
const pr = runPronValidation(root);
pr.errors.forEach(e => errors.push(e));
pr.warnings.forEach(w => warnings.push(w));

// قاموس الاختصارات
const rd = runReductionsValidation(root);
rd.errors.forEach(e => errors.push(e));
rd.warnings.forEach(w => warnings.push(w));

const wv = runWordsValidation(root);
wv.errors.forEach(e => errors.push(e));
wv.warnings.forEach(w => warnings.push(w));

console.log(`\n${total} sentences in ${index.topics.length} topics, ${seenIds.size} unique ids`);
console.log(`interview: ${iv.totalQ} questions + ${iv.totalP} phrases in ${iv.files} categories`);
console.log(`grammar: ${gr.totalLessons} lessons, ${gr.totalExamples} examples, ${gr.totalQuiz} quiz questions`);
console.log(`words: ${wv.defined} كلمة بمعنى من ${wv.total} كلمة في الجمل`);
console.log(`pron: ${pr.pairs} sound pairs, ${pr.items} word pairs`);
console.log(`reductions: ${rd.items} entries`);
if (warnings.length) {
  console.log(`\n${warnings.length} warnings:`);
  warnings.slice(0, 40).forEach(w => console.log('  ⚠ ' + w));
}
if (errors.length) {
  console.error(`\n${errors.length} ERRORS:`);
  errors.forEach(e => console.error('  ✗ ' + e));
  process.exit(1);
}
console.log('\n✅ all checks passed');
