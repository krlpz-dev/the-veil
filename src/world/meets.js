// Somebody beside the way, or something: what the plan has put there (n.meet) takes its place before the woods and the walls close in, and nothing grows over it afterwards.
//   marks.meet  { key, x, z, yaw, side, at, solid }
//     x, z, yaw   where he is, and where he looks: towards the way, and towards whoever watches      side   +1 or -1, from him to the way
//     at          where one stops in front of him                                                    solid  which solid of the place he is: it goes when he goes
//     door        what he stands against { id, x, z, flip }: the game draws it, it can change        light  which light of the place is his
//     seats       which solids are those of the two who are asleep beside it: each goes when one of them gets up
import { hash, makeRng } from '../core/rng.js';
import { MEETS } from '../data/meets.js';
import { villager } from '../data/wear.js';
import { nearestOnPath } from './geom.js';
import { shape } from './shapes.js';
import { little, sweeps } from './trader.js';

const PARTS = [[0.32, 0.84], [0.2, 0.92]], OUT = [1.7, 1.9, 2.15, 2.45, 2.8, 3.2, 3.7];      // which part of the way, and how many metres from the middle of it
const DOOR = 6.5, EXIT = 3.4, LOOT = 1.9, SUBJECT = 2.3, FREE = 0.55;                         // metres: from where one comes in, from the ways out, from what lies there, from what the place is about; what nobody else may lean over
const BARE = { foret: 3, ruines: 2, cour: 2 }, LOOK = [0.722, 0.692], SOUTH = [0, 1], _w = {}, _v = {};                 // the earth of each country, trodden and wet; half towards the way, half towards us; or only towards us
const WIDE = [2.95, 3.2, 3.5, 3.8, 4.2, 4.6, 5.1], HALF = 1.9, BACK = 0.95, LEAF = 0.107, STEP = 0.3, CLEAR = [1.75, 2.3];   // the same for somebody who stands against a door: how far from the way; half of what the door is in, and how deep that is; how far from the middle of it the door is; from her to the door; the ground in front of it where nothing stands
const SEAT = 0.32, TURNED = 0.96, WAKES = ['plays_up', 1.62], CORNER = 1.95;                  // those who are asleep on both sides of a game: how thick one of them is, how much of him looks at us, and how he gets up (src/anim/beside.js); how far from the middle one goes round them
const r2 = (v) => Math.round(v * 1000) / 1000, at2 = (p) => ({ x: r2(p.x), z: r2(p.z) });
// Where else it needs some room: its two ends, or those who sit on both sides of it.
const ends = (m, { x, z, side }) => [-1, 1].flatMap((k) => (m.long ? [{ x: x + m.long[0] * k * side, z: z + m.long[1] * k, r: m.long[2] }] : m.two ? [{ x: x + m.two[0] * k, z: z + m.two[1], r: SEAT, k }] : []));

// How one walks up to it: straight from the way, or round one of its ends. Nothing stands there, and nothing will.
function walk(d, lane, m, p, at, tight) {
  const own = [{ ...p, r: m.body }, ...ends(m, p)], wide = tight < 1 ? 0.5 : 0.6;
  for (const k of [0, p.side, -p.side]) {
    const c = k ? { x: p.x + k * CORNER, z: at.z } : at, v = nearestOnPath(c.x, c.z, lane, _v), l = [at, ...(k ? [c] : []), { x: v.x, z: v.z }], out = [];
    for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5); for (let j = 1; j <= n; j++) out.push({ x: a.x + ((b.x - a.x) * j) / n, z: a.z + ((b.z - a.z) * j) / n }); }
    if (out.every((q) => d.gap(q.x, q.z) > wide && own.every((e) => Math.hypot(q.x - e.x, q.z - e.z) > e.r + 0.45))) return out;
  }
  return null;
}

export function meets(d) {
  const { meet: key, biome } = d.node, m = MEETS[key], find = m?.shuts ? against : seat; if (!m) return null; let best = null;
  const looks = () => { for (const tight of [1, 0.7, 0.4]) { for (const l of d.lanes) best = find(d, l, m, tight, best); if (best) break; } }; looks();
  if (!best && m.shuts) { const all = d.props; d.props = all.filter((p) => !little(p)); looks(); d.props = all; if (best) for (const [u, v, r] of [[0, 0.6, 1.3], [-0.9, 0.7, 1.1], [0.9, 0.7, 1.1], [-1.2, -0.8, 1.2], [1.2, -0.8, 1.2]]) sweeps(d, { x: best.x + u, z: best.z + v }, r); }      // no room is left for a door: it stands where there are only bushes and pebbles
  if (!best) return null; const { x, z, yaw, side, at } = best, solid = d.solids.length, more = {}, two = ends(m, best);
  if (m.long) d.solids.push({ type: 'seg', x1: r2(two[0].x), z1: r2(two[0].z), x2: r2(two[1].x), z2: r2(two[1].z), r: m.long[2], h: 0.5, cast: 0 }); else d.solids.push({ type: 'circle', ...at2(best), r: m.body, h: m.two ? 0.2 : 0.6, cast: m.body > 0.2 && !m.two ? 0.22 : 0 }); d.reserve(x, z, m.body + FREE); d.reserve(at.x, at.z, 0.5); for (const p of best.path || []) d.reserve(p.x, p.z, 0.6); d.alone(x, z, m.body + 0.3); d.alone(at.x, at.z, 0.35); d.guard({ x, z }, 8);
  if (m.shuts) {
    const flip = side < 0, p = d.put(m.shuts, x + (flip ? LEAF : -LEAF), z - STEP, { s: 1, flip, force: true, soft: true, exact: true, live: true, rot: 0 }); more.door = { id: m.shuts, ...at2(p), flip }; d.guard({ x, z: z + 0.6 }, 8); for (const k of [-1.3, 1.3]) d.guard({ x: x + k, z: z - STEP }, 4);
    d.solids.push({ type: 'seg', x1: r2(p.x - HALF + 0.5), z1: r2(p.z - 0.55), x2: r2(p.x + HALF - 0.5), z2: r2(p.z - 0.55), r: 0.5, h: 2.4, cast: 0.7, prop: d.props.length - 1 }); for (const k of [-1.2, 0, 1.2]) d.reserve(p.x + k, p.z - 0.5, 0.9); for (const k of [-0.7, 0.7]) d.alone(x + k, z + 0.75, 0.85);
  }
  if (m.sits) { const { id, s, back } = m.sits, bx = x - Math.sin(yaw) * back, bz = z - Math.cos(yaw) * back; d.put(id, bx, bz, { s, flip: side < 0, force: true, soft: true, exact: true, rot: 0 }); d.solids.push({ type: 'circle', x: r2(bx), z: r2(bz), r: 0.42, h: 0.5, cast: 0.3, prop: d.props.length - 1 }); d.reserve(bx, bz, 0.8); d.guard({ x: bx, z: bz }, 5); }
  for (const e of two) { d.reserve(e.x, e.z, e.r + FREE); d.alone(e.x, e.z, e.r + 0.25); d.guard(e, 6); }
  for (const [id, u, v, s] of m.by || []) { const bx = x + u * side, bz = z + v; if (d.depth(bx, bz) > 0.12 && !d.bumps(bx, bz, 0.12, 0.8)) d.put(id, bx, bz, { s, flip: side < 0, force: true, soft: true, exact: true, rot: 0 }); }
  if (m.two) {
    const r = makeRng(hash(d.node.seed, 911)); more.seats = two.map((e) => d.solids.push({ type: 'circle', ...at2(e), r: e.r, h: 0.9, cast: 0.25 }) - 1);
    for (const e of two) d.spawns.push({ type: 'gueux', ...at2(e), yaw: r2(-e.k * TURNED), group: 'players', trigger: 'wake', weapon: '', pose: 'plays_out', look: villager(r, 'reaper'), still: true, up: WAKES });
  }
  if (m.lit) { const [y, radius, intensity, far = 0.34] = m.lit; d.light('candles', x + Math.sin(yaw) * far, z + Math.cos(yaw) * far, { y, radius, intensity }); more.light = d.lights.length - 1; }
  d.splat.dab(x + (m.shuts ? 0 : side * 0.12), z + (m.shuts ? 0.45 : 0.16), m.shuts || m.long || m.two ? 1.35 : m.body > 0.2 ? 0.95 : 1.15, BARE[biome], 0.92, d.noise, 1.35, m.shuts ? 0 : side * -0.3);
  return (d.marks.meet = { key, ...at2(best), yaw: r2(yaw), side, at: at2(at), solid, ...more });
}

// The best place beside this way: open ground, in plain sight, not in the middle of where one fights.
function seat(d, lane, m, tight, best) {
  const { r, entry, exits, marks: { loot }, landmark: L } = d, far = (p, x, z) => Math.hypot(p.x - x, p.z - z), core = d.clearings[0];
  for (const [a, b] of tight < 1 ? PARTS : [PARTS[0]]) for (let u = a; u < b; u += 0.4 / lane.total) { const q = d.at(u, lane); for (const o of [-1, 1]) for (const out of OUT) {
    const x = q.x + q.nx * o * out, z = q.z + q.nz * o * out, w = nearestOnPath(x, z, lane, _w), side = w.x > x ? 1 : -1, look = m.front ? SOUTH : LOOK, at = { x: x + side * look[0] * m.near, z: z + look[1] * m.near };
    if (far(entry, x, z) < DOOR || exits.some((e) => far(e, x, z) < EXIT) || (loot && far(loot, x, z) < LOOT) || (L && far(L, x, z) < SUBJECT * tight)) continue;
    if (d.exact(x, z) < 1.35 + m.body || d.depth(x, z) < m.body + 0.24 || d.depth(at.x, at.z) < 0.45 || !d.clear(x, z, m.body) || d.bumps(x, z, m.body + 0.25, tight) || d.bumps(at.x, at.z, 0.3, tight) || d.gap(x, z) < 0.55 * tight || d.gap(at.x, at.z) < 0.42) continue;
    if (ends(m, { x, z, side }).some((e) => far(entry, e.x, e.z) < DOOR || exits.some((p) => far(p, e.x, e.z) < EXIT) || (loot && far(loot, e.x, e.z) < 1.2) || (L && far(L, e.x, e.z) < SUBJECT * tight * 0.8) || d.depth(e.x, e.z) < e.r + 0.12 || !d.clear(e.x, e.z, e.r) || d.bumps(e.x, e.z, e.r + 0.15, tight) || d.gap(e.x, e.z) < e.r + 0.2 * tight || d.veiled(e.x, e.z, 0.9) > 0.34)) continue;
    if (d.spawns.some((s) => far(s, x, z) < 1.6)) continue; const hid = d.veiled(x, z, m.body > 0.2 ? 1.2 : 0.6); if (hid > 0.34) continue; const path = m.front ? walk(d, lane, m, { x, z, side }, at, tight) : []; if (!path) continue;
    const v = Math.abs(w.d - 2.1) * 1.2 + hid * 6 + (core ? Math.max(0, 1 - far(core, x, z) / core.r) * 3 : 0) + Math.max(0, Math.abs(x) - d.W / 2 + 2.4) * 0.8 + r.next() * 1.1; if (!best || v < best.v) best = { v, x, z, yaw: Math.atan2(side * look[0], look[1]), side, at, path };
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
