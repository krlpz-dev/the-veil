// A mark of everything that has to be the same for two phones to play together: how the places are drawn, what everybody does in them, what they say to each other. Two games with the same mark meet, whatever
// else has changed: the pages, the words, the sounds. On the stores the two phones do not get a new game on the same day, and most of them change nothing of that.
// When in doubt a file counts, and so does whatever a file that counts is made of. Of the texts only the shape counts (how many lines there are): chance picks among them, and it has to pick the same one everywhere.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
const ROOT = new URL('../', import.meta.url), APART = /^src\/(ui|audio)\/|^src\/(main|eye|back|app|turns)\.js$|^src\/data\/(turn|cloud)\.js$|^src\/data\/texts\.[a-z]+\.json$|\.css$/;
export const shape = (v) => (Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).map((k) => [k, shape(v[k])])) : typeof v === 'number' ? v : 0);
export const counts = (path) => !APART.test(path);
export function same(root = ROOT) {
  const h = createHash('sha256'), walk = (d) => readdirSync(new URL(d, root), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? walk(`${d}${e.name}/`) : [d + e.name])), read = (p) => readFileSync(new URL(p, root));
  const all = walk('src/'), files = new Set(all), those = new Set(all.filter(counts)); for (const p of those) if (p.endsWith('.js')) for (const [, to] of read(p).toString().matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) { const q = new URL(to, `file:///${p}`).pathname.slice(1); if (files.has(q) && !q.startsWith('src/data/')) those.add(q); }
  for (const p of [...[...those].sort(), ...walk('public/assets/chars/')]) h.update(p).update('\0').update(read(p)).update('\0');
  const { PARTY, UI, ...told } = JSON.parse(read('src/data/texts.en.json')); void PARTY; void UI; h.update(JSON.stringify(shape(told))).update(JSON.parse(read('package-lock.json')).packages['node_modules/trystero'].version); return h.digest('hex').slice(0, 10);
}
