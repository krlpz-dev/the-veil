// The mark of the game on the web that the one that is sold is made of (tools/same.js): they play together. node tools/twin.mjs [commit of main]
// The shop is in a few files that count, and none of what it does there changes what two phones share: whoever plays with others has bought it. Anything else that is not the same in the two stops here.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { counts } from './same.js';
const SHOP = new Set(['src/data/homes.js', 'src/data/survivors.js', 'src/game/cloud.js', 'src/game/hidden.js', 'src/game/kept.js', 'src/game/profile.js', 'src/game/roads.js', 'src/game/run.js', 'src/game/shop.js', 'src/data/texts.js']);
const git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 30 }), main = process.argv[2] || git('merge-base', 'HEAD', 'origin/main').toString().trim();
const other = git('diff', '--name-only', main, '--', 'src', 'public/assets/chars', 'package-lock.json').toString().split('\n').filter((p) => p && counts(p) && !SHOP.has(p));
if (other.length) { console.error(`not the same game as on the web: ${other.join(', ')}`); process.exit(1); }
const dir = mkdtempSync(join(tmpdir(), 'twin-'));
try {
  execFileSync('tar', ['-x', '-C', dir], { input: git('archive', main, 'src', 'public/assets/chars', 'package-lock.json', 'package.json', 'tools/same.js'), maxBuffer: 1 << 30 });
  const { same } = await import(pathToFileURL(join(dir, 'tools/same.js'))); console.log(same());
} finally { rmSync(dir, { recursive: true, force: true }); }
