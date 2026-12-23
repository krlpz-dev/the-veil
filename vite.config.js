import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Two phones only play together when they have the same game.
const build = (() => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'dev'; } })();

// The stone one sees while the game comes travels inside the page: the lines that draw it and its picture (src/eye.js).
const read = (path) => readFileSync(new URL(path, import.meta.url)), eye = { name: 'eye', transformIndexHtml: (page) => page.replace('<!--eye-->', () => `<script>\n${read('./src/eye.js').toString().replace('__EYE__', `'data:image/webp;base64,${read('./public/assets/ui/eye.webp').toString('base64')}'`)}</script>`) };

// Relative base: the same build works at the root of a domain or in a GitHub Pages sub-folder.
export default defineConfig({
  base: './',
  plugins: [eye],
  define: { __BUILD__: JSON.stringify(build) },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { hmr: false },
});
