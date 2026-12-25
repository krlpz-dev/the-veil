// The town inside its walls. The houses are higher than the streets are wide, and behind a few shutters there is still a light.
// Here and there the way goes through a house that is open at both ends: whoever goes in can shut the door behind him (src/game/doors.js).
import { slab } from './geom.js';
import { lays, wet, clamp, smoothstep } from './lay.js';

export const STONES = 0, DIRT = 1, MUD = 2, FLAGS = 3;                         // the brush
export const HOUSES = ['house_shut', 'house_lit', 'house_steps', 'house_gallery', 'house_shut', 'house_shop', 'house_steps'];
const r2 = (v) => Math.round(v * 100) / 100;
export const DOOR = 1.3;                                                       // metres from the middle of a doorway to its jamb
const K = {
  land: 'ville', earth: DIRT, limit: 132, dense: 4.1, houses: HOUSES, lamps: 3,
  size: { solitude: [19, 35, 40], meute: [20.5, 37, 43], silence: [19, 30, 35], embuscade: [20, 37, 43], feu: [18.5, 28, 31], page: [18.5, 28, 31] },
  radius: { solitude: 4.2, meute: 5.4, silence: 4.3, embuscade: 4.8, feu: 4.5, page: 4.2 },
  // rue: from wall to wall there is room for a cart. ruelle: there is not, and one goes through a house. place: they stand back round a fountain.
  forms: { rue: { calm: 0.6, wide: [1.95, 2.3], half: [2.5, 3.0], houses: 1, through: true }, ruelle: { calm: 0.55, wide: [1.85, 2.05], half: [2.0, 2.4], houses: 1.1, through: true }, place: { calm: 0.5, wide: [1.95, 2.3], half: [2.7, 3.2], houses: 1, room: 1.16, paved: true } },
  suits: { solitude: ['ruelle', 'rue', 'ruelle', 'place'], meute: ['place', 'rue', 'place'], silence: ['rue', 'place'], embuscade: ['ruelle', 'rue'], feu: ['rue', 'place'], page: ['rue'] },
  once: /^(fountain|market_stall|pillory|gibbet|strongbox|shutters_down|barricade|straw_box|sign_boot|handcart|street_steps)$/,
  brush(d, x, z, n, n2, t, out, T) {
    const pool = wet(x, z, d, n), mud = clamp((1 - smoothstep(0.1, 0.55, Math.abs(t))) * 0.55 + pool * 0.8), dirt = smoothstep(-0.8, 0.7, out + n * 0.7 + n2 * 0.2) * 0.85 * (1 - mud), C = d.clearings[0], flags = T.paved && C ? (1 - smoothstep(C.r * 0.7, C.r * 1.05, Math.hypot(x - C.x, z - C.z) + n * 0.8)) * (1 - mud * 0.5) : 0;
    return [Math.max(0.05, 1 - mud - dirt - flags), dirt * (1 - flags), mud * (1 - flags * 0.6), flags];
  },
  under: [[/^house_/, DIRT, 0.8], [/^(market_stall|sacks|handcart|barricade|straw_box|crates)/, MUD, 0.6]], stains: ['stain', 'puddle', 'puddle', 'cracks'],
  heaps: [
    [['sacks', 0, 0.7, 1], ['barrel', 1.4, 0.5, 1], ['bucket', -1.2, 0.2, 1]], [['handcart', 0, 0.9, 1], ['bundle', 1.6, 0.3, 1], ['crates', -1.7, 0.6, 1]], [['straw_box', 0, 0.8, 1], ['bucket', 1.4, 0.2, 1]], [['crates', 0, 0.6, 1], ['barrel', 1.1, 0.5, 1], ['barrel', -1.0, 0.7, 0.95]],
    [['street_steps', 0, 0.9, 1], ['rubble_b', 1.5, 0.4, 0.9]], [['shutters_down', 0, 0.8, 1], ['chair', 1.5, 0.3, 1]], [['sign_boot', 0, 0.4, 1], ['shoes', 0.8, 0.1, 1], ['crates', -1.1, 0.6, 1]], [['firewood', 0, 0.6, 1], ['trough', 1.8, 0.6, 1]], [['barricade', 0, 1.0, 0.95], ['chair', 1.9, 0.2, 1], ['bundle', -1.8, 0.3, 1]], [['corpse_pile', 0, 0.7, 1], ['bundle', 1.5, 0.3, 1]],
  ],
  low: [[['barrel', 0, 0.6, 1], ['bucket', 0.8, 0.3, 1]], [['bundle', 0, 0.5, 1], ['rubble_b', 1.2, 0.5, 0.9]], [['rubble_b', 0, 0.5, 1], ['shoes', -0.9, 0.2, 1]], [['bucket', 0, 0.4, 1], ['grass_b', 0.9, 0.5, 0.9]], [['bench', 0, 0.6, 1], ['bones', 1.2, 0.4, 1]]],
  fringe: ['barrel', 'crates', 'rubble_b', 'sacks', 'firewood', 'rubble_b', 'bench'], sills: ['grass_a', 'rubble_b', 'grass_b', 'bucket', 'bones', 'shoes', 'grass_a'], back: ['rubble_b', 'barrel', 'crates', 'sacks', 'rubble_a'], tall: ['street_lamp', 'sign_boot', 'gibbet'], lens: ['sign_boot', 'gibbet', 'street_lamp'], nook: ['crates', 'sacks', 'barrel', 'handcart'],
  lamp: (d, x, z) => { const p = d.put('street_lamp', x, z, { s: 1, gap: 0.4, hide: 26 }); if (p) d.light('candles', p.x, p.z + 0.1, { y: 2.3, radius: 5.6, intensity: 1.15 }); return p; },
  room: through,
  // behind one shutter out of three somebody has left a light, and it falls on the stones
  dress(d, built) { let n = 0; for (const { t, id, c } of built) if (/lit|gallery/.test(id) && n < 3) { n++; const f = c[0]; d.light('candles', f[0] + (t.flip ? -0.8 : 0.8), f[1] + 0.3, { y: 2.2, radius: 3.8, intensity: 0.55, color: [1, 0.62, 0.3] }); } },
};
export const ville = (node, meta) => lays(node, meta, K);

// A house across the way, without its roof: a door to the south, a door to the north, and no other way. What is in it is pushed against the wall.
// marks.house { x, z, w, h, doors: [{ x, z, side: 1 south, -1 north, solid }] }
const INSIDE = [[['bed', -0.6, -0.5], ['chair', 0.62, -0.62]], [['table', 0.6, -0.42], ['chair', 0.2, -0.66], ['barrel', -0.72, -0.62]], [['loom', -0.58, -0.45], ['bench', 0.6, -0.55]], [['sacks', 0.66, -0.5], ['barrel', -0.72, -0.6], ['crates', -0.62, 0.25]]];
const REST = 0.7, BEND = 3.6;                                                    // metres on both sides of the house where the way is straight, and those it takes to be itself again
function through(d, C, F) {
  const { r } = d; if (d.form === 'rue' && !r.chance(0.4)) return null; const l = d.lanes[0], w = 3.3, h = 2.5; let best = null, bv = 1e9;
  for (let z = d.entry.z - h - 3.6; z > (d.lanes[1]?.[0][1] ?? d.exits[0].z + 1) + h + REST + 2; z -= 0.4) {
    const on = l.filter((q) => Math.abs(q[1] - z) < h + REST), x = clamp(on.reduce((a, q) => a + q[0], 0) / on.length, -d.W / 2 + w + 0.6, d.W / 2 - w - 0.6); if (Math.hypot(x - C.x, z - C.z) < C.r + h + 0.7) continue;
    const v = Math.max(...on.map((q) => Math.abs(q[0] - x))) + r.next() * 0.6; if (v < bv && v < 2.4) { bv = v; best = { x, z, w, h, s: x, n: x }; }
  }
  if (!best) return null; const { x, z } = best, t = 0.4;
  let s = 0; l.forEach((q, i) => { const k = 1 - smoothstep(h + REST, h + REST + BEND, Math.abs(q[1] - z)); q[0] += (x - q[0]) * k; if (i) s += Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]); q.s = s; }); l.total = s; F.ribbon(l.filter((q) => Math.abs(q[1] - z) < h + REST + BEND + 1).map((q) => [q[0], q[1], 1.7]));
  best.s = best.n = x; best.x = clamp(x + r.sign() * r.range(0.5, 1.1), -d.W / 2 + w + 0.6, d.W / 2 - w - 0.6); return stands(d, F, best, t);
}
function stands(d, F, best, t) {
  const { r } = d, { x, z, w, h } = best;
  F.cut(slab(0, z, d.W, h + 0.55), 0.25); F.add(slab(x, z, w - 0.1, h + 0.2, 0, 0.1), 0.02); for (const [a, k] of [[best.s, 1], [best.n, -1]]) F.add(slab(a, z + k * (h + 0.6), DOOR + 0.45, 1.3), 0.2);
  return { ...best, stands(splat) {
    const W = (a, b, c, e, o) => d.wall([[a, b], [c, e]], { t, ruin: 0, ...o }), jamb = DOOR, low = 0.75; d.keep.push([x, z, 0.1]); splat.dab(x, z, w * 1.05, FLAGS, 0.75, null, 1);
    for (const [a, k, H] of [[best.s, 1, low], [best.n, -1, 2.5]]) { W(x - w, z + k * h, a - jamb - t / 2, z + k * h, { h: H }); W(a + jamb + t / 2, z + k * h, x + w, z + k * h, { h: H }); } for (const k of [-1, 1]) W(x + k * w, z + h, x + k * w, z - h, { h: 1.5, ruin: 0.12 });
    const doors = [[best.s, 1], [best.n, -1]].map(([a, k]) => { d.solids.push({ type: 'seg', x1: r2(a - jamb), z1: r2(z + k * h), x2: r2(a + jamb), z2: r2(z + k * h), r: 0.24, h: 1.2, off: true }); d.alone(a, z + k * h, 1.0); return { x: r2(a), z: r2(z + k * h), side: k, solid: d.solids.length - 1 }; });
    d.marks.house = { x: r2(x), z: r2(z), w, h, doors }; for (const [id, u, v] of r.pick(INSIDE)) d.set(id, x + u * w, z + v * h, { s: r.range(0.9, 1), gap: 0.2, hide: 40, any: true });
    d.set('candles', x + (best.n > x ? -1 : 1) * w * 0.4, z - h + 0.6, { s: 1.1, gap: 0.1, hide: 90 }); d.light('candles', x + (best.n > x ? -1 : 1) * w * 0.4, z - h + 0.7, { radius: 5.2, intensity: 1.1 }); d.decal('stain', x + r.range(-1, 1), z + 0.4, 1.6, { alpha: 0.6 });
  } };
}
