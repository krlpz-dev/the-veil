// Somebody beside the way, or something: what the plan has put there (n.meet) takes its place before the woods and the walls close in, and nothing grows over it afterwards.
//   marks.meet  { key, x, z, yaw, side, at, solid }
//     x, z, yaw   where he is, and where he looks: towards the way, and towards whoever watches      side   +1 or -1, from him to the way
//     at          where one stops in front of him                                                    solid  which solid of the place he is: it goes when he goes
//     door        what he stands against, or the thing itself { id, x, z, flip, s }: the game draws it, it can change     light  which light of the place is his
//     seats       which solids are those of the ones who are asleep beside it: each goes when one of them gets up
//     him         where he is himself, when it is not in the middle of what is there        stool  where there is a stool, that the game draws
//     hole        the one he is digging { x, z, flip }
//   marks.tomb  { x, z, side, at, flip, head: { x, z } }   the grave of whoever was there before him, who had paid for it (n.precedent.buried, src/game/tomb.js): head is where something stands on it
//   marks.lock  { id, x, z, flip }   somebody of them has a key (n.locked, src/game/meets.js): here is what it opens
import { exact as Math } from '../core/exact.js';
import { hash, makeRng } from '../core/rng.js';
import { MEETS } from '../data/meets.js';
import { MOTHER, villager } from '../data/wear.js';
import { LULLS } from '../anim/beside.js';
import { BEHIND } from '../anim/seat.js';
import { HEAD, buries, dug, rows } from './buried.js';
import { nearestOnPath, oval, slab } from './geom.js';
import { shape } from './shapes.js';
import { little, sweeps } from './trader.js';
import { enters } from './donjon.js';
import { ends as beyond } from './detour.js';

const PARTS = [[0.32, 0.84], [0.2, 0.92]], OUT = [1.7, 1.9, 2.15, 2.45, 2.8, 3.2, 3.7];      // which part of the way, and how many metres from the middle of it
const DOOR = 6.5, EXIT = 3.4, LOOT = 1.9, SUBJECT = 2.3, FREE = 0.55;                         // metres: from where one comes in, from the ways out, from what lies there, from what the place is about; what nobody else may lean over
const BARE = { foret: 3, village: 1, falaises: 1, crypte: 1, cavernes: 1, greve: 0, camp: 0, domaine: 1, ville: 1, forges: 1, abbaye: 1, ruines: 2, cour: 2 }, LOOK = [0.722, 0.692], SOUTH = [0, 1], _w = {}, _v = {};                 // the earth of each country, trodden and wet; half towards the way, half towards us; or only towards us
const WIDE = [0, 0.25, 0.55, 0.85, 1.25, 1.65, 2.15], BESIDE = 1.05, LEAST = 2.4, MOST = 4.5, CLEAR = [1.75, 2.3], EDGE = 0.45;           // the same for what is large, and seen from the front: how much farther from the way than its near end lets it be; that end from the way; how far its middle is at least, and at most, or it is not on the screen; the ground in front of it where nothing stands; what may be lost of each of its ends
const LOCK = { body: 0.42, near: 1, low: true };                                  // the chest: how thick it is, from where one opens it; and it is low
const SEAT = 0.32, TURNED = 0.96, WAKES = ['plays_up', 1.62], UNDER = 0.13, CORNER = 1.95;                  // those who are asleep on both sides of a game: how thick one of them is, how much of him looks at us, and how he gets up (src/anim/beside.js); how far behind her the middle of her stool is; how far from the middle one goes round them
const RIM = [0.95, 1.95, 1.3], SPIT = [2.35, 1.95, 1.75], LOGS = 0.36;                                    // metres: how far the void is on his other side, at least, at most, best; the point of land he sits on: how far from the way he is there, and how large it is; how thick the wood is
const r2 = (v) => Math.round(v * 1000) / 1000, at2 = (p) => ({ x: r2(p.x), z: r2(p.z) });
// Where else it needs some room: its two ends, or those who sit on both sides of it; and whoever sits beside it, the last one.
const ends = (m, { x, z, side }) => { const l = [-1, 1].flatMap((k) => (m.long ? [{ x: x + m.long[0] * k * side, z: z + m.long[1] * k, r: m.long[2] }] : m.two ? [{ x: x + m.two[0] * k, z: z + m.two[1], r: SEAT, k }] : [])); if (m.one) l.push({ x: x + m.one[0], z: z + m.one[1], r: SEAT }); return l; };

// A stool beside him, and where one is when one gets up from it: turned towards him.
const rests = (m, { x, z }) => { if (!m.stool) return []; const [a, b] = m.stool, [u, v] = m.him || [0, 0], l = Math.hypot(u - a, v - b); return [{ x: x + a, z: z + b, r: 0.26 }, { x: x + a + ((u - a) / l) * BEHIND, z: z + b + ((v - b) / l) * BEHIND, r: 0.3 }]; };

// How one walks up to it: straight from the way, or round one of its ends, on firm ground. Nothing stands there, and nothing will.
function walk(d, lane, m, p, at, tight) {
  const own = [{ ...p, r: m.body }, ...ends(m, p), ...(m.shuts ? along(m.shuts, p.side, 0.2, 0.5).map((k) => ({ x: p.x + k, z: p.z - m.shuts.step - m.shuts.seg[2], r: m.shuts.seg[3] })) : []), ...[...(m.room || []), ...(m.digs ? [[m.digs[0], m.digs[1], 0.8]] : [])].map(([u, v, r]) => ({ x: p.x + u * p.side, z: p.z + v, r }))], wide = tight < 1 ? 0.5 : 0.6;
  for (const k of [0, p.side, -p.side]) {
    const c = k ? { x: p.x + k * CORNER, z: at.z } : at, v = nearestOnPath(c.x, c.z, lane, _v), l = [at, ...(k ? [c] : []), { x: v.x, z: v.z }], out = [];
    for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5); for (let j = 1; j <= n; j++) out.push({ x: a.x + ((b.x - a.x) * j) / n, z: a.z + ((b.z - a.z) * j) / n }); }
    if (out.every((q) => (!d.abyss || d.depth(q.x, q.z) > 0.4) && d.gap(q.x, q.z) > wide && own.every((e) => Math.hypot(q.x - e.x, q.z - e.z) > e.r + 0.45))) return out;
  }
  return null;
}

// Something as large as a carriage has not left the way by chance: there is room there. Before the land is cut (F), away from the clearing and from `not`; nothing else takes that place meanwhile.
export function widens(d, F, not = []) {
  const { node, entry, exits, W } = d, m = MEETS[node.meet], S = m?.shuts; if (m?.rim) juts(d, F); if (!S?.bay) return; const far = (p, x, z) => Math.hypot(p.x - x, p.z - z), [out, deep] = S.bay; let best = null;
  for (const lane of d.lanes) for (let u = PARTS[1][0]; u < PARTS[1][1]; u += 0.5 / lane.total) { const q = d.at(u, lane); for (const o of [-1, 1]) {
    const x = q.x + o * (BESIDE + S.wide[1] + 0.2), { z } = q, w = nearestOnPath(x, z, lane, _w); if (far(entry, x, z) < DOOR + 0.4 || exits.some((e) => far(e, x, z) < EXIT + 1.2) || not.some((p) => p && far(p, x, z) < 3.4) || w.d < BESIDE + S.wide[1] - 0.1 || d.lanes.some((l) => l !== lane && nearestOnPath(x, z, l, _v).d < Math.max(w.d, out))) continue;
    if (along(S, -o, EDGE, 0.75).some((k) => !d.clear(x + k, z - S.step - S.seg[2], 0.5)) || (m.room || []).some(([a, b, e]) => !d.clear(x - a * o, z + b, e))) continue;
    const v = Math.max(0, x * o + out - W / 2) * 1.4 + d.clearings.reduce((a, c) => a + Math.max(0, 1 - (far(c, x, z) - 1.6) / c.r) * 5, 0) + Math.abs(q.tx) * 2 + d.r.next(); if (!best || v < best.v) best = { v, x, z, o };
  } }
  if (!best) return; const { x, z, o } = best; F.add(slab(x + o * (out - 1.7) * 0.5, z + 0.6, (out + 1.7) / 2, deep, 0, 0.5), 0.5); for (const [a, b, r] of [[0, 0, 1.9], [o * 1.8, 0, 1.4], [o * 3, 0.4, 1.2]]) d.keep.push([x + a, z + b, r, 'bay']);
}

// A point of land that goes out over the sea, for whoever sits there and looks at it.
function juts(d, F) {
  const { entry, exits, W, front: lane, sea: k } = d, far = (p, x, z) => Math.hypot(p.x - x, p.z - z), [out, rx, rz] = SPIT; if (!lane) return; let best = null;
  for (let u = PARTS[1][0]; u < PARTS[1][1]; u += 0.4 / lane.total) {
    const q = d.at(u, lane), x = q.x + k * (out + Math.abs(q.tx) * 0.5), { z } = q; if (far(entry, x, z) < DOOR + 0.4 || exits.some((e) => far(e, x, z) < EXIT + 1.4) || d.lanes.some((l) => l !== lane && nearestOnPath(x, z, l, _v).d < out + 0.6) || nearestOnPath(x, z, lane, _w).d < out - 0.45) continue;
    const v = Math.max(0, x * k + 1.5 - W / 2) * 3 + d.clearings.reduce((a, c) => a + Math.max(0, 1 - (far(c, x, z) - 1) / c.r) * 2.5, 0) + Math.abs(q.tx) * 2 + d.r.next(); if (!best || v < best.v) best = { v, x, z };
  }
  if (!best) return; const { x, z } = best; F.add(oval(x - k * 0.45, z + 0.55, rx, rz), 0.7); d.spit = { x, z }; for (const [a, b, r] of [[0, 0.1, 1.2], [-k * 0.9, 0.9, 1.1]]) d.keep.push([x + a, z + b, r, 'bay']);
}

export function meets(d) { const m = met(d); enters(d); beyond(d); if (d.node.precedent?.buried) tomb(d); if (d.node.locked) locks(d); if (d.node.sign === 'fresque') fresco(d); return m; }

function met(d) {
  const { meet: key, biome } = d.node, M = MEETS[key]; let m = d.under && M?.under ? { ...M, shuts: M.under } : M, best = null; if (!m) return null; const S = m.shuts, find = S ? (m.shuts === M.under ? into : against) : seat;
  d.keep = d.keep.filter((k) => k[3] !== 'bay'); const looks = () => { for (const tight of [1, 0.7, 0.4]) { for (const l of d.lanes) best = find(d, l, m, tight, best); if (best) break; } }; looks();
  if (!best && S) { const all = d.props; d.props = all.filter((p) => !little(p)); looks(); d.props = all; if (best) for (const [u, v, r] of [[0, 0.6, 1.3], [-0.9, 0.7, 1.1], [0.9, 0.7, 1.1], ...along(S, best.side).map((u) => [u, -0.8, 1.2]), ...(m.room || []).map(([u, v, r]) => [u * best.side, v, r + 0.3])]) sweeps(d, { x: best.x + u, z: best.z + v }, r); }      // no room is left for it: it stands where there are only bushes and pebbles
  if (!best && m.stool) { m = { ...m, stool: null }; looks(); }                  // without the stool, then
  if (!best) return null; const { x, z, yaw, at } = best, side = m.same ? 1 : best.side, solid = m.body ? d.solids.length : undefined, more = {}, two = ends(m, best);
  const by = (m.by || []).map(([id, u, v, s]) => [id, x + u * side, z + v, s]).filter(([id, bx, bz]) => d.depth(bx, bz) > (shape(id).seg && !d.abyss ? -1.3 : 0.12) && !(shape(id).h < 0.05 ? d.props.some((p) => Math.hypot(p.x - bx, p.z - bz) < shape(p.id).foot * p.s + 0.2) : d.bumps(bx, bz, 0.12, 0.8)));       // before he has made room for himself; what is only drawn on the ground may be under his feet
  if (m.long) d.solids.push({ type: 'seg', x1: r2(two[0].x), z1: r2(two[0].z), x2: r2(two[1].x), z2: r2(two[1].z), r: m.long[2], h: 0.5, cast: 0 }); else if (m.body) d.solids.push({ type: 'circle', ...at2(best), r: m.body, h: m.two ? 0.2 : 0.6, cast: m.body > 0.2 && !m.two ? 0.22 : 0 }); d.reserve(x, z, m.body + FREE); d.reserve(at.x, at.z, 0.5); for (const p of best.path || []) d.reserve(p.x, p.z, 0.6); d.alone(x, z, m.body + 0.3); d.alone(at.x, at.z, 0.35); d.guard({ x, z }, 8);
  if (S) {
    const flip = side < 0, { h, cast } = S.id ? shape(S.id) : {}, foot = { x: x - S.leaf * side, z: z - S.step }, p = S.id ? d.put(S.id, foot.x, foot.z, { s: S.s ?? 1, flip, force: true, soft: true, exact: true, live: true, rot: 0 }) : foot, [a, b, back, r] = S.seg, l = side > 0 ? a : -b, far = side > 0 ? b : -a; if (S.id) more.door = { id: S.id, ...at2(p), flip, s: S.s ?? 1 }; d.guard({ x, z: z + 0.6 }, 8); for (const k of [-1.3, 1.3]) d.guard({ x: x + k, z: z - S.step }, 4);
    if (S.id) for (const [u, v] of S.gap ? [[l, side * S.gap[side > 0 ? 0 : 1]], [side * S.gap[side > 0 ? 1 : 0], far]] : [[l, far]]) d.solids.push({ type: 'seg', x1: r2(p.x + u), z1: r2(p.z - back), x2: r2(p.x + v), z2: r2(p.z - back), r, h: r2(h * (S.s ?? 1) - 0.1), cast, prop: d.props.length - 1 }); for (const [u, v, q] of S.deep || []) { const e = { x: p.x + u * side, z: p.z + v }; d.solids.push({ type: 'circle', ...at2(e), r: q, h: 2, cast: 0 }); d.reserve(e.x, e.z, q + 0.3); } for (const k of along(S, side)) d.reserve(p.x + k, p.z - 0.5, 0.9); for (const k of [-0.7, 0.7]) d.alone(x + k, z + 0.75, 0.85);
    if (m.wall) { const [from, to, v, high] = m.wall; d.wall([[x + from * side, z + v], [x + to * side, z + v]], { h: high, t: 0.44, ruin: 0.5 }); }
  }
  if (m.digs) { const [u, v, n] = m.digs, hx = x + u * side, hz = z + v; d.put('hole', hx, hz, { s: 1, flip: side < 0, force: true, exact: true, rot: 0 }); d.reserve(hx, hz, 0.95); d.alone(hx, hz, 0.9); d.guard({ x: hx, z: hz }, 5); d.splat.dab(hx, hz, 1.2, BARE[biome], 0.9, d.noise, 1.3, side * -0.4); more.hole = { ...at2({ x: hx, z: hz }), flip: side < 0 }; rows(d, best, side, n, makeRng(hash(d.node.seed, 877))); }
  if (m.pool) d.decal('puddle', x, z + 0.1, m.pool, { rot: 0 });
  if (m.sits) { const { id, s, back, r = 0.42 } = m.sits, { h, crown } = shape(id), bx = x - Math.sin(yaw) * back, bz = z - Math.cos(yaw) * back; d.put(id, bx, bz, { s, flip: side < 0, force: true, soft: true, exact: true, rot: 0 }); d.solids.push({ type: 'circle', x: r2(bx), z: r2(bz), r, h: crown ? h : 0.5, cast: 0.3, prop: d.props.length - 1 }); d.reserve(bx, bz, r + 0.38); d.guard({ x: bx, z: bz }, 5); }
  if (m.fire) { const p = (more.fire = at2({ x: x + m.fire[0] * side, z: z + m.fire[1] })); d.put('laid_wood', p.x, p.z, { s: 1, flip: side < 0, force: true, soft: true, exact: true, rot: 0 }); d.solids.push({ type: 'circle', ...p, r: LOGS, h: 0.25, cast: 0 }); d.reserve(p.x, p.z, 1); d.alone(p.x, p.z, 0.7); d.guard(p, 6); }
  if (m.him) more.him = at2({ x: x + m.him[0], z: z + m.him[1] }); if (m.stool) { const l = rests(m, best); more.stool = at2(l[0]); for (const e of l) { d.reserve(e.x, e.z, e.r + 0.3); d.alone(e.x, e.z, e.r); } d.guard(l[0], 6); }
  for (const e of two) { d.reserve(e.x, e.z, e.r + FREE); d.alone(e.x, e.z, e.r + 0.25); d.guard(e, 6); }
  for (const [id, bx, bz, s] of by) { d.put(id, bx, bz, { s, flip: side < 0, force: true, soft: !shape(id).seg, exact: true, rot: 0 }); if (shape(id).seg) for (const k of s > 1.2 ? [-0.8, 0, 0.8] : [0]) { d.reserve(bx + k * s, bz, 0.9); d.guard({ x: bx + k * s, z: bz }, s > 1.2 ? 6 : 4); } }      // what is that long must be seen from one end to the other
  if (m.two) {
    const r = makeRng(hash(d.node.seed, 911)); more.seats = two.map((e) => d.solids.push({ type: 'circle', ...at2(e), r: e.r, h: 0.9, cast: 0.25 }) - 1);
    for (const e of two) d.spawns.push({ type: 'gueux', ...at2(e), yaw: r2(-e.k * TURNED), group: 'players', trigger: 'wake', weapon: '', pose: 'plays_out', look: villager(r, 'reaper'), still: true, up: WAKES });
  }
  if (m.one) {
    const e = two.at(-1), turned = m.one[2]; more.seats = [d.solids.push({ type: 'circle', ...at2(e), r: e.r, h: 0.9, cast: 0.25 }) - 1]; d.put('stool', e.x - Math.sin(turned) * UNDER, e.z - Math.cos(turned) * UNDER, { s: 0.86, force: true, soft: true, exact: true, rot: 0 });
    d.spawns.push({ type: 'gueux', ...at2(e), yaw: turned, group: 'mother', trigger: 'wake', weapon: '', pose: 'lulls_out', look: MOTHER, still: true, up: ['lulls_up', LULLS.up] });
  }
  if (m.lit) { const [y, radius, intensity, off = 0.34, aside = 0] = m.lit, wall = d.under && S, far = wall ? 0.75 : off; d.light('candles', x + Math.sin(yaw) * far + aside * side, z + Math.cos(yaw) * far, { y, radius, intensity: intensity * (wall ? 0.6 : 1) }); more.light = d.lights.length - 1; }
  for (const [u, v, o] of m.smokes || []) d.smoke(x + Math.cos(yaw) * u + Math.sin(yaw) * v, z - Math.sin(yaw) * u + Math.cos(yaw) * v, { ...o, blown: true }); if (m.glows) { const [u, v, o] = m.glows; d.light('embers', x + Math.cos(yaw) * u + Math.sin(yaw) * v, z - Math.sin(yaw) * u + Math.cos(yaw) * v, o); }
  if (m.pale) { const [y, radius, intensity, far, aside] = m.pale; d.light('moon', x + Math.sin(yaw) * far + Math.cos(yaw) * aside, z + Math.cos(yaw) * far - Math.sin(yaw) * aside, { y, radius, intensity, far: true }); }
  d.splat.dab(x + (S ? 0 : side * 0.12), z + (S ? 0.45 : 0.16), S || m.long || m.two ? 1.35 : m.body > 0.2 ? 0.95 : 1.15, BARE[biome], 0.92, d.noise, 1.35, S ? 0 : side * -0.3);
  return (d.marks.meet = { key, ...at2(best), yaw: r2(yaw), side: best.side, at: at2(at), solid, ...more });
}

// What is left of a wall, and what somebody has painted on it.
const PAINTED = { body: 0, near: 1.1, front: true, shuts: { id: 'fresco', wide: [2, 2], step: 0.1, seg: [-1.75, 1.75, 0.28, 0.25], leaf: 0 } };
function fresco(d) {
  let best = null; for (const tight of [1, 0.7, 0.4]) { for (const l of d.lanes) best = against(d, l, PAINTED, tight, best); if (best) break; } if (!best) return; const { x, z, at } = best, { step, seg: [a, b, back, r] } = PAINTED.shuts, zw = z - step - back;
  d.wall([[x + a, zw], [x - 0.6, zw], [x + 0.6, zw], [x + b, zw]], { h: 2.75, t: r * 2, ruin: 0.14 }); if (d.node.whole) d.pictures = 'fresque'; d.hang(d.node.whole ? 'fresco_whole' : 'fresco', x, zw + r, 0, { force: true, y: 0.42, s: 1 });
  for (const k of [-1.2, 0, 1.2]) { d.reserve(x + k, z + 0.1, 0.9); d.guard({ x: x + k, z }, 6); d.alone(x + k, z + 0.6, 0.8); } for (const p of best.path || []) d.reserve(p.x, p.z, 0.6);
  d.splat.dab(x, z + 0.4, 1.4, BARE[d.node.biome], 0.8, d.noise, 1.4); d.marks.fresque = { ...at2(best), at: at2(at) };
}

// A grave that was paid for: his is the nearest to the way, and all the others are behind it. Where there is no room left for it he does without them.
const TOMB = { body: 0.62, near: 1.15, front: true }, OTHERS = 8;
function tomb(d) {
  let best = null; const looks = () => { for (const tight of [1, 0.7, 0.4]) { for (const l of d.lanes) best = seat(d, l, TOMB, tight, best); if (best) break; } }; looks(); if (!best) { const all = d.props; d.props = all.filter((p) => !little(p)); looks(); d.props = all; if (best) sweeps(d, best, 1.3); }
  if (!best) { const { x, z } = d.at(0.5); best = { x, z, side: 1, at: { x, z: z + 1 } }; } const { x, z, side, at } = best, flip = side < 0, k = flip ? -1 : 1;
  buries(d, x, z, { flip, rod: false }); d.reserve(x, z, 1.05); d.reserve(at.x, at.z, 0.5); for (const p of best.path || []) d.reserve(p.x, p.z, 0.6); d.alone(x, z, 0.85); d.alone(at.x, at.z, 0.4); d.guard({ x, z }, 9);
  rows(d, { x: x - side * 0.75, z: z + 0.25 }, side, OTHERS, makeRng(hash(d.node.seed, 877))); d.marks.tomb = { ...at2(best), side, at: at2(at), flip, head: at2({ x: x + HEAD[0] * k, z: z + HEAD[1] }) };
}

// A chest that is shut, beside the way.
function locks(d) {
  let best = null; for (const tight of [1, 0.7, 0.4]) { for (const l of d.lanes) best = seat(d, l, LOCK, tight, best); if (best) break; } if (!best) return; const { x, z, side, at } = best, flip = side < 0;
  d.put('chest', x, z, { s: 1, flip, force: true, exact: true, live: true, rot: 0 }); d.reserve(x, z, LOCK.body + FREE); d.reserve(at.x, at.z, 0.5); d.alone(x, z, LOCK.body + 0.2); d.alone(at.x, at.z, 0.4); d.guard({ x, z }, 8);
  d.splat.dab(x + side * 0.15, z + 0.2, 1.05, BARE[d.node.biome], 0.8, d.noise, 1.3, side * -0.3); d.marks.lock = { id: 'chest', ...at2(best), flip };
}

// Would one not see something as low as a chest there? A stone, a bush or the roots of a tree would stand before it.
export const covered = (d, x, z) => d.props.some((p) => { const q = shape(p.id), k = p.s || 1; return p.wall === undefined && !p.y && (q.crown || q.h > 0.3) && Math.abs(p.x - x) < (q.crown ? q.foot * 2 : q.w / 2) * k + 0.35 && p.z > z - 0.2 && p.z < z + Math.min(1.1, q.h * k) * 1.11 + 0.1; });
// How far the land goes on from there, on the side o. Where it is a rock that stops it, and not the void, it never ends.
const ends_at = (d, x, z, o) => { for (let t = 0.6; t < 3; t += 0.1) if (d.depth(x + o * t, z) <= 0) return d.up?.(x + o * (t + 0.5), z) > 0 ? 9 : t; return 9; };
// The best place beside this way: open ground, in plain sight, not in the middle of where one fights.
function seat(d, lane, m, tight, best) {
  const { r, entry, exits, marks: { loot }, landmark: L } = d, far = (p, x, z) => Math.hypot(p.x - x, p.z - z), core = d.clearings[0];
  for (const [a, b] of tight < 1 ? PARTS : [PARTS[0]]) for (let u = a; u < b; u += 0.4 / lane.total) { const q = d.at(u, lane); for (const o of [-1, 1]) for (const out of OUT) {
    const x = q.x + q.nx * o * out, z = q.z + q.nz * o * out, w = nearestOnPath(x, z, lane, _w), side = w.x > x ? 1 : -1, look = m.front ? SOUTH : LOOK, [ax, az] = m.stands || [look[0] * m.near, look[1] * m.near], at = { x: x + side * ax, z: z + az }, sea = m.rim ? ends_at(d, x, z, -side) : 0;
    if (m.rim && (sea < RIM[0] || sea > RIM[1])) continue; if (far(entry, x, z) < DOOR || exits.some((e) => far(e, x, z) < EXIT) || (loot && far(loot, x, z) < LOOT) || (L && far(L, x, z) < SUBJECT * tight)) continue;
    if (d.exact(x, z) < 1.35 + m.body || d.depth(x, z) < m.body + 0.24 || d.depth(at.x, at.z) < 0.45 || !d.clear(x, z, m.body) || d.bumps(x, z, m.body + 0.25, tight) || d.bumps(at.x, at.z, 0.3, tight) || d.gap(x, z) < 0.55 * tight || d.gap(at.x, at.z) < 0.42) continue;
    if (ends(m, { x, z, side }).some((e) => far(entry, e.x, e.z) < DOOR || exits.some((p) => far(p, e.x, e.z) < EXIT) || (loot && far(loot, e.x, e.z) < 1.2) || (L && far(L, e.x, e.z) < SUBJECT * tight * 0.8) || d.depth(e.x, e.z) < e.r + 0.12 || !d.clear(e.x, e.z, e.r) || d.bumps(e.x, e.z, e.r + 0.15, tight) || d.gap(e.x, e.z) < e.r + 0.2 * tight || d.veiled(e.x, e.z, 0.9) > 0.34)) continue;
    if (rests(m, { x, z }).some((e) => far(entry, e.x, e.z) < DOOR - 0.6 || exits.some((p) => far(p, e.x, e.z) < EXIT - 0.6) || (loot && far(loot, e.x, e.z) < 1.2) || d.depth(e.x, e.z) < e.r + 0.1 || !d.clear(e.x, e.z, e.r) || d.bumps(e.x, e.z, e.r + 0.1, tight) || d.gap(e.x, e.z) < e.r || d.veiled(e.x, e.z, 0.5) > 0.2)) continue;
    if (m.sits?.r) { const bx = x - Math.sin(Math.atan2(side * look[0], look[1])) * m.sits.back, bz = z - look[1] * m.sits.back, f = shape(m.sits.id).foot; if (d.depth(bx, bz) < 0.2 || !d.clear(bx, bz, m.sits.r) || d.bumps(bx, bz, f, tight) || d.gap(bx, bz) < 0.6 * tight || d.hides(bx, bz, m.sits.id, m.sits.s, side < 0) > 6) continue; }
    if (m.fire) { const fx = x + m.fire[0] * side, fz = z + m.fire[1]; if (d.depth(fx, fz) < 0.6 || !d.clear(fx, fz, 0.4) || d.bumps(fx, fz, 0.45, tight) || d.gap(fx, fz) < 0.7 * tight) continue; }
    if (m.digs && !dug(d, x + m.digs[0] * side, z + m.digs[1], tight)) continue;
    if (d.spawns.some((s) => far(s, x, z) < 1.6) || (m.low && covered(d, x, z))) continue; const hid = d.veiled(x, z, m.body > 0.2 ? 1.2 : 0.6); if (hid > 0.34) continue; const path = m.front ? walk(d, lane, m, { x, z, side }, at, tight) : []; if (!path) continue;
    const v = Math.abs(w.d - 2.1) * 1.2 + hid * 6 + (core ? Math.max(0, 1 - far(core, x, z) / core.r) * 3 : 0) + Math.max(0, Math.abs(x) - d.W / 2 + 2.4) * 0.8 + (m.digs && side > 0 ? 0.8 : 0) + (m.rim ? Math.abs(sea - RIM[2]) * 2.4 + (d.spit ? far(d.spit, x, z) * 1.6 : 0) : 0) + r.next() * 1.1; if (!best || v < best.v) best = { v, x, z, yaw: Math.atan2(side * look[0], look[1]), side, at, path };
  } }
  return best;
}
// Set into the wall that this place has left bare for it (crypte.js).
function into(d, lane, m, tight, best) {
  const q = d.sealed; if (!q || best) return best; const { x } = q, z = q.z + m.shuts.step + 0.05, side = nearestOnPath(x, z, lane, _w).x > x ? 1 : -1, at = { x: x + side * 0.12, z: z + m.near };
  return d.depth(at.x, at.z) < 0.4 || d.bumps(at.x, at.z, 0.35, tight) || d.gap(at.x, at.z) < 0.42 ? null : { v: 0, x, z, yaw: 0, side, at, path: walk(d, lane, m, { x, z, side }, at, tight) || [] };
}
// How far a large thing goes on both sides of the point one stops before, x to the right. By steps a body does not get through.
const spans = ({ wide: [l, r] }, side) => (side > 0 ? [-l, r] : [-r, l]), along = (S, side, lost = 0.7, step = 1.2) => { const [l, r] = spans(S, side), a = l + lost, b = r - lost, n = Math.max(1, Math.ceil((b - a) / step - 1e-6)); return b <= a ? [(l + r) / 2] : Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
// Something large, that looks at us, or somebody with her back against it: it may stand half in the woods, never on the way.
function against(d, lane, m, tight, best) {
  const { r, entry, exits, marks: { loot }, landmark: L } = d, far = (p, x, z) => Math.hypot(p.x - x, p.z - z), core = d.clearings[0], lies = d.abyss ? 0.1 : -1.3, S = m.shuts, deep = S.seg[2] + 0.02, near = BESIDE + Math.max(S.wide[1], m.wall ? m.wall[1] + 0.37 : 0);
  for (const [a, b] of tight < 1 ? PARTS : [PARTS[0]]) for (let u = a; u < b; u += 0.4 / lane.total) { const q = d.at(u, lane); for (const o of [-1, 1]) for (const out of WIDE) {
    const x = q.x + o * (near + out), { z } = q, w = nearestOnPath(x, z, lane, _w), side = w.x > x ? 1 : -1, at = m.front ? { x: x + side * 0.12, z: z + m.near } : { x: x + side * 0.5 * m.near, z: z + 0.86 * m.near }, zb = z - S.step - deep, [left, right] = spans(S, side);
    if (w.d > MOST || far(entry, x, z) < DOOR || exits.some((e) => far(e, x, z) < EXIT + 0.8) || (loot && far(loot, x, z) < LOOT + 0.9) || (L && far(L, x, z) < (SUBJECT + 1.2) * tight)) continue;
    if (d.props.some((p) => p.wall === undefined && !p.y && Math.abs(p.x - x) < CLEAR[0] && p.z > z - 1 && p.z < z + CLEAR[1] && shape(p.id).h > 0.35)) continue;                     // one has to see it, and to come to it
    if (d.depth(x, z) < (m.body ? 0.6 : 0.05) || d.depth(at.x, at.z) < 0.45 || !d.clear(x, z, m.body) || d.bumps(x, z, m.body + 0.25, tight) || d.bumps(at.x, at.z, 0.35, tight) || d.gap(x, z) < 0.5 * tight || d.gap(at.x, at.z) < 0.45) continue;
    if (along(S, side, EDGE, 0.75).some((k) => d.depth(x + k, zb) < lies || !d.clear(x + k, zb, 0.45) || d.bumps(x + k, zb, 0.6, tight) || d.gap(x + k, zb) < 0.7 * tight)) continue;
    if ((m.room || []).some(([a2, b2, e]) => { const X = x + a2 * side, Z = z + b2; return d.depth(X, Z) < lies + 0.3 || !d.clear(X, Z, e) || d.bumps(X, Z, e, tight) || d.gap(X, Z) < e * tight; })) continue;
    if (m.wall && [0, 1].some((i) => !d.clear(x + m.wall[i] * side, z + m.wall[2], 0.24))) continue;
    if (d.spawns.some((s) => far(s, x, z) < 1.6 || (s.x > x + left - 0.4 && s.x < x + right + 0.4 && Math.abs(s.z - zb) < 1.35))) continue; const hid = Math.max(d.veiled(x, z, 1.5), d.veiled(x - 1.1, z - S.step, 1.2) * 0.6, d.veiled(x + 1.1, z - S.step, 1.2) * 0.6), hides = S.id ? d.hides(x - S.leaf * side, z - S.step, S.id, S.s ?? 1, side < 0) : 0; if (hid > 0.34 || hides > 9) continue;
    const path = m.front ? walk(d, lane, m, { x, z, side }, at, tight) : []; if (!path) continue;
    const v = Math.abs(w.d - Math.max(LEAST, near + 0.05)) * 1.1 + hid * 6 + hides * 0.12 + (core ? Math.max(0, 1 - far(core, x, z) / core.r) * 2 : 0) + r.next() * 0.9; if (!best || v < best.v) best = { v, x, z, yaw: 0, side, at, path };
  } }
  return best;
}
