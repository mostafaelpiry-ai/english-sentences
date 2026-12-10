// Validator for the grammar lessons: shape, Arabic notes, IPA, quiz answers, coverage.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { LEVELS, hasArabic, norm } from './lib/checks.mjs';

// الموضوعات اللي المستخدم طلبها بالنص — لازم كلها تكون موجودة
export const REQUIRED = [
  'verb-to-be', 'present-simple', 'present-continuous', 'past-simple', 'past-continuous',
  'present-perfect', 'past-perfect', 'future-forms', 'questions', 'negatives', 'articles',
  'countable-uncountable', 'prepositions', 'comparatives-superlatives', 'modals',
  'conditionals', 'passive', 'relative-clauses', 'reported-speech', 'gerunds-infinitives',
  'phrasal-verbs', 'adverbs', 'connectors',
];

const isText = (v) => typeof v === 'string' && v.trim().length > 0;

export function runGrammarValidation(root) {
  const errors = [];
  const warnings = [];
  const lines = [];
  const dir = join(root, 'data/grammar');
  const indexPath = join(dir, 'index.json');
  if (!existsSync(indexPath)) return { errors: ['grammar: data/grammar/index.json missing — run build-index'], warnings, lines, totalLessons: 0, totalQuiz: 0 };
  const index = JSON.parse(readFileSync(indexPath, 'utf8'));
  const seenEn = new Map();
  let totalQuiz = 0;
  let totalExamples = 0;

  if (!Array.isArray(index.lessons) || !index.lessons.length) errors.push('grammar: index has no lessons');
  const ids = new Set();

  for (const entry of index.lessons || []) {
    const where = `grammar/${entry.id || '?'}`;
    if (!isText(entry.id)) { errors.push(`${where}: missing id`); continue; }
    if (ids.has(entry.id)) errors.push(`${where}: duplicate lesson id in index`);
    ids.add(entry.id);
    if (!existsSync(join(root, entry.file))) { errors.push(`${where}: file ${entry.file} missing`); continue; }
    const l = JSON.parse(readFileSync(join(root, entry.file), 'utf8'));

    if (l.id !== entry.id) errors.push(`${where}: id inside file is "${l.id}"`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(l.id)) errors.push(`${where}: id must be kebab-case`);
    if (!isText(l.title)) errors.push(`${where}: missing title`);
    for (const f of ['titleAr', 'what', 'when']) {
      if (!isText(l[f])) errors.push(`${where}: missing "${f}"`);
      else if (!hasArabic(l[f])) errors.push(`${where}: "${f}" has no Arabic`);
    }
    if (l.titleAr && l.titleAr.length > 60) warnings.push(`${where}: titleAr is long (${l.titleAr.length})`);
    if (l.what && l.what.length > 180) warnings.push(`${where}: what is long (${l.what.length})`);
    if (l.when && l.when.length > 320) warnings.push(`${where}: when is long (${l.when.length})`);
    if (!LEVELS.includes(l.level)) errors.push(`${where}: level must be one of ${LEVELS.join('|')}, got ${JSON.stringify(l.level)}`);
    if (!isText(l.icon)) warnings.push(`${where}: no icon`);

    const pat = Array.isArray(l.patterns) ? l.patterns : [];
    if (pat.length < 2) errors.push(`${where}: needs at least 2 patterns, has ${pat.length}`);
    pat.forEach((p, i) => {
      if (!isText(p.label)) errors.push(`${where}: pattern ${i + 1} label missing`);
      if (!isText(p.form) || !/[a-zA-Z]/.test(p.form)) errors.push(`${where}: pattern ${i + 1} form missing English`);
      if (!isText(p.note)) errors.push(`${where}: pattern ${i + 1} note missing`);
    });

    const ex = Array.isArray(l.examples) ? l.examples : [];
    if (ex.length < 4) errors.push(`${where}: needs at least 4 examples, has ${ex.length}`);
    if (ex.length > 7) warnings.push(`${where}: ${ex.length} examples (keep 4-6)`);
    ex.forEach((e, i) => {
      const w = `${where}: example ${i + 1}`;
      if (!isText(e.en)) { errors.push(`${w}: missing en`); return; }
      if (!/^[A-Z0-9"I]/.test(e.en)) errors.push(`${w}: en does not start with a capital: ${e.en}`);
      if (!/[.?!]$/.test(e.en.trim())) errors.push(`${w}: en has no end punctuation: ${e.en}`);
      if (e.en.length > 90) warnings.push(`${w}: long sentence (${e.en.length})`);
      if (!isText(e.ar) || !hasArabic(e.ar)) errors.push(`${w}: ar missing or not Arabic`);
      if (!isText(e.ipa) || !/^\/.+\/$/.test(e.ipa.trim())) errors.push(`${w}: ipa must sit between slashes: ${e.ipa}`);
      else {
        if (hasArabic(e.ipa)) errors.push(`${w}: ipa contains Arabic characters`);
        if (!/[ˈˌɑæʌəɜɪʊɔθðʃʒŋɹɾɚː]/.test(e.ipa)) warnings.push(`${w}: ipa has no IPA-only symbols: ${e.ipa}`);
        if (/[ɒ]/.test(e.ipa)) warnings.push(`${w}: ipa uses British /ɒ/, use /ɑ/ for General American: ${e.ipa}`);
      }
      const key = norm(e.en);
      if (seenEn.has(key)) errors.push(`${w}: duplicate example sentence (also in ${seenEn.get(key)}): ${e.en}`);
      seenEn.set(key, where);
      totalExamples++;
    });

    const mis = Array.isArray(l.mistakes) ? l.mistakes : [];
    if (mis.length < 2) errors.push(`${where}: needs at least 2 mistakes, has ${mis.length}`);
    mis.forEach((m, i) => {
      const w = `${where}: mistake ${i + 1}`;
      if (!isText(m.wrong) || !isText(m.right)) { errors.push(`${w}: wrong/right missing`); return; }
      if (m.wrong.trim() === m.right.trim()) errors.push(`${w}: wrong and right are identical`);
      if (!isText(m.why) || !hasArabic(m.why)) errors.push(`${w}: why missing or not Arabic`);
    });

    const quiz = Array.isArray(l.quiz) ? l.quiz : [];
    if (quiz.length !== 5) errors.push(`${where}: quiz must have exactly 5 questions, has ${quiz.length}`);
    quiz.forEach((q, i) => {
      const w = `${where}: quiz ${i + 1}`;
      if (!isText(q.q)) { errors.push(`${w}: missing question`); return; }
      const opts = Array.isArray(q.options) ? q.options : [];
      if (opts.length < 3 || opts.length > 4) errors.push(`${w}: needs 3-4 options, has ${opts.length}`);
      if (opts.some(o => !isText(o))) errors.push(`${w}: empty option`);
      if (new Set(opts.map(o => String(o).trim())).size !== opts.length) errors.push(`${w}: duplicate options`);
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= opts.length) errors.push(`${w}: answer index ${q.answer} out of range`);
      if (!isText(q.why) || !hasArabic(q.why)) errors.push(`${w}: why missing or not Arabic`);
      totalQuiz++;
    });

    if (!isText(l.match)) errors.push(`${where}: missing match regex`);
    else {
      try { new RegExp(l.match); } catch (e) { errors.push(`${where}: match is not a valid regex: ${e.message}`); }
    }
    if (typeof l.link !== 'boolean') warnings.push(`${where}: no "link" boolean (defaults to true)`);
    lines.push(`${String(ex.length).padStart(2)} مثال · ${String(quiz.length)} سؤال  ${l.level.padEnd(2)}  ${l.titleAr}`);
  }

  for (const id of REQUIRED) if (!ids.has(id)) errors.push(`grammar: required lesson "${id}" is missing`);

  return { errors, warnings, lines, totalLessons: ids.size, totalQuiz, totalExamples, indexTotal: index.total };
}
