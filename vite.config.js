import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { same } from './tools/same.js';

// Two phones only play together when what they share is the same (tools/same.js). What one reads of it on the first screen is how many times it has been published: one more each time, by itself.
const git = (what, or) => { try { return execSync('git ' + what, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return or; } }, build = git('rev-parse --short HEAD', 'dev'), made = +git('log -1 --format=%ct', 0), nth = process.env.GITHUB_RUN_NUMBER;

// The stone one sees while the game comes travels inside the page: the lines that draw it and its picture (src/eye.js).
const read = (path) => readFileSync(new URL(path, import.meta.url)), eye = { name: 'eye', transformIndexHtml: (page) => page.replace('<!--eye-->', () => `<script>\n${read('./src/eye.js').toString().replace('__EYE__', `'data:image/webp;base64,${read('./public/assets/ui/eye.webp').toString('base64')}'`)}</script>`) };

// Relative base: the same build works at the root of a domain or in a GitHub Pages sub-folder.
export default defineConfig({
  base: './',
  plugins: [eye],
  define: { __JOIN__: JSON.stringify(process.env.VEIL_JOIN || null), __BUILD__: JSON.stringify(build), __SAME__: JSON.stringify(process.env.VEIL_SAME || same()), __MADE__: JSON.stringify(made), __EARLY__: JSON.stringify(process.env.VEIL_EARLY || null), __APP__: JSON.stringify(!!process.env.VEIL_APP), __STORE__: JSON.stringify(!!process.env.VEIL_STORE), __VERSION__: JSON.stringify(process.env.VEIL_VERSION || (nth ? `v0.${nth}` : `v0.${build}`)) },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { hmr: false },
});
