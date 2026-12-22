// Forest: what was left in the clearing. Every scene is a small picture composed round C {x, z, r, side}, seen from the south.
import { TAU } from '../core/mathx.js';
import { arc, clipped, line } from './masonry.js';
import { camp } from './camps.js';

const ring = (d, id, n, x, z, rx, rz, a0, o = {}) => { const out = []; for (let k = 0; k < n; k++) { const a = a0 + (k * TAU) / n + d.r.range(-0.12, 0.12), p = d.put(id, x + Math.cos(a) * rx, z + Math.sin(a) * rz, { gap: 0.6, ...o }); if (p) out.push(p); } return out; };
const lamp = (d, x, z) => d.post(x, z);
const wax = (d, x, z, s = 1, light = false) => { const p = d.put('candles', x, z, { gap: 0.12, s, hide: 40 }); if (p && light) { d.light('candles', p.x, p.z, { radius: 4.2, intensity: 0.9 }); d.lit = true; } return p; };
// n lengths of a fence, one after the other, going down to the right (k = 1) or to the left (k = -1).
const rail = (d, id, x, z, n, k) => { const u = 1.16, v = id === 'fence' ? -0.64 : 0.7, f = id === 'fence' ? -k : k; for (let i = 0; i < n; i++) d.put(id, x + k * u * i, z + Math.abs(v) * i, { gap: 0.25, s: 1, flip: f < 0, hide: 12 }); };

export const SCENES = {
  // One immense oak. Somebody sits against it.
  chene: { kinds: ['solitude', 'silence', 'embuscade', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side, id = r.pick(['tree_oak_a', 'tree_oak_b']), f = s < 0;
    const t = d.put(id, C.x + s * C.r * 0.4, C.z - C.r * 0.3, { s: 1.28, hide: 40, gap: 0.3, flip: f }) || d.put(id, C.x + s * C.r * 0.85, C.z - C.r * 0.4, { s: 1.2, hide: 60, gap: 0.3, flip: f });
    if (!t) return; d.landmark = { x: t.x - s * 1.2, z: t.z + 1 };
    d.decal('roots_flat', t.x, t.z + 0.5, 6); splat.dab(t.x, t.z + 0.5, 2.7, 1, 0.75, d.noise, 1.25); splat.dab(t.x, t.z, 3.2, 2, 0.5, d.noise, 1.3);
    d.put('corpse_seated', t.x - s * 1.45, t.z + 1.05, { s: 1, gap: 0.1, flip: s > 0, exact: true }); d.put('mushrooms', t.x + s * 1.3, t.z + 1.1, { gap: 0.2 }); d.put('fern_green', t.x + s * 2.0, t.z + 0.7, { gap: 0.4 }); d.put('bundle', t.x - s * 2.2, t.z + 1.45, { gap: 0.2 });
    lamp(d, t.x - s * 2.6, t.z + 0.3) || lamp(d, t.x + s * 2.4, t.z + 1.2) || lamp(d, t.x + s * 0.9, t.z + 2.2); d.put('bush_red', t.x - s * 3.4, t.z - 0.1, { gap: 0.4 });
  } },
  // A line of graves, none of them straight. The last one is open, the spade is still in the earth.
  tombes: { kinds: ['solitude', 'silence', 'embuscade', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side, n = r.int(4, 6), a = r.range(-0.2, 0.2);
    for (let k = 0; k < n; k++) { const t = k / (n - 1) - 0.5, x = C.x - s * C.r * 0.05 + t * C.r * 1.5, z = C.z - C.r * 0.5 + Math.sin(a) * t * C.r * 1.6 + r.range(-0.18, 0.18); const p = d.put(r.chance(0.6) ? 'grave_a' : 'grave_b', x, z, { gap: 0.6, hide: 40 }); if (p) splat.dab(p.x, p.z + 0.75, 0.75, 1, 0.7, d.noise, 1.4, 1.57); }
    const g = d.put('grave_open', C.x + s * C.r * 0.6, C.z + C.r * 0.05, { gap: 0.4, hide: 40, s: 1.05 }); if (g) splat.dab(g.x, g.z, 1.6, 1, 0.85, d.noise, 1.3);
    const l = lamp(d, C.x + s * C.r * 0.36, C.z - C.r * 0.3) || lamp(d, C.x - s * C.r * 0.55, C.z - C.r * 0.62); d.landmark = l || g || { x: C.x, z: C.z - C.r * 0.5 };
    rail(d, 'iron_fence', C.x + s * C.r * 0.25, C.z - C.r * 0.98, 3, s); rail(d, 'iron_fence', C.x + s * C.r * 0.05, C.z - C.r * 0.98, 2, -s); d.put(r.pick(['grave_a', 'stele_eye']), C.x + s * C.r * 0.85, C.z + C.r * 0.5, { gap: 0.8, hide: 20 });
  } },
  // A cart that did not reach the village.
  charrette: { kinds: ['solitude', 'meute', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, p = d.first('cart', [[C.x + s * C.r * 0.42, C.z - C.r * 0.28], [C.x + s * C.r * 0.6, C.z - C.r * 0.15], [C.x + s * C.r * 0.78, C.z]], { s: 1.05, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    d.put('corpse_lying', p.x - s * 1.9, p.z + 0.7, { gap: 0.4 }); d.put('bundle', p.x - s * 0.8, p.z + 1.3, { gap: 0.3 }); d.put('shoes', p.x + s * 0.5, p.z + 1.5, { gap: 0.3 }); d.put('corpse_lying', p.x + s * 1.6, p.z + 1.5, { gap: 0.4 }); d.put('bucket', p.x - s * 1.5, p.z + 1.75, { gap: 0.3 });
    rail(d, 'fence', p.x + s * 1.3, p.z - 1.5, 2, s); d.decal('drag_marks', p.x - s * 2.6, p.z + 0.4, 3, { rot: r.range(-0.3, 0.3) }); d.decal('stain', p.x - s * 1.7, p.z + 0.8, 2.2);
    splat.dab(p.x, p.z + 0.3, 2.1, 1, 0.8, d.noise, 1.7); lamp(d, p.x - s * 1.5, p.z - 0.7);
  } },
  // Woodcutters. They left in the middle of the work.
  coupe: { at: [0.5, -0.4, 1.1], kinds: ['solitude', 'meute', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side; let k = 0;
    for (const [x, z] of [[0.55, -0.45], [0.8, 0.15], [0.1, -0.72], [-0.6, -0.55], [0.5, 0.6]]) { const p = d.put('stump', C.x + s * C.r * x, C.z + C.r * z, { s: r.range(0.9, 1.2), gap: 0.7, hide: 40 }); if (p) { splat.dab(p.x, p.z, 1, 1, 0.6, d.noise); if (k++ === 0) d.landmark = p; } }
    for (const [x, z] of [[0.3, -0.62], [0.36, -0.82], [0.33, -1.02]]) d.put('log', C.x + s * C.r * x, C.z + C.r * z, { gap: 0.3, flip: s < 0 }); d.put('stakes', C.x - s * C.r * 0.75, C.z - C.r * 0.6, { gap: 0.5 }); d.put('mushrooms', C.x + s * C.r * 0.62, C.z - C.r * 0.3, { gap: 0.3 });
    d.put('bundle', C.x + s * C.r * 0.72, C.z - C.r * 0.18, { gap: 0.3 }); d.put('bowls', C.x + s * C.r * 0.45, C.z - C.r * 0.2, { gap: 0.3 }); lamp(d, C.x + s * C.r * 0.95, C.z - C.r * 0.5);
  } },
  // Standing stones, all turned towards the same puddle.
  steles: { kinds: ['silence', 'embuscade', 'solitude', 'page'], run(d, C, splat) {
    const { r } = d, n = r.int(4, 5); d.landmark = { x: C.x, z: C.z - C.r * 0.5 };
    splat.dab(C.x, C.z, C.r * 0.5, 3, 0.95, d.noise, 1.15); d.decal('puddle', C.x, C.z, C.r * 0.62);
    ring(d, 'stele_eye', n, C.x, C.z, C.r * 0.76, C.r * 0.7, r.range(0, 1), { hide: 40, s: r.range(1.05, 1.25) }); d.put('bones', C.x + r.range(-0.6, 0.6), C.z + 0.2, { gap: 0.2 }); wax(d, C.x + C.side * C.r * 0.42, C.z - C.r * 0.5, 1, true);
    if (d.node.kind === 'page') page(d, C, splat);
  } },
  // Low water, dead wood.
  mare: { kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, x = C.x + s * C.r * 0.25, z = C.z - C.r * 0.1; d.landmark = { x, z }; d.dead = 3;
    splat.dab(x, z, C.r * 0.62, 3, 1, d.noise, 1.35, r.range(-0.5, 0.5)); for (const [a, e, q] of [[0, 0, 2.6], [1.3, 0.5, 1.8], [-1.1, 0.7, 1.6], [0.5, -1.1, 1.7]]) d.decal('puddle', x + a, z + e, q);
    d.put(r.pick(['tree_dead_a', 'tree_dead_b']), x + s * C.r * 0.55, z - C.r * 0.5, { s: 1.1, gap: 0.3, hide: 20 }); d.put('thorn_dead', x + s * C.r * 0.62, z + C.r * 0.2, { gap: 0.4 }); d.put('log', x - s * 0.4, z - C.r * 0.5, { gap: 0.4 }); d.put('shoes', x - s * 1.6, z + 1.2, { gap: 0.3 }); d.put('corpse_lying', x + s * 0.2, z + 0.1, { gap: 0.2 }); lamp(d, x - s * C.r * 0.55, z - C.r * 0.66);
  } },
  // An iron cage above the path, and what is left of its guest.
  cages: { kinds: ['silence', 'meute', 'solitude'], run(d, C, splat) {
    const s = C.side, p = d.first('cage', [[C.x + s * C.r * 0.3, C.z - C.r * 0.4], [C.x + s * C.r * 0.5, C.z - C.r * 0.3], [C.x + s * C.r * 0.66, C.z - C.r * 0.2]], { s: 1.15, gap: 0.3, hide: 60, flip: s > 0 }); d.landmark = p || { x: C.x, z: C.z };
    d.put('cage', C.x + s * C.r * 0.8, C.z - C.r * 0.05, { gap: 0.4, hide: 20, flip: s > 0 }); d.put('cage', C.x - s * C.r * 0.55, C.z - C.r * 0.7, { gap: 0.4, hide: 20 });
    if (p) { d.put('bones', p.x + 0.3, p.z + 0.7, { gap: 0.2 }); d.put('skulls', p.x + s * 1.2, p.z + 0.5, { gap: 0.3 }); splat.dab(p.x, p.z + 0.5, 1.4, 1, 0.8, d.noise, 1.3); d.decal('stain', p.x, p.z + 0.5, 1.8); wax(d, p.x - s * 0.8, p.z + 0.75, 0.95, true); }
  } },
  // A woman of stone under a veil of stone. Candles that nobody lit.
  voile: { kinds: ['silence', 'meute', 'solitude', 'page'], run(d, C, splat) {
    const s = C.side, p = d.first('statue_veiled', [[C.x + s * C.r * 0.2, C.z - C.r * 0.55], [C.x + s * C.r * 0.45, C.z - C.r * 0.45], [C.x + s * C.r * 0.62, C.z - C.r * 0.2], [C.x - s * C.r * 0.6, C.z - C.r * 0.3]], { s: 1.18, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.7, 1.7, 1, 0.8, d.noise, 1.4); wax(d, p.x - 0.75, p.z + 0.65); wax(d, p.x + 0.7, p.z + 0.8, 0.85); wax(d, p.x - 0.1, p.z + 1.05, 0.8); d.light('candles', p.x, p.z + 0.85, { radius: 4.6, intensity: 0.95 }); d.lit = true;
    d.put('fern_green', p.x - 1.6, p.z + 0.1, { gap: 0.5 }); d.put('bush_red', p.x + 1.8, p.z - 0.1, { gap: 0.5 }); d.put('bush_red', p.x - 1.5, p.z - 0.8, { gap: 0.4 }); d.put('doll', p.x + 0.35, p.z + 1.5, { gap: 0.1 }); if (d.node.kind === 'page') page(d, C, splat);
  } },
  // The well, the bucket, nobody.
  puits: { kinds: ['silence', 'embuscade', 'solitude', 'meute'], run(d, C, splat) {
    const s = C.side, p = d.first('well', [[C.x + s * C.r * 0.3, C.z - C.r * 0.2], [C.x + s * C.r * 0.55, C.z - C.r * 0.2], [C.x + s * C.r * 0.75, C.z]], { s: 1.08, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.3, 1.9, 3, 0.85, d.noise, 1.25); d.decal('puddle', p.x - s * 1.4, p.z + 0.9, 1.7); d.put('bucket', p.x - s * 1.2, p.z + 0.5, { gap: 0.2 }); d.put('bench', p.x + s * 1.7, p.z + 0.5, { gap: 0.4, flip: s < 0 }); rail(d, 'fence', p.x + s * 0.8, p.z - 1.7, 2, s); d.put('grass_a', p.x + s * 1.05, p.z + 0.9, { gap: 0.2 });
    d.put('corpse_lying', p.x - s * 2, p.z - 0.6, { gap: 0.4 }); lamp(d, p.x - s * 1.1, p.z - 1);
  } },
  // What is left of a house: a corner, a cradle, a chair on its side.
  masure: { at: [0.42, -0.3, 1.5], kinds: ['solitude', 'embuscade', 'meute', 'silence'], run(d, C, splat) {
    const { r } = d, s = C.side, x = C.x + s * C.r * 0.42, z = C.z - C.r * 0.3, L = (a, b, c, e, o) => clipped(d, line(x + s * a, z + b, x + s * c, z + e, 0.45), { t: 0.5, min: 0.7, edge: true, ...o });
    L(-1.9, -1.6, 2.3, -1.75, { h: 2.5, ruin: 0.6, tall: true }); L(2.3, -1.75, 2.45, 1.6, { h: 1.5, ruin: 0.65 }); L(2.45, 1.6, 1.0, 1.75, { h: 0.6, ruin: 0.4 }); L(-1.9, -1.6, -1.95, -0.6, { h: 1.4, ruin: 0.5 });
    splat.dab(x + s * 0.3, z, 2.1, 1, 0.85, d.noise, 1.15); const p = d.put(r.pick(['cradle', 'cradle', 'mirror', 'corpse_seated_2']), x + s * 1.0, z - 0.75, { gap: 0.2, hide: 40, exact: true }); d.landmark = p || { x, z };
    wax(d, x + s * 0.2, z - 0.85, 1, true); d.put('chair', x - s * 0.8, z + 0.1, { gap: 0.3 }); d.put('bowls', x + s * 0.9, z + 0.45, { gap: 0.2 }); d.put('doll', x - s * 0.1, z + 0.8, { gap: 0.2 }); d.put('bucket', x + s * 1.7, z + 0.6, { gap: 0.3 }); d.put('rubble_a', x - s * 2.2, z + 1.0, { gap: 0.4 });
    d.put('bush_red', x + s * 2.9, z + 0.2, { gap: 0.4 });
  } },
  // The washing is still out. It has been dry for a long time.
  linge: { at: [0.3, -0.34, 1.6], kinds: ['silence', 'solitude', 'meute'], run(d, C, splat) {
    const s = C.side, x = C.x + s * C.r * 0.3, z = C.z - C.r * 0.34, p = d.put('clothesline', x, z, { s: 1.12, gap: 0.3, hide: 40, flip: s < 0 }); d.put('clothesline', x + s * 1.9, z - 1.25, { s: 1.08, gap: 0.2, hide: 40, flip: s < 0 }); d.landmark = p || { x, z };
    d.put('bucket', x - s * 1.4, z + 0.35, { gap: 0.3 }); d.put('chair', x + s * 1.7, z + 0.55, { gap: 0.3 }); d.put('shoes', x + s * 0.2, z + 0.85, { gap: 0.2 }); d.put('bench', x - s * 1.6, z - 1.1, { gap: 0.4, flip: s < 0 }); d.put('ruin_corner', C.x + s * C.r * 0.95, C.z + C.r * 0.05, { gap: 0.4, hide: 30 }); rail(d, 'fence', x + s * 0.4, z - 2.7, 3, s);
    splat.dab(x, z + 0.3, 1.5, 1, 0.65, d.noise, 1.8, s * 0.5); lamp(d, x - s * 2.6, z - 0.4);
  } },
  // A cradle in the grass. Candles all round it, chairs that watch it.
  berceau: { kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d, { x, z } = d.aside(C.x + C.side * C.r * 0.18, C.z - C.r * 0.15, 0.42), p = d.put('cradle', x, z, { s: 1.12, gap: 0.2, hide: 60, force: true }); d.landmark = p; d.reserve(x, z + 1, 0.4);
    ring(d, 'candles', 7, x, z + 0.05, 1.25, 1.05, r.range(0, 1), { gap: 0.1, s: 0.85, hide: 40 }); d.light('candles', x, z + 0.5, { radius: 5, intensity: 1.05 }); d.lit = true; d.put('doll', x - C.side * 0.6, z + 1.75, { gap: 0.1 });
    for (const a of [0.5, 1.5, 2.6, 5.6]) d.put(r.chance(0.65) ? 'chair' : 'bench', x + Math.cos(a) * 2.6, z - Math.abs(Math.sin(a)) * 2.1, { gap: 0.4 }); d.put('corpse_seated', x + C.side * 2.3, z - 0.3, { gap: 0.2, exact: true, flip: C.side > 0 }); splat.dab(x, z, 1.4, 1, 0.7, d.noise);
  } },
  // Low water across the path, stones to cross it, somebody who did not cross.
  gue: { kinds: ['embuscade', 'meute', 'solitude'], run(d, C, splat) {
    const { r } = d, a = r.range(0.16, 0.34) * r.sign(), W = d.W / 2 + 1, z0 = C.z + r.range(-0.3, 0.6), at = (x) => z0 + Math.tan(a) * (x - C.x) + d.noise(x, 3, 4, 7) * 0.8; d.landmark = { x: C.x + C.side * 1.5, z: at(C.x + C.side * 1.5) };
    for (let x = -W; x <= W; x += 0.85) splat.dab(x, at(x), r.range(1.0, 1.35), 3, 1, d.noise, 1.2, a); for (let x = -W + 0.5; x < W; x += r.range(1.1, 1.7)) d.decal('puddle', x, at(x) + r.range(-0.2, 0.2), r.range(1.7, 2.5), { rot: a });
    for (let x = -W; x <= W; x += r.range(0.8, 1.5)) d.put(r.pick(['grass_b', 'grass_a', 'boulders_b', 'fern_green', 'grass_b', 'roots']), x, at(x) + r.sign() * r.range(1.2, 1.6), { gap: 0.6, s: r.range(0.8, 1.1) });
    const q = d.lanes[0].reduce((b, p) => (Math.abs(p[1] - at(p[0])) < Math.abs(b[1] - at(b[0])) ? p : b)); for (const k of [-1, 0, 1]) d.put('slab', q[0] + r.range(-0.35, 0.35), q[1] + k * 0.8, { gap: 0.5, s: 0.72 });
    const c = C.x + C.side * C.r * 0.42; d.put('corpse_lying', c, at(c) + 0.2, { gap: 0.2 }); d.put('shoes', c - C.side * 1.4, at(c) + 1.4, { gap: 0.3 }); d.put('log', c + C.side * 1.8, at(c + C.side * 1.8) - 0.4, { gap: 0.3, s: 1.15 }); lamp(d, c + C.side * 0.6, at(c) - 1.7);
  } },
  // Mushrooms in a circle. They danced. Nobody has moved the shoes.
  ronde: { kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d, { x, z } = d.aside(C.x + C.side * C.r * 0.2, C.z - C.r * 0.08, 0.5); d.landmark = { x, z }; d.reserve(x, z, 0.1);
    const n = 15; for (let k = 0; k < n; k++) { const a = (k * TAU) / n; d.put('mushrooms', x + Math.cos(a) * 1.95, z + Math.sin(a) * 1.75, { gap: 0.1, s: r.range(0.85, 1.25) }); }
    d.put('corpse_lying', x + 0.2, z - 0.1, { gap: 0.1 }); d.put('bones', x - 0.9, z + 0.6, { gap: 0.1 }); splat.dab(x, z, 1.5, 1, 0.55, d.noise); for (const a of [0.6, 2.5, 4.2, 5.4]) d.put('shoes', x + Math.cos(a) * 2.75, z + Math.sin(a) * 2.35, { gap: 0.3, s: 0.92 });
    d.put('stele_eye', x + C.side * 0.5, z - 2.9, { gap: 0.3, hide: 40, s: 1.15 }); wax(d, x - C.side * 0.35, z - 2.5, 1, true);
  } },
  // A mirror under a cloth, against a tree. A chair in front of it.
  miroir: { kinds: ['silence', 'page', 'solitude'], run(d, C, splat) {
    const s = C.side, p = d.first('mirror', [[C.x + s * C.r * 0.28, C.z - C.r * 0.42], [C.x + s * C.r * 0.5, C.z - C.r * 0.3], [C.x + s * C.r * 0.7, C.z], [C.x - s * C.r * 0.6, C.z - C.r * 0.3]], { s: 1.15, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    d.put('tree_oak_b', p.x + s * 0.9, p.z - 1.7, { s: 1.08, gap: 0.2, hide: 60, flip: s < 0 }); d.put('chair', p.x - s * 0.1, p.z + 1.3, { gap: 0.2 }); wax(d, p.x - 0.95, p.z + 0.35); wax(d, p.x + 0.9, p.z + 0.5, 0.9); d.light('candles', p.x, p.z + 0.7, { radius: 4.6, intensity: 0.95 }); d.lit = true;
    d.put('shoes', p.x + s * 1.3, p.z + 1.2, { gap: 0.2 }); d.put('bush_red', p.x + s * 1.9, p.z + 0.1, { gap: 0.4 }); splat.dab(p.x, p.z + 0.6, 1.4, 1, 0.7, d.noise, 1.3); if (d.node.kind === 'page') page(d, C, splat);
  } },
  // A dead tree hung with shoes, by the hundred. The lowest ones are the smallest.
  souliers: { kinds: ['silence', 'solitude', 'embuscade', 'meute'], run(d, C, splat) {
    const s = C.side, p = d.first('tree_shoes', [[C.x + s * C.r * 0.34, C.z - C.r * 0.3], [C.x + s * C.r * 0.55, C.z - C.r * 0.3], [C.x + s * C.r * 0.8, C.z - C.r * 0.25]], { s: 1.12, gap: 0.3, hide: 60, flip: s < 0 }); if (!p) return; d.landmark = p; d.dead = 1;
    splat.dab(p.x, p.z + 0.4, 2.1, 1, 0.85, d.noise, 1.2); d.decal('roots_flat', p.x, p.z + 0.3, 4.4); for (const [x, z] of [[-1.2, 0.9], [0.5, 1.35], [1.6, 0.6]]) d.put('shoes', p.x + s * x, p.z + z, { gap: 0.2, s: 0.92 }); d.put('bundle', p.x - s * 2, p.z + 0.4, { gap: 0.3 });
    wax(d, p.x - s * 0.4, p.z + 0.95, 1, true); d.put('bush_red', p.x + s * 2.4, p.z - 0.2, { gap: 0.4 });
  } },
  // A bed in the wood, made this morning.
  lit: { kinds: ['silence', 'solitude'], run(d, C, splat) {
    const s = C.side, p = d.first('bed', [[C.x + s * C.r * 0.26, C.z - C.r * 0.2], [C.x + s * C.r * 0.5, C.z - C.r * 0.2], [C.x + s * C.r * 0.7, C.z - C.r * 0.05]], { s: 1.05, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.2, 1.9, 1, 0.8, d.noise, 1.25); d.decal('leaves_brown', p.x, p.z + 0.6, 2.8); wax(d, p.x - s * 1.45, p.z + 0.1, 1, true); const c = d.put('chair', p.x + s * 1.6, p.z + 0.2, { gap: 0.2 }); if (c) d.put('clothes_folded', c.x + s * 0.7, c.z + 0.35, { gap: 0.1 });
    d.put('shoes', p.x - s * 0.5, p.z + 1.25, { gap: 0.1, s: 0.9 }); d.put('doll', p.x + s * 0.9, p.z + 1.3, { gap: 0.1 }); lamp(d, p.x + s * 1.9, p.z - 1.2); d.put('bush_red', p.x - s * 2.3, p.z - 0.7, { gap: 0.4 });
  } },
  // A door that stands alone. It is night on the other side.
  porte: { kinds: ['silence', 'embuscade', 'solitude'], run(d, C, splat) {
    const s = C.side, p = d.first('door_alone', [[C.x + s * C.r * 0.24, C.z - C.r * 0.36], [C.x + s * C.r * 0.46, C.z - C.r * 0.36], [C.x + s * C.r * 0.68, C.z - C.r * 0.2]], { s: 1.15, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    for (let k = 0; k < 6; k++) splat.dab(p.x, p.z + 0.2 + k * 0.6, 0.62, 1, 0.85, d.noise); d.decal('scratches', p.x, p.z + 1.1, 1.8); wax(d, p.x - 0.95, p.z + 0.35); wax(d, p.x + 0.95, p.z + 0.4, 0.9); d.light('candles', p.x, p.z + 0.8, { radius: 4.6, intensity: 0.95 }); d.lit = true;
    d.put('shoes', p.x + s * 0.7, p.z + 1.35, { gap: 0.1 }); d.put('bones', p.x - s * 1.4, p.z + 1.3, { gap: 0.3 }); for (const k of [-1, 1]) d.put('bush_dark', p.x + k * 1.9, p.z - 0.2, { gap: 0.4 }); d.put('stele_eye', p.x - s * 2.7, p.z - 0.9, { gap: 0.4, hide: 20 });
  } },
  // A boat, a day's walk from any water.
  barque: { kinds: ['solitude', 'meute', 'embuscade', 'silence'], run(d, C, splat) {
    const s = C.side, p = d.first('boat', [[C.x + s * C.r * 0.42, C.z - C.r * 0.24], [C.x + s * C.r * 0.6, C.z - C.r * 0.12], [C.x + s * C.r * 0.78, C.z + C.r * 0.05]], { s: 1, gap: 0.3, hide: 60, flip: s < 0 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.2, 2, 1, 0.8, d.noise, 1.5); for (const k of [1.9, 3.6]) d.decal('drag_marks', p.x - s * k, p.z + 0.35, 3.2, { rot: d.r.range(-0.15, 0.15) }); d.put('corpse_lying', p.x - s * 2.2, p.z + 0.9, { gap: 0.4 }); d.put('bundle', p.x + s * 0.9, p.z + 1.35, { gap: 0.3 }); d.put('bucket', p.x - s * 0.6, p.z + 1.3, { gap: 0.3 });
    d.put('thorn_dead', p.x + s * 2, p.z - 0.5, { gap: 0.4 }); lamp(d, p.x - s * 1.7, p.z - 0.9); d.put('skulls', p.x + s * 2, p.z + 0.8, { gap: 0.4 });
  } },
  // A fire in the open. Who sat there: camps.js. Behind them a broken fence, what is left of a house, or washing that never dried.
  feu: { kinds: ['feu'], run(d, C, splat) {
    const { r } = d, s = C.side, { x, z, id } = camp(d, C.x, C.z, s, splat, 1), k = r.next();
    if (k < 0.35) { if (id !== 'fuite') d.put('cart', x + s * C.r * 0.75, z - C.r * 0.62, { gap: 0.3, hide: 30 }); rail(d, 'fence', x - s * 0.6, z - 3.3, 2, -s); } else if (k < 0.7) clipped(d, arc(x + s * 0.3, z - 0.3, 3.1, s > 0 ? -Math.PI * 0.62 : -Math.PI * 0.98, Math.PI * 0.6), { h: 1.9, t: 0.5, ruin: 0.6, min: 1.2, tall: true, edge: true }); else { d.put('ruin_corner', x + s * C.r * 0.66, z - C.r * 0.5, { gap: 0.3, hide: 30 }); d.put('clothesline', x - s * 0.9, z - 3, { gap: 0.3, hide: 30 }); }
    d.post(x - s * C.r * 0.8, z - C.r * 0.5, {}, { radius: 3.6, intensity: 0.7 });
  } },
  // A lectern in the open. One black page.
  pupitre: { kinds: ['page'], run(d, C, splat) { page(d, C, splat); const m = d.marks.page; ring(d, 'candles', 6, m.x, m.z - 0.1, 1.55, 1.3, 0.3, { gap: 0.1, s: 0.9 }); for (const k of [-1, 1]) d.put('stele_eye', m.x + k * 2.2, m.z - 1.5, { gap: 0.3, hide: 30, s: 1.1 }); } },
  // Nothing at all but the eye of the ground.
  boss: { kinds: ['boss'], run(d, C, splat) { d.marks.medallion = { x: C.x, z: C.z }; d.decal('medallion', C.x, C.z, 7.2, { rot: 0 }); d.landmark = { x: C.x, z: C.z }; splat.dab(C.x, C.z, 4.4, 1, 0.9, d.noise); } },
};

export function page(d, C, splat) {
  if (d.marks.page) return;
  const { x, z } = d.aside(C.x, C.z, 0.42); d.marks.page = { x, z }; d.landmark = { x, z };
  d.put('lectern', x, z, { s: 1.05, force: true, flip: false }); splat.dab(x, z, 1.4, d.abyss ? 2 : 1, 0.7, d.noise, 1.2);
  d.light('candles', x + 0.1, z + 0.5, { y: 0.9, radius: 3.8, intensity: 0.8 }); d.lit = true;
}
