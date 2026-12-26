// What somebody has put away and never came back for: off the way, in the corners. Whoever only walks through does not see it.
//   marks.caches  [{ what, id, x, z, flip }]   what: what it is, and what can be in it (HAS, src/game/pockets.js)      id: the thing the game draws, because it will change; none when the place draws it
// It is put down last, when everything else has its place, and from its own numbers: nothing that was there before moves.
import { exact as Math } from '../core/exact.js';
import { hash, makeRng } from '../core/rng.js';
import { clamp } from '../core/mathx.js';
import { CASKET } from '../data/seldom.js';
import { FROM } from '../anim/opens.js';
import { shape } from './shapes.js';

export const CACHES = {
  bag: { id: 'bag', opens: true },
  barrel: { id: 'barrel', opens: true },
  chest: { id: 'chest', opens: true },
  cairn: { id: 'cairn' },                                                         // stones that somebody has piled up over something
  folded: { id: 'clothes_folded' },                                               // clothes, put down with care
  bones: { id: 'bones_2', still: true },                                          // somebody who got no further, and what he had in his hand
  crock: { id: 'crock' },                                                         // a pot that a plough has struck: only where a scene puts it (d.hoard)
};
const WHERE = { foret: { bag: 4, cairn: 4, bones: 3, folded: 2, chest: 1 }, village: { barrel: 3.4, bag: 2.4, bones: 2.4, chest: 1.8, cairn: 1 }, falaises: { cairn: 3.4, bones: 3, folded: 2.4, bag: 2, chest: 1.4 }, crypte: { bones: 4, folded: 2.4, bag: 2, chest: 1.6, barrel: 1 }, cavernes: { bones: 4, cairn: 2.4, bag: 2.4, folded: 2, chest: 1.4 }, greve: { barrel: 3.4, bag: 2.6, bones: 2, folded: 2.6, chest: 1.8 }, camp: { barrel: 3, bones: 3, folded: 2.6, bag: 2.4, chest: 1.6 }, domaine: { folded: 4, bag: 3, bones: 2.6, chest: 2.4 }, ville: { barrel: 3.6, bag: 3, chest: 2, bones: 1.8, folded: 1.6 }, forges: { barrel: 3, bag: 2.4, bones: 3, chest: 1.8, cairn: 1 }, abbaye: { folded: 3.4, bones: 3, bag: 2, chest: 1.8, cairn: 1.4 }, ruines: { barrel: 3, bones: 3, cairn: 2, bag: 2, folded: 1.2, chest: 1.4 }, cour: { barrel: 4, folded: 3, bones: 2, bag: 1.4, chest: 1.6 } };
const NONE = 0.28, TWO = 0.24;                                                    // how often there is nothing, and how often there are two
const TRIES = { village: 360 }, OFF = 1.9, DOOR = 7, OUT = 3.6, OTHERS = 1.9, THINGS = 2.3, SUBJECT = 3.6, APART = 6;  // how many spots are looked at (90 elsewhere: between houses there is less room beside the way); metres: from the way, from where he comes in, from the ways out, from somebody, from what else there is to find, from what the place is about, from another one
const CANDLE = 0.3, TRAIL = 0.4;                                                  // how often a flame still burns beside it, and how often whoever hid it was bleeding
const DEEP = 4;                                                                   // from which place of a life on there can be room for a casket (how often: CASKET, src/data/seldom.js). Whether there is one is for the game to say (src/game/casket.js)
const r2 = (v) => Math.round(v * 1000) / 1000;

export function caches(d) {
  const { node, marks } = d; if (node.kind === 'depart' || node.kind === 'boss') return;
  const r = makeRng(hash(node.seed, 401)), u = r.next(), out = [d.detour?.cache, d.hoard].filter(Boolean), n = out.length ? 2 - out.length : u < TWO ? 2 : node.first || u < 1 - NONE ? 1 : 0, w = { ...WHERE[node.biome] };   // the first evening there is always one: he learns that it is worth looking
  if (n) d.flood(0.42);
  for (let i = 0; i < n; i++) { const what = draw(r, w), c = hidden(d, r, what, out); if (!c) continue; delete w[what]; out.push(c); }
  if (out.length) marks.caches = out;
}
// Where a casket with a corrupted jewel would stand: as well hidden as the rest, and from its own numbers. marks.casket { x, z }. node.casket: somebody wants to see one.
export function casket(d) {
  const { node, marks } = d; if (node.kind === 'depart' || node.kind === 'boss') return; const r = makeRng(hash(node.seed, 409)); if (!node.casket && (r.next() > CASKET || !(node.place >= DEEP))) return;
  d.flood(0.42); const p = spot(d, r, 'casket', marks.caches || []); if (p) marks.casket = { x: r2(p.x), z: r2(p.z), flip: p.flip };
}
function draw(r, w) { let s = 0, q; for (const k in w) s += w[k]; q = r.next() * s; for (const k in w) if ((q -= w[k]) <= 0) return k; return Object.keys(w).pop(); }

const round = (d, x, z, m) => { for (let a = 0; a < 6.2; a += 0.52) if (d.reached(x + Math.cos(a) * m, z + Math.sin(a) * m)) return true; return false; };
const finds = (m) => [m.loot, m.page, m.fire, m.lock, m.meet, m.meet?.at, m.trader, m.trader?.cloth, m.grave].filter(Boolean);
function spot(d, r, what, had) {
  const { id, opens } = CACHES[what] || { id: 'candles' }, { b, entry, exits, spawns, marks: m } = d, S = shape(id), far = (p, x, z) => Math.hypot(p.x - x, p.z - z), things = finds(m); let best = null;
  for (let k = 0; k < (TRIES[d.node.biome] ?? 90); k++) {
    const x = r.range(b.minX + 0.6, b.maxX - 0.6), z = r.range(b.minZ + 1, b.maxZ - 1); if (!d.reached(x, z)) continue; const off = d.toLane(x, z);
    if (off < OFF || far(entry, x, z) < DOOR || exits.some((e) => far(e, x, z) < OUT) || spawns.some((s) => far(s, x, z) < OTHERS) || things.some((p) => far(p, x, z) < THINGS) || (d.landmark && far(d.landmark, x, z) < SUBJECT) || had.some((p) => far(p, x, z) < APART)) continue;
    if (d.depth(x, z) < S.solid + 0.35 || d.bumps(x, z, S.foot * 0.8, 0.7) || d.gap(x, z) < Math.max(S.solid, 0.3) + 0.08 || (S.solid && !d.clear(x, z, S.solid))) continue;
    const flip = r.chance(0.5), side = flip ? -1 : 1; if (opens && ![0.85, 1.1, 0.6].some((a) => d.reached(x + Math.sin((id === 'barrel' ? -a : a) * side) * FROM[id], z + Math.cos(a) * FROM[id]))) continue;   // he has to stand on the side from which it opens
    const hid = d.veiled(x, z, 0.5); if (hid > 0.7) continue;                     // behind a crown, yes; where nobody could ever make it out, no
    const v = Math.min(off, 5) + clamp(1.6 - d.gap(x, z), 0, 1.2) + clamp(1.8 - d.depth(x, z), 0, 1) * 0.8 + hid * 1.5 + r.next() * 0.8; if (!best || v > best.v) best = { v, x, z, flip };
  }
  return best;
}
function hidden(d, r, what, had) {
  const { id, still } = CACHES[what], { entry, exits, spawns, marks: m } = d, things = finds(m), best = spot(d, r, what, had); if (!best) return null; const { x, z, flip } = best, props = d.props.length, solids = d.solids.length;
  if (!d.set(id, x, z, { s: 1, flip, force: true, exact: true, live: !still, rot: 0 })) return null;
  if (d.solids.length > solids) {                                                 // it must not shut anybody in
    const all = [...spawns, ...exits, ...things], was = all.map((p) => round(d, p.x, p.z, 0.8)); d.flood(0.42);
    if (!round(d, x, z, 0.9) || all.some((p, i) => was[i] && !round(d, p.x, p.z, 0.8))) { d.props.length = props; d.solids.length = solids; d.flood(0.42); return null; }
  }
  signs(d, r, what, x, z); return { what, ...(!still && { id }), x: r2(x), z: r2(z), flip };
}
// What gives it away to whoever looks: a flame that nobody has put out, or drops that leave the way.
function signs(d, r, what, x, z) {
  if (what !== 'bones' && r.chance(CANDLE)) { const s = r.sign(), p = [s, -s].map((k) => ({ x: x + k * 0.62, z: z - 0.18 })).find((p) => d.depth(p.x, p.z) > 0.3 && d.gap(p.x, p.z) > 0.12); if (p) { d.set('candles', p.x, p.z, { s: 0.8, flip: s < 0, force: true, exact: true, soft: true, rot: 0 }); d.light('candles', p.x, p.z, { radius: 2.7, intensity: 0.62 }); return; } }
  if (!/bag|chest|bones/.test(what) || !r.chance(TRAIL)) return; let q = null, bd = 1e9; for (const l of d.lanes) for (const [a, b] of l) { const e = Math.hypot(a - x, b - z); if (e < bd) { bd = e; q = { x: a, z: b }; } }
  if (!q || bd > 7) return; const n = Math.max(3, Math.round(bd / 0.7)), bend = r.range(-0.5, 0.5);
  for (let i = 0; i <= n; i++) { const k = i / n, s = Math.sin(Math.PI * k) * bend, px = q.x + (x - q.x) * k * 0.88 + ((z - q.z) / bd) * s + r.range(-0.08, 0.08), pz = q.z + (z - q.z) * k * 0.88 - ((x - q.x) / bd) * s + r.range(-0.08, 0.08); if (d.depth(px, pz) > 0.2) d.bleed({ x: px, z: pz, r: r.range(0.07, 0.15) }); }
}
