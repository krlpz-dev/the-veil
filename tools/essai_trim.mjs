// The graphic trial only shows three places: leaves in dist what they ask for, and nothing else. After `npm run build`: node tools/essai_trim.mjs
// The list, tools/essai_files.txt, was read from what the page asks for while one walks through the three places, before and after, with the sound on.
import { readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url)), keep = new Set(readFileSync(new URL('./essai_files.txt', import.meta.url), 'utf8').split('\n').filter(Boolean));
for (const f of keep) statSync(dist + f);                                                              // a name that no longer exists stops here
let left = 0, gone = 0;
for (const e of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue;
  const path = `${e.parentPath}/${e.name}`.replace(/\/+/g, '/'), name = path.slice(dist.length), { size } = statSync(path);
  if (name === 'index.html' || /^assets\/[^/]+\.js$/.test(name) || keep.has(name)) left += size; else { rmSync(path); gone += size; }
}
console.log(`${(left / 1e6).toFixed(1)} MB left, ${(gone / 1e6).toFixed(1)} MB taken out`);
