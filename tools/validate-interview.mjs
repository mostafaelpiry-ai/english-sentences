#!/usr/bin/env node
// فحص أسئلة المقابلات: كل الحقول موجودة، مفيش تكرار، التصنيفات والمسارات صح.
// بيشتغل لوحده (node tools/validate-interview.mjs) وبيتنادى كمان من validate.mjs.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkQuestion, checkPhrase, TRACKS, norm } from './lib/interview-checks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function runInterviewValidation(rootDir = root) {
  const dir = join(rootDir, 'data/interview');
  const files = readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'index.json').sort();
  const errors = [];
  const warnings = [];
  const lines = [];
  const seenIds = new Set();
  const seenText = new Map();
  const trackCounts = Object.fromEntries(TRACKS.map(t => [t, 0]));
  let totalQ = 0, totalP = 0;

  for (const file of files) {
    const data = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    const catId = data.id;
    if (`${catId}.json` !== file) errors.push(`${file}: id "${catId}" does not match the file name`);
    const isPhrases = catId === 'phrases';
    const items = (isPhrases ? data.phrases : data.questions) || [];
    if (isPhrases) totalP += items.length; else totalQ += items.length;

    for (const item of items) {
      const res = isPhrases ? checkPhrase(item, { categoryId: catId }) : checkQuestion(item, { categoryId: catId });
      res.errors.forEach(e => errors.push(e));
      res.warnings.forEach(w => warnings.push(w));
      if (item.id) {
        if (seenIds.has(item.id)) errors.push(`${item.id}: duplicate id`);
        seenIds.add(item.id);
      }
      const key = norm(item.q || item.en);
      if (key && seenText.has(key)) errors.push(`${item.id}: duplicate text (also ${seenText.get(key)})`);
      if (key) seenText.set(key, item.id);
      if (!isPhrases) for (const t of (item.tracks || [])) if (t in trackCounts) trackCounts[t]++;
    }
    lines.push(`${String(items.length).padStart(4)}  ${catId.padEnd(22)} ${data.title || ''}`);
  }

  const tracks = TRACKS.map(t => `${t}=${trackCounts[t]}`).join(' · ');
  lines.push('', `${totalQ} سؤال + ${totalP} عبارة في ${files.length} أقسام`, `المسارات: ${tracks}`);
  return { errors, warnings, lines, totalQ, totalP, trackCounts, files: files.length };
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  const { errors, warnings, lines } = runInterviewValidation();
  lines.forEach(l => console.log(l));
  if (warnings.length) {
    console.log(`\n${warnings.length} تحذيرات:`);
    warnings.slice(0, 30).forEach(w => console.log('  ⚠ ' + w));
  }
  if (errors.length) {
    console.error(`\n${errors.length} أخطاء:`);
    errors.forEach(e => console.error('  ✗ ' + e));
    process.exit(1);
  }
  console.log('\n✅ فحص المقابلات تمام');
}
