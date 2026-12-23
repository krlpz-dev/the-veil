import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

// Two phones only play together when they have the same game.
const build = (() => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'dev'; } })();

// Relative base: the same build works at the root of a domain or in a GitHub Pages sub-folder.
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build) },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { hmr: false },
});
