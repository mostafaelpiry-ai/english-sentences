// يبني audio/manifest.json: كل مسارات المقاطع (من غير اسم الصوت) عشان التطبيق يقدر ينزّلهم كلهم
import { readdir, stat, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const AUDIO = join(ROOT, 'audio');
const BASE = join(AUDIO, 'sara'); // كل الأصوات نفس المقاطع بنفس الأسماء

async function walk(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p, out);
    else if (e.name.endsWith('.m4a')) out.push(relative(BASE, p));
  }
  return out;
}

const clips = (await walk(BASE)).sort();
const idx = JSON.parse(await import('node:fs/promises').then(m => m.readFile(join(AUDIO, 'index.json'), 'utf8')));
const per = {};
for (const v of idx.voices || []) per[v.id] = v.bytes || 0;

await writeFile(join(AUDIO, 'manifest.json'), JSON.stringify({ version: 1, ext: idx.ext || 'm4a', count: clips.length, clips, bytesPerVoice: per }) + '\n');
console.log(`audio/manifest.json: ${clips.length} مقطع`);
