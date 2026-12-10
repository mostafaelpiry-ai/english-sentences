// Validator for the word layer: data/glossary.json (hand-written) and data/words.json (built).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { hasArabic } from './lib/checks.mjs';

const isText = (v) => typeof v === 'string' && v.trim().length > 0;
// IPA أمريكي: بين سلاشين، حروف لاتينية + علامات نطق، وممنوع الرموز البريطانية اللي بنستبدلها
const IPA_OK = /^\/[^/]+\/$/;
const BAD_IPA = [/ɒ/, /əʊ/, /ɜː/, /ɑː/, /ɔː/, /iː/, /uː/, /æɪ/];

export function runWordsValidation(root) {
  const errors = [];
  const warnings = [];
  const gPath = join(root, 'data/glossary.json');
  const wPath = join(root, 'data/words.json');
  if (!existsSync(gPath)) return { errors: ['words: data/glossary.json missing'], warnings, defined: 0, total: 0 };
  if (!existsSync(wPath)) return { errors: ['words: data/words.json missing (run tools/build-words.mjs)'], warnings, defined: 0, total: 0 };
  const g = JSON.parse(readFileSync(gPath, 'utf8')).words || {};
  const w = JSON.parse(readFileSync(wPath, 'utf8'));
  const entries = Object.entries(g);
  if (entries.length < 200) errors.push(`words: glossary needs at least 200 entries, has ${entries.length}`);
  for (const [word, v] of entries) {
    const where = `words/${word}`;
    if (!/^[a-z][a-z'’-]*$/.test(word)) errors.push(`${where}: key must be lowercase letters`);
    if (!Array.isArray(v) || v.length < 2) { errors.push(`${where}: entry must be [ipa, arabic, pos]`); continue; }
    const [ipa, ar, pos] = v;
    if (!isText(ipa) || !IPA_OK.test(ipa)) errors.push(`${where}: ipa must look like /…/`);
    else if (BAD_IPA.some(re => re.test(ipa))) errors.push(`${where}: ipa uses British symbols (${ipa})`);
    if (!isText(ar) || !hasArabic(ar)) errors.push(`${where}: arabic meaning missing`);
    if (pos && !['n', 'v', 'adj', 'adv', 'pron', 'prep', 'det', 'conj', 'aux', 'num', 'int'].includes(pos)) {
      errors.push(`${where}: unknown pos "${pos}"`);
    }
  }
  const words = w.words || {};
  const total = Object.keys(words).length;
  const defined = Object.values(words).filter(x => x && x.ar).length;
  if (!total) errors.push('words: words.json has no words');
  if (defined < 250) errors.push(`words: only ${defined} words have a meaning (need 250+)`);
  for (const [k, v] of Object.entries(words)) {
    if (!v || typeof v.n !== 'number' || v.n < 1) errors.push(`words: bad count for "${k}"`);
    if (v.ar && (!isText(v.ar) || !isText(v.ipa))) errors.push(`words: "${k}" has meaning without ipa`);
    if (v.base && !g[v.base]) warnings.push(`words: "${k}" points to base "${v.base}" not in glossary`);
  }
  return { errors, warnings, defined, total };
}
