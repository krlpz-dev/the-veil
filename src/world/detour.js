// A way beside the way. Some places are wider than the others (node.wide, src/world/plan.js): a path leaves the road, goes round something and stops. Whoever has the time to follow it always finds something at its end:
// the way down to what is under the ground (donjon.js), or a chest, and somebody who had got there before him.
//   d.detour  { x, z, k, cache }   its end; k: on which side of the way (-1, 1); cache: what lies there, as in marks.caches; way: the path itself, which leads nowhere: whoever walks through the place (build.lanes) does not know it
import { exact as Math } from '../core/exact.js';
import { hash, makeRng } from '../core/rng.js';
import { WIDE } from '../data/dungeons.js';

const LEAVES = [0.2, 0.8], LONG = 5.6, ROOM = 3.3, OWN = 4.6;                       // on which part of the way it begins; metres: how far from the way it ends at least, what it keeps from the edge of the place, and from any other way
export const wider = (node) => (node.wide ? WIDE.more : 0);
export function detour(d, C) {
  const { node, W, entry, exits, b } = d; if (!node.wide) return; const r = makeRng(hash(node.seed >>> 0, 557)), far = (p, x, z) => Math.hypot(p.x - x, p.z - z), H = C.house; let best = null;
  const crosses = (q, x, z) => { if (H) for (let u = 0; u <= 1; u += 0.05) { const px = q.x + (x - q.x) * u, pz = q.z + (z - q.z) * u; if (px > H.x0 - 1.8 && px < H.x1 + 1.8 && pz > H.z0 - 1.8 && pz < H.z1 + 1.8) return true; } return false; };      // not through a house
  for (let n = 0; n < 90; n++) {
    const l = r.pick(d.lanes), q = d.at(r.range(...LEAVES), l), k = r.sign(), x = k * (W / 2 - ROOM - r.range(0, 1.2)), z = q.z + r.range(-5, 5), long = Math.hypot(x - q.x, z - q.z); if (long < LONG || long > 14 || k * (x - q.x) < 4 || far(entry, x, z) < 7 || far(entry, q.x, q.z) < 3 || z > b.maxZ - 5.5 || z < b.minZ + 5 || exits.some((e) => far(e, x, z) < 5.5 || far(e, q.x, q.z) < 4) || far(C, x, z) < C.r + 2.6 || d.exact(x, z) < OWN || crosses(q, x, z)) continue;
    const v = Math.min(long, 10) - (Math.hypot(q.x - C.x, q.z - C.z) < C.r + 0.5 ? 2 : 0) + r.next() * 3; if (!best || v > best.v) best = { v, x, z, q, k };
  }
  if (!best) return; const { x, z, q, k } = best, m = r.sign() * r.range(0.5, 1.3), at = (u, o = 0) => [q.x + (x - q.x) * u, q.z + (z - q.z) * u + o], s = 1 - 1.5 / Math.hypot(x - q.x, z - q.z);
  d.lane([[q.x, q.z, 1.6], [...at(0.3, m), 1.6], [...at(0.62, m * 0.4), 1.75], [...at(s), 2.9]]); d.detour = { x, z, k, way: d.lanes.at(-1) }; d.limit += 14;
}
// What is at the end of it when there is nothing under the ground.
export function ends(d) {
  const D = d.detour; if (!D || d.marks.below || d.node.rare) return; const r = makeRng(hash(d.node.seed >>> 0, 563)), what = r.pick(['chest', 'chest', 'bag']), flip = D.k > 0;
  for (const [a, c] of [[0, -0.4], [-0.5, -0.6], [0.4, 0], [-0.8, -1], [0, 0.6], [-1, 1.2], [-1, -1.6]]) { const p = d.set(what, D.x + D.k * a, D.z + c, { s: 1, flip, gap: 0.2, hide: 30, exact: true, live: true, rot: 0 }); if (!p) continue; D.cache = { what, id: what, x: p.x, z: p.z, flip }; break; }
  if (!D.cache) for (const c of [0, -0.7, 0.7]) { if (d.exact(D.x, D.z + c) < 1.35 || d.props.some((p) => Math.hypot(p.x - D.x, p.z - D.z - c) < 0.8)) continue; const p = d.set(what, D.x, D.z + c, { s: 1, flip, force: true, exact: true, live: true, rot: 0 }); D.cache = { what, id: what, x: p.x, z: p.z, flip }; break; }
  if (!D.cache) return; const { x, z } = D.cache; d.reserve(x - D.k * 0.9, z + 0.4, 0.7); const c = r.chance(0.7) && d.set('candles', x + D.k * 0.8, z - 0.25, { s: 0.85, gap: 0.05, hide: 60, exact: true, soft: true, over: true }); if (c) d.light('candles', c.x, c.z + 0.1, { radius: 3.2, intensity: 0.75 });
}
// Somebody is there already, and does not belong to the others.
export function keeps(G) {
  const { d } = G, D = d.detour; if (!D || !/solitude|meute|embuscade/.test(d.node.kind)) return; const r = makeRng(hash(d.node.seed >>> 0, 569)); let n = 1 + (r.chance(0.3 + 0.5 * (d.node.climb || 0)) ? 1 : 0);
  for (let i = 0; i < 4 && n > 0; i++) { const p = G.near(D.x - D.k * 1.2, D.z + 0.4, 2.4, 0.6); if (!p) continue; const yaw = r.range(0, 6.28), o = { group: 'detour', trigger: r.chance(0.5) ? 'near' : 'sight' }; if (r.chance(0.5) && G.villager(p.x, p.z, yaw, o)) n--; else if (G.add(r.chance(0.5) ? 'frais' : 'frais_f', p.x, p.z, yaw, o)) n--; }
}
