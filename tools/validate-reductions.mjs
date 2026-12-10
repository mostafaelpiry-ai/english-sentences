// Validator for the reductions glossary (data/reductions.json).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { hasArabic } from './lib/checks.mjs';

const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

export function runReductionsValidation(root) {
  const errors = [];
  const warnings = [];
  const path = join(root, 'data/reductions.json');
  if (!existsSync(path)) return { errors: ['reductions: data/reductions.json missing'], warnings, items: 0 };
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const items = Array.isArray(data.items) ? data.items : [];
  if (items.length < 8) errors.push(`reductions: needs at least 8 items, has ${items.length}`);
  const ids = new Set();
  for (const it of items) {
    const where = `reductions/${it.id || '?'}`;
    if (!isText(it.id) || !/^[a-z0-9'-]+$/.test(it.id)) errors.push(`${where}: id must be lowercase`);
    else if (ids.has(it.id)) errors.push(`${where}: duplicate id`);
    ids.add(it.id);
    for (const f of ['fast', 'slow', 'means', 'slowSentence', 'fastSentence', 'ar', 'note']) {
      if (!isText(it[f])) errors.push(`${where}: missing "${f}"`);
    }
    if (isText(it.means) && !hasArabic(it.means)) errors.push(`${where}: means is not Arabic`);
    if (isText(it.ar) && !hasArabic(it.ar)) errors.push(`${where}: ar is not Arabic`);
    if (isText(it.note) && !hasArabic(it.note)) errors.push(`${where}: note is not Arabic`);
    for (const f of ['slowSentence', 'fastSentence']) {
      if (isText(it[f]) && !/[.?!]$/.test(it[f].trim())) errors.push(`${where}: ${f} has no end punctuation`);
    }
    if (isText(it.fastSentence) && isText(it.slowSentence) && words(it.fastSentence) > words(it.slowSentence)) {
      errors.push(`${where}: fast sentence is longer than the slow one`);
    }
    if (isText(it.fast) && isText(it.fastSentence) && !it.fastSentence.toLowerCase().includes(it.fast.toLowerCase())) {
      warnings.push(`${where}: fast form "${it.fast}" does not appear in the fast sentence`);
    }
  }
  return { errors, warnings, items: items.length };
}
