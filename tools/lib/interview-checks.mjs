// قواعد التحقق المشتركة لأسئلة المقابلات
export const TRACKS = ['general', 'accounting', 'developer', 'sales', 'customer-service'];
export const LIMITS = { why: 190, ar: 200, answerBasic: 400, answerStrong: 600, answerAr: 400, mistakes: 300, usage: 200, en: 120 };
export const QUESTION_FIELDS = ['id', 'q', 'ar', 'ipa', 'why', 'answerBasic', 'answerStrong', 'answerAr', 'keyPhrases', 'mistakes', 'followUps', 'star', 'tracks'];

export const hasArabic = (s) => /[\u0600-\u06FF]/.test(String(s || ''));
export const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim();

export function checkQuestion(q, opts = {}) {
  const { categoryId = null, requireId = true } = opts;
  const errors = [];
  const warnings = [];
  const where = `${categoryId ? categoryId + '/' : ''}${q && q.id ? q.id : '?'}`;

  if (requireId) {
    if (typeof q.id !== 'string' || !q.id.trim()) errors.push(`${where}: missing field "id"`);
    else if (categoryId && !q.id.startsWith(`iv-${categoryId}-`)) errors.push(`${where}: id should start with "iv-${categoryId}-"`);
  }
  for (const f of ['q', 'ar', 'ipa', 'why', 'answerBasic', 'answerStrong', 'answerAr', 'mistakes']) {
    if (typeof q[f] !== 'string' || !q[f].trim()) errors.push(`${where}: missing field "${f}"`);
  }
  if (q.q && !/[.?!]$/.test(q.q.trim())) errors.push(`${where}: question has no end punctuation: ${q.q}`);
  if (q.ar && !hasArabic(q.ar)) errors.push(`${where}: ar is not Arabic: ${q.ar}`);
  if (q.why && !hasArabic(q.why)) errors.push(`${where}: why must be in Arabic`);
  if (q.why && q.why.length > LIMITS.why) errors.push(`${where}: why too long (${q.why.length} > ${LIMITS.why})`);
  if (q.answerAr && !hasArabic(q.answerAr)) errors.push(`${where}: answerAr must be in Arabic`);
  if (q.mistakes && !hasArabic(q.mistakes)) errors.push(`${where}: mistakes must be in Arabic`);
  if (q.answerAr && q.answerAr.length > LIMITS.answerAr) warnings.push(`${where}: answerAr is long (${q.answerAr.length})`);
  if (q.answerBasic && q.answerBasic.length > LIMITS.answerBasic) warnings.push(`${where}: answerBasic is long (${q.answerBasic.length})`);
  if (q.answerStrong && q.answerStrong.length > LIMITS.answerStrong) warnings.push(`${where}: answerStrong is long (${q.answerStrong.length})`);
  if (q.ipa && !/^\/.+\/$/.test(q.ipa.trim())) errors.push(`${where}: ipa must sit between slashes: ${q.ipa}`);
  if (q.ipa && hasArabic(q.ipa)) errors.push(`${where}: ipa contains Arabic characters`);
  if (q.ipa && /[ɒ]/.test(q.ipa)) warnings.push(`${where}: IPA is British (ɒ) — use General American (ɑ)`);
  if (q.ipa && /əʊ/.test(q.ipa)) warnings.push(`${where}: IPA is British (əʊ) — use General American (oʊ)`);
  if (!Array.isArray(q.keyPhrases) || q.keyPhrases.length < 2) errors.push(`${where}: keyPhrases needs at least 2 phrases`);
  else {
    for (const p of q.keyPhrases) {
      if (typeof p !== 'string' || !p.trim()) errors.push(`${where}: keyPhrases has an empty entry`);
    }
    if (q.keyPhrases.length > 6) warnings.push(`${where}: more than 6 key phrases`);
  }
  if (!Array.isArray(q.followUps)) errors.push(`${where}: followUps must be an array`);
  else if (q.followUps.length > 4) warnings.push(`${where}: more than 4 follow-ups`);
  if (typeof q.star !== 'boolean') errors.push(`${where}: star must be true or false`);
  if (!Array.isArray(q.tracks) || !q.tracks.length) errors.push(`${where}: tracks must be a non-empty array`);
  else {
    for (const t of q.tracks) {
      if (!TRACKS.includes(t)) errors.push(`${where}: track "${t}" is not one of ${TRACKS.join('|')}`);
    }
    if (!q.tracks.includes('general')) warnings.push(`${where}: no "general" track`);
  }
  return { errors, warnings };
}

export function checkPhrase(p, opts = {}) {
  const { categoryId = 'phrases', requireId = true } = opts;
  const errors = [];
  const warnings = [];
  const where = `${categoryId}/${p && p.id ? p.id : '?'}`;
  if (requireId) {
    if (typeof p.id !== 'string' || !p.id.trim()) errors.push(`${where}: missing field "id"`);
    else if (!p.id.startsWith(`iv-${categoryId}-`)) errors.push(`${where}: id should start with "iv-${categoryId}-"`);
  }
  for (const f of ['en', 'ar', 'ipa', 'usage']) {
    if (typeof p[f] !== 'string' || !p[f].trim()) errors.push(`${where}: missing field "${f}"`);
  }
  if (p.en && !/[.?!]$/.test(p.en.trim())) errors.push(`${where}: phrase has no end punctuation: ${p.en}`);
  if (p.ar && !hasArabic(p.ar)) errors.push(`${where}: ar is not Arabic`);
  if (p.usage && !hasArabic(p.usage)) errors.push(`${where}: usage must be in Arabic`);
  if (p.ipa && !/^\/.+\/$/.test(p.ipa.trim())) errors.push(`${where}: ipa must sit between slashes`);
  if (p.ipa && /[ɒ]/.test(p.ipa)) warnings.push(`${where}: IPA is British (ɒ) — use General American (ɑ)`);
  if (p.ipa && /əʊ/.test(p.ipa)) warnings.push(`${where}: IPA is British (əʊ) — use General American (oʊ)`);
  return { errors, warnings };
}

export function jaccard(a, b) {
  const A = new Set(norm(a).split(' ').filter(Boolean));
  const B = new Set(norm(b).split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}
