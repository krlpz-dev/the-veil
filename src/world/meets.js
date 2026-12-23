// Somebody beside the way, or something: what the plan has put there (n.meet) takes its place before the woods and the walls close in, and nothing grows over it afterwards.
//   marks.meet  { key, x, z, yaw, side, at, solid }
//     x, z, yaw   where he is, and where he looks: towards the way, and towards whoever watches      side   +1 or -1, from him to the way
//     at          where one stops in front of him                                                    solid  which solid of the place he is: it goes when he goes
//     door        what he stands against { id, x, z, flip }: the game draws it, it can change        light  which light of the place is his
import { MEETS } from '../data/meets.js';
import { nearestOnPath } from './geom.js';
import { shape } from './shapes.js';
import { little, sweeps } from './trader.js';

const PARTS = [[0.32, 0.84], [0.2, 0.92]], OUT = [1.7, 1.9, 2.15, 2.45, 2.8, 3.2, 3.7];      // which part of the way, and how many metres from the middle of it
const DOOR = 6.5, EXIT = 3.4, LOOT = 1.9, SUBJECT = 2.3, FREE = 0.55;                         // metres: from where one comes in, from the ways out, from what lies there, from what the place is about; what nobody else may lean over
const BARE = { foret: 3, ruines: 2, cour: 2 }, LOOK = [0.722, 0.692], _w = {};                 // the earth of each country, trodden and wet; half towards the way, half towards us
const WIDE = [2.95, 3.2, 3.5, 3.8, 4.2, 4.6, 5.1], HALF = 1.9, BACK = 0.95, LEAF = 0.107, STEP = 0.3, CLEAR = [1.75, 2.3];   // the same for somebody who stands against a door: how far from the way; half of what the door is in, and how deep that is; how far from the middle of it the door is; from her to the door; the ground in front of it where nothing stands
const r2 = (v) => Math.round(v * 1000) / 1000, at2 = (p) => ({ x: r2(p.x), z: r2(p.z) });

export function meets(d) {
  const { meet: key, biome } = d.node, m = MEETS[key], find = m?.shuts ? against : seat; if (!m) return null; let best = null;
  const looks = () => { for (const tight of [1, 0.7, 0.4]) { for (const l of d.lanes) best = find(d, l, m, tight, best); if (best) break; } }; looks();
  if (!best && m.shuts) { const all = d.props; d.props = all.filter((p) => !little(p)); looks(); d.props = all; if (best) for (const [u, v, r] of [[0, 0.6, 1.3], [-0.9, 0.7, 1.1], [0.9, 0.7, 1.1], [-1.2, -0.8, 1.2], [1.2, -0.8, 1.2]]) sweeps(d, { x: best.x + u, z: best.z + v }, r); }      // no room is left for a door: it stands where there are only bushes and pebbles
  if (!best) return null; const { x, z, yaw, side, at } = best, solid = d.solids.length, more = {};
  d.solids.push({ type: 'circle', ...at2(best), r: m.body, h: 0.6, cast: m.body > 0.2 ? 0.22 : 0 }); d.reserve(x, z, m.body + FREE); d.reserve(at.x, at.z, 0.5); d.alone(x, z, m.body + 0.3); d.alone(at.x, at.z, 0.35); d.guard({ x, z }, 8);
  if (m.shuts) {
    const flip = side < 0, p = d.put(m.shuts, x + (flip ? LEAF : -LEAF), z - STEP, { s: 1, flip, force: true, soft: true, exact: true, live: true, rot: 0 }); more.door = { id: m.shuts, ...at2(p), flip }; d.guard({ x, z: z + 0.6 }, 8); for (const k of [-1.3, 1.3]) d.guard({ x: x + k, z: z - STEP }, 4);
    d.solids.push({ type: 'seg', x1: r2(p.x - HALF + 0.5), z1: r2(p.z - 0.55), x2: r2(p.x + HALF - 0.5), z2: r2(p.z - 0.55), r: 0.5, h: 2.4, cast: 0.7, prop: d.props.length - 1 }); for (const k of [-1.2, 0, 1.2]) d.reserve(p.x + k, p.z - 0.5, 0.9); for (const k of [-0.7, 0.7]) d.alone(x + k, z + 0.75, 0.85);
  }
  if (m.sits) { const { id, s, back } = m.sits, bx = x - Math.sin(yaw) * back, bz = z - Math.cos(yaw) * back; d.put(id, bx, bz, { s, flip: side < 0, force: true, soft: true, exact: true, rot: 0 }); d.solids.push({ type: 'circle', x: r2(bx), z: r2(bz), r: 0.42, h: 0.5, cast: 0.3, prop: d.props.length - 1 }); d.reserve(bx, bz, 0.8); d.guard({ x: bx, z: bz }, 5); }
  if (m.lit) { const [y, radius, intensity] = m.lit; d.light('candles', x + Math.sin(yaw) * 0.34, z + Math.cos(yaw) * 0.34, { y, radius, intensity }); more.light = d.lights.length - 1; }
  d.splat.dab(x + (m.shuts ? 0 : side * 0.12), z + (m.shuts ? 0.45 : 0.16), m.shuts ? 1.35 : m.body > 0.2 ? 0.95 : 1.15, BARE[biome], 0.92, d.noise, 1.35, m.shuts ? 0 : side * -0.3);
  return (d.marks.meet = { key, ...at2(best), yaw: r2(yaw), side, at: at2(at), solid, ...more });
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
// Somebody with her back against a door, that looks at us, and what the door is in: it may stand half in the woods, never on the way.
function against(d, lane, m, tight, best) {
  const { r, entry, exits, marks: { loot }, landmark: L } = d, far = (p, x, z) => Math.hypot(p.x - x, p.z - z), core = d.clearings[0], lies = d.abyss ? 0.1 : -1.3;
  for (const [a, b] of tight < 1 ? PARTS : [PARTS[0]]) for (let u = a; u < b; u += 0.4 / lane.total) { const q = d.at(u, lane); for (const o of [-1, 1]) for (const out of WIDE) {
    const x = q.x + o * out, { z } = q, w = nearestOnPath(x, z, lane, _w), side = w.x > x ? 1 : -1, at = { x: x + side * 0.5 * m.near, z: z + 0.86 * m.near }, zb = z - STEP - BACK * 0.6;
    if (far(entry, x, z) < DOOR || exits.some((e) => far(e, x, z) < EXIT + 0.8) || (loot && far(loot, x, z) < LOOT + 0.9) || (L && far(L, x, z) < (SUBJECT + 1.2) * tight)) continue;
    if (d.props.some((p) => p.wall === undefined && !p.y && Math.abs(p.x - x) < CLEAR[0] && p.z > z - 1 && p.z < z + CLEAR[1] && shape(p.id).h > 0.35)) continue;                     // one has to see her, and to come to her
    if (d.depth(x, z) < 0.6 || d.depth(at.x, at.z) < 0.5 || !d.clear(x, z, m.body) || d.bumps(x, z, m.body + 0.25, tight) || d.bumps(at.x, at.z, 0.35, tight) || d.gap(x, z) < 0.5 * tight || d.gap(at.x, at.z) < 0.45) continue;
    if ([-1, -0.5, 0, 0.5, 1].some((k) => { const X = x + k * (HALF - 0.45); return d.depth(X, zb) < lies || !d.clear(X, zb, 0.45) || d.bumps(X, zb, 0.6, tight) || d.gap(X, zb) < 0.7 * tight; })) continue;
    if (d.spawns.some((s) => far(s, x, z) < 1.6 || (Math.abs(s.x - x) < HALF + 0.4 && Math.abs(s.z - zb) < BACK + 0.4))) continue; const hid = Math.max(d.veiled(x, z, 1.5), d.veiled(x - 1.1, z - STEP, 1.2) * 0.6, d.veiled(x + 1.1, z - STEP, 1.2) * 0.6); if (hid > 0.34) continue;
    const v = Math.abs(w.d - 3) * 1.1 + hid * 6 + (core ? Math.max(0, 1 - far(core, x, z) / core.r) * 2 : 0) + r.next() * 0.9; if (!best || v < best.v) best = { v, x, z, yaw: 0, side, at };
  } }
  return best;
}
