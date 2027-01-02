import { defineConfig } from 'vite';
// The three pages a store asks for, beside the game: what is kept of whoever plays (confidentialite), how he takes it back without the game (suppression), and what one may not do to the others (regles). They go in the folder of the site.
// And join: where a phone that has not got the game goes when it is invited (src/app.js). public/.well-known: what lets Android open the game instead of that page; it has to be at the root of theveilrpg.com.
//   npx vite build -c web/vite.config.js      -> web/dist
const here = (p) => new URL(p, import.meta.url).pathname;
export default defineConfig({ root: here('.'), base: './', publicDir: here('public'), build: { outDir: here('dist'), emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, rollupOptions: { input: [here('suppression/index.html'), here('confidentialite/index.html'), here('regles/index.html'), here('mentions/index.html'), here('join/index.html')] } }, server: { fs: { allow: [here('..')] } } });
