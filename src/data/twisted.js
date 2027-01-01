// What the Void does to those who stay near it. At first hardly anybody has anything, later most of them do, and in the end a body that is still whole is what one notices (data/climb.js says how far he is).
// Which one it is depends on the place and on where he stands in it, and on nothing else: every phone sees the same one, and the dice of the place are not touched.
//   bossu   his back has grown over one shoulder      cou    his head has gone away from him      bras    one arm is too long
//   jambe   a leg that he brings along                crane  his head weighs more than he does    tiers   an arm that is not his
import { hash, makeRng } from '../core/rng.js';
import { clamp } from '../core/mathx.js';

const FIRST = 0.05, FROM = 0.16, EACH = 0.68, MOST = 0.88;                       // how many of them: before the way climbs, as soon as it does, for a climb of 1, and never more
// [what, how often, from which climb on]
const BARE = [['bossu', 3, 0], ['cou', 2, 0], ['bras', 3, 0], ['jambe', 2.4, 0.15], ['crane', 1.8, 0.3], ['tiers', 2.6, 0.4]], DRESSED = [['bossu', 3, 0], ['cou', 2, 0], ['bras', 2.4, 0], ['jambe', 2, 0.15]];
const WHO = { frais: BARE, frais_f: BARE, gueux: DRESSED };
export const TWISTS = BARE.map(([n]) => n);
export const howMany = (climb) => (climb > 0 ? clamp(FROM + EACH * climb, 0, MOST) : FIRST);

export function twisted(type, x, z, climb = 0, seed = 1) {
  const l = WHO[type]; if (!l) return null; const r = makeRng(hash(seed >>> 0, Math.round(x * 100) + 5000, Math.round(z * 100) + 5000, 1777)); if (!r.chance(howMany(climb))) return null;
  const can = l.filter(([, , from]) => climb >= from); let q = r.next() * can.reduce((n, p) => n + p[1], 0); return (can.find((p) => (q -= p[1]) <= 0) || can[0])[0];
}
// Those who stand in a place, all at once. Each shape is one more body in the memory of a phone: no more than KINDS of them together, and the next ones have what somebody else has already.
const KINDS = 3;
export function twists(spawns, climb, seed) {
  const all = new Map(); for (const s of spawns) if (!s.twist && WHO[s.type]) { let t = twisted(s.type, s.x ?? 0, s.z ?? 0, climb, seed); if (!t) continue; const k = s.type + t; if (!all.has(k)) { if (all.size < KINDS) all.set(k, [s.type, t]); else t = [...all.values()].find(([w]) => w === s.type)?.[1]; } if (t) s.twist = t; }
  return spawns;
}
