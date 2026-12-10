// يتحقق من مسار الدروس: كل ملف موجود، كل جملة موجودة في موضوعها، وكل قاعدة موجودة
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const j = async (p) => JSON.parse(await readFile(join(ROOT, p), 'utf8'));
const idx = await j('data/lessons/index.json');
const gidx = await j('data/grammar/index.json');
const gids = new Set((gidx.lessons || []).map(l => l.id));
const topics = {};
let bad = 0;

const ids = new Set((idx.lessons || []).map(l => l.id));
for (const st of idx.stages || []) for (const u of st.units || []) for (const id of u.lessons || [])
  if (!ids.has(id)) { console.error('✗ unit ' + u.id + ' بيشاور على درس مش موجود: ' + id); bad++; }

for (const l of idx.lessons || []) {
  const f = await j(l.file).catch(() => null);
  if (!f) { console.error('✗ ملف مش موجود: ' + l.file); bad++; continue; }
  if (!topics[l.topic]) topics[l.topic] = new Set((await j('data/' + l.topic + '.json')).sentences.map(s => s.id));
  const ts = topics[l.topic];
  const missing = (f.sentences || []).filter(s => !ts.has(s));
  if (missing.length) { console.error('✗ ' + l.id + ' جمل مش موجودة: ' + missing.join(', ')); bad++; }
  if ((f.sentences || []).length < 6) { console.error('✗ ' + l.id + ' جمل أقل من 6'); bad++; }
  if (!gids.has(f.grammar)) { console.error('✗ ' + l.id + ' قاعدة مش موجودة: ' + f.grammar); bad++; }
  for (const ln of (f.dialogue && f.dialogue.lines) || [])
    if (!ln.en || !ln.ar) { console.error('✗ ' + l.id + ' سطر حوار ناقص'); bad++; }
  if (!((f.dialogue && f.dialogue.lines) || []).length) { console.error('✗ ' + l.id + ' من غير حوار'); bad++; }
  if (!f.tip) { console.error('✗ ' + l.id + ' من غير نصيحة'); bad++; }
}
console.log(`lessons: ${(idx.lessons || []).length} درس في ${(idx.stages || []).length} مراحل · ${bad ? bad + ' مشكلة' : 'كله تمام'}`);
if (bad) process.exit(1);
