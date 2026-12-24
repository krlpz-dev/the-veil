import { cutOf } from './wear.js';

// The rope the man at the edge ties round one's waist (src/game/stayer.js): over a shirt, over a jerkin, over a coat. What is said of each of them is what is said of the iron one wears (gear.json).
// STANDS: where it is tied, from his hips, when he only stands there
const at = (small, w) => ({ on: 'Hips', seg: 0, at: [0, 0, 0], kg: 0.3, soft: true, own: true, small, balls: [[w, 0.05, 0.03, 0.05], [-w, 0.05, 0.03, 0.05], [0, 0.05, 0.16, 0.05]] });
export const GIRDLES = { girdle_shirt: at('girdle_shirt', 0.18), girdle_jerkin: at('girdle_jerkin', 0.2), girdle_coat: at('girdle_coat', 0.22) }, TIED = Object.keys(GIRDLES), STANDS = [0.05, 0.062, 0.17];
export const tiedOn = (look) => { const top = cutOf(look?.top); return top === 'coat' ? 'girdle_coat' : top === 'jerkin' ? 'girdle_jerkin' : 'girdle_shirt'; };
