import { defineConfig } from 'vite';
// The three pages a store asks for, beside the game: what is kept of whoever plays (confidentialite), how he takes it back without the game (suppression), and what one may not do to the others (regles). They go in the folder of the site.
//   npx vite build -c web/vite.config.js      -> web/dist
const here = (p) => new URL(p, import.meta.url).pathname;
export default defineConfig({ root: here('.'), base: '../', publicDir: false, build: { outDir: here('dist'), emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, rollupOptions: { input: [here('suppression/index.html'), here('confidentialite/index.html'), here('regles/index.html'), here('mentions/index.html')] } }, server: { fs: { allow: [here('..')] } } });
