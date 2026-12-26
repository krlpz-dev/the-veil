// Somebody follows behind all this, with what he has picked up on his back. He sits down beside the way and lays out what he sells.
//   marks.trader   { x, z, yaw, side, pack, cloth, candle, light, from, to }
//     x, z, yaw    where he sits, and where he looks: towards the way, and towards whoever watches
//     side         +1 or -1, from him to the way      pack, cloth, candle: his load, that stands behind him; what lies in front of him; his light
//     who          somebody else than the old man (src/data/dealer.js): nothing stands behind that one
//     light        which light of the place is his candle      from, to: the solids that go when he goes
import { exact as Math } from '../core/exact.js';
import { nearestOnPath } from './geom.js';
import { shape } from './shapes.js';

const FROM = [0.6, 0.9], EARLIER = [0.24, 0.6], CLOSE = [2.3, 2.7, 3.1, 3.6, 4.2, 4.9, 5.6];   // which part of the way: after what waits there, if he can. By a fire: so many metres from it
const FAR = [2.1, 2.4, 2.7, 3.1, 3.5], FARTHER = [1.8, 1.95, ...FAR, 3.9, 4.3], AHEAD = 1.12, BEHIND = 0.74, ASIDE = 0.3;   // metres: from the way to him; from him to the middle of his cloth, and to his load
const BODY = 0.32, LOAD = 0.3, WARES = 0.42, CLOTH = 0.6, DOOR = 7, OUT = 3.4, WAY = 1.2, WORKS = 1.15;               // the room each of them needs; metres from where one comes in, from where one goes out; what the way needs on both sides, and whoever does something there
const r2 = (v) => Math.round(v * 1000) / 1000, at2 = (p) => ({ x: r2(p.x), z: r2(p.z) });

export function trader(d) {
  const { marks } = d, who = d.node.trader === true ? undefined : d.node.trader, from = d.solids.length, shut = []; d.flood(0.4); const { near } = d; let best = null, swept = false;
  const looks = (ways) => { for (const tight of ways) { for (const l of d.lanes) best = seat(d, l, tight, best, shut); if (best) return; } };
  for (let n = 0; n < 6; n++) {
    best = null; swept = false; looks([1, 0.75, 0.5, 0.3]);
    if (!best) { const all = d.props; d.props = all.filter((p) => !little(p)); looks([0.5, 0.2]); d.props = all; swept = !!best; }              // no room is left beside the way: he sits down where only grass and pebbles are, and pushes them aside
    if (!best) return null; const { pack, cloth, side } = best, r = Math.min(WARES, off(d, cloth) - WAY); d.solids.length = from;
    d.solids.push({ type: 'circle', ...at2(best), r: BODY, h: 1.2, cast: 0.24 }, ...(who ? [] : [{ type: 'circle', ...at2(pack), r: LOAD, h: 1.45, cast: 0.3 }]));      // lower than what villagers strike
    if (r > 0.12) d.solids.push({ type: 'circle', ...at2(cloth), r: r2(r), h: 0.1, cast: 0 });                                              // nobody walks over what he sells, unless the way is that narrow
    d.flood(0.4); const open = SPOTS.some(([a, b]) => d.reached(cloth.x + side * a, cloth.z + b) && d.gap(cloth.x + side * a, cloth.z + b) > 0.28); d.near = near; if (open) break; shut.push(best);         // he has closed the only way to his own cloth, or nobody could kneel there: somewhere else
  }
  const { x, z, yaw, side, pack, cloth } = best, candle = { x: x + side * 0.6, z: z - 0.3 }; if (swept) for (const [q, m] of [[best, 0.45], [pack, 0.4], [cloth, 0.75]]) sweeps(d, q, m);
  d.light('candles', candle.x, candle.z, { y: 0.5, radius: 4.4, intensity: 1.15 }); d.reserve(x, z, 0.9); d.reserve(cloth.x, cloth.z, 0.85);
  return (marks.trader = { ...(who && { who }), ...at2(best), yaw: r2(yaw), side, pack: at2(pack), cloth: at2(cloth), candle: at2(candle), light: d.lights.length - 1, from, to: d.solids.length });
}
// How far from the nearest way.
const off = (d, p) => Math.min(...d.lanes.map((l) => nearestOnPath(p.x, p.z, l, _v).d)), _v = {};

// Stops nobody, hides nothing, and nothing hangs on it.
export const little = (p) => { const q = shape(p.id); return !q.solid && !q.crown && q.h < 0.75 && !p.y && p.wall === undefined; };
export function sweeps(d, { x, z }, m) { for (let i = d.props.length; i--;) { const p = d.props[i]; if (!little(p) || Math.hypot(p.x - x, p.z - z) > m + shape(p.id).foot * p.s * 0.5) continue; d.props.splice(i, 1); for (const s of d.solids) if (s.prop > i) s.prop--; } }

// The best place beside this way: in plain sight, nothing on it, and near enough to be on the picture of somebody who only walks past.
function seat(d, lane, tight, best, shut) {
  const { r, entry, exits, marks: { fire, loot }, landmark: L } = d, far = (p, x, z) => Math.hypot(p.x - x, p.z - z), k0 = tight < 1 ? 0.75 : 1, last = tight < 0.3, by = last ? 0.2 : 0;
  for (const [x, z] of fire ? around(fire, last) : along(d, lane, tight < 1 ? [FROM, EARLIER] : [FROM], last)) {
    const w = nearestOnPath(x, z, lane, _w), side = w.x > x ? 1 : -1, fx = side * 0.722, fz = 0.692, cloth = { x: x + fx * AHEAD, z: z + fz * AHEAD }, pack = { x: x - side * ASIDE, z: z - BEHIND }; if (w.d > (last ? FARTHER : FAR).at(-1) + 0.3 || Math.abs(w.x - x) < 0.5) continue;
    if (shut.some((q) => far(q, x, z) < 0.5) || far(entry, x, z) < DOOR || exits.some((e) => far(e, x, z) < OUT || far(e, cloth.x, cloth.z) < OUT - 0.6) || (loot && far(loot, x, z) < 1.7 * k0)) continue;
    if (fire ? far(fire, cloth.x, cloth.z) < 1.5 : L && far(L, x, z) < 1.8 * k0) continue;
    if (off(d, { x, z }) < WAY + BODY || off(d, pack) < WAY + LOAD || (tight >= 0.75 && off(d, cloth) < WAY + WARES) || d.spawns.some((s) => far(s, x, z) < WORKS || far(s, pack.x, pack.z) < WORKS || far(s, cloth.x, cloth.z) < WORKS)) continue;
    if (d.depth(x, z) < 0.5 - by || d.depth(pack.x, pack.z) < 0.35 - by || d.depth(cloth.x, cloth.z) < 0.55 - by || !d.clear(x, z, BODY) || !d.clear(pack.x, pack.z, LOAD)) continue;
    if (d.bumps(x, z, 0.42, tight) || d.bumps(pack.x, pack.z, 0.4, tight) || d.bumps(cloth.x, cloth.z, CLOTH, tight) || d.gap(x, z) < 0.42 * tight || d.gap(pack.x, pack.z) < 0.34 * tight || d.gap(cloth.x, cloth.z) < 0.5 * tight) continue;
    if (!SPOTS.some(([a, b]) => d.reached(cloth.x + side * a, cloth.z + b))) continue;                             // somebody has to be able to stand on the other side of it
    const hid = Math.max(d.veiled(x, z, 1.25), d.veiled(cloth.x, cloth.z, 0.3), d.veiled(pack.x, pack.z, 1.7) * 0.7); if (hid > (tight > 0.6 ? 0.2 : last ? 0.6 : 0.4)) continue;
    const v = Math.abs(w.d - 2.6) * 1.1 + hid * 6 + Math.max(0, Math.abs(x) - d.W / 2 + 2) * 0.8 + (fire ? Math.abs(far(fire, x, z) - 3.5) * 0.6 : 0) + r.next() * 0.8;
    if (!best || v < best.v) best = { v, x, z, yaw: Math.atan2(fx, fz), side, cloth, pack };
  }
  return best;
}
const _w = {}, SPOTS = [[0.9, 0.35], [0.35, 0.95], [1.1, 0]];
function* along(d, lane, parts, last) { for (const [a, b] of parts) for (let u = a; u < b; u += (last ? 0.25 : 0.5) / lane.total) { const q = d.at(u, lane); for (const o of [-1, 1]) for (const m of last ? FARTHER : FAR) yield [q.x + q.nx * o * m, q.z + q.nz * o * m]; } }
function* around({ x, z }, last) { const n = last ? 72 : 40; for (let i = 0; i < n; i++) for (const m of last ? [...CLOSE, 6.2, 6.8] : CLOSE) { const a = (i * 2 * Math.PI) / n; yield [x + Math.sin(a) * m, z + Math.cos(a) * m]; } }
