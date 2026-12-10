// Validator for the minimal-pairs bank (data/pron/pairs.json).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { hasArabic } from './lib/checks.mjs';

const isText = (v) => typeof v === 'string' && v.trim().length > 0;

export function runPronValidation(root) {
  const errors = [];
  const warnings = [];
  const lines = [];
  const path = join(root, 'data/pron/pairs.json');
  if (!existsSync(path)) return { errors: ['pron: data/pron/pairs.json missing'], warnings, lines, pairs: 0, items: 0 };
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const pairs = Array.isArray(data.pairs) ? data.pairs : [];
  if (!pairs.length) errors.push('pron: no pairs');
  const ids = new Set();
  const seenWords = new Map();
  let items = 0;
  for (const p of pairs) {
    const where = `pron/${p.id || '?'}`;
    if (!isText(p.id) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id)) errors.push(`${where}: id must be kebab-case`);
    else if (ids.has(p.id)) errors.push(`${where}: duplicate pair id`);
    ids.add(p.id);
    if (!isText(p.label) || !p.label.includes('/')) errors.push(`${where}: label should show both sounds with a slash`);
    for (const f of ['ar', 'tip']) {
      if (!isText(p[f])) errors.push(`${where}: missing "${f}"`);
      else if (!hasArabic(p[f])) errors.push(`${where}: "${f}" has no Arabic`);
    }
    const words = Array.isArray(p.words) ? p.words : [];
    if (words.length < 4) errors.push(`${where}: needs at least 4 word pairs, has ${words.length}`);
    for (const w of words) {
      if (!Array.isArray(w) || w.length !== 2) { errors.push(`${where}: a word pair must be two items`); continue; }
      const [a, b] = w;
      if (!isText(a) || !isText(b)) { errors.push(`${where}: empty word in pair`); continue; }
      if (a.trim().toLowerCase() === b.trim().toLowerCase()) errors.push(`${where}: pair has the same word twice: ${a}`);
      if (!/^[a-zA-Z' -]+$/.test(a) || !/^[a-zA-Z' -]+$/.test(b)) errors.push(`${where}: words must be plain English: ${a} / ${b}`);
      const key = [a.toLowerCase(), b.toLowerCase()].sort().join('|');
      if (seenWords.has(key)) errors.push(`${where}: duplicate word pair ${a}/${b} (also in ${seenWords.get(key)})`);
      seenWords.set(key, where);
      items++;
    }
    lines.push(`${String(words.length).padStart(2)} زوج  ${p.id.padEnd(14)} ${p.label}`);
  }
  return { errors, warnings, lines, pairs: ids.size, items };
}
