// The town inside its walls. The houses are higher than the streets are wide, and behind a few shutters there is still a light.
// Here and there the way goes through a house that is open at both ends: whoever goes in can shut the door behind him (src/game/doors.js).
import { exact as Math } from '../core/exact.js';
import { across } from './across.js';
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
  under: [[/^house_/, DIRT, 0.8], [/^(market_stall|sacks|handcart|barricade|straw_box|crates)/, MUD, 0.6]], stains: ['stain', 'cracks', 'puddle', 'stain', 'cracks'],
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

// A house across the way, without its roof. What is in it is pushed against the wall, and both its doorways can be shut (src/game/doors.js).
// marks.house { x, z, w, h, doors: [{ x, z, side: 1 south, -1 north, solid }] }
const INSIDE = [[['bed', -0.6, -0.5], ['chair', 0.62, -0.62]], [['table', 0.6, -0.42], ['chair', 0.2, -0.66], ['barrel', -0.72, -0.62]], [['loom', -0.58, -0.45], ['bench', 0.6, -0.55]], [['sacks', 0.66, -0.5], ['barrel', -0.72, -0.6], ['crates', -0.62, 0.25]]];
function through(d, C, F) {
  const { r } = d, q = across(d, C, F, { w: 3.3, h: 2.5, often: d.form === 'rue' ? 0.4 : 1, jamb: DOOR, paved: FLAGS }); if (!q) return null; const { x, z, w, h, a } = q;
  return { stands(splat) {
    q.stands(splat); const doors = [1, -1].map((k) => { d.solids.push({ type: 'seg', x1: r2(a - DOOR), z1: r2(z + k * h), x2: r2(a + DOOR), z2: r2(z + k * h), r: 0.24, h: 1.2, off: true }); d.alone(a, z + k * h, 1.0); return { x: r2(a), z: r2(z + k * h), side: k, solid: d.solids.length - 1 }; });
    d.marks.house = { x: r2(x), z: r2(z), w, h, doors }; for (const [id, u, v] of r.pick(INSIDE)) d.set(id, x + u * w, z + v * h, { s: r.range(0.9, 1), gap: 0.2, hide: 40, any: true });
    const c = x + (a > x ? -1 : 1) * w * 0.4; d.set('candles', c, z - h + 0.6, { s: 1.1, gap: 0.1, hide: 90 }); d.light('candles', c, z - h + 0.7, { radius: 5.2, intensity: 1.1 });
  } };
}
