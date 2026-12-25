import { hash, makeRng } from '../core/rng.js';

// Those he has been and nobody has put down yet: the last three, each where he fell, and one more behind them that the Void has had the time to take.
// One of them at most is on the way in a life (src/world/plan.js). Most often the last one, but whoever leaves a body behind can come upon it much later.
//   meta.last     the last one, or null          meta.older    those before him, the nearest in time first          .n   which death it was, the only name a body has
const TURNS = 3, OFTEN = [5, 3, 2, 3];          // how many others have to die before he is one of the Abominations; how often each of them is the one who waits
export const KEPT = 3;                          // before the last one

// He is as he fell, or what the Void has made of him since. Whoever paid for his grave stays in it, and no dog stays beside the other thing.
const aged = (m, b) => { const taken = !b.buried && (m.deaths || 0) - (b.n ?? m.deaths ?? 0) >= TURNS, black = b.void || taken; return black && (taken || b.dog) ? { ...b, void: true, dog: false } : b; };
export const bodies = (m) => [m.last, ...(m.older || [])].filter(Boolean).map((b) => aged(m, b));

// The one that waits in this life, or null.
export function lies(m, seed) {
  const all = bodies(m); if (all.length < 2) return all[0] || null; const w = all.map((_, i) => OFTEN[i] ?? 1); let q = makeRng(hash(seed >>> 0, 823)).next() * w.reduce((a, b) => a + b, 0); return all.find((_, i) => (q -= w[i]) <= 0) || all[0];
}
