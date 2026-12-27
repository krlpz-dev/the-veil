import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Two phones only play together when they have the same game. What one reads of it on the first screen is how many times it has been published: one more each time, by itself.
const git = (what, or) => { try { return execSync('git ' + what, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return or; } }, build = git('rev-parse --short HEAD', 'dev'), made = +git('log -1 --format=%ct', 0), nth = process.env.GITHUB_RUN_NUMBER;

// The stone one sees while the game comes travels inside the page: the lines that draw it and its picture (src/eye.js).
const read = (path) => readFileSync(new URL(path, import.meta.url)), eye = { name: 'eye', transformIndexHtml: (page) => page.replace('<!--eye-->', () => `<script>\n${read('./src/eye.js').toString().replace('__EYE__', `'data:image/webp;base64,${read('./public/assets/ui/eye.webp').toString('base64')}'`)}</script>`) };

// A trial, published beside the game: it keeps everything under other names, and nobody can sign in there (src/apart.js).
const apart = process.env.VEIL_APART && { name: 'apart', transformIndexHtml: { order: 'pre', handler: (page) => page.replace('<head>', () => `<head>\n<script>\n${read('./src/apart.js')}</script>`) }, load: (id) => (/\/src\/data\/cloud\.js$/.test(id) ? 'export const CLOUD = null;' : null) };

// What is in each file that the game fetches by itself (src/game/larder.js): a phone that has it already does not ask for it again. The pictures of the pages come through <img>, and are not of them.
const at = new URL('./public/assets/', import.meta.url), files = Object.fromEntries(readdirSync(at, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.(webp|glb|bin|json|mp3)$/.test(f) && !/^ui\/.*\.webp$/.test(f)).sort().map((f) => [f, createHash('sha256').update(readFileSync(new URL(f, at))).digest('hex').slice(0, 16)]));

// Relative base: the same build works at the root of a domain or in a GitHub Pages sub-folder.
export default defineConfig({
  base: './',
  plugins: [apart, eye],
  define: { __FILES__: JSON.stringify(files), __BUILD__: JSON.stringify(build), __MADE__: JSON.stringify(made), __VERSION__: JSON.stringify(nth ? `v0.${nth}` : `v0.${build}`) },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { hmr: false },
});
