// Forest: what people left in the clearing, and the people themselves. Every scene is a small picture composed round C {x, z, r, side}, seen from the south.
// Who left this here, doing what? One second must be enough. Nothing that belongs in a house stands outside, except between what is left of its walls.
// idea: two scenes that say the same thing never come in the same run. people: somebody stands or kneels there (folk.js); the first place of a run has none, so that the first silhouette is an enemy.
import { TAU } from '../core/mathx.js';
import { arc, clipped, line } from './masonry.js';
import { camp } from './camps.js';
import { folk, rows, gaze } from './folk.js';

const ring = (d, id, n, x, z, rx, rz, a0, o = {}) => { const out = []; for (let k = 0; k < n; k++) { const a = a0 + (k * TAU) / n + d.r.range(-0.12, 0.12), p = d.put(id, x + Math.cos(a) * rx, z + Math.sin(a) * rz, { gap: 0.6, ...o }); if (p) out.push(p); } return out; };
const lamp = (d, ...at) => { for (let i = 0; i < at.length; i += 2) { const p = d.post(at[i], at[i + 1]); if (p) return p; } return null; };
const wax = (d, x, z, s = 1, light = false) => { const p = d.put('candles', x, z, { gap: 0.12, s, hide: 40 }); if (p && light) { d.light('candles', p.x, p.z, { radius: 4.2, intensity: 0.9 }); d.lit = true; } return p; };
// n lengths of a fence, one after the other, going down to the right (k = 1) or to the left (k = -1).
const rail = (d, id, x, z, n, k) => { const u = 1.16, v = id === 'fence' ? -0.64 : 0.7, f = id === 'fence' ? -k : k; for (let i = 0; i < n; i++) d.put(id, x + k * u * i, z + Math.abs(v) * i, { gap: 0.25, s: 1, flip: f < 0, hide: 12 }); };
// Candles on a table, and their light.
export const onTable = (d, p, h = 0.8, s = 0.8) => { d.put('candles', p.x, p.z + 0.02, { force: true, y: h * p.s, s, flip: false }); d.light('candles', p.x, p.z + 0.15, { y: 1.45, radius: 4.8, intensity: 1.05 }); d.lit = true; };
// Hangs something on the face, turned to us, of one of these walls. Null when none of them is there or high enough.
export function onWall(d, walls, id, x, y, s = 1, tall = 2) {
  for (const w of walls) if (w && w.h * (1 - w.ruin * 0.4) > tall) for (let i = 1; i < w.path.length; i++) { const a = w.path[i - 1], b = w.path[i], u = (x - a[0]) / (b[0] - a[0] || 1e-6); if (u >= 0 && u <= 1 && Math.abs(b[1] - a[1]) < Math.abs(b[0] - a[0]) * 0.25) return d.hang(id, x, a[1] + (b[1] - a[1]) * u + w.t / 2, 0, { force: true, y, s }); }
  return null;
}

export const SCENES = {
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
  // A cart that did not reach the village. He was unloading it.
  charrette: { people: true, kinds: ['solitude', 'meute', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, p = d.first('cart', [[C.x + s * C.r * 0.4, C.z - C.r * 0.3], [C.x + s * C.r * 0.58, C.z - C.r * 0.2], [C.x + s * C.r * 0.74, C.z]], { s: 1.08, gap: 0.3, hide: 60, flip: s > 0, exact: true }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.3, 2.1, 1, 0.85, d.noise, 1.7); splat.dab(p.x - s * 0.6, p.z + 1.1, 1.3, 3, 0.7, d.noise, 1.6);
    folk(d, [['stand_c', 0, 0]], p.x - s * 0.6, p.z + 1.25, s > 0, { side: s, gap: 0.1 }); for (const [a, b] of [[0.5, 1.45], [-1.9, 1.75], [1.5, 0.95]]) d.put('bundle', p.x + s * a, p.z + b, { gap: 0.25 }); d.put('corpse_lying', p.x + s * 1.6, p.z + 1.9, { gap: 0.4 });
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
  // An iron cage beside the path. They brought something to sit on.
  gibet: { idea: 'gibet', people: true, kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = d.first('cage', [[C.x + s * C.r * 0.3, C.z - C.r * 0.5], [C.x + s * C.r * 0.5, C.z - C.r * 0.42], [C.x + s * C.r * 0.66, C.z - C.r * 0.3]], { s: 1.2, gap: 0.3, hide: 60, flip: s > 0 }); if (!p) { d.landmark = { x: C.x, z: C.z }; return; } d.landmark = p;
    const [u, v] = gaze(s > 0); splat.dab(p.x - u * 1.2, p.z - v * 1.2, 2.2, 1, 0.8, d.noise, 1.2); d.put('bones', p.x - s * 0.35, p.z + 0.4, { gap: 0.1 }); d.decal('stain', p.x - s * 0.4, p.z + 0.3, 1.6);
    folk(d, [['sit_a', 0, -1.15], ['sit_a', 0.05, -0.1], ['sit_a', -0.05, 1.0], ['stand_a', -1.15, 0.45]], p.x - u * 1.6, p.z - v * 2.6, s > 0, { side: s }); lamp(d, p.x + s * 1.3, p.z + 0.5, p.x - s * 1.6, p.z - 0.4);
  } },
  // A woman of stone under a veil of stone. One of them is still asking for something.
  voile: { idea: 'genoux', people: true, kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = d.first('statue_veiled', [[C.x + s * C.r * 0.2, C.z - C.r * 0.5], [C.x + s * C.r * 0.45, C.z - C.r * 0.42], [C.x + s * C.r * 0.62, C.z - C.r * 0.2], [C.x - s * C.r * 0.6, C.z - C.r * 0.3]], { s: 1.18, gap: 0.3, hide: 60, flip: s < 0 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.9, 1.9, 1, 0.8, d.noise, 1.3); wax(d, p.x - 0.75, p.z + 0.55); wax(d, p.x + 0.72, p.z + 0.62, 0.85); wax(d, p.x - 0.3, p.z + 0.85, 0.8); d.light('candles', p.x, p.z + 0.85, { radius: 4.6, intensity: 0.95 }); d.lit = true;
    folk(d, [['kneel_b', 0, 0]], p.x - s * 0.75, p.z + 1.75, s > 0, { side: s }); d.put('bowls', p.x + s * 0.45, p.z + 1.15, { gap: 0.1 }); d.put('bush_red', p.x + 1.8, p.z - 0.1, { gap: 0.5 }); d.put('bush_red', p.x - 1.7, p.z - 0.6, { gap: 0.4 }); d.put('fern_green', p.x - 1.7, p.z + 0.3, { gap: 0.4 });
  } },
  // They kneel in rows, all turned towards the same trees. There is nothing between the trees. Somebody in the front row has got up.
  genoux: { idea: 'genoux', people: true, at: [0.34, -0.05, 1.9], kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, f = s > 0, [u, v] = gaze(f), x = C.x + s * C.r * 0.34, z = C.z - C.r * 0.05; splat.dab(x, z, 2.5, 1, 0.85, d.noise, 1.15); splat.dab(x + u * 2.2, z + v * 2.2, 1.5, 1, 0.7, d.noise, 1.4, Math.atan2(v, u));
    const { people, empty, ...m } = rows(d, ['kneel_a', 'kneel_d', 'kneel_a', 'kneel_c'], [3, 4, 3], x + u * 1.1, z + v * 1.1, f, { step: 1.02, deep: 1.18, skip: [[0, 1]], side: s }); splat.dab(m.x - u * 1.1, m.z - v * 1.1, 2, 1, 0.8, d.noise, 1.1);
    d.landmark = people[0] || { x, z }; if (empty[0]) { d.set('shoes', empty[0].x, empty[0].z + 0.15, { gap: 0.02, s: 0.8, flip: f }); d.set('clothes_folded', empty[0].x + u * 0.5, empty[0].z + v * 0.5, { gap: 0.02 }); }
    lamp(d, x + u * 1.6 - s * 1.7, z + v * 1.6 - 0.2, x + u * 2.6, z + v * 2.6 + 0.6, x - s * 1.8, z + 1.6); void r;
  } },
  // They were waiting for their turn at the well. One of them has left her place, and her bucket.
  puits: { idea: 'puits', people: true, kinds: ['silence', 'embuscade', 'solitude'], run(d, C, splat) {
    const s = C.side, f = s > 0, p = d.first('well', [[C.x + s * C.r * 0.3, C.z - C.r * 0.48], [C.x + s * C.r * 0.5, C.z - C.r * 0.42], [C.x + s * C.r * 0.7, C.z - C.r * 0.3]], { s: 1.08, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.4, 1.9, 3, 0.85, d.noise, 1.25); splat.dab(p.x - s * 0.1, p.z + 2.9, 1.4, 1, 0.8, d.noise, 1.7, 1.45); d.decal('puddle', p.x - s * 1.1, p.z + 0.75, 1.6);
    const q = (k) => [p.x + s * (0.1 - 0.16 * k), p.z + 1.45 + k * 1.02]; folk(d, [['stand_b', 0, 0]], ...q(0), f); d.put('bucket', ...q(1), { gap: 0.15 }); folk(d, [['stand_a', 0, 0]], ...q(1.85), f); folk(d, [['kneel_d', 0, 0]], ...q(2.85), f); folk(d, [['stand_b', 0, 0]], ...q(3.8), f);
    lamp(d, p.x - s * 1.5, p.z - 0.35, p.x + s * 1.6, p.z + 0.5); rail(d, 'fence', p.x + s * 1.2, p.z - 1.5, 2, s); d.put('grass_a', p.x + s * 1.1, p.z + 0.9, { gap: 0.2 });
  } },
  // Three broken walls, a meal still laid. One of the stools is free.
  repas: { idea: 'table', people: true, at: [0.42, -0.3, 1.7], kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, f = s > 0, x = C.x + s * C.r * 0.42, z = C.z - C.r * 0.3, L = (a, b, c, e, o) => clipped(d, line(x + s * a, z + b, x + s * c, z + e, 0.45), { t: 0.5, min: 0.7, edge: true, ...o });
    const back = L(-1.9, -1.95, 2.5, -2.05, { h: 2.7, ruin: 0.45, tall: true }); L(2.5, -2.05, 2.65, 1.7, { h: 1.7, ruin: 0.6 }); L(2.65, 1.7, 1.3, 1.85, { h: 0.65, ruin: 0.4 }); L(-1.9, -1.95, -1.95, -1.0, { h: 1.5, ruin: 0.5 });
    splat.dab(x + s * 0.3, z, 2.4, 1, 0.9, d.noise, 1.15); const p = d.first('table_long', [[x + s * 0.35, z - 0.35], [x + s * 0.8, z - 0.3]], { s: 1, gap: 0.2, hide: 40, flip: f }); d.landmark = p || { x, z }; if (!p) return;
    onTable(d, p); folk(d, [['sit_a', 0, 0]], p.x - s * 0.32, p.z + 1.08, f, { gap: 0.01, side: s }); folk(d, [['stand_a', 0, 0]], p.x + s * 1.75, p.z + 0.7, f, { gap: 0.05 });
    onWall(d, back, 'coats', x + s * 0.5, 0.85, 0.95); d.put('barrel', x + s * 2.0, z - 1.3, { gap: 0.2, hide: 20 }); d.put('bucket', x + s * 1.9, z + 1.15, { gap: 0.2 }); d.put('rubble_a', x - s * 2.3, z + 0.4, { gap: 0.4 }); d.put('bush_red', x + s * 3.3, z + 0.4, { gap: 0.4 });
  } },
  // The washing is still out, and the one who was hanging it. It has been dry for a long time.
  linge: { people: true, at: [0.34, -0.3, 1.6], kinds: ['silence', 'solitude'], run(d, C, splat) {
    const s = C.side, f = s > 0, x = C.x + s * C.r * 0.34, z = C.z - C.r * 0.3, wall = clipped(d, line(x - s * 1.2, z - 2.5, x + s * 2.7, z - 2.6, 0.45), { h: 2.5, t: 0.5, ruin: 0.55, tall: true, min: 1.2, edge: true }); clipped(d, line(x + s * 2.7, z - 2.6, x + s * 2.85, z - 0.7, 0.45), { h: 1.3, t: 0.5, ruin: 0.6, min: 0.7, edge: true });
    const p = d.set('clothesline', x, z, { s: 1.15, gap: 0.3, hide: 40, flip: f }); d.set('clothesline', x + s * 1.75, z - 0.85, { s: 1.1, gap: 0.1, hide: 40, flip: f }); d.landmark = p || { x, z };
    folk(d, [['stand_c', 0, 0]], x + s * 0.25, z + 0.75, f, { gap: 0.02 }); d.put('bucket', x - s * 0.75, z + 0.95, { gap: 0.1 }); d.put('clothes_folded', x + s * 1.05, z + 0.7, { gap: 0.1 }); onWall(d, wall, 'window_bars', x + s * 0.6, 1.0, 0.85);
    splat.dab(x + s * 0.4, z + 0.2, 1.9, 1, 0.75, d.noise, 1.5, s * 0.4); lamp(d, x - s * 1.6, z - 0.7, x + s * 2.2, z + 0.7);
  } },
  // Low water. Shoes in a line, clothes folded behind them, as before a bath. One of them is still on the bank.
  bord: { idea: 'souliers', people: true, at: [0.3, -0.15, 1.9], kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d, s = C.side, k = s > 0 ? -1 : 1, x = C.x + s * C.r * 0.32, z = C.z - C.r * 0.15; d.dead = 3; // k: the line comes down towards the way
    for (const [a, b, q] of [[0.2, -1.6, 2.3], [1.5, -2.2, 1.8], [-0.9, -2.3, 1.6], [0.6, -3.2, 1.6]]) splat.dab(x + s * a, z + b, q, 3, 1, d.noise, 1.35, r.range(-0.3, 0.3)); for (const [a, b, q] of [[0, -1.7, 2.9], [1.5, -2.1, 2.5], [-1.1, -2.4, 2.1], [0.7, -3.3, 2.2], [2.6, -2.9, 1.8]]) d.decal('puddle', x + s * a, z + b, q, { alpha: 1 });
    let first = null; for (let i = 0; i < 5; i++) { const px = x + k * (-1.75 + i * 0.88), pz = z - 0.35 + i * 0.4, a = d.set('shoes', px, pz, { gap: 0.02, s: 0.95, flip: k < 0 }); first ||= a; if (i < 4) d.set('clothes_folded', px + k * 0.05, pz + 0.62, { gap: 0.02, s: 1.05, flip: k < 0 }); }
    d.landmark = first || { x, z }; folk(d, [['stand_c', 0, 0]], x + k * 1.35, z + 0.15, s > 0, { gap: 0.01, side: s }); splat.dab(x, z + 0.35, 1.5, 1, 0.8, d.noise, 1.9, k * 0.42); lamp(d, x - k * 2.5, z - 0.7, x - k * 2.2, z + 0.9);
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
  // A dead tree hung with shoes, by the hundred. The lowest ones are the smallest.
  souliers: { idea: 'souliers', kinds: ['silence', 'solitude', 'embuscade', 'meute'], run(d, C, splat) {
    const s = C.side, p = d.first('tree_shoes', [[C.x + s * C.r * 0.3, C.z - C.r * 0.3], [C.x + s * C.r * 0.5, C.z - C.r * 0.3], [C.x + s * C.r * 0.75, C.z - C.r * 0.25]], { s: 1.14, gap: 0.3, hide: 60, flip: s < 0 }); if (!p) return; d.landmark = p; d.dead = 1;
    splat.dab(p.x, p.z + 0.4, 2.1, 1, 0.85, d.noise, 1.2); d.decal('roots_flat', p.x, p.z + 0.3, 4.4); for (const [x, z] of [[-1.2, 0.9], [0.5, 1.35], [1.6, 0.6]]) d.put('shoes', p.x + s * x, p.z + z, { gap: 0.2, s: 0.92 });
    wax(d, p.x - s * 0.4, p.z + 0.95, 1, true); d.put('bush_red', p.x + s * 2.4, p.z - 0.2, { gap: 0.4 });
  } },
  // Two people, hand in hand, looking at the trees. Their things are on the ground beside them.
  deux: { people: true, at: [0.3, -0.25, 1.4], kinds: ['silence', 'solitude'], run(d, C, splat) {
    const s = C.side, f = s > 0, [u, v] = gaze(f), x = C.x + s * C.r * 0.32, z = C.z - C.r * 0.22, [p] = folk(d, [['stand_d', 0, 0, { s: 1.04 }]], x, z, f); d.landmark = p || { x, z };
    splat.dab(x, z, 1.5, 1, 0.8, d.noise, 1.2); splat.dab(x + u * 2, z + v * 2, 1.3, 2, 0.8, d.noise, 1.8, Math.atan2(v, u)); d.put('bundle', x - u * 0.9 + s * 0.35, z - v * 0.9 + 0.15, { gap: 0.1 }); d.put('bundle', x + s * 1.25, z + 0.35, { gap: 0.1 }); d.decal('leaves_brown', x + u, z + v, 2.4);
    lamp(d, x - s * 1.35, z - 0.35, x + s * 1.3, z - 0.7, x - s * 1.2, z + 1.1);
  } },
  // A fire in the open. Who sat there: camps.js. Behind them the cart they came with, what is left of a wall, or the dark.
  feu: { kinds: ['feu'], run(d, C, splat) {
    const { r } = d, s = C.side, { x, z, id } = camp(d, C.x, C.z, s, splat, 1), k = r.next();
    if (k < 0.4 && id !== 'fuite' && id !== 'dos') { d.put('cart', x + s * C.r * 0.75, z - C.r * 0.66, { gap: 0.3, hide: 30 }); rail(d, 'fence', x - s * 0.6, z - 3.3, 2, -s); } else if (k < 0.75) clipped(d, arc(x + s * 0.3, z - 0.3, 3.1, s > 0 ? -Math.PI * 0.62 : -Math.PI * 0.98, Math.PI * 0.6), { h: 1.9, t: 0.5, ruin: 0.6, min: 1.2, tall: true, edge: true }); else d.put('ruin_corner', x + s * C.r * 0.66, z - C.r * 0.5, { gap: 0.3, hide: 30 });
    d.post(x - s * C.r * 0.8, z - C.r * 0.5, {}, { radius: 3.6, intensity: 0.7 });
  } },
  // Somebody read aloud, at the foot of a wall. They are still listening.
  pupitre: { people: true, idea: 'lecture', kinds: ['page'], run(d, C, splat) { page(d, C, splat); listeners(d, C, splat); const m = d.marks.page; clipped(d, arc(m.x, m.z + 0.3, 2.7, Math.PI * 1.16, Math.PI * 0.68), { h: 2.3, t: 0.5, ruin: 0.55, min: 1.0, tall: true, edge: true }); } },
  // They took off their shoes to come and hear it. The shoes are still in rows.
  absents: { idea: 'absents', kinds: ['page'], run(d, C, splat) { page(d, C, splat); absent(d, C, splat, ['shoes'], [2, 3, 3]); const m = d.marks.page; d.put('stump', m.x - C.side * 1.9, m.z - 0.7, { gap: 0.3, hide: 30 }); d.decal('leaves_brown', m.x + C.side * 0.8, m.z + 2.6, 2.6, { alpha: 0.8 }); } },
  // Nothing at all but the eye of the ground.
  boss: { kinds: ['boss'], run(d, C, splat) { d.marks.medallion = { x: C.x, z: C.z }; d.decal('medallion', C.x, C.z, 7.2, { rot: 0 }); d.landmark = { x: C.x, z: C.z }; splat.dab(C.x, C.z, 4.4, 1, 0.9, d.noise); } },
};

// ---------------------------------------------------------------- where a life begins
// He was hidden while it happened. Now nothing moves any more. way(z of the entry, z of the way out, m): from under his feet; m is the side it takes.
// wake: how he comes out (src/game/wake.js). marks.chest: what he will find his things in. marks.stash: what one only finds by looking for it.
const show = (d, p, w = 20) => { if (p) d.guard(p, w); return p; };              // no tree comes in front of it
const chest = (d, id, x, z, o = {}) => { const p = d.put(id, x, z, { s: 1, gap: 0.3, hide: 40, live: true, exact: true, ...o }) || d.put(id, x, z, { s: 1, force: true, live: true, exact: true, ...o }); d.marks.chest = { id, x: p.x, z: p.z, flip: p.flip }; return show(d, p); };
const stash = (d, ...at) => { d.marks.stash = at.map(([x, z]) => ({ x, z })); };
const dead = (d, id, x, z, o = {}) => { const p = d.put(id, x, z, { s: 1, gap: 0.2, hide: 40, ...o }); if (p) d.decal('stain', p.x, p.z + 0.1, 1.7, { alpha: 0.85 }); return p; };
const house = (d, n, list) => { for (const [a, b, c, e, h, ruin] of list) clipped(d, line(...n(a, b), ...n(c, e), 0.4), { h, ruin, t: 0.46, min: 0.5, edge: true, tall: true }); };
const burnt = (d, n, a, b, q) => { splat(d, n(a, b), q, 1, 0.95); splat(d, n(a, b), q * 0.62, 3, 0.7); };
const splat = (d, at, q, layer, k, wide = 1.25) => d.splat.dab(...at, q, layer, k, d.noise, wide);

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
    show(d, dead(d, 'corpse_lying', ...n(1.6, -5.7)), 8); dead(d, 'corpse_seated', ...n(-1.0, -10.3), { flip: !f }); dead(d, 'corpse_lying', ...n(2.9, -9.4)); dead(d, 'corpse_lying', ...n(-0.2, -13.6)); d.put('bundle', ...n(-0.9, -5.9), { gap: 0.2 }); d.put('shoes', ...n(-0.6, -7.7), { gap: 0.2 }); d.put('doll', ...n(1.1, -9.2), { gap: 0.1, s: 1.1 }); d.put('bucket', ...n(-2.9, -10.7), { gap: 0.2 });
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
    const box = d.r.pick(['bag', 'bag', 'chest']); chest(d, box, ...(box === 'bag' ? n(1.35, 0.85) : n(2.0, 1.2)), { flip: !f }); d.put('bowls', ...n(-0.85, 0.6), { gap: 0.1 }); d.put('log', ...n(-2.8, 0.75), { gap: 0.2, hide: 30, flip: f }); d.put('firewood', ...n(-3.6, -1.5), { gap: 0.2, hide: 30 }); d.put('bundle', ...n(-3.0, -3.1), { gap: 0.1 }); d.put('shoes', ...n(-1.1, -2.95), { gap: 0.05 }); d.put('shoes', ...n(-3.5, 0.3), { gap: 0.05 }); d.put('bucket', ...n(-1.7, 1.2), { gap: 0.2 });
    show(d, d.put('cart', ...n(-3.0, -5.5), { s: 1.06, gap: 0.3, hide: 40, flip: f })); d.put('barrel', ...n(-1.3, -5.9), { gap: 0.3, hide: 20 }); d.put('stump', ...n(4.6, -2.9), { gap: 0.3, hide: 20 }); show(d, dead(d, 'corpse_lying', ...n(3.3, -9.5)), 8); dead(d, 'corpse_seated', ...n(-1.6, -9.8), { flip: !f }); d.put('bundle', ...n(1.0, -8.6), { gap: 0.2 }); lamp(d, ...n(-3.9, -4.4), ...n(4.5, -6.0), ...n(-2.6, -8.8)); d.put('cairn', ...n(4.9, -7.8), { gap: 0.3 });
    stash(d, n(-0.45, -2.8), n(1.2, -8.5), n(3.5, -2.6), n(4.2, -8.0));
  } },
};
Object.assign(SCENES, STARTS);

export function page(d, C, splat) {
  if (d.marks.page) return;
  const { x, z } = d.aside(C.x, C.z, 0.42); d.marks.page = { x, z }; d.landmark = { x, z };
  d.put('lectern', x, z, { s: 1.05, force: true, flip: false }); splat.dab(x, z, 1.4, d.abyss ? 2 : 1, 0.7, d.noise, 1.2);
  d.light('candles', x + 0.1, z + 0.5, { y: 0.9, radius: 3.8, intensity: 0.8 }); d.lit = true; d.reserve(x - C.side * 0.8, z + 0.6, 0.55); // one can always walk up to it
}
// What those who came to hear it have left, in the order they were in. ids: what each of them has left.
export function absent(d, C, splat, ids, counts, o = {}) {
  const m = d.marks.page, s = C.side, x = m.x + s * 1.55, z = m.z + 1.5; splat.dab(x, z, 1.9, d.abyss ? 2 : 1, 0.7, d.noise, 1.3); rows(d, ids, counts, x, z, s < 0, { step: 1.05, deep: 0.9, side: s, gap: 0.06, hide: 0, ...o });
  for (const [a, b] of [[-1.15, -0.35], [1.0, -0.5]]) d.put('candles', m.x + s * a, m.z + b, { gap: 0.1, s: 0.9, hide: 40 });
}
// Those who came to hear the page, on their knees, on the side away from the way. All look at the one who reads; nobody reads.
export function listeners(d, C, splat, ids = ['kneel_a', 'kneel_d', 'kneel_a']) {
  const m = d.marks.page, s = C.side, f = s < 0, x = m.x + s * 1.5, z = m.z + 1.35; // the lectern is up the screen, towards the way
  splat.dab(x, z, 1.7, d.abyss ? 2 : 1, 0.7, d.noise, 1.3); rows(d, ids, [2, 3], x, z, f, { step: 1.0, deep: 1.12, side: s });
  for (const [a, b] of [[-1.15, -0.35], [1.0, -0.5], [0.95, 0.35]]) d.put('candles', m.x + s * a, m.z + b, { gap: 0.1, s: 0.9, hide: 40 });
}
