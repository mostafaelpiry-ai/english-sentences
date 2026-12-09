// One-off: merge pronunciation sidecars (tools/pron/<topic>.json) into the topic files.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pronDir = join(root, 'tools/pron');
let merged = 0;

for (const file of readdirSync(pronDir).filter(f => f.endsWith('.json'))) {
  const topicId = file.replace(/\.json$/, '');
  const side = JSON.parse(readFileSync(join(pronDir, file), 'utf8'));
  const path = join(root, 'data', file);
  const topic = JSON.parse(readFileSync(path, 'utf8'));
  for (const s of topic.sentences) {
    const p = side[s.id];
    if (!p || !p.ipa || !p.pron) { console.error('missing pron for', s.id); process.exit(1); }
    const out = { id: s.id, en: s.en, ar: s.ar, ipa: p.ipa, pron: p.pron, grammar: s.grammar, usage: s.usage };
    Object.keys(s).forEach(k => delete s[k]);
    Object.assign(s, out);
    merged++;
  }
  writeFileSync(path, JSON.stringify(topic, null, 2) + '\n');
  console.log('merged', file, topic.sentences.length);
}
console.log('total merged', merged);
