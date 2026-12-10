// يبني audio/index.json — قائمة الأصوات المكتملة اللي التطبيق بيعرضها في الإعدادات.
// الصوت مش بيظهر لحد ما كل مقاطعه تتولد، عشان مفيش صوت نصّه ناقص.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const work = JSON.parse(readFileSync(join(root, 'tools/audio-worklist.json'), 'utf8'));

const VOICES = [
  { id: 'sara', name: 'سارة', en: 'Sara', engine: 'kokoro', model: 'af_heart', desc: 'أنثى أمريكية، دافية وواضحة', def: true },
  { id: 'adam', name: 'آدم', en: 'Adam', engine: 'kokoro', model: 'am_michael', desc: 'ذكر أمريكي، هادي وطبيعي' },
  { id: 'layla', name: 'ليلى', en: 'Layla', engine: 'kokoro', model: 'af_bella', desc: 'أنثى، نبرة أخف' },
  { id: 'omar', name: 'عمر', en: 'Omar', engine: 'kokoro', model: 'am_fenrir', desc: 'ذكر، نبرة أعمق' },
  { id: 'karim', name: 'كريم', en: 'Karim', engine: 'piper', model: 'ryan-high', desc: 'ذكر أبطأ وأوضح، زي مدرّس' },
  { id: 'nour', name: 'نور', en: 'Nour', engine: 'piper', model: 'lessac-high', desc: 'أنثى واضحة جداً' },
];

const voices = [];
for (const v of VOICES) {
  const dir = join(root, 'audio', v.id);
  if (!existsSync(dir)) continue;
  let have = 0;
  for (const item of work) {
    if (existsSync(join(dir, item.topic, item.id + '.m4a'))) have++;
  }
  if (have < work.length) {
    console.log(`- ${v.id}: ${have}/${work.length} — لسه مش كامل، مش هيظهر`);
    continue;
  }
  let bytes = 0;
  for (const t of readdirSync(dir)) {
    const td = join(dir, t);
    if (!statSync(td).isDirectory()) continue;
    for (const f of readdirSync(td)) bytes += statSync(join(td, f)).size;
  }
  voices.push({ ...v, count: work.length, bytes });
  console.log(`✓ ${v.id}: ${work.length} مقطع · ${(bytes / 1048576).toFixed(1)} ميجا`);
}

const def = voices.find(v => v.def) || voices[0];
const out = {
  version: 1,
  ext: 'm4a',
  default: def ? def.id : null,
  voices: voices.map(({ def: _d, ...v }) => v),
};
writeFileSync(join(root, 'audio/index.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`audio/index.json: ${out.voices.length} صوت · الافتراضي ${out.default || '—'}`);
