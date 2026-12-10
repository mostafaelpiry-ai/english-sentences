#!/usr/bin/env node
// Validator for the sentence data files: every entry has all fields, ids are unique,
// no duplicate English sentences, Arabic is actually Arabic, notes are short.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const index = JSON.parse(readFileSync(join(root, 'data/index.json'), 'utf8'));
const LEVELS = ['A1', 'A2', 'B1', 'B2'];
const errors = [];
const warnings = [];
const seenIds = new Map();
const seenEn = new Map();
let total = 0;

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim();
const hasArabic = (s) => /[\u0600-\u06FF]/.test(s);

for (const topic of index.topics) {
  const file = JSON.parse(readFileSync(join(root, topic.file), 'utf8'));
  const list = file.sentences || [];
  if (typeof topic.count !== 'number') errors.push(`${topic.id}: index entry has no numeric count`);
  if (topic.count !== list.length) errors.push(`${topic.id}: index count ${topic.count} != ${list.length} sentences`);
  for (const s of list) {
    total++;
    const where = `${topic.id}/${s.id || '?'}`;
    for (const f of ['id', 'en', 'ar', 'ipa', 'pron', 'grammar', 'usage']) {
      if (typeof s[f] !== 'string' || !s[f].trim()) errors.push(`${where}: missing field "${f}"`);
    }
    if (!s.id || !s.id.startsWith(topic.id + '-')) errors.push(`${where}: id should start with "${topic.id}-"`);
    if (seenIds.has(s.id)) errors.push(`${where}: duplicate id (also in ${seenIds.get(s.id)})`);
    seenIds.set(s.id, topic.id);
    const key = norm(s.en || '');
    if (seenEn.has(key)) errors.push(`${where}: duplicate English sentence (also in ${seenEn.get(key)}): ${s.en}`);
    seenEn.set(key, where);
    if (s.en && !/^[A-Z0-9"I]/.test(s.en)) errors.push(`${where}: English does not start with a capital: ${s.en}`);
    if (s.en && !/[.?!]$/.test(s.en.trim())) errors.push(`${where}: English has no end punctuation: ${s.en}`);
    if (s.ar && !hasArabic(s.ar)) errors.push(`${where}: Arabic field has no Arabic text: ${s.ar}`);
    if (s.ar && /[a-zA-Z]{4,}/.test(s.ar)) warnings.push(`${where}: Arabic field contains Latin words: ${s.ar}`);
    if (s.ipa && !/^\/.+\/$/.test(s.ipa.trim())) errors.push(`${where}: ipa must sit between slashes: ${s.ipa}`);
    if (s.ipa && /[\u0600-\u06FF]/.test(s.ipa)) errors.push(`${where}: ipa contains Arabic characters: ${s.ipa}`);
    if (s.ipa && !/[ˈˌɑɒæʌəɜɪʊɔθðʃʒŋɹɾɚː]/.test(s.ipa)) warnings.push(`${where}: ipa has no IPA-only symbols, check it is not plain spelling: ${s.ipa}`);
    if (s.pron && !hasArabic(s.pron)) errors.push(`${where}: pron note is not in Arabic`);
    if (s.pron && s.pron.length > 200) errors.push(`${where}: pron note too long (${s.pron.length})`);
    if (s.grammar && s.grammar.length > 190) errors.push(`${where}: grammar note too long (${s.grammar.length})`);
    if (s.usage && s.usage.length > 190) errors.push(`${where}: usage note too long (${s.usage.length})`);
    if (s.en && s.en.length > 120) warnings.push(`${where}: very long sentence (${s.en.length})`);
    if (s.level === undefined) {
      warnings.push(`${where}: no level (A1|A2|B1|B2)`);
    } else if (typeof s.level !== 'string' || !LEVELS.includes(s.level)) {
      errors.push(`${where}: level must be one of ${LEVELS.join('|')}, got ${JSON.stringify(s.level)}`);
    }
  }
  console.log(`${String(list.length).padStart(4)}  ${topic.id.padEnd(14)} ${topic.title}`);
}

const sum = index.topics.reduce((n, t) => n + t.count, 0);
if (sum !== total) errors.push(`index total ${sum} != actual ${total}`);

console.log(`\n${total} sentences in ${index.topics.length} topics, ${seenIds.size} unique ids`);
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
