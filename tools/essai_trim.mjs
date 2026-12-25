// The graphic trial only shows three places: leaves in dist what they ask for, and nothing else. After `npm run build`: node tools/essai_trim.mjs
// The list, tools/essai_files.txt, was read from what the page asks for while one walks through the three places, before and after, with the sound on.
import { readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url)), keep = new Set(readFileSync(new URL('./essai_files.txt', import.meta.url), 'utf8').split('\n').filter(Boolean));
for (const f of keep) statSync(dist + f);                                                              // a name that no longer exists stops here
// Bodies and movements travel as text: src/essai/plain.js says why and reads them back.
const plain = (path) => { const text = JSON.stringify({ base64: readFileSync(path).toString('base64') }); writeFileSync(`${path}.json`, text); rmSync(path); return text.length; };
let left = 0, gone = 0;
for (const e of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue;
  const path = `${e.parentPath}/${e.name}`.replace(/\/+/g, '/'), name = path.slice(dist.length), { size } = statSync(path);
  if (name === 'index.html' || /^assets\/[^/]+\.js$/.test(name) || keep.has(name)) left += /\.(glb|bin)$/.test(name) ? plain(path) : size; else { rmSync(path); gone += size; }
}
console.log(`${(left / 1e6).toFixed(1)} MB left, ${(gone / 1e6).toFixed(1)} MB taken out`);
