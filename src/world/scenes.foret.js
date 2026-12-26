// Forest: what people left in the clearing, and the people themselves. Every scene is a small picture composed round C {x, z, r, side}, seen from the south.
// Who left this here, doing what? One second must be enough. Nothing that belongs in a house stands outside, except between what is left of its walls.
// idea: two scenes that say the same thing never come in the same run. people: some of the dead lie there (folk.js); the first place of a run has none, so that the first silhouette is an enemy.
import { exact as Math } from '../core/exact.js';
import { TAU } from '../core/mathx.js';
import { arc, clipped, line } from './masonry.js';
import { PEN, SILL, swung } from '../anim/pen.js';
import { camp } from './camps.js';
import { folk, rows, gaze } from './folk.js';
import { leads } from './donjon.js';
import { slab } from './geom.js';

const ring = (d, id, n, x, z, rx, rz, a0, o = {}) => { const out = []; for (let k = 0; k < n; k++) { const a = a0 + (k * TAU) / n + d.r.range(-0.12, 0.12), p = d.put(id, x + Math.cos(a) * rx, z + Math.sin(a) * rz, { gap: 0.6, ...o }); if (p) out.push(p); } return out; };
const lamp = (d, ...at) => { for (let i = 0; i < at.length; i += 2) { const p = d.post(at[i], at[i + 1]); if (p) return p; } return null; };
const wax = (d, x, z, s = 1, light = false) => { const p = d.put('candles', x, z, { gap: 0.12, s, hide: 40 }); if (p && light) { d.light('candles', p.x, p.z, { radius: 4.2, intensity: 0.9 }); d.lit = true; } return p; };
// n lengths of a fence, one after the other, going down to the right (k = 1) or to the left (k = -1).
const rail = (d, id, x, z, n, k) => { const u = 1.16, v = id === 'fence' ? -0.64 : 0.7, f = id === 'fence' ? -k : k; for (let i = 0; i < n; i++) d.put(id, x + k * u * i, z + Math.abs(v) * i, { gap: 0.25, s: 1, flip: f < 0, hide: 12 }); };
// Candles on a table, and their light.
export const onTable = (d, p, h = 0.8, s = 0.8) => { d.put('candles', p.x, p.z + 0.02, { force: true, y: h * p.s, s, flip: false }); d.light('candles', p.x, p.z + 0.15, { y: 1.45, radius: 4.8, intensity: 1.05 }); d.lit = true; };
// Hangs something on the face, turned to us, of one of these walls. Null when none of them is there or high enough.
export function onWall(d, walls, id, x, y, s = 1, tall = 2, o = null) {
  for (const w of walls) if (w && w.h * (1 - w.ruin * 0.4) > tall) for (let i = 1; i < w.path.length; i++) { const a = w.path[i - 1], b = w.path[i], u = (x - a[0]) / (b[0] - a[0] || 1e-6); if (u >= 0 && u <= 1 && Math.abs(b[1] - a[1]) < Math.abs(b[0] - a[0]) * 0.25) return d.hang(id, x, a[1] + (b[1] - a[1]) * u + w.t / 2, 0, { force: true, y, s, ...o }); }
  return null;
}

const HELD = { hung_a: 1.48, hung_b: 1.41, hung_c: 1.48, hung_d: 1.41, hung_top: 1.5 };                 // metres from their feet to the rope

const KNIFE = [0.163, 0.115, 0.163, 0.152, 0.163, 0.152, 0.152, 0.163, 0.167, 0.148];            // how wide each figure is, cut with a knife (tools/env_lands.py)
const FEET = 0.98;                                                                      // metres from the ashes to the feet of those who sleep round them
// The nave that is not there: metres from its middle to its side walls, to its end and to its front, to the side door; how high it was; half the width of the side door, and of the one in front.
const NAVE = { wide: 3.15, end: 4.2, front: 4.6, door: -1.9, high: 6, out: 0.65, in: 1 };

export const SCENES = {
  // The lake of the White Lady. It is never drawn, and it is not composed round a clearing: src/world/lac.js.
  lac: { kinds: [], run() {} },
  // The tracks that leave the path, in the snow, and the clearings they go to. Never drawn either: src/world/traces.js.
  traces: { kinds: [], run() {} },
  // One immense oak. Somebody sat down against it, for a moment.
  chene: { kinds: ['solitude', 'silence', 'embuscade', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side, id = r.pick(['tree_oak_a', 'tree_oak_b']), f = s < 0;
    const t = d.put(id, C.x + s * C.r * 0.36, C.z - C.r * 0.3, { s: 1.28, hide: 40, gap: 0.3, flip: f }) || d.put(id, C.x + s * C.r * 0.8, C.z - C.r * 0.4, { s: 1.2, hide: 60, gap: 0.3, flip: f });
    if (!t) return; d.landmark = { x: t.x - s * 1.2, z: t.z + 1 };
    d.decal('roots_flat', t.x, t.z + 0.5, 6); splat.dab(t.x, t.z + 0.5, 2.7, 1, 0.75, d.noise, 1.25); splat.dab(t.x, t.z, 3.2, 2, 0.5, d.noise, 1.3);
    d.put('corpse_seated', t.x - s * 1.45, t.z + 1.05, { s: 1, gap: 0.1, flip: s > 0, exact: true }); d.put('mushrooms', t.x + s * 1.3, t.z + 1.1, { gap: 0.2 }); d.put('fern_green', t.x + s * 2.0, t.z + 0.7, { gap: 0.4 }); d.put('bundle', t.x - s * 0.5, t.z + 1.5, { gap: 0.2 });
    lamp(d, t.x - s * 2.3, t.z + 0.5, t.x + s * 2.4, t.z + 1.2, t.x + s * 0.9, t.z + 2.2); d.put('bush_red', t.x - s * 3.4, t.z - 0.1, { gap: 0.4 });
  } },
  // He has dug one for each of them. He is standing in the last.
  tombes: { people: true, kinds: ['solitude', 'silence', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side, p = d.first('grave_man', [[C.x + s * C.r * 0.3, C.z + C.r * 0.08], [C.x + s * C.r * 0.5, C.z], [C.x + s * C.r * 0.7, C.z - C.r * 0.05]], { s: 1.05, gap: 0.4, hide: 40, flip: s > 0 }) || d.first('grave_open', [[C.x + s * C.r * 0.6, C.z]], { gap: 0.4, hide: 40 }); d.landmark = p || { x: C.x, z: C.z - C.r * 0.5 };
    const x = p ? p.x : C.x + s * 1.5, z = p ? p.z : C.z; splat.dab(x, z, 1.7, 1, 0.9, d.noise, 1.3);
    for (const [q, n, u] of [[-2.0, 4, -1.7], [-3.5, 4, -1.2]]) for (let k = 0; k < n; k++) { const g = d.set(k === 2 ? 'grave_b' : 'grave_a', x + s * (u + k * 1.2), z + q + r.range(-0.06, 0.06), { gap: 0.4, hide: 40, s: r.range(0.94, 1.04), flip: s < 0 }); if (g) splat.dab(g.x, g.z + 0.75, 0.72, 1, 0.75, d.noise, 1.5, 1.57); }
    lamp(d, x - s * 1.55, z - 0.75, x + s * 1.7, z - 0.4, x - s * 1.4, z + 0.9); rail(d, 'iron_fence', x + s * 0.2, z - 4.9, 3, s); rail(d, 'iron_fence', x - s * 0.96, z - 4.9, 1, -s); d.put('bundle', x + s * 1.5, z + 0.75, { gap: 0.3 });
  } },
  // They came out by themselves, all but one, and went the same way.
  dedans: { idea: 'tombes', kinds: ['solitude', 'silence', 'embuscade', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side, x0 = C.x + s * C.r * 0.12, z0 = C.z + 0.3; let n = 0;
    for (const [a, b] of [[0.3, 1.5], [2.2, 0.7], [0.5, -1.1], [2.4, -1.9]]) {
      const p = d.set('grave_burst', x0 + s * a, z0 + b, { gap: 0.4, hide: 40, s: r.range(0.94, 1.02), flip: s > 0 }); if (!p) continue; if (!n++) d.landmark = p;
      d.set(r.chance(0.5) ? 'grave_a' : 'grave_b', p.x + s * 0.15, p.z - 1.0, { gap: 0.05, hide: 40, s: 0.98 }); splat.dab(p.x, p.z + 0.1, 1.35, 1, 0.9, d.noise, 1.25); d.decal('drag_marks', p.x - s * 0.95, p.z - 0.5, 2.5, { rot: -Math.PI / 2 + s * 0.35 + r.range(-0.12, 0.12), alpha: 0.95 });
    }
    const g = d.set('grave_a', x0 + s * 3.7, z0 - 0.6, { gap: 0.4, hide: 40, s: 1.05 }); if (g) { splat.dab(g.x, g.z + 0.7, 0.8, 1, 0.7, d.noise, 1.5, 1.57); wax(d, g.x - s * 0.1, g.z + 0.45, 0.9, true); }
    lamp(d, x0 - s * 0.7, z0 - 2.6, x0 + s * 1.3, z0 + 2.4); d.landmark ||= { x: x0, z: z0 };
  } },
  // A cart that did not reach the village. He died unloading it.
  charrette: { people: true, kinds: ['solitude', 'meute', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, p = d.first('cart', [[C.x + s * C.r * 0.4, C.z - C.r * 0.3], [C.x + s * C.r * 0.58, C.z - C.r * 0.2], [C.x + s * C.r * 0.74, C.z]], { s: 1.08, gap: 0.3, hide: 60, flip: s > 0, exact: true }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.3, 2.1, 1, 0.85, d.noise, 1.7); splat.dab(p.x - s * 0.6, p.z + 1.1, 1.3, 3, 0.7, d.noise, 1.6);
    folk(d, [['body', 0, 0]], p.x - s * 0.6, p.z + 1.25, s > 0, { side: s, gap: 0.1 }); for (const [a, b] of [[0.5, 1.45], [-1.9, 1.75], [1.5, 0.95]]) d.put('bundle', p.x + s * a, p.z + b, { gap: 0.25 }); d.put('corpse_lying', p.x + s * 1.6, p.z + 1.9, { gap: 0.4 });
    d.decal('drag_marks', p.x + s * 1.5, p.z + 1.4, 3, { rot: r.range(-0.3, 0.3) }); d.decal('stain', p.x + s * 1.6, p.z + 1.9, 2); lamp(d, p.x - s * 1.7, p.z - 0.6, p.x + s * 1.9, p.z - 0.5);
  } },
  // Woodcutters. The pile is neat, the work is not finished.
  coupe: { at: [0.45, -0.35, 1.3], kinds: ['solitude', 'meute', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side; let k = 0;
    for (const [x, z] of [[0.42, -0.2], [0.84, 0.12], [0.02, -0.72], [-0.62, -0.62], [0.55, 0.62]]) { const p = d.put('stump', C.x + s * C.r * x, C.z + C.r * z, { s: r.range(0.92, 1.18), gap: 0.7, hide: 40 }); if (p) { splat.dab(p.x, p.z, 1.05, 1, 0.65, d.noise); if (k++ === 0) d.landmark = p; } }
    for (const [x, z] of [[0.3, -0.62], [0.36, -0.8], [0.42, -0.98]]) d.put('log', C.x + s * C.r * x, C.z + C.r * z, { gap: 0.25, flip: s < 0 }); d.put('firewood', C.x + s * C.r * 0.66, C.z - C.r * 0.34, { gap: 0.3, hide: 20 }); d.put('mushrooms', C.x + s * C.r * 0.84, C.z + C.r * 0.3, { gap: 0.3 });
    d.put('bundle', C.x + s * C.r * 0.74, C.z - C.r * 0.08, { gap: 0.3 }); lamp(d, C.x + s * C.r * 0.12, C.z - C.r * 0.42, C.x + s * C.r * 0.95, C.z - C.r * 0.5);
  } },
  // Standing stones, all turned towards the same puddle.
  steles: { kinds: ['silence', 'embuscade', 'solitude', 'page', 'meute'], run(d, C, splat) {
    const { r } = d, n = r.int(4, 5); d.landmark = { x: C.x, z: C.z - C.r * 0.5 };
    splat.dab(C.x, C.z, C.r * 0.5, 3, 0.95, d.noise, 1.15); d.decal('puddle', C.x, C.z, C.r * 0.62);
    ring(d, 'stele_eye', n, C.x, C.z, C.r * 0.76, C.r * 0.7, r.range(0, 1), { hide: 40, s: r.range(1.05, 1.25) }); wax(d, C.x + C.side * C.r * 0.42, C.z - C.r * 0.5, 1, true);
    if (d.node.kind === 'page') page(d, C, splat);
  } },
  // They stand round a hole in the ground, and have been standing there for a long time: nothing grows under their feet any more. What they had with them is where they put it down (game/circle.js).
  cercle: { kinds: [], run(d, C, splat) {
    const { r } = d, s = C.side, R = 3.1, x = C.x + s * Math.max(0, C.r - R - 0.75), z = C.z, soil = earth(d); d.marks.circle = { x, z, r: R }; d.landmark = { x, z }; d.bare = true;
    d.alone(x, z, R + 0.7); splat.dab(x, z, R + 0.9, soil, 0.95, d.noise, 1.05); splat.dab(x, z, R * 0.62, 2, 0.5, d.noise, 1.2); d.decal('stain', x, z, 3.4, { alpha: 0.8 });
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + r.range(-0.1, 0.1); splat.dab(x + Math.sin(a) * R, z + Math.cos(a) * R, 0.6, soil, 1, d.noise, 1.2); } for (const a of [2.2, 4.1]) d.decal('drag_marks', x + Math.sin(a) * (R + 1), z + Math.cos(a) * (R + 1), 2.4, { rot: a, alpha: 0.8 });
    for (const k of [0, 1, 2, 3, 4, 5]) d.guard({ x: x + Math.sin(k * 1.047) * R, z: z + Math.cos(k * 1.047) * R }, 5); d.reserve(x, z, R + 0.55);
    for (const [id, a] of [['shoes', 0.5], ['clothes_folded', 0.95], ['bundle', 5.6], ['shoes', 2.5]]) d.set(id, x + s * Math.sin(a) * (R + 1.1), z + Math.cos(a) * (R + 1.1), { gap: 0.1, hide: 40, s: 1 });
    for (const [a, l] of [[0.75, 1], [2.75, 0], [4.6, 1], [5.9, 0]]) { const p = d.set('candles', x + s * Math.sin(a) * (R + 0.55), z + Math.cos(a) * (R + 0.55), { force: true, hide: 40, s: r.range(0.85, 1) }); if (p && l) { d.light('candles', p.x, p.z, { radius: 5, intensity: 1 }); d.lit = true; } }
    lamp(d, x - s * (R + 1.3), z - R * 0.9, x + s * R * 0.7, z - R - 1.2, x - s * 0.4, z - R - 1.5);
  } },
  // Snow, a clearing, and nothing to hide behind: src/game/pack.js.
  loups: { kinds: [], at: [0, 0, 5], run(d, C) {
    const { r } = d, x = Math.round(C.x * 100) / 100, z = Math.round(C.z * 100) / 100; d.snow = 1; d.bare = true; d.marks.pack = { x, z, r: 3.6 }; d.landmark = { x, z }; d.alone(x, z, 5); d.reserve(x, z, 4.6); d.guard({ x, z }, 14);
    d.decal('stain', x + 0.3, z - 0.2, 2.6, { alpha: 0.9 }); for (const a of [r.range(0, 2), r.range(2.5, 4.5)]) d.decal('drag_marks', x + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4, 2, { rot: a, alpha: 0.7 });
  } },
  // A great oak, and a score of people hanging from it. The lowest of them can be reached, the highest hangs from a rope made fast to the trunk (game/tree.js).
  pendus: { kinds: [], run(d, C, splat) {
    const { r } = d, s = C.side, S = 1.5, x = C.x + s * 0.5, z = C.z - C.r * 0.62, t = d.set('tree_oak_a', x, z, { s: S, force: true, exact: true, flip: s < 0 }); d.landmark = { x, z: z + 1.4 }; d.bare = true; d.alone(x, z + 1, 4.6); d.quiet = true;
    d.decal('roots_flat', x, z + 0.6, 7); splat.dab(x, z + 0.8, 3.6, 1, 0.8, d.noise, 1.2); splat.dab(x, z, 4.4, 2, 0.5, d.noise, 1.2); const hung = [], ids = ['hung_a', 'hung_b', 'hung_c', 'hung_d'], room = (X, Z, q) => hung.every((h) => Math.hypot(h.x - X, (h.z - Z) * 0.8) > q);
    const hang = (id, X, Z, y, o) => { const p = { id, x: X, z: Z, y, flip: r.chance(0.5), ...o }, top = y + (HELD[id] || 1.45) + 0.34; hung.push(p); d.hang('hemp', X, Z - 0.03, 0, { force: true, y: top, s: 1 }); return p; }, gifts = r.shuffle(['purse', 'purse', 'purse', 'ring', 'ring', 'arm', 'other', 'other']);
    for (let k = 0; k < 260 && hung.length < 8; k++) { const X = x + r.range(-4.5, 4.5), Z = z + r.range(1.7, 5.4); if (Math.hypot(X - x, Z - z) < 1.9 || Math.hypot(X - x - s * 0.55, Z - z - 1.75) < 1.7 || d.depth(X, Z) < 0.8 || d.gap(X, Z) < 0.5 || d.toLane(X, Z) < 0.75 || !room(X, Z, 1.45)) continue; hang(ids[hung.length % 4], X, Z, r.range(0.85, 1.25), { to: { x: X, z: Z + 0.12 }, gift: gifts[hung.length] }); }
    const low = hung.length; for (let k = 0; k < 200 && hung.length < low + 11; k++) { const X = x + r.range(-4.6, 4.6), Z = z + r.range(0.7, 3.2), y = r.range(2.3, 4.3); if (d.depth(X, Z) < 0.4 || hung.slice(low).some((h) => Math.hypot(h.x - X, h.y - y) < 1)) continue; hang(ids[(hung.length * 3 + 1) % 4], X, Z, y); }
    hang('hung_top', x + s * 0.25, z + 1.5, 5.1, { to: { x: x + s * 0.55, z: z + 1.75 } }); d.hang('hemp', x + s * 0.5, z + 1.22, 0, { force: true, y: 0.85, s: 1 }); d.reserve(x + s * 0.55, z + 1.75, 0.8);
    d.marks.tree = { x, z, hung }; for (const h of hung.slice(0, low)) d.reserve(h.x, h.z, 0.6); lamp(d, x - s * 2.6, z + 1.6, x + s * 3, z + 1.8, x - s * 3.4, z + 2.6); for (const [a, b] of [[-1.9, 2.4], [2.3, 3.1]]) d.decal('stain', x + a, z + b, 1.5, { alpha: 0.7 });
  } },
  // An iron cage beside the path. They brought something to sit on.
  gibet: { idea: 'gibet', people: true, kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = d.first('cage', [[C.x + s * C.r * 0.3, C.z - C.r * 0.5], [C.x + s * C.r * 0.5, C.z - C.r * 0.42], [C.x + s * C.r * 0.66, C.z - C.r * 0.3]], { s: 1.2, gap: 0.3, hide: 60, flip: s > 0 }); if (!p) { d.landmark = { x: C.x, z: C.z }; return; } d.landmark = p;
    const [u, v] = gaze(s > 0); splat.dab(p.x - u * 1.2, p.z - v * 1.2, 2.2, 1, 0.8, d.noise, 1.2); d.put('bones', p.x - s * 0.35, p.z + 0.4, { gap: 0.1 }); d.decal('stain', p.x - s * 0.4, p.z + 0.3, 1.6);
    folk(d, [['body', 0, -1.15], ['body', 0.05, -0.1], ['body', -0.05, 1.0], ['body', -1.15, 0.45]], p.x - u * 1.6, p.z - v * 2.6, s > 0, { side: s }); lamp(d, p.x + s * 1.3, p.z + 0.5, p.x - s * 1.6, p.z - 0.4);
  } },
  // A woman of stone under a veil of stone. Somebody died before her.
  voile: { idea: 'genoux', people: true, kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = d.first('statue_veiled', [[C.x + s * C.r * 0.2, C.z - C.r * 0.5], [C.x + s * C.r * 0.45, C.z - C.r * 0.42], [C.x + s * C.r * 0.62, C.z - C.r * 0.2], [C.x - s * C.r * 0.6, C.z - C.r * 0.3]], { s: 1.18, gap: 0.3, hide: 60, flip: s < 0 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.9, 1.9, 1, 0.8, d.noise, 1.3); wax(d, p.x - 0.75, p.z + 0.55); wax(d, p.x + 0.72, p.z + 0.62, 0.85); wax(d, p.x - 0.3, p.z + 0.85, 0.8); d.light('candles', p.x, p.z + 0.85, { radius: 4.6, intensity: 0.95 }); d.lit = true;
    folk(d, [['body', 0, 0]], p.x - s * 0.75, p.z + 1.75, s > 0, { side: s }); d.put('bowls', p.x + s * 0.45, p.z + 1.15, { gap: 0.1 }); d.put('bush_red', p.x + 1.8, p.z - 0.1, { gap: 0.5 }); d.put('bush_red', p.x - 1.7, p.z - 0.6, { gap: 0.4 }); d.put('fern_green', p.x - 1.7, p.z + 0.3, { gap: 0.4 });
  } },
  // They came here together, and a few of them are still there.
  genoux: { idea: 'genoux', people: true, at: [0.34, -0.05, 1.9], kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, f = s > 0, [u, v] = gaze(f), x = C.x + s * C.r * 0.34, z = C.z - C.r * 0.05; splat.dab(x, z, 2.5, 1, 0.85, d.noise, 1.15); splat.dab(x + u * 2.2, z + v * 2.2, 1.5, 1, 0.7, d.noise, 1.4, Math.atan2(v, u));
    const { people, ...m } = rows(d, ['body'], [3, 4, 3], x + u * 1.1, z + v * 1.1, f, { step: 1.02, deep: 1.18, side: s }); splat.dab(m.x - u * 1.1, m.z - v * 1.1, 2, 1, 0.8, d.noise, 1.1);
    d.landmark = people[0] || { x, z };
    lamp(d, x + u * 1.6 - s * 1.7, z + v * 1.6 - 0.2, x + u * 2.6, z + v * 2.6 + 0.6, x - s * 1.8, z + 1.6); void r;
  } },
  // They died beside the well.
  puits: { idea: 'puits', people: true, kinds: ['silence', 'embuscade', 'solitude'], run(d, C, splat) {
    const s = C.side, f = s > 0, p = d.first('well', [[C.x + s * C.r * 0.3, C.z - C.r * 0.48], [C.x + s * C.r * 0.5, C.z - C.r * 0.42], [C.x + s * C.r * 0.7, C.z - C.r * 0.3]], { s: 1.08, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.4, 1.9, 3, 0.85, d.noise, 1.25); splat.dab(p.x - s * 0.1, p.z + 2.9, 1.4, 1, 0.8, d.noise, 1.7, 1.45); d.decal('puddle', p.x - s * 1.1, p.z + 0.75, 1.6);
    const q = (k) => [p.x + s * (0.1 - 0.16 * k), p.z + 1.45 + k * 1.02]; for (let k = 0; k < 4; k++) folk(d, [['body', 0, 0]], ...q(k), f); d.put('bucket', p.x - s * 0.95, p.z + 1.5, { gap: 0.15 });
    lamp(d, p.x - s * 1.5, p.z - 0.35, p.x + s * 1.6, p.z + 0.5); rail(d, 'fence', p.x + s * 1.2, p.z - 1.5, 2, s); d.put('grass_a', p.x + s * 1.1, p.z + 0.9, { gap: 0.2 });
  } },
  // Three broken walls, and a meal still laid.
  repas: { idea: 'table', people: true, at: [0.42, -0.3, 1.7], kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, f = s > 0, x = C.x + s * C.r * 0.42, z = C.z - C.r * 0.3, L = (a, b, c, e, o) => clipped(d, line(x + s * a, z + b, x + s * c, z + e, 0.45), { t: 0.5, min: 0.7, edge: true, ...o });
    const back = L(-1.9, -1.95, 2.5, -2.05, { h: 2.7, ruin: 0.45, tall: true }); L(2.5, -2.05, 2.65, 1.7, { h: 1.7, ruin: 0.6 }); L(2.65, 1.7, 1.3, 1.85, { h: 0.65, ruin: 0.4 }); L(-1.9, -1.95, -1.95, -1.0, { h: 1.5, ruin: 0.5 });
    splat.dab(x + s * 0.3, z, 2.4, 1, 0.9, d.noise, 1.15); const p = d.first('table_long', [[x + s * 0.35, z - 0.35], [x + s * 0.8, z - 0.3]], { s: 1, gap: 0.2, hide: 40, flip: f }); d.landmark = p || { x, z }; if (!p) return;
    onTable(d, p); folk(d, [['body', 0, 0]], p.x - s * 0.32, p.z + 1.08, f, { gap: 0.01, side: s }); folk(d, [['body', 0, 0]], p.x + s * 1.75, p.z + 0.7, f, { gap: 0.05 });
    onWall(d, back, 'coats', x + s * 0.5, 0.85, 0.95); d.put('barrel', x + s * 2.0, z - 1.3, { gap: 0.2, hide: 20 }); d.put('bucket', x + s * 1.9, z + 1.15, { gap: 0.2 }); d.put('rubble_a', x - s * 2.3, z + 0.4, { gap: 0.4 }); d.put('bush_red', x + s * 3.3, z + 0.4, { gap: 0.4 });
  } },
  // The washing is still out, and the one who was hanging it. It has been dry for a long time.
  linge: { people: true, at: [0.34, -0.3, 1.6], kinds: ['silence', 'solitude'], run(d, C, splat) {
    const s = C.side, f = s > 0, x = C.x + s * C.r * 0.34, z = C.z - C.r * 0.3, wall = clipped(d, line(x - s * 1.2, z - 2.5, x + s * 2.7, z - 2.6, 0.45), { h: 2.5, t: 0.5, ruin: 0.55, tall: true, min: 1.2, edge: true }); clipped(d, line(x + s * 2.7, z - 2.6, x + s * 2.85, z - 0.7, 0.45), { h: 1.3, t: 0.5, ruin: 0.6, min: 0.7, edge: true });
    const p = d.set('clothesline', x, z, { s: 1.15, gap: 0.3, hide: 40, flip: f }); d.set('clothesline', x + s * 1.75, z - 0.85, { s: 1.1, gap: 0.1, hide: 40, flip: f }); d.landmark = p || { x, z };
    folk(d, [['body', 0, 0]], x + s * 0.25, z + 0.75, f, { gap: 0.02 }); d.put('bucket', x - s * 0.75, z + 0.95, { gap: 0.1 }); d.put('clothes_folded', x + s * 1.05, z + 0.7, { gap: 0.1 }); onWall(d, wall, 'window_bars', x + s * 0.6, 1.0, 0.85);
    splat.dab(x + s * 0.4, z + 0.2, 1.9, 1, 0.75, d.noise, 1.5, s * 0.4); lamp(d, x - s * 1.6, z - 0.7, x + s * 2.2, z + 0.7);
  } },
  // Low water. An old boat with a hole in its side lies on the mud, and somebody died beside it.
  bord: { people: true, at: [0.3, -0.15, 1.9], kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d, s = C.side, x = C.x + s * C.r * 0.32, z = C.z - C.r * 0.15; d.dead = 3;
    for (const [a, b, q] of [[0.2, -1.6, 2.3], [1.5, -2.2, 1.8], [-0.9, -2.3, 1.6], [0.6, -3.2, 1.6]]) splat.dab(x + s * a, z + b, q, 3, 1, d.noise, 1.35, r.range(-0.3, 0.3)); for (const [a, b, q] of [[0, -1.7, 2.9], [1.5, -2.1, 2.5], [-1.1, -2.4, 2.1], [0.7, -3.3, 2.2], [2.6, -2.9, 1.8]]) d.decal('puddle', x + s * a, z + b, q, { alpha: 1 });
    let p = null; for (const [a, b] of [[0.9, -0.25], [1.3, -0.1], [0.6, 0.1], [1.7, -0.5]]) if ((p = d.set('boat', x + s * a, z + b, { s: 1.08, gap: 0.1, hide: 40, flip: s < 0 }))) break; const q = p || { x: x + s * 0.9, z: z - 0.25 }; d.landmark = q;
    d.decal('drag_marks', q.x - s * 0.2, q.z + 0.9, 2.8, { rot: s * 0.5, alpha: 0.9 }); splat.dab(q.x, q.z + 0.4, 1.6, 1, 0.85, d.noise, 1.7, -s * 0.4); folk(d, [['body', 0, 0]], q.x - s * 2.15, q.z + 0.25, s < 0, { gap: 0.01 }); d.put('bucket', q.x - s * 1.35, q.z + 1.0, { gap: 0.1 }); lamp(d, q.x + s * 1.9, q.z - 0.6, q.x + s * 1.7, q.z + 1.0);
    for (const [a, b, id] of [[-2.1, -2.0, 'grass_b'], [2.9, -1.7, 'fern_green'], [1.9, -4.0, 'log'], [-0.6, -3.7, 'grass_a'], [3.2, -3.4, 'thorn_dead']]) d.put(id, x + s * a, z + b, { gap: 0.3 });
  } },
  // Low water across the path, stones to cross it, somebody who did not cross.
  gue: { kinds: ['embuscade', 'meute', 'solitude'], run(d, C, splat) {
    const { r } = d, a = r.range(0.16, 0.34) * r.sign(), W = d.W / 2 + 1, z0 = C.z + r.range(-0.3, 0.6), at = (x) => z0 + Math.tan(a) * (x - C.x) + d.noise(x, 3, 4, 7) * 0.8; d.landmark = { x: C.x + C.side * 1.5, z: at(C.x + C.side * 1.5) };
    for (let x = -W; x <= W; x += 0.85) splat.dab(x, at(x), r.range(1.0, 1.35), 3, 1, d.noise, 1.2, a); for (let x = -W + 0.5; x < W; x += r.range(1.1, 1.7)) d.decal('puddle', x, at(x) + r.range(-0.2, 0.2), r.range(1.7, 2.5), { rot: a });
    for (let x = -W; x <= W; x += r.range(0.8, 1.5)) d.put(r.pick(['grass_b', 'grass_a', 'boulders_b', 'fern_green', 'grass_b', 'roots']), x, at(x) + r.sign() * r.range(1.2, 1.6), { gap: 0.6, s: r.range(0.8, 1.1) });
    const q = d.lanes[0].reduce((b, p) => (Math.abs(p[1] - at(p[0])) < Math.abs(b[1] - at(b[0])) ? p : b)); for (const k of [-1, 0, 1]) d.put('slab', q[0] + r.range(-0.35, 0.35), q[1] + k * 0.8, { gap: 0.5, s: 0.72 });
    const c = C.x + C.side * C.r * 0.3; d.put('corpse_lying', c, at(c) + 0.2, { gap: 0.2 }); d.put('bundle', c - C.side * 1.2, at(c) + 1.35, { gap: 0.3 }); d.put('log', c + C.side * 1.8, at(c + C.side * 1.8) - 0.4, { gap: 0.3, s: 1.15 }); lamp(d, c + C.side * 0.6, at(c) - 1.7, c - C.side * 0.9, at(c) - 1.8);
  } },
  // A shelter for those who hunt, on four posts, and its ladder drawn up. The dead stand at the foot of it: they know that there is somebody inside (garrison.js: below, src/game/above.js).
  affut: { kinds: ['embuscade'], run(d, C, splat) {
    const four = [[-1.02, 0], [1.2, 0], [-1.04, -1.55], [1.23, -1.55]], p = besides(d, C, 'blind', -1, four.map((q) => [...q, 0.1]), [2.45, 2.65, 2.85, 3.1, 3.4, 3.8, 4.2], [[0.1, 0.5], [0.1, 1.1], [1.6, 0.6], [-1.4, 0.6]], { gap: 0.2 }), m = p.flip ? -1 : 1; d.landmark = { x: p.x, z: p.z - 0.4 };
    const posts = four.map(([a, b]) => ({ x: p.x + m * a, z: p.z + b })); for (const q of posts) d.solids.push({ type: 'circle', ...q, r: 0.1, h: 2.4, cast: 0.1 }); d.marks.hide = { x: p.x, z: p.z, m, posts }; d.reserve(p.x + m * 0.1, p.z - 0.7, 1.45); d.reserve(p.x + m * 0.1, p.z + 0.6, 0.95);
    splat.dab(p.x, p.z - 0.3, 2.3, 1, 0.95, d.noise, 1.35); splat.dab(p.x, p.z - 0.5, 1.5, 3, 0.7, d.noise, 1.5); d.put('bones', p.x - m * 2.1, p.z + 0.5, { gap: 0.1 }); d.put('corpse_seated', p.x + m * 2.35, p.z - 0.55, { s: 1, gap: 0.1, flip: m > 0, exact: true }); lamp(d, p.x + m * 1.95, p.z + 0.75, p.x - m * 1.9, p.z + 1.0);
  } },
  // A first name cut in the bark of each tree, one after the other as one goes on. The newest are the lowest. Whoever cut them is under the last one.
  ecorces: { kinds: ['solitude', 'silence'], run(d, C, splat) {
    const { r } = d, l = d.lanes[0]; let k = C.side; d.landmark = { x: C.x, z: C.z }; d.limit -= NAMES + 1;                    // the names come last: names()
    // two by two, one a little behind the other: the crown of a tree hides whatever stands three metres behind it
    for (const u of [0.17, 0.38, 0.6, 0.81]) {
      k = -k; const q = d.at(u, l); for (const e of [k, -k]) { const at = (o, z) => d.set(r.pick(['tree_oak_a', 'tree_oak_a', 'tree_yew']), q.x + e * (q.w + o), q.z + z, { s: r.range(0.92, 1.02), hide: 26, gap: 0.2, flip: r.chance(0.5) }), t = at(0.85, 0) || at(1.2, -0.3) || at(1.6, 0); if (!t) continue; const o = Math.abs(t.x - q.x) - q.w, z = t.z - q.z, two = [t, at(o + 1.5, z - 2.0) || at(o + 1.7, z - 1.6) || at(o + 0.4, z - 2.3)].filter(Boolean);
        for (const p of two) { d.guard({ x: p.x, z: p.z }, 16); splat.dab(p.x, p.z + 0.3, 1.5, 1, 0.75, d.noise, 1.3); } wax(d, t.x - e * 0.7, t.z + 0.75, 1, true); break; }
    }
  }, after(d) { names(d); } },
  // Nothing is left of it above the grass but the feet of its walls. The way goes in by the door, up to the altar, and out by the side.
  // What is not there any more still stops the light (Draft.absent), and the service goes on (src/game/absent.js).
  nef: { form: 'sentier', idea: 'genoux', kinds: ['silence', 'solitude'], road: { uc: 0.46, house: [NAVE.wide, NAVE.end, NAVE.front], leads: (x, z, s) => [[x, z + 5.7, 1.9], [x, z + 4, 1.5], [x, z + 1.4, 1.5], [x + s * 0.3, z - 0.5, 1.4], [x + s * NAVE.wide, z + NAVE.door, 1.1], [x + s * 4.75, z - 3.4, 1.7], [x + s * 4.5, z - 5.7, 1.9]] },
    floor(F, C) { F.add(slab(C.x, C.z + 0.25, 4.9, 6.5), 0.6); },
    run(d, C, splat) {
      const { r } = d, { x, z, side: s } = C, { x0, x1, z0, z1 } = C.house, D = z + NAVE.door, H = NAVE.high, w = NAVE.out, lay = (id, px, pz, o) => d.put(id, px, pz, { s: 1, force: true, exact: true, flip: r.chance(0.5), ...o });
      // what one sees: across, along, the two thresholds, the beds of the columns, what is left of the floor
      const across = () => r.pick(['footing', 'footing_b']), along = () => r.pick(['footing_v', 'footing_w']), here = s > 0 ? x1 : x0, there = s > 0 ? x0 : x1;
      for (const [a, k] of [[-1.92, 1], [1.92, 1], [-2.75, 0.5], [2.75, 1]]) if (r.chance(k)) lay(across(), x + a, z1); for (const [a, k] of [[-2.35, 1], [-0.78, 1], [0.8, 0.8], [2.35, 1]]) if (r.chance(k)) lay(across(), x + a, z0);
      for (const [b, k] of [[3.65, 1], [1.97, 1], [0.27, 0.75], [-1.43, 1], [-3.15, 1]]) if (r.chance(k)) lay(along(), there, z + b); for (const [b, k] of [[3.65, 1], [1.95, 0.8], [0.25, 1], [-3.35, 1]]) if (r.chance(k)) lay(along(), here, z + b);
      lay('sill', x, z1 + 0.02, { flip: false }); lay('sill_v', here, D, { flip: false }); const beds = [[-1, 3], [1, 3], [-1, 1.35], [1, 1.35], [-1, -0.3], [1, -0.3], [-s, -1.95]].map(([a, b]) => [x + a * 1.78, z + b]); for (const [a, b] of beds) lay('plinth', a, b, { s: 0.84 });
      for (const [a, b] of [[0.06, 3.55], [-0.12, 2.1], [0.1, 0.75], [s * 0.95, -0.72], [s * 2.1, -1.45]]) lay('slab', x + a, z + b, { s: r.range(0.66, 0.78) });
      // what the light still finds: walls with their windows, and columns
      const face = 0.27, wall = (ax, az, bx, bz, h = H) => ({ type: 'seg', x1: ax, z1: az, x2: bx, z2: bz, r: 0.04, h }), side = (X, holes) => { const l = []; let at = z1; for (const [mid, half, low] of holes) { l.push(wall(X, at, X, mid + half)); if (low) l.push(wall(X, mid + half, X, mid - half, low)); at = mid - half; } l.push(wall(X, at, X, z0)); return l; };
      const lit = [2.15, 0.5].map((b) => [z + b, 0.42, 0.3]), k = there < here ? 1 : -1; d.absent = [...side(there - k * face, [...lit, [z - 1.15, 0.42, 0.3]]), ...side(here + k * face, [...lit, [D, w]]), wall(x0 - face, z1 + face, x - NAVE.in, z1 + face), wall(x + NAVE.in, z1 + face, x1 + face, z1 + face), wall(x0 - face, z0 - face, x1 + face, z0 - face), ...beds.map(([a, b]) => ({ type: 'circle', x: a, z: b, r: 0.25, h: H }))];
      // whom one hears, and what one must not go through
      const p = lay('altar', x, z - 3.05, { s: 0.92 }); onTable(d, p, 0.98, 0.9); Object.assign(d.lights.at(-1), { radius: 12, intensity: 2.3, y: 1.7 }); d.landmark = { x: p.x, z: p.z };
      d.marks.nef = { x: p.x, z: p.z, box: { x0, x1, z0, z1 }, walls: [[x0, z1, x - NAVE.in, z1], [x + NAVE.in, z1, x1, z1], [x0, z0, x1, z0], [there, z0, there, z1], [here, z1, here, D + w], [here, D - w, here, z0]], seats: [[-s * 0.25, -1.62], [-s * 1.15, -1.2], [-s * 0.95, 0.35]].map(([a, b]) => ({ x: x + a, z: z + b })) };
      splat.dab(x, z - 1.2, 2.3, 1, 0.6, d.noise, 1.2); splat.dab(x, z + 2.4, 1.5, 1, 0.45, d.noise, 1.1); splat.dab(there + s * 0.6, z - 0.4, 1.3, 2, 0.8, d.noise, 1.4, 1.57); d.decal('leaves_brown', there + s * 0.9, z + 0.6, 2.2, { alpha: 0.8 }); d.decal('leaves_brown', here - s * 0.8, z + 3.4, 1.9, { alpha: 0.7 });
      for (const [id, a, b] of [['fern_green', x0 + 0.5, z0 + 0.55], ['fern_bronze', x1 - 0.5, z0 + 0.5], ['grass_b', x0 - 0.45, z + 2.8], ['grass_a', x1 + 0.45, z + 1.2], ['fern_bronze', there - s * 0.5, z - 2.2], ['grass_b', x1 + 0.3, z1 + 0.35], ['grass_a', x0 - 0.3, z1 + 0.4], ['mushrooms', there + s * 0.45, z - 0.7]]) d.put(id, a, b, { gap: 0.2, hide: 40, s: r.range(0.7, 0.95) });
      for (let a = x0; a <= x1 + 0.1; a += 1.05) for (let b = z0; b <= z1 + 0.1; b += 1.1) d.samples.push([a, b, 3]); for (const b of [3.6, 1.2, -1.2]) d.alone(x, z + b, 1.3); d.alone(here, D, 1.1); d.alone(x, z1 + 0.9, 1.1); d.guard({ x: here + s * 1.3, z: D - 0.4 }, 9);
    } },
  // How far it is. Somebody has corrected it with a knife, and somebody after him. The last number is the one that counts: it goes up with every place that has been walked, in all the lives there were.
  borne: { kinds: ['solitude', 'silence', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, at = [2.1, 2.35, 2.7, 3.1].flatMap((m) => [-0.3, -0.1, 0.12, -0.5, 0.35].map((k) => { const z = C.z + C.r * k; return [d.at(d.uAt(z)).x + s * m, z]; })), o = { s: 1.06, gap: 0.2, flip: false };
    const p = d.first('mile', at, { ...o, hide: 20, wide: 0 }) || d.first('mile', at, { ...o, hide: 90, wide: 0 }) || d.put('mile', ...at[8], { ...o, force: true }); d.landmark = p;
    const far = 7 + Math.max(5, d.meta?.road?.n || 0), then = [r.range(0.12, 0.3), r.range(0.45, 0.75)].map((k) => 7 + Math.round((far - 7) * k)), cut = (n, y, size) => { const l = [...String(n)].map(Number), w = l.reduce((t, i) => t + KNIFE[i] + 0.03, -0.03), k = Math.min(size, 0.66 / w) * p.s; let x = p.x - (w * k) / 2; for (const i of l) { d.hang('num_' + i, x + (KNIFE[i] * k) / 2, p.z + 0.015, 0, { y: y * p.s, s: k, flip: false, force: true }); x += (KNIFE[i] + 0.03) * k; } return w * k; };
    const hand = [0, 1, 2].map(() => [r.range(-0.015, 0.015), r.chance(0.5)]), strike = (y, w) => { const [a, flip] = hand.pop(); d.hang('num_cut', p.x + a, p.z + 0.03, 0, { y: y * p.s, s: w / 0.62, flip, force: true }); }, others = d.props.length; strike(1.29, 0.55);
    if (then[0] < then[1]) strike(1.09, cut(then[0], 1.02, 0.78) + 0.13); strike(0.85, cut(then[1], 0.77, 0.8) + 0.13); cut(far, 0.4, 1.12); d.limit += d.props.length - others - 12;        // however many figures there are, the rest of the place is the same
    splat.dab(p.x, p.z + 0.5, 1.5, 1, 0.9, d.noise, 1.3); d.put('slab', p.x - s * 0.75, p.z + 0.62, { gap: 0.05, s: 0.72 }); d.put('slab', p.x - s * 1.75, p.z + 0.95, { gap: 0.05, s: 0.66 }); d.put('grass_b', p.x + s * 0.62, p.z + 0.1, { gap: 0.1, s: 0.8 }); d.put('fern_green', p.x + s * 1.25, p.z - 0.35, { gap: 0.3, s: 0.85 }); d.put('mushrooms', p.x + s * 0.7, p.z + 0.7, { gap: 0.2 });
    d.alone(p.x, p.z + 1.05, 0.62); lamp(d, p.x - s * 0.95, p.z + 0.35, p.x + s * 1.05, p.z + 0.55, p.x + s * 1.3, p.z + 0.9, p.x - s * 1.2, p.z + 0.1); d.guard(p, 16);
  } },
  // Nine crows on the ground, in a ring, and nothing in the middle. They do not mind anybody (src/game/crowring.js). The leaves have not fallen there either.
  corbeaux: { kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d, s = C.side, z = C.z - 0.3, R = 1.5, x = d.at(d.uAt(z)).x + s * 2.6; d.landmark = { x, z }; d.marks.ring = { x: Math.round(x * 1000) / 1000, z, r: R, n: 9, a: r.range(0, 0.7) };
    splat.dab(x, z, R + 0.75, 1, 1, d.noise); splat.dab(x, z, R * 0.7, 1, 1, d.noise); for (let k = 0; k < 13; k++) { const a = (k / 13) * TAU + r.range(-0.1, 0.1), m = R + r.range(1.25, 1.6); splat.dab(x + Math.cos(a) * m, z + Math.sin(a) * m, r.range(0.75, 1), 2, 0.95, d.noise, 1.3, a + 1.57); } for (const [a, m, q] of [[0.5, 2.5, 2.3], [2.4, 2.6, 2.5], [3.6, 2.4, 2.1], [5.2, 2.5, 2.4]]) d.decal(r.pick(['leaves_brown', 'leaves_red']), x + Math.cos(a) * m, z + Math.sin(a) * m, q, { alpha: 0.85 });
    d.light('moon', x, z + 0.3, { y: 1.7, radius: 5, intensity: 1.7, far: true }); d.reserve(x, z, R + 0.9); d.alone(x, z, R + 0.35); for (const [a, b] of [[0, 0], [-1.2, 0.6], [1.2, 0.6], [0, 1.4], [0, -1.2]]) d.guard({ x: x + a, z: z + b }, 12); lamp(d, x + s * 2.9, z - 2.3, x - s * 4.7, z - 1.6, x + s * 2.4, z + 3);
  } },
  // The fire is dead, and they lie round it like the spokes of a wheel, their feet to the ashes. Two are not there any more. In a place that is not quiet, the others are not either (Garrison.star).
  etoile: { people: true, form: 'sentier', road: { radius: { silence: 5, solitude: 5, embuscade: 5.2 } }, kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, z = C.z, on = (deg, m) => { const a = (deg * Math.PI) / 180; return [x + s * Math.cos(a) * m, z + Math.sin(a) * m]; }; let x = d.at(d.uAt(z)).x + s * 3.2;
    for (let k = 0; k < 8 && d.toLane(...on(198, FEET + 0.62)) < 1.58; k++) x += s * 0.08;                  // where the way bends towards them, they lie further from it
    const fire = d.put('campfire', x, z, { s: 0.95, force: true, out: true, exact: true, flip: s < 0 }); d.landmark = { x, z };
    d.decal('ash', x, z + 0.05, 2.1, { alpha: 0.9 }); splat.dab(x, z, 1.1, 1, 1, d.noise, 1.2); const bed = (a, k) => { for (const [m, q] of [[1.25, 0.34], [1.75, 0.42], [2.25, 0.38], [2.62, 0.24]]) splat.dab(...on(a, m), q, 1, k, d.noise, 1.5, (s > 0 ? a : 180 - a) * Math.PI / 180); }; for (const a of [-18, 54, 198]) bed(a, 0.5); for (const a of [-90, 126]) bed(a, 1);
    d.put('blankets', ...on(-90, 2.35), { gap: 0.05, s: 0.72, hide: 40 }); d.put('bag', ...on(126, 2.75), { gap: 0.05, s: 0.8, hide: 40, flip: s < 0 });
    d.marks.star = { x, z, rays: [-18, 198, 54].map((a) => { const [px, pz] = on(a, FEET); return { x: px, z: pz, yaw: Math.atan2(x - px, z - pz) }; }) };
    d.put('bowls', ...on(18, 0.95), { gap: 0.05, s: 0.9 }); d.put('bundle', ...on(-52, 2.5), { gap: 0.2, s: 0.95 }); d.put('bucket', ...on(-130, 1.15), { gap: 0.05, s: 0.85, flip: s < 0 }); d.put('firewood', ...on(90, 2.9), { gap: 0.3, hide: 30, s: 0.9 });
    lamp(d, ...on(-54, 1.5), ...on(-126, 1.8), ...on(18, 2.2), ...on(-54, 2.9)); for (const a of [-90, -18, 54, 126, 198]) d.alone(...on(a, 1.8), 0.95); for (const [a, m] of [[0, 0], [-90, 1.8], [126, 1.8], [198, 1.8], [54, 1.8], [-18, 1.8]]) d.guard({ x: on(a, m)[0], z: on(a, m)[1] }, 7);
  } },
  // One has closed on a boot, which somebody has laced again. The others lie open under the leaves, and they still work (src/game/traps.js).
  piege: { kinds: ['solitude', 'silence', 'embuscade', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side, f = s < 0, p = d.first('trap_boot', [[C.x + s * C.r * 0.18, C.z - C.r * 0.1], [C.x + s * C.r * 0.34, C.z - C.r * 0.2], [C.x + s * C.r * 0.5, C.z]], { s: 1.12, gap: 0.2, hide: 40, flip: f }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.1, 1.5, 1, 0.9, d.noise, 1.3); d.decal('leaves_brown', p.x + s * 0.5, p.z + 0.3, 1.9); d.decal('stain', p.x, p.z + 0.06, 1.1, { alpha: 0.8 }); lamp(d, p.x + s * 1.35, p.z - 0.85, p.x - s * 1.3, p.z - 0.8, p.x + s * 1.9, p.z + 0.6); d.put('stump', p.x + s * 2.3, p.z - 1.2, { gap: 0.4 });
    d.marks.traps = traps(d, p, d.node.kind === 'silence' ? 3 : 5);
  } },
  // Three ladders, one above the other, against a dead tree. The last one is out of sight (src/game/above.js).
  echelles: { kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d, l = d.lanes[0], out = d.exits[0].z; let p = null;
    for (const u of [0.86, 0.82, 0.9, 0.78, 0.74]) { const q = d.at(u, l); for (const e of [q.x > 0 ? -1 : 1, q.x > 0 ? 1 : -1]) for (const w of [0.95, 1.3, 1.7]) if (!p && q.z - out < 5.4) p = d.set('climb_0', q.x + e * (q.w + w), q.z - 0.3, { s: 1, gap: 0.3, hide: 60, flip: e < 0 }); if (p) break; }
    if (!p) { const q = d.at(0.86, l), e = q.x > 0 ? -1 : 1; p = d.put('climb_0', q.x + e * (q.w + 1.1), q.z - 0.3, { s: 1, force: true, flip: e < 0 }); }
    d.landmark = { x: p.x, z: p.z + 0.6 }; for (const [i, y] of [[1, 4.4], [2, 8.8], [3, 13.2]]) d.put('climb_' + i, p.x, p.z, { s: 1, y, force: true, flip: p.flip }); d.marks.climb = { x: p.x, z: p.z, m: p.flip ? -1 : 1 };
    d.decal('roots_flat', p.x, p.z + 0.35, 4.6); splat.dab(p.x, p.z + 0.4, 2.0, 1, 0.9, d.noise, 1.25); const m = p.flip ? -1 : 1; d.put('bundle', p.x + m * 1.5, p.z + 0.7, { gap: 0.1, s: 1 }); lamp(d, p.x - m * 1.7, p.z + 0.8, p.x + m * 1.9, p.z + 0.5, p.x - m * 2.2, p.z + 0.2);
  } },
  // A great oak on its side, its roots in the air. The hole it has left goes deep, and somebody has cut steps in it.
  arrache: { kinds: ['solitude', 'silence', 'embuscade', 'meute'], run(d, C, splat) {
    const p = besides(d, C, 'steps_oak', 1, [[-1, -0.12, 0.5], [-0.1, 0.27, 0.5], [0.86, 0.66, 0.5], [0.75, -0.95, 0.62]], [2.5, 2.8, 3.1, 3.4, 3.8, 4.2], [[-1.5, 0]], { gap: 0.05 }), f = p.flip, m = f ? -1 : 1;
    const n = (a, b) => [p.x + m * a, p.z + b]; d.landmark = { x: p.x, z: p.z }; d.put('oak_down', ...n(1.45, -1.05), { s: 1, force: true, flip: f }); for (const a of [1.4, 2.8, 4.2]) d.guard({ x: p.x + m * a, z: p.z - 0.9 }, 5);
    d.solids.push({ type: 'seg', x1: n(-1.0, 0)[0], z1: n(0, -0.12)[1], x2: n(0.86, 0)[0], z2: n(0, 0.66)[1], r: 0.5, h: 0.05 }, { type: 'circle', x: n(0.75, 0)[0], z: n(0, -0.95)[1], r: 0.62, h: 0.5, cast: 0.2 }); d.lone.push([p.x, p.z, 1.7]); leads(d, ...n(-1.2, 0.1), 'gouffre', 1);
    splat.dab(...n(0, 0.1), 2.6, 1, 1, d.noise, 1.4); splat.dab(...n(1.2, -0.8), 1.9, 1, 0.9, d.noise, 1.4); splat.dab(...n(-1.9, 0.5), 1.1, 1, 0.8, d.noise, 1.5); lamp(d, ...n(-2.15, 0.75), ...n(2, 1.35), ...n(-2.1, -0.5));
  } },
  // A dead tree hung with shoes, by the hundred. The lowest ones are the smallest.
  souliers: { idea: 'souliers', kinds: ['silence', 'solitude', 'embuscade', 'meute'], run(d, C, splat) {
    const s = C.side, p = d.first('tree_shoes', [[C.x + s * C.r * 0.3, C.z - C.r * 0.3], [C.x + s * C.r * 0.5, C.z - C.r * 0.3], [C.x + s * C.r * 0.75, C.z - C.r * 0.25]], { s: 1.14, gap: 0.3, hide: 60, flip: s < 0 }); if (!p) return; d.landmark = p; d.dead = 1;
    splat.dab(p.x, p.z + 0.4, 2.1, 1, 0.85, d.noise, 1.2); d.decal('roots_flat', p.x, p.z + 0.3, 4.4);
    wax(d, p.x - s * 0.4, p.z + 0.95, 1, true); d.put('bush_red', p.x + s * 2.4, p.z - 0.2, { gap: 0.4 });
  } },
  // Two people died here, one against the other. Their things are on the ground beside them.
  deux: { people: true, at: [0.3, -0.25, 1.4], kinds: ['silence', 'solitude'], run(d, C, splat) {
    const s = C.side, f = s > 0, [u, v] = gaze(f), x = C.x + s * C.r * 0.32, z = C.z - C.r * 0.22, [p] = folk(d, [['couple', 0, 0, { s: 1.04 }]], x, z, f); d.landmark = p || { x, z };
    splat.dab(x, z, 1.5, 1, 0.8, d.noise, 1.2); splat.dab(x + u * 2, z + v * 2, 1.3, 2, 0.8, d.noise, 1.8, Math.atan2(v, u)); d.put('bundle', x - u * 0.9 + s * 0.35, z - v * 0.9 + 0.15, { gap: 0.1 }); d.put('bundle', x + s * 1.25, z + 0.35, { gap: 0.1 }); d.decal('leaves_brown', x + u, z + v, 2.4);
    lamp(d, x - s * 1.35, z - 0.35, x + s * 1.3, z - 0.7, x - s * 1.2, z + 1.1);
  } },
  // A fire in the open. Who sat there: camps.js. Behind them the cart they came with, what is left of a wall, or the dark.
  feu: { kinds: ['feu'], run(d, C, splat) {
    const { r } = d, s = C.side, { x, z, id } = camp(d, C.x, C.z, s, splat, 1), k = r.next();
    if (k < 0.4 && id !== 'fuite' && id !== 'dos') { d.put('cart', x + s * C.r * 0.75, z - C.r * 0.66, { gap: 0.3, hide: 30 }); rail(d, 'fence', x - s * 0.6, z - 3.3, 2, -s); } else if (k < 0.75) clipped(d, arc(x + s * 0.3, z - 0.3, 3.1, s > 0 ? -Math.PI * 0.62 : -Math.PI * 0.98, Math.PI * 0.6), { h: 1.9, t: 0.5, ruin: 0.6, min: 1.2, tall: true, edge: true }); else d.put('ruin_corner', x + s * C.r * 0.66, z - C.r * 0.5, { gap: 0.3, hide: 30 });
    d.post(x - s * C.r * 0.8, z - C.r * 0.5, {}, { radius: 3.6, intensity: 0.7 });
  } },
  // Somebody read aloud, at the foot of a wall. Those who listened died there.
  pupitre: { people: true, idea: 'lecture', kinds: ['page'], run(d, C, splat) { page(d, C, splat); listeners(d, C, splat); const m = d.marks.page; clipped(d, arc(m.x, m.z + 0.3, 2.7, Math.PI * 1.16, Math.PI * 0.68), { h: 2.3, t: 0.5, ruin: 0.55, min: 1.0, tall: true, edge: true }); } },
  // Somebody read for the dead. They lie in rows in front of him, wrapped in linen.
  absents: { idea: 'absents', kinds: ['page'], run(d, C, splat) { page(d, C, splat); before(d, C, splat, ['corpse_lying'], [2, 2, 1], { step: 1.5, deep: 0.95 }); const m = d.marks.page; d.put('stump', m.x - C.side * 1.9, m.z - 0.7, { gap: 0.3, hide: 30 }); d.decal('leaves_brown', m.x + C.side * 0.8, m.z + 2.6, 2.6, { alpha: 0.8 }); } },
  // Nothing at all but the eye of the ground.
  boss: { kinds: ['boss'], run(d, C, splat) { d.marks.medallion = { x: C.x, z: C.z }; d.decal('medallion', C.x, C.z, 7.2, { rot: 0 }); d.landmark = { x: C.x, z: C.z }; splat.dab(C.x, C.z, 4.4, 1, 0.9, d.noise); } },
};

// ---------------------------------------------------------------- where a life begins
// He was hidden while it happened. Now nothing moves any more. way(z of the entry, z of the way out, m): from under his feet; m is the side it takes.
// wake: how he comes out (src/game/wake.js). marks.chest: what he will find his things in. marks.stash: what one only finds by looking for it.
export const show = (d, p, w = 20) => { if (p) d.guard(p, w); return p; };              // no tree comes in front of it
export const chest = (d, id, x, z, o = {}) => { const p = d.put(id, x, z, { s: 1, gap: 0.3, hide: 40, live: true, exact: true, ...o }) || d.put(id, x, z, { s: 1, force: true, live: true, exact: true, ...o }); d.marks.chest = { id, x: p.x, z: p.z, flip: p.flip }; return show(d, p); };
export const stash = (d, ...at) => { d.marks.stash = at.map(([x, z]) => ({ x, z })); };
export const dead = (d, id, x, z, o = {}) => { const p = d.put(id, x, z, { s: 1, gap: 0.2, hide: 40, ...o }); if (p) d.decal('stain', p.x, p.z + 0.1, 1.7, { alpha: 0.85 }); return p; };
const house = (d, n, list) => { for (const [a, b, c, e, h, ruin] of list) clipped(d, line(...n(a, b), ...n(c, e), 0.4), { h, ruin, t: 0.46, min: 0.5, edge: true, tall: true }); };
const burnt = (d, n, a, b, q) => { splat(d, n(a, b), q, 1, 0.95); splat(d, n(a, b), q * 0.62, 3, 0.7); };
const splat = (d, at, q, layer, k, wide = 1.25) => d.splat.dab(...at, q, layer, k, d.noise, wide);

// A big thing of several pieces beside the way, in the clearing: as near to it as its pieces allow. turn: 1 when it is painted for the right side of the way, -1 for the left one; what: where its pieces are, and how wide;
// far: how far from the middle of the way, nearest first; free: where one has to be able to stand.
const besides = (d, C, id, turn, what, far, free, o) => {
  let best = null; for (const side of [C.side, -C.side]) for (const b of [-0.24, 0, -0.45, 0.25, -0.65, 0.5, -0.9, 0.8]) for (const l of far) {
    const m = turn * side, z = C.z + C.r * b, x = d.beside(C.x + side * 9, z, l); if (free.some(([a, c]) => d.depth(x + m * a, z + c) < 0.28)) continue;
    const k = Math.min(...what.map(([a, c, r]) => d.toLane(x + m * a, z + c) - r)); if (!best || k > best[0]) best = [k, x, z, m]; if (k < 1.21) continue; const p = d.set(id, x, z, { s: 1, hide: 60, flip: m < 0, ...o }); if (p) return p;
  } best ||= [0, C.x + C.side * C.r * 0.5, C.z - C.r * 0.26, turn * C.side]; return d.put(id, best[1], best[2], { s: 1, force: true, flip: best[3] < 0, ...o });
};
// Where a name can be cut in each of the great trees, from the highest to the lowest: height, and how far from the middle of it. A hollow tree has room above its hole, or under it.
const TRUNK = { tree_oak_a: [[2.28, -0.1, 1], [1.72, -0.22, 1], [1.12, -0.12, 1], [0.66, -0.1, 1]], tree_oak_b: [[2.62, -0.42, 1], null, [1.02, -0.05, 1], [0.62, 0, 1]], tree_yew: [[2.42, -0.06, 0.84], null, [0.98, 0.04, 1], [0.64, 0, 1]] }, NAMES = 9;
function names(d) {
  const l = d.lanes[0], side = (t) => (t.x > d.at(d.uAt(t.z, l), l).x ? -1 : 1), at = (t, h) => { const [y, x, s] = TRUNK[t.id][h]; return { x: t.x + x * t.s * (t.flip ? -1 : 1) + side(t) * 0.12, z: t.z + 0.03, y: y * t.s, s }; };
  const all = d.trees.filter((t) => TRUNK[t.id] && t.s > 0.8 && d.toLane(t.x, t.z) < 4.6 && d.depth(t.x, t.z) > -1.6).map((t) => ({ t, u: d.uAt(t.z, l) })).filter((q) => q.u > 0.06 && q.u < 0.97).sort((a, b) => a.u - b.u);
  // none is higher than the one before, none is where the crown of another tree hides it, and there are as many as that allows. best[h]: how good, and which, when the last is in the h-th place of its tree
  let best = [0, 1, 2, 3].map(() => [0, []]);
  for (const { t, u } of all) best = best.map((b, h) => { if (!TRUNK[t.id][h]) return b; const p = at(t, h), q = best.slice(0, h + 1).reduce((m, o) => (o[0] > m[0] ? o : m)), k = q[0] + 1 - 0.7 * Math.abs(h / 3 - u); return k > b[0] && d.veiled(p.x, p.z, p.y, [1]) < 0.1 ? [k, [...q[1], [t, h]]] : b; });
  const on = best.reduce((m, b, h) => (b[0] - (h < 2 ? 1.6 : 0) > m[0] ? [b[0] - (h < 2 ? 1.6 : 0), b[1]] : m), [-9, []])[1], n = Math.min(NAMES, on.length); if (!n) return;
  const cut = [0, ...d.r.shuffle([...Array(NAMES - 2)].map((_, i) => i + 1)).slice(0, Math.max(0, n - 2)).sort((a, b) => a - b), NAMES - 1].slice(-n);                                       // which of the names: the oldest, some of the others, and the one he was at
  for (let i = 0; i < n; i++) { const [t, h] = on[n === on.length ? i : Math.round((i * (on.length - 1)) / (n - 1))], p = at(t, h); d.put('bark_' + cut[i], p.x, p.z, { s: p.s, y: p.y, force: true, flip: false }); }
  // Whoever cut them sits under the last one, within the light of the candles.
  const last = on[on.length - 1][0], e = side(last); let p = null; for (const [x, z] of [[1.35, 0.3], [1.55, 0.6], [1.25, -0.1], [1.15, 1.15], [0.4, 1.5], [-0.8, 0.75]]) { const X = last.x + e * x, Z = last.z + z; if (!p && d.clear(X, Z, 0.34) && d.gap(X, Z) > 0.36 && !d.bumps(X, Z, 0.3, 0.55, true)) p = d.put('corpse_seated', X, Z, { s: 1, force: true, flip: e * x < 0, exact: true }); }      // the wood is full by now
  d.landmark = p ? { x: p.x, z: p.z } : { x: last.x, z: last.z + 0.8 };
}
// Beside the way and on it, where somebody would walk without looking down. There is always room to go round each of them.
function traps(d, p, most) {
  const { r } = d, out = [], l = d.lanes[0];
  for (let k = 0; k < 60 && out.length < most; k++) {
    const q = d.at(0.24 + 0.6 * ((k * 0.381 + r.next() * 0.12) % 1), l), e = r.sign(), x = q.x + e * r.range(0.35, Math.max(0.5, q.w - 0.7)), z = q.z + r.range(-0.4, 0.4); if (Math.hypot(x - d.entry.x, z - d.entry.z) < 4.2 || Math.hypot(x - p.x, z - p.z) < 1.9 || d.depth(x, z) < 0.6 || d.exits.some((o) => Math.hypot(o.x - x, o.z - z) < 2.6) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 2.4) || d.gap(x, z) < 0.55 || d.bumps(x, z, 0.4, 0.3)) continue;
    const t = d.put('trap_set', x, z, { s: 1, live: true, force: true, flip: r.chance(0.5) }); d.decal('leaves_brown', x + r.range(-0.2, 0.2), z + 0.1, r.range(1.3, 1.7), { alpha: 0.9 }); d.reserve(x, z, 0.5); out.push({ x: t.x, z: t.z, flip: t.flip });
  }
  for (let k = 0; k < 5; k++) { const q = d.at(r.range(0.2, 0.86), l), e = r.sign(); d.decal('leaves_brown', q.x + e * r.range(0.3, q.w), q.z, r.range(1.2, 1.8), { alpha: 0.9 }); }       // and as many heaps of leaves with nothing in them
  return out;
}

// The cage itself (src/gfx/pen.js): one does not walk through it, nor through its door, which stays open. Its posts have a shadow, its bars do not.
const pen = (d, x, z) => {
  const { wide: w, deep: q, high: h, gap, leaf } = PEN, a = swung(Infinity), side = (...at) => { d.bar(...at, 0.06, 0.1); d.solids.at(-1).rests = true; }; side(x - w, z, x + w, z); side(x - w, z - q, x + w, z - q); for (const k of [-w, w]) { side(x + k, z - q, x + k, z); for (const b of [0, q]) d.solids.push({ type: 'circle', x: x + k, z: z - b, r: 0.07, h, cast: 0.07 }); }
  d.bar(x + gap, z, x + gap - leaf * Math.cos(a), z + leaf * Math.sin(a), 0.04, 0.1); d.marks.pen = { x, z };
};

const STARTS = {
  // Under the floor of a house, in a village that still smokes.
  maison: { kinds: ['depart'], wake: 'cellar', way: (zi, zo, m) => [[0, zi, 1.6], [m * 1.5, zi - 0.55, 1.5], [m * 1.55, zi - 2.0, 1.5], [m * 0.5, zi - 4.1, 1.7], [m * 1.3, zi - 7.0, 2.6], [m * 1.4, zi - 9.6, 2.7], [-m * 1.2, zi - 12.4, 2.4]], run(d, C) {
    const m = C.side, { x, z } = C, n = (a, b) => [x + m * a, z + b], f = m < 0; d.landmark = { x, z: z - 1 };
    // the house: its hearth on one side, a wall of timber on the other, and the hole in the middle of the floor
    for (const [a, b, q] of [[0, -1, 3.4], [-2.7, 1.4, 1.9], [2.7, 1.4, 1.9], [-2.6, -2.2, 1.9], [2.6, -2.2, 1.9]]) splat(d, n(a, b), q, 1, 1); splat(d, n(2.5, -2.0), 1.5, 3, 0.8); splat(d, n(-2.0, -1.6), 1.4, 3, 0.65);
    d.put('trapdoor', ...n(0, -1), { s: 1, force: true, flip: f }); d.solids.push({ type: 'circle', x: x - m * 0.28, z: z - 1.05, r: 0.55, h: 0.1, cast: 0 });
    show(d, d.put('hearth', ...n(-2.65, -3.25), { s: 1.04, force: true, flip: f })); show(d, d.put('wall_burnt', ...n(3.24, -3.3), { s: 1.06, force: true, flip: f }));
    house(d, n, [[-3.95, -3.9, 3.95, -3.95, 1.5, 0.55], [-3.9, -3.9, -4.0, 2.0, 0.95, 0.5], [4.0, -3.8, 3.95, 2.1, 0.8, 0.55], [-4.0, 2.45, -1.4, 2.55, 0.5, 0.5], [0.8, 2.6, 3.95, 2.45, 0.42, 0.6]]);
    chest(d, d.r.pick(['chest', 'barrel', 'chest']), ...n(-1.6, 1.0), { flip: !f }); show(d, d.put('bed', ...n(-3.0, 0.1), { s: 0.95, gap: 0.3, hide: 40, flip: f })); d.put('beams', ...n(3.25, -1.75), { s: 0.8, gap: 0.05, hide: 40, flip: f });
    d.put('ash_heap', ...n(-2.7, -1.75), { s: 0.95, gap: 0.1 }); d.put('cradle', ...n(-3.2, 1.55), { gap: 0.2, hide: 20 }); d.put('bowls', ...n(0.4, 1.7), { gap: 0.1 }); d.put('chair', ...n(1.6, 1.85), { gap: 0.2 }); d.decal('ash', ...n(-1.7, -2.1), 2.4, { alpha: 0.9 }); d.decal('cracks', ...n(1.5, 0.9), 1.8, { alpha: 0.6 });
    d.light('embers', ...n(-2.35, -2.25), { y: 0.4, radius: 3.8, intensity: 0.95 }); d.smoke(...n(-2.85, -3.6), { y: 2.5, w: 0.42, h: 6.5, k: 0.62 }); d.smoke(...n(-2.7, -1.8), { w: 0.4, h: 3.2, k: 0.4, hot: 0.5 }); d.smoke(...n(3.4, -3.6), { y: 0.6, w: 0.7, h: 6, k: 0.55, hot: 0.3 });
    // what is left of the others
    burnt(d, n, -3.5, -8.0, 2.2); house(d, n, [[-6.0, -9.5, -1.9, -9.6, 1.9, 0.6], [-1.95, -9.6, -1.75, -7.2, 0.9, 0.5], [-6.0, -9.5, -6.1, -6.6, 1.2, 0.5]]); show(d, d.put('beams', ...n(-3.5, -7.8), { s: 1, gap: 0.2, hide: 30 })); d.light('camp', ...n(-3.6, -8.1), { y: 0.45, radius: 5.8, intensity: 1.1 }); d.smoke(...n(-3.6, -8.3), { y: 0.8, w: 0.9, h: 8.5, k: 0.75, hot: 0.9 });
    burnt(d, n, 4.7, -7.4, 1.8); show(d, d.put('wall_burnt', ...n(4.75, -8.0), { s: 1, gap: 0.2, hide: 40, flip: !f })); d.smoke(...n(4.6, -7.9), { w: 0.6, h: 6, k: 0.55, hot: 0.5 }); d.put('ash_heap', ...n(4.4, -6.7), { gap: 0.2 });
    burnt(d, n, 3.4, -13.0, 1.8); show(d, d.put('hearth', ...n(3.4, -13.4), { s: 1, gap: 0.2, hide: 40, flip: !f })); d.smoke(...n(3.3, -13.7), { y: 2.4, w: 0.4, h: 6, k: 0.55 });
    show(d, d.put('well', ...n(-1.7, -11.2), { s: 1, gap: 0.3, hide: 40 })); d.put('cart', ...n(-4.7, -11.6), { s: 1.02, gap: 0.3, hide: 30, flip: f }); rail(d, 'fence', ...n(5.4, -10.3), 2, m);
    show(d, dead(d, 'corpse_lying', ...n(1.6, -5.7)), 8); dead(d, 'corpse_seated', ...n(-1.0, -10.3), { flip: !f }); dead(d, 'corpse_lying', ...n(2.9, -9.4)); dead(d, 'corpse_lying', ...n(-0.2, -13.6)); d.put('bundle', ...n(-0.9, -5.9), { gap: 0.2 }); d.put('blankets', ...n(-0.6, -7.7), { gap: 0.2 }); d.put('doll', ...n(1.1, -9.2), { gap: 0.1, s: 1.1 }); d.put('bucket', ...n(-2.9, -10.7), { gap: 0.2 });
    d.decal('drag_marks', ...n(1.9, -6.6), 3, { alpha: 0.95 }); for (const [a, b, h, w] of [[-1.6, -17, 10, 1.5], [6.2, -14.5, 9, 1.2], [-6.5, -14.5, 9, 1.3]]) d.smoke(...n(a, b), { w, h, k: 0.5 });
    stash(d, n(-2.4, -10.6), n(2.9, 1.5), n(3.6, -6.3), n(-2.7, -6.7));
  } },
  // Behind the stones, while the others were on the road.
  grotte: { kinds: ['depart'], wake: 'cave', way: (zi, zo, m) => [[0, zi, 1.6], [m * 1.7, zi + 0.3, 1.5], [m * 3.6, zi - 0.9, 1.7], [m * 4.1, zi - 3.6, 1.9], [m * 3.0, zi - 6.6, 2.4], [-m * 0.2, zi - 9.6, 2.7], [-m * 2.2, zi - 12.4, 2.4]], run(d, C) {
    const m = C.side, { x, z } = C, n = (a, b) => [x + m * a, z + b], f = m < 0, c = z - 1.7; d.landmark = { x, z: c };
    splat(d, n(0, 0), 2.0, 1, 0.95); splat(d, n(-1.7, 1.0), 1.6, 1, 0.75, 1.4); splat(d, [x, c - 1.4], 2.4, 2, 0.9);
    show(d, d.put('cave', x, c, { s: 1.06, force: true, flip: f }), 12); for (const k of [-1, 1]) { d.solids.push({ type: 'circle', x: x + k * 1.6, z: c - 0.55, r: 0.72, h: 2.2, cast: 0.7 }); d.guard({ x: x + k * 1.7, z: c - 0.4 }, 12); } d.solids.push({ type: 'circle', x, z: c - 1.9, r: 1.35, h: 2.6, cast: 1.2 });
    for (const [id, a, b, s] of [['boulders_a', -2.75, -1.95, 1.15], ['boulders_a', -2.6, -4.4, 1.2], ['boulders_b', -2.95, -0.65, 1], ['tree_dead_b', -1.15, -5.75, 1.1], ['stump', 1.1, -5.6, 0.95], ['tree_yew', -4.2, -5.6, 1.0], ['fern_green', -2.2, 0, 1], ['fern_green', 1.85, -1.45, 0.8], ['bush_red', -3.8, -1.0, 1.1], ['roots', 0.2, -5.9, 1]]) d.put(id, ...n(a, b), { s, gap: 0.1, hide: 90, any: true, flip: a * m > 0 }); d.reserve(x, c - 1.6, 2.1);
    // the animal did not hide
    show(d, d.put('mule', ...n(-2.45, 1.35), { s: 1.05, gap: 0.2, hide: 40, flip: !f })); d.decal('stain', ...n(-2.7, 1.55), 2.1); chest(d, d.r.pick(['bag', 'bag', 'chest']), ...n(-1.0, 1.3), { flip: f }); d.put('bundle', ...n(-3.5, 0.6), { gap: 0.2 }); d.decal('drag_marks', ...n(1.6, 1.5), 2.8, { rot: 1.2 });
    // the road, and those who were on it
    show(d, d.put('cart', ...n(-0.7, -7.3), { s: 1.1, gap: 0.2, hide: 60, flip: !f })); splat(d, n(-0.4, -7.0), 2.0, 1, 0.85, 1.6); dead(d, 'corpse_lying', ...n(1.5, -6.5)); dead(d, 'corpse_lying', ...n(-0.9, -10.8)); show(d, dead(d, 'corpse_seated', ...n(4.95, -7.8), { flip: !f }), 8); d.put('crates', ...n(5.1, -5.6), { gap: 0.3, hide: 20 }); for (const [a, b] of [[2.2, -8.1], [-1.7, -8.5], [4.6, -4.9]]) d.put('bundle', ...n(a, b), { gap: 0.2 });
    burnt(d, n, -2.9, -9.2, 1.6); show(d, d.put('beams', ...n(-3.0, -9.3), { s: 0.9, gap: 0.2, hide: 30 })); d.put('ash_heap', ...n(-2.6, -8.3), { gap: 0.2 }); d.light('embers', ...n(-2.7, -8.4), { intensity: 1 }); d.smoke(...n(-2.8, -9.2), { y: 0.4, w: 0.8, h: 7, k: 0.68, hot: 0.7 }); d.smoke(...n(-0.7, -7.6), { y: 1, w: 0.35, h: 4.5, k: 0.5 }); d.smoke(...n(4.4, -15.5), { w: 1.4, h: 9, k: 0.5 }); d.decal('drag_marks', ...n(0.6, -11.8), 3, { alpha: 0.95 }); lamp(d, ...n(2.4, -9.9), ...n(-3.2, -11.8));
    stash(d, n(5.0, -4.7), n(-0.8, -8.0), n(-3.3, 1.7), n(-2.0, -9.3));
  } },
  // He slept through it. The fire still smokes; the others are not here any more.
  camp: { kinds: ['depart'], wake: 'camp', way: (zi, zo, m) => [[0, zi, 1.6], [m * 0.9, zi - 1.9, 1.6], [m * 2.4, zi - 4.6, 2.0], [m * 2.6, zi - 7.6, 2.5], [m * 0.2, zi - 10.6, 2.6], [-m * 2.0, zi - 13.0, 2.3]], run(d, C) {
    const m = C.side, { x, z } = C, n = (a, b) => [x + m * a, z + b], f = m < 0, o = n(-1.6, -0.75); d.landmark = { x: o[0], z: o[1] };
    splat(d, o, 2.6, 1, 0.95); splat(d, [x, z - 0.4], 1.5, 2, 0.35); d.decal('ash', ...o, 2.5);
    show(d, d.put('campfire', ...o, { s: 1.15, force: true, flip: f, out: true })); d.light('embers', o[0], o[1] + 0.05, { radius: 4.6, intensity: 1.15 }); d.smoke(o[0], o[1], { y: 0.2, w: 0.3, h: 5.2, k: 0.7, hot: 1 });
    d.put('blankets', x + m * 0.05, z - 0.75, { s: 1.35, force: true, flip: f }); for (const [a, b] of [[-3.4, -0.35], [-2.8, -2.45], [-0.45, -2.75]]) show(d, d.put('blankets', ...n(a, b), { s: 1.1, gap: 0.1, hide: 40, flip: a * m > 0 }));
    // each of them was taken by the feet
    for (const [a, b, q, k] of [[-0.2, -3.6, 0.35, 3.2], [-2.7, -3.8, -0.25, 3.0], [0.9, -5.4, 0.5, 3.2], [2.3, -8.4, 0.05, 3.2]]) d.decal('drag_marks', ...n(a, b), k, { rot: Math.PI / 2 + m * q, alpha: 1 });
    const blood = (a, b, r) => { const [u, v] = n(a, b); d.bleed({ x: u, z: v, r }); }, trail = (a, b, c, e, w) => { const [u, v] = n(a, b), [p, q] = n(c, e); d.bleed({ x: u, z: v, x1: p, z1: q, w }); }; blood(-2.7, -2.6, 0.5); blood(-0.4, -2.9, 0.6); trail(-0.4, -2.9, 0.9, -5.2, 0.4); trail(0.9, -5.2, 2.3, -7.8, 0.32);
    const box = d.r.pick(['bag', 'bag', 'chest']); chest(d, box, ...(box === 'bag' ? n(1.35, 0.85) : n(2.0, 1.2)), { flip: !f }); d.put('bowls', ...n(-0.85, 0.6), { gap: 0.1 }); d.put('log', ...n(-2.8, 0.75), { gap: 0.2, hide: 30, flip: f }); d.put('firewood', ...n(-3.6, -1.5), { gap: 0.2, hide: 30 }); d.put('bundle', ...n(-3.0, -3.1), { gap: 0.1 }); d.put('bowls', ...n(-3.5, 0.3), { gap: 0.05 }); d.put('bucket', ...n(-1.7, 1.2), { gap: 0.2 });
    show(d, d.put('cart', ...n(-3.0, -5.5), { s: 1.06, gap: 0.3, hide: 40, flip: f })); d.put('barrel', ...n(-1.3, -5.9), { gap: 0.3, hide: 20 }); d.put('stump', ...n(4.6, -2.9), { gap: 0.3, hide: 20 }); show(d, dead(d, 'corpse_lying', ...n(3.3, -9.5)), 8); dead(d, 'corpse_seated', ...n(-1.6, -9.8), { flip: !f }); d.put('bundle', ...n(1.0, -8.6), { gap: 0.2 }); lamp(d, ...n(-3.9, -4.4), ...n(4.5, -6.0), ...n(-2.6, -8.8)); d.put('cairn', ...n(4.9, -7.8), { gap: 0.3 });
    stash(d, n(-0.45, -2.8), n(1.2, -8.5), n(3.5, -2.6), n(4.2, -8.0));
  } },
  // In a cage at the edge of the road. Those who were taking him somewhere are dead. Nobody had locked it.
  cage: { kinds: ['depart'], wake: 'cage', way: (zi, zo, m) => [[0, zi, 1.6], [m * 1.5, zi + 0.5, 1.5], [m * 2.6, zi - 0.9, 1.6], [m * 2.8, zi - 3.6, 2.0], [m * 1.6, zi - 6.8, 2.5], [-m * 0.6, zi - 9.9, 2.6], [-m * 2.0, zi - 12.7, 2.3]], run(d, C) {
    const m = C.side, { x, z } = C, n = (a, b) => [x + m * a, z + b], f = m < 0, c = z - SILL; d.landmark = { x, z: c - 0.5 }; pen(d, x, c); d.reserve(x, c - PEN.deep / 2, 1.35); show(d, { x, z: c }, 14);
    splat(d, n(0.2, 0.5), 2.0, 1, 0.9, 1.4); splat(d, [x, c - 0.7], 1.7, 1, 0.8); splat(d, n(-1.9, 0.4), 1.5, 1, 0.7); splat(d, n(-2.6, -5.2), 2.2, 1, 0.85, 1.5);
    // what they had when they were taken, in a heap, each with its label; his is not with the others
    chest(d, 'belongings', ...n(-1.85, 0.36), { flip: f }); Object.assign(d.marks.chest, { id: 'chest', art: 'belongings', open: true }); d.put('bowls', ...n(-1.15, -0.55), { gap: 0.05, hide: 30 });
    d.post(...n(-2.75, 1.12), { flip: f, force: true, s: 1 }, { radius: 6.8, intensity: 1.8 }); const [bx, bz] = n(-2.45, -1.5); d.marks.satchel = { x: bx, z: bz, flip: f, art: 'bag_label' }; d.reserve(bx, bz, 0.7); d.guard({ x: bx, z: bz }, 0.7);
    // those who kept them, and the cart
    show(d, d.put('cart', ...n(-2.5, -5.8), { s: 1.08, gap: 0.2, hide: 40, flip: f }), 10); show(d, dead(d, 'corpse_lying_2', ...n(1.35, -4.9), { flip: f, exact: true }), 8); dead(d, 'corpse_seated', ...n(-0.7, -6.7), { flip: !f, exact: true });
    const trail = (a, b, e, g, w) => { const [u, v] = n(a, b), [p, q] = n(e, g); d.bleed({ x: u, z: v, x1: p, z1: q, w }); }; trail(-1.7, -3.4, 1.1, -4.7, 0.34);
    for (const [id, a, b] of [['bundle', -4.2, -5.9], ['bucket', -1.35, -2.75], ['stump', 4.7, -2.2], ['crates', -4.6, -7.0]]) d.put(id, ...n(a, b), { gap: 0.25, hide: 24 });
    stash(d, n(4.0, -1.4), n(-5.0, -3.0), n(3.9, -7.6), n(-4.1, 2.3), n(4.4, -4.2), n(-4.9, -4.6), n(2.6, 2.2), n(5.2, -2.6), n(4.6, 0.6));
  } },
};
Object.assign(SCENES, STARTS);

const earth = (d) => d.earth ?? (d.abyss ? 2 : 1);                              // the layer of the brush that is bare earth there
export function page(d, C, splat, at) {
  if (d.marks.page) return;
  const { x, z } = at || d.aside(C.x, C.z, 0.42); d.marks.page = { x, z }; d.landmark = { x, z };
  d.put('lectern', x, z, { s: 1.05, force: true, flip: false }); splat.dab(x, z, 1.4, earth(d), 0.7, d.noise, 1.2);
  d.light('candles', x + 0.1, z + 0.5, { y: 0.9, radius: 3.8, intensity: 0.8 }); d.lit = true; d.reserve(x - C.side * 0.8, z + 0.6, 0.55); // one can always walk up to it
}
// What stands or lies in rows in front of it.
export function before(d, C, splat, ids, counts, o = {}) {
  const m = d.marks.page, s = C.side, x = m.x + s * 1.55, z = m.z + 1.5; splat.dab(x, z, 1.9, earth(d), 0.7, d.noise, 1.3); rows(d, ids, counts, x, z, s < 0, { step: 1.05, deep: 0.9, side: s, gap: 0.06, hide: 0, ...o });
  for (const [a, b] of [[-1.15, -0.35], [1.0, -0.5]]) d.put('candles', m.x + s * a, m.z + b, { gap: 0.1, s: 0.9, hide: 40 });
}
// Those who came to hear the page, on the side away from the way. They died there.
export function listeners(d, C, splat) {
  const m = d.marks.page, s = C.side, f = s < 0, x = m.x + s * 1.5, z = m.z + 1.35; // the lectern is up the screen, towards the way
  splat.dab(x, z, 1.7, earth(d), 0.7, d.noise, 1.3); rows(d, ['body'], [2, 3], x, z, f, { step: 1.0, deep: 1.12, side: s });
  for (const [a, b] of [[-1.15, -0.35], [1.0, -0.5], [0.95, 0.35]]) d.put('candles', m.x + s * a, m.z + b, { gap: 0.1, s: 0.9, hide: 40 });
}
