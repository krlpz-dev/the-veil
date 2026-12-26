// The strand: what the sea has given back, and what those who live beside it have done with it. C.side: the side of the heart of the place where the way does not go.
// form: the only plans it goes with. last: what lies there instead of shingle. unmarked: nobody has put rods along the way (src/world/greve.js).
import { exact as Math } from '../core/exact.js';
import { page, show, dead, chest, stash } from './scenes.foret.js';
import { camp } from './camps.js';
import { EDGE } from '../anim/hull.js';

const SAND = 0, SILT = 1, WRACK = 2, LAST = 3, OARS = ['oar_a', 'oar_b', 'oar_c', 'oar_d', 'oar_e'];
const about = (d, C, t) => { d.landmark = t || { x: C.x, z: C.z }; if (t) show(d, t, 14); return t; };
// The free side of the heart of the place, from its middle outwards.
const open = (d, C, k = 1, n = 26) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, q = 0.4 * Math.sqrt(i) * k; return [C.x + C.side * (1.2 + q * Math.cos(a)), C.z - 0.4 + q * Math.sin(a)]; });
// A large thing that was painted from one corner: its middle goes where one says.
const large = (d, C, id, o = {}, k = 1) => d.first(id, open(d, C, k), { gap: 0.3, hide: 40, wide: 1.6, exact: true, ...o });
const put = (d, p, list) => { const f = p.flip ? -1 : 1; for (const [id, x, z, s = 1, o] of list) d.set(id, p.x + f * x, p.z + z, { s, gap: 0.15, hide: 30, any: true, ...o }); };

export const SCENES = {
  // One oar for each of them, upright, with his cap on it. The last one has not had his yet.
  rames: { kinds: ['silence', 'solitude', 'meute'], form: 'banc chenal', unmarked: true, run(d, C, splat) {
    const { r } = d, s = C.side; let last = -1; about(d, C, { x: C.x + s * 0.9, z: C.z });
    for (let j = -3; j <= 3; j++) for (let i = -7; i <= 7; i++) {          // in rows, as well as one man alone can make them
      const x = C.x + s * 0.6 + (i + (j & 1) * 0.5) * 1.38 + r.range(-0.15, 0.15), z = C.z - 0.3 + j * 1.62 + r.range(-0.13, 0.13); if (d.depth(x, z) < 0.55 || d.toLane(x, z) < 1.42) continue;
      let k = r.int(0, 4); if (k === last) k = (k + 1) % 5; last = k; d.set(OARS[k], x, z, { s: r.range(0.92, 1.06), flip: r.chance(0.5), gap: 0.12, hide: 200, exact: true });
    }
    splat.dab(C.x + s * 1.2, C.z + 0.3, 4.6, SILT, 0.42, d.noise, 1.3); const q = [[1.6, 5.2], [2.4, 5.2], [0.8, 5.4], [-2.2, 5], [2.8, -5.9]].map(([a, b]) => [C.x + s * a, C.z + b]).find(([x, z]) => d.toLane(x, z) > 1.8 && d.depth(x, z) > 0.8); if (q) dead(d, 'corpse_lying', q[0], q[1], { exact: true });
  } },
  // They all lie the same way, and so do those that are only bones.
  poissons: { kinds: ['silence', 'solitude', 'meute'], form: 'banc chenal', last: 'fish', run(d, C, splat) {
    const { r } = d, s = C.side; about(d, C, { x: C.x + s * 0.8, z: C.z }); for (let k = -3; k <= 3; k++) splat.dab(C.x + k * 2.7, C.z + d.noise(k, 1, 3) * 1.1, r.range(2.5, 3.1), LAST, 1, d.noise, 1.45, 0.05);
    for (let k = 0, n = 0; k < 90 && n < 26; k++) { const a = r.range(0, 6.283), q = r.range(2.9, 4.8), x = C.x + Math.cos(a) * q * 1.9, z = C.z + Math.sin(a) * q; if (d.depth(x, z) > 0.1) { d.set(r.pick(['fish_a', 'fish_b', 'fish_a', 'fish_b', 'fish_bones']), x, z, { force: true, soft: true, any: true, flip: false, s: r.range(0.85, 1.1) }); n++; } }
  } },
  // Every one of them is out, and has been laid down with care. Farther on, one is still burning on its post.
  lanternes: { kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, p = large(d, C, 'boat_lamps', { s: 1.02, flip: s < 0 }); about(d, C, p); if (!p) return; splat.dab(p.x + s * 0.4, p.z - 0.2, 3, SILT, 0.6, d.noise, 1.4, -0.5 * s); put(d, p, [['rope_coil', -1.5, 1.35], ['shells', 0.4, 1.25, 0.9]]);
    for (const u of [r.range(0.84, 0.9), r.range(0.7, 0.78), 0.8]) { const q = d.at(u); if (d.post(q.x + q.nx * s * (q.w + 0.6), q.z + q.nz * s * (q.w + 0.6), { hide: 60, any: true }, { radius: 5.2, intensity: 1 })) break; }
  } },
  // Posts to tie boats to. One has to imagine the water.
  amarres: { kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'moorings', { s: 1.12, flip: s < 0 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z - 0.2, 3.9, SILT, 1, d.noise, 1.35, -0.45 * s); put(d, p, [['moorings', 2.7, -2.3, 1.02], ['rope_coil', -1.7, 0.9, 1], ['boat_dry', -3.6, -3.4, 0.95]]);
  } },
  // It was made for the water to come up to it.
  jetee: { kinds: ['solitude', 'embuscade', 'meute'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'jetty', { s: 1, flip: s < 0, hide: 60, wide: 1.9 }, 1.5); about(d, C, p); if (!p) return; splat.dab(p.x + s * 0.5, p.z - 1.2, 3.6, SILT, 0.8, d.noise, 1.3, -0.6 * s); put(d, p, [['pots_wicker', -1.9, 0.75, 1], ['rope_coil', 1.2, 0.7], ['weed_rocks', 3.1, -1.1, 0.8], ['cask_sunk', -2.4, -0.9]]);
  } },
  // Whoever was mending the net has gone on with it for a while.
  casiers: { kinds: ['solitude', 'silence', 'embuscade'], run(d, C) {
    const s = C.side, p = large(d, C, 'net_heap', { s: 1.1 }); about(d, C, p); if (!p) return; const f = s; for (const [id, x, z, k = 1, o] of [['nets', 0.5, -1.7, 1, { flip: f < 0 }], ['corpse_seated', -1.45, -0.1, 1, { flip: f < 0, exact: true }], ['pots_wicker', 2.2, 0.1, 1], ['pots_wicker', 2.7, -1.5, 0.92, { flip: f > 0 }], ['rope_coil', -0.6, 1.0, 0.95], ['pots_wicker', -2.7, -1.35, 0.85]]) d.set(id, p.x + f * x, p.z + z, { s: k, gap: 0.15, hide: 40, any: true, ...o });
  } },
  // The only place where one can stay out of sight, and one is not the first to think of it.
  rochers: { kinds: ['meute', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, p = large(d, C, 'tide_pool', { s: 1.08 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 3.4, SILT, 0.7, d.noise, 1.3); let n = 0;
    for (const [id, x, z, k] of [['weed_rocks', 2.4, -1.3, 1.05], ['weed_rocks', -2.0, -1.8, 0.95], ['weed_rocks', 1.2, 2.3, 0.8], ['tide_pool', 3.5, 0.9, 0.8], ['weed_rocks', -0.4, -3.1, 1.1], ['net_heap', -2.3, 0.9, 0.8]]) if (d.set(id, p.x + s * x, p.z + z, { s: k * r.range(0.95, 1.05), gap: 0.35, hide: 12, any: true })) n++;
  } },
  // The mast came down with its sail. Somebody has slept under it since.
  mat: { kinds: ['solitude', 'meute', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'mast_down', { s: 1.05, flip: s < 0 }); about(d, C, p); if (!p) return; const f = p.flip ? -1 : 1; d.set('corpse_lying', p.x + f * 1.75, p.z + 1.05, { s: 1, gap: 0.05, hide: 30, any: true, over: true }); put(d, p, [['barrel', -2.1, -0.7], ['rope_coil', -0.6, 1.75], ['driftwood', 2.6, -1.0, 0.85]]); splat.dab(p.x, p.z, 2.8, WRACK, 0.35, d.noise, 1.6, -0.6 * f);
  } },
  // What a ship throws over the side, so as to stay up a little longer.
  cargaison: { kinds: ['solitude', 'meute', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'crates', { s: 1.08, wide: 1.2 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z + 0.2, 2.6, WRACK, 0.7, d.noise, 1.7, 0.15);
    for (const [id, x, z, k = 1] of [['cask_sunk', -1.35, 0.55], ['barrel', 1.35, -0.25], ['cask_sunk', 2.2, 0.75, 1.05], ['bundle', 0.55, 1.05], ['crates', -2.35, -0.85, 0.95], ['driftwood', 0.7, -1.5, 0.95], ['sea_chest', 2.7, -1.0, 1], ['barrel', -0.7, -1.35, 0.95]]) d.set(id, p.x + s * x, p.z + z, { s: k, gap: 0.2, hide: 24, any: true });
  } },
  // Where a life begins (see STARTS in scenes.foret.js). He turned a boat over and lay down under it. Its anchor is still out; whoever follows the chain finds what they left beside it.
  barque: { kinds: ['depart'], form: 'banc', wake: 'hull', way: (zi, zo, m) => [[0, zi, 1.6], [m * 1.95, zi - 0.5, 1.5], [m * 2.75, zi - 2.7, 1.6], [m * 2.3, zi - 5.4, 1.9], [m * 0.8, zi - 8.1, 2.3], [-m * 0.5, zi - 10.6, 2.5], [-m * 1.8, zi - 12.8, 2.4]], run(d, C, splat) {
    const m = C.side, { x, z } = C, n = (a, b) => [x + m * a, z + b], f = m < 0, hx = x - m * 0.85, hz = z - EDGE + 0.54, sure = { s: 1, force: true, exact: true }; d.landmark = { x: hx, z: hz - 0.9 };
    splat.dab(hx, hz - 0.4, 2.6, SILT, 0.5, d.noise, 1.5, -0.55 * m); d.put('boat_hollow', hx, hz - 0.04, { ...sure, flip: f }); show(d, d.put('boat_down', hx, hz, { ...sure, live: true, flip: f }), 14); d.marks.hull = { x: hx, z: hz, s: 1, flip: f };
    // his things, in a chest that the salt has opened
    chest(d, 'sea_chest', ...n(-1.75, 1.35), { flip: f }); Object.assign(d.marks.chest, { id: 'chest', art: 'sea_chest', open: true }); d.put('rope_coil', ...n(1.35, 0.95), { gap: 0.1 });
    // the chain goes from the stem to the anchor
    const flat = { ...sure, any: true, soft: true }; d.put('anchor_chain', ...n(-3.65, -0.55), { ...flat, flip: !f }); d.put('anchor_chain', ...n(-5.75, -0.6), { ...flat, flip: f }); show(d, d.put('anchor', ...n(-7.35, 0.35), { ...sure, flip: f })); const bag = n(-6.55, 1.35); d.marks.satchel = { x: bag[0], z: bag[1], flip: !f }; d.reserve(...bag, 0.5);
    // the others were on the sand
    show(d, dead(d, 'corpse_lying_2', ...n(1.7, -4.6), { flip: f, exact: true }), 8); dead(d, 'corpse_lying', ...n(-2.6, -9.2), { flip: !f }); dead(d, 'corpse_seated', ...n(3.4, -10.6), { flip: f });
    for (const [id, a, b, s] of [['cask_sunk', 3.7, 0.6, 1], ['nets', -4.6, -5.6, 1], ['pots_wicker', 4.9, -3.9, 0.95], ['driftwood', -1.2, 3.1, 1], ['weed_rocks', 5.6, -7.6, 1], ['shells', 0.7, 2.0, 0.9]]) d.set(id, ...n(a, b), { s, gap: 0.2, hide: 24, any: true, flip: a * m > 0 });
    stash(d, n(3.9, -5.9), n(-4.4, -7.4), n(4.4, 1.7), n(-3.5, 3.0));
  } },
  feu: { kinds: ['feu'], run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.15, C.z, C.side, splat, SAND); } },
  pupitre: { idea: 'lecture', kinds: ['page'], run(d, C, splat) {
    const s = C.side, q = open(d, C, 1.5).find(([x, z]) => d.toLane(x, z) > 1.9 && d.depth(x, z) > 0.9); page(d, C, splat, q && { x: q[0], z: q[1] }); const m = d.marks.page; splat.dab(m.x, m.z + 0.7, 2.7, SILT, 0.9, d.noise, 1.35);
    for (const [a, b] of [[-1.1, -0.35], [1.0, -0.5], [1.3, 0.6], [-1.35, 0.5]]) d.put('candles', m.x + s * a, m.z + b, { gap: 0.1, s: 0.9, hide: 40 });
  } },
};
