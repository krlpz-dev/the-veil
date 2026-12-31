// The game as one ZIP for itch.io: node tools/itch.mjs v1.0 out.zip        its name on the first screen, and the file to write
// Everything is in it and it speaks to nobody (VEIL_APP, src/app.js). itch.io: 1000 files, 500 MB unpacked, 200 MB a file, 240 letters a path. The small pictures are put together (src/packed.js).
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const [version, out] = process.argv.slice(2); if (!version || !out) throw new Error('node tools/itch.mjs <version> <out.zip>');
const root = resolve(import.meta.dirname, '..'), dist = join(root, 'dist'), zip = resolve(out), SIZE = 1.2e6, DIRS = ['book', 'avatar', 'cards', 'large'];
execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit', env: { ...process.env, VEIL_APP: '1', VEIL_PACKED: '1', VEIL_VERSION: version } });

const all = { packs: [], at: {} };
for (const d of DIRS) {
  let parts = [], n = 0; const ends = () => { if (!n) return; const file = `assets/packs/${d}_${all.packs.length}.bin`; all.packs.push(file); writeFileSync(join(dist, file), Buffer.concat(parts)); parts = []; n = 0; };
  execFileSync('mkdir', ['-p', join(dist, 'assets/packs')]);
  for (const f of readdirSync(join(dist, 'assets/ui', d)).filter((v) => v.endsWith('.webp')).sort()) {
    const path = `assets/ui/${d}/${f}`, b = readFileSync(join(dist, path)); if (n && n + b.length > SIZE) ends();
    all.at[path] = [all.packs.length, n, b.length]; parts.push(b); n += b.length; rmSync(join(dist, path));
  }
  ends();
}
writeFileSync(join(dist, 'packs.json'), JSON.stringify(all));

rmSync(join(dist, '.DS_Store'), { force: true });
const files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)), sizes = files.map((f) => statSync(f).size), sum = sizes.reduce((a, b) => a + b, 0), long = Math.max(...files.map((f) => relative(dist, f).length));
if (files.length >= 1000 || sum > 500e6 || Math.max(...sizes) > 200e6 || long > 240) throw new Error(`too much for itch.io: ${files.length} files, ${sum} bytes, ${long} letters`);
rmSync(zip, { force: true }); execFileSync('zip', ['-q', '-X', '-9', '-D', '-r', zip, '.'], { cwd: dist });
console.log(`${files.length} files, ${(sum / 1e6).toFixed(1)} MB unpacked, ${(statSync(zip).size / 1e6).toFixed(1)} MB in the ZIP, longest path ${long}`);
