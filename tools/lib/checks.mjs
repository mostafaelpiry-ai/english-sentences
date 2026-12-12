// قواعد التحقق المشتركة بين validate.mjs و check-draft.mjs
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const FIELDS = ['id', 'en', 'ar', 'ipa', 'pron', 'grammar', 'usage'];
// حدود الطول اللي بتتكتب في برومبت التوليد كمان
export const LIMITS = { en: 120, pron: 200, grammar: 190, usage: 190 };

export const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim();
export const hasArabic = (s) => /[\u0600-\u06FF]/.test(String(s || ''));

// بيرجّع { errors, warnings } لجملة واحدة
export function checkSentence(s, opts = {}) {
  const { topicId = null, requireId = true, checkIdPrefix = true } = opts;
  const errors = [];
  const warnings = [];
  const where = `${topicId ? topicId + '/' : ''}${s && s.id ? s.id : '?'}`;

  for (const f of FIELDS) {
    if (typeof s[f] !== 'string' || !s[f].trim()) {
      if (requireId || f !== 'id') errors.push(`${where}: missing field "${f}"`);
    }
  }
  if (checkIdPrefix && requireId && s.id && topicId && !s.id.startsWith(topicId + '-')) {
    errors.push(`${where}: id should start with "${topicId}-"`);
  }
  if (s.en && !/^[A-Z0-9"I]/.test(s.en)) errors.push(`${where}: English does not start with a capital: ${s.en}`);
  if (s.en && !/[.?!]$/.test(String(s.en).trim())) errors.push(`${where}: English has no end punctuation: ${s.en}`);
  if (s.ar && !hasArabic(s.ar)) errors.push(`${where}: Arabic field has no Arabic text: ${s.ar}`);
  if (s.ar && /[a-zA-Z]{4,}/.test(s.ar)) warnings.push(`${where}: Arabic field contains Latin words: ${s.ar}`);
  if (s.ipa && !/^\/.+\/$/.test(String(s.ipa).trim())) errors.push(`${where}: ipa must sit between slashes: ${s.ipa}`);
  if (s.ipa && hasArabic(s.ipa)) errors.push(`${where}: ipa contains Arabic characters: ${s.ipa}`);
  if (s.ipa && !/[ˈˌɑɒæʌəɜɪʊɔθðʃʒŋɹɾɚː]/.test(s.ipa)) warnings.push(`${where}: ipa has no IPA-only symbols, check it is not plain spelling: ${s.ipa}`);
  if (s.pron && !hasArabic(s.pron)) errors.push(`${where}: pron note is not in Arabic`);
  if (s.pron && s.pron.length > LIMITS.pron) errors.push(`${where}: pron note too long (${s.pron.length})`);
  if (s.grammar && s.grammar.length > LIMITS.grammar) errors.push(`${where}: grammar note too long (${s.grammar.length})`);
  if (s.usage && s.usage.length > LIMITS.usage) errors.push(`${where}: usage note too long (${s.usage.length})`);
  if (s.en && s.en.length > LIMITS.en) warnings.push(`${where}: very long sentence (${s.en.length})`);
  if (s.fast !== undefined) {
    if (typeof s.fast !== 'string' || !s.fast.trim()) errors.push(`${where}: "fast" must be a non-empty string when present`);
    else if (s.en && s.fast.trim().length >= s.en.trim().length) warnings.push(`${where}: fast form is not shorter than the sentence`);
  }
  if (s.level === undefined) warnings.push(`${where}: no level (A1|A2|B1|B2|C1)`);
  else if (typeof s.level !== 'string' || !LEVELS.includes(s.level)) {
    errors.push(`${where}: level must be one of ${LEVELS.join('|')}, got ${JSON.stringify(s.level)}`);
  }
  return { errors, warnings };
}

// تشابه الكلمات (Jaccard) بين جملتين إنجليزي
export function jaccard(a, b) {
  const A = new Set(norm(a).split(' ').filter(Boolean));
  const B = new Set(norm(b).split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}
