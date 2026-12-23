// Somebody beside the way, or something: what the plan has put there (n.meet) takes its place before the woods and the walls close in, and nothing grows over it afterwards.
//   marks.meet  { key, x, z, yaw, side, at, solid }
//     x, z, yaw   where he is, and where he looks: towards the way, and towards whoever watches      side   +1 or -1, from him to the way
//     at          where one stops in front of him                                                    solid  which solid of the place he is: it goes when he goes
import { MEETS } from '../data/meets.js';
import { nearestOnPath } from './geom.js';

const PARTS = [[0.32, 0.84], [0.2, 0.92]], OUT = [1.7, 1.9, 2.15, 2.45, 2.8, 3.2, 3.7];      // which part of the way, and how many metres from the middle of it
const DOOR = 6.5, EXIT = 3.4, LOOT = 1.9, SUBJECT = 2.3, FREE = 0.55;                         // metres: from where one comes in, from the ways out, from what lies there, from what the place is about; what nobody else may lean over
const BARE = { foret: 3, ruines: 2, cour: 2 }, LOOK = [0.722, 0.692], _w = {};                 // the earth of each country, trodden and wet; half towards the way, half towards us
const r2 = (v) => Math.round(v * 1000) / 1000, at2 = (p) => ({ x: r2(p.x), z: r2(p.z) });

export function meets(d) {
  const { meet: key, biome } = d.node, m = MEETS[key]; if (!m) return null; let best = null;
  for (const tight of [1, 0.7, 0.4]) { for (const l of d.lanes) best = seat(d, l, m, tight, best); if (best) break; }
  if (!best) return null; const { x, z, yaw, side, at } = best, solid = d.solids.length;
  d.solids.push({ type: 'circle', ...at2(best), r: m.body, h: 0.6, cast: m.body > 0.2 ? 0.22 : 0 }); d.reserve(x, z, m.body + FREE); d.reserve(at.x, at.z, 0.5); d.alone(x, z, m.body + 0.3); d.alone(at.x, at.z, 0.35); d.guard({ x, z }, 8);
  d.splat.dab(x + side * 0.12, z + 0.16, m.body > 0.2 ? 0.95 : 1.15, BARE[biome], 0.92, d.noise, 1.35, side * -0.3);
  return (d.marks.meet = { key, ...at2(best), yaw: r2(yaw), side, at: at2(at), solid });
}

// The best place beside this way: open ground, in plain sight, not in the middle of where one fights.
function seat(d, lane, m, tight, best) {
  const { r, entry, exits, marks: { loot }, landmark: L } = d, far = (p, x, z) => Math.hypot(p.x - x, p.z - z), core = d.clearings[0];
  for (const [a, b] of tight < 1 ? PARTS : [PARTS[0]]) for (let u = a; u < b; u += 0.4 / lane.total) { const q = d.at(u, lane); for (const o of [-1, 1]) for (const out of OUT) {
    const x = q.x + q.nx * o * out, z = q.z + q.nz * o * out, w = nearestOnPath(x, z, lane, _w), side = w.x > x ? 1 : -1, at = { x: x + side * LOOK[0] * m.near, z: z + LOOK[1] * m.near };
    if (far(entry, x, z) < DOOR || exits.some((e) => far(e, x, z) < EXIT) || (loot && far(loot, x, z) < LOOT) || (L && far(L, x, z) < SUBJECT * tight)) continue;
    if (d.exact(x, z) < 1.35 + m.body || d.depth(x, z) < m.body + 0.24 || d.depth(at.x, at.z) < 0.45 || !d.clear(x, z, m.body) || d.bumps(x, z, m.body + 0.25, tight) || d.bumps(at.x, at.z, 0.3, tight) || d.gap(x, z) < 0.55 * tight || d.gap(at.x, at.z) < 0.42) continue;
    if (d.spawns.some((s) => far(s, x, z) < 1.6)) continue; const hid = d.veiled(x, z, m.body > 0.2 ? 1.2 : 0.6); if (hid > 0.34) continue;
    const v = Math.abs(w.d - 2.1) * 1.2 + hid * 6 + (core ? Math.max(0, 1 - far(core, x, z) / core.r) * 3 : 0) + Math.max(0, Math.abs(x) - d.W / 2 + 2.4) * 0.8 + r.next() * 1.1; if (!best || v < best.v) best = { v, x, z, yaw: Math.atan2(side * LOOK[0], LOOK[1]), side, at };
  } }
  return best;
}
