import { defineConfig } from 'vite';

// Relative base: the same build works at the root of a domain or in a GitHub Pages sub-folder.
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { hmr: false },
});
