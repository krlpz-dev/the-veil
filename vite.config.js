import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Two phones only play together when they have the same game. What one reads of it on the first screen is how many times it has been published: one more each time, by itself.
const git = (what, or) => { try { return execSync('git ' + what, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return or; } }, build = git('rev-parse --short HEAD', 'dev'), made = +git('log -1 --format=%ct', 0), nth = process.env.GITHUB_RUN_NUMBER;

// The stone one sees while the game comes travels inside the page: the lines that draw it and its picture (src/eye.js).
const read = (path) => readFileSync(new URL(path, import.meta.url)), eye = { name: 'eye', transformIndexHtml: (page) => page.replace('<!--eye-->', () => `<script>\n${read('./src/eye.js').toString().replace('__EYE__', `'data:image/webp;base64,${read('./public/assets/ui/eye.webp').toString('base64')}'`)}</script>`) };

// The large paintings of the desktop version (pc/tools). One whose small sheet has changed since is left aside until it is made again: the game shows the small one.
const hd = (() => { try { const kept = JSON.parse(read('./public/assets/env/hd/made.json')); return Object.keys(kept).filter((n) => { const same = createHash('sha1').update(read(`./public/assets/env/${n}.webp`)).digest('hex') === kept[n]; if (!same) console.warn(`[hd] ${n} has changed: make it again (pc/tools)`); return same; }); } catch { return []; } })();

// Relative base: the same build works at the root of a domain or in a GitHub Pages sub-folder.
export default defineConfig({
  base: './',
  plugins: [eye],
  define: { __HD__: JSON.stringify(hd), __BUILD__: JSON.stringify(build), __MADE__: JSON.stringify(made), __EARLY__: JSON.stringify(process.env.VEIL_EARLY || null), __APP__: JSON.stringify(!!process.env.VEIL_APP), __VERSION__: JSON.stringify(process.env.VEIL_VERSION || (nth ? `v0.${nth}` : `v0.${build}`)) },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { hmr: false },
});
