import { hash, makeRng } from '../core/rng.js';
import { ROAD } from './seldom.js';
import { DAILY } from './survivors.js';

// The road of the day. For one day it is the same for everybody: the places, who gets up, what is in his chest, whoever waits on the way. One goes there once, alone, with nothing from the lives before and nothing from the White Lady, and leaves nobody behind. What is kept is how far he went and how many he took with him (profile.js: days).
//   dayOf(ms)     '2026-12-25', where he is        seedOf(day)        whoOf(day)   an id of survivors.js
//   blank(meta, fresh)   the world as that road sees it: nobody has died in it, nothing has been read, and it is not the first night. fresh: a save without anything in it (meta.js)
export const DAY = /^\d{4}-\d\d-\d\d$/;
const two = (n) => String(n).padStart(2, '0');
export const dayOf = (ms = Date.now()) => { const d = new Date(ms); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
// How many minutes are left before the next one, at midnight where he is. 0: it is there.
export const left = (day, ms = Date.now()) => { const [y, m, d] = day.split('-').map(Number); return Math.max(0, Math.ceil((new Date(y, m - 1, d + 1) - ms) / 6e4)); };
export const seedOf = (day) => hash(+day.replaceAll('-', ''), 4211);
export const whoOf = (day) => makeRng(hash(seedOf(day), 83)).pick(DAILY);
// What the road is called, this one day: none comes back before all the others have been. names: as many as one likes, in the words (DAILY.names).
export const calledOn = (day, names) => { const [y, m, d] = day.split('-').map(Number); return names[(Math.floor(Date.UTC(y, m - 1, d) / 864e5) * 11) % names.length]; };
const FAR = 400;          // places walked before it, in all: enough for anything rare to be possible there
export const blank = (meta, fresh) => ({ ...fresh, runs: 5, deaths: 4, best: 9, road: { ...ROAD, n: FAR, lives: { first: 0 } }, settings: meta.settings, hints: meta.hints });
