// Castle: what the court is used for. C {x, z, r, a, side, P(k, s, o)}: P = beside the high wall of side k, s metres from its outer corner, o metres in.
import { TAU } from '../core/mathx.js';
import { page } from './scenes.foret.js';
import { camp } from './camps.js';

const brazier = (d, x, z) => { const p = d.put('brazier', x, z, { gap: 0.4, hide: 40, s: 1 }); if (p) d.light('brazier', p.x, p.z); return p; };
const FIGHT = ['solitude', 'meute', 'embuscade', 'silence'];
// The first of these places where something of radius r can stand without blocking a way.
const seat = (d, C, r) => { const s = C.side; for (const [x, z] of [[1.9, -1.6], [2.7, -1.9], [0, -2.9], [3.3, -0.4], [-2.4, -1.8], [2.6, 1.2], [-3.3, -0.2], [0, 0.6]]) if (d.clear(C.x + s * x, C.z + z, r)) return { x: C.x + s * x, z: C.z + z }; return { x: C.x + s * 3, z: C.z - 1 }; };

export const SCENES = {
  // Nothing but the eye, and the light that waits round it.
  boss: { kinds: ['boss'], run(d, C) {
    d.marks.medallion = { x: C.x, z: C.z }; d.landmark = { x: C.x, z: C.z }; d.decal('medallion', C.x, C.z, 7.2, { rot: 0 });
    const id = d.r.pick(['statue_veiled', 'statue_veiled_2']); // two women of stone, the same one twice, behind him
    for (const k of [-1, 1]) { const p = C.P(k, C.a * 1.4, 1.15), q = C.P(k, C.a * 0.42, 1.2); d.put(id, p[0], p[1], { s: 1.18, gap: 0.3, hide: 40, exact: true, flip: k > 0 }); brazier(d, q[0], q[1]); }
  } },
  // The court of the guard. The racks are full.
  garde: { kinds: FIGHT, run(d, C) {
    d.landmark = { x: 0, z: C.z }; d.decal('medallion', C.x, C.z, 6, { rot: 0, alpha: 0.8 });
    for (const [k, s, id, f] of [[-1, 0.5, 'weapon_rack'], [-1, 1.62, 'stakes'], [1, 0.42, 'crates'], [1, 0.62, 'barrel'], [1, 1.62, 'weapon_rack'], [-1, 0.3, 'barrel']]) { const p = C.P(k, C.a * s, 1.05); d.put(id, p[0], p[1], { gap: 0.4, flip: f }); }
    const b = C.P(C.side, C.a * 1.25, 1.7); brazier(d, b[0], b[1]);
  } },
  // Where the sentences were read.
  supplice: { kinds: FIGHT, run(d, C) {
    const s = C.side, o = seat(d, C, 0.95), p = d.put('corpse_pile', o.x, o.z, { gap: 0.4, s: 1.1, hide: 40 }); d.landmark = p || { x: 0, z: C.z };
    for (const [x, z] of [[s * 4.2, -1.2], [s * 1.2, -4.4], [-s * 3.4, -2.6]]) d.put('cage', C.x + x, C.z + z, { gap: 0.5, hide: 24 }); d.put('skulls', C.x + s * 1.5, C.z - 1.2, { gap: 0.4 }); d.put('altar', C.x - s * 0.8, C.z - 3.2, { gap: 0.4, hide: 24 }); d.put('shoes', C.x + s * 1.2, C.z - 2.9, { gap: 0.3 }); d.decal('stain', C.x + s * 1.8, C.z - 1.6, 3);
    const q = C.P(-s, C.a * 1.4, 1.4); brazier(d, q[0], q[1]);
  } },
  // A well for a siege that never ended.
  citerne: { kinds: FIGHT, run(d, C, splat) {
    const s = C.side, o = seat(d, C, 0.95), p = d.put('well', o.x, o.z, { s: 1.15, gap: 0.3, hide: 50 }); d.landmark = p || { x: C.x, z: C.z - 2 }; if (!p) return;
    d.put('bucket', p.x - s * 1.25, p.z + 0.5, { gap: 0.2 }); d.put('bench', p.x + s * 1.9, p.z + 0.2, { gap: 0.3, flip: s < 0 }); d.put('corpse_lying', p.x - s * 1.9, p.z - 0.5, { gap: 0.3 }); d.put('barrel', p.x + s * 1.1, p.z - 1.1, { gap: 0.3 }); d.decal('puddle', p.x - s * 0.9, p.z + 1.1, 2); splat.dab(p.x, p.z, 1.7, 1, 0.75, d.noise);
    const q = C.P(-s, C.a * 0.9, 1.6); brazier(d, q[0], q[1]);
  } },
  // One tree in the middle of the stones. It has eaten well.
  arbre: { kinds: FIGHT, run(d, C, splat) {
    const s = C.side, o = seat(d, C, 0.7), p = d.put(d.r.chance(0.6) ? 'tree_red' : 'tree_dead_a', o.x, o.z, { s: 1.35, gap: 0.3, hide: 90 }); d.landmark = p || { x: C.x, z: C.z }; if (!p) return;
    splat.dab(p.x, p.z + 0.1, 1.9, 1, 1, d.noise, 1.15); splat.dab(p.x, p.z, 0.8, 2, 0.8, d.noise); d.decal('roots_flat', p.x, p.z + 0.3, 3.4, { alpha: 0.8 }); d.put('bench', p.x - s * 1.7, p.z + 0.1, { gap: 0.3, flip: s < 0 }); d.put('skulls', p.x + s * 1, p.z + 0.7, { gap: 0.3 }); d.put('corpse_seated_2', p.x + s * 0.2, p.z - 1.2, { gap: 0.1, exact: true }); d.decal('leaves_red', p.x + 0.5, p.z + 0.9, 2.6); d.decal('leaves_red', p.x - 1.2, p.z + 0.4, 2.2, { alpha: 0.7 });
    for (const [x, z] of [[0.6, 1.1], [-0.9, 0.9], [1.4, -0.2]]) d.put('grass_a', p.x + x, p.z + z, { gap: 0.3 }); const q = C.P(-s, C.a * 1.2, 1.4); brazier(d, q[0], q[1]);
  } },
  // Rows of benches in front of a stone woman. The service is not over.
  office: { kinds: FIGHT, run(d, C) {
    const s = C.side, q = C.P(s, C.a * 1.55, 1.7), p = d.put('statue_veiled', q[0], q[1], { s: 1.25, gap: 0.3, hide: 60 }); d.landmark = p || { x: C.x, z: C.z - 3 }; if (!p) return;
    for (const [x, z] of [[-0.8, 0.6], [0.8, 0.75], [0, 1.05]]) d.put('candles', p.x + x, p.z + z, { gap: 0.1, s: 0.9 }); d.light('candles', p.x, p.z + 0.8, { radius: 4.8, intensity: 1 });
    for (let k = 0; k < 3; k++) { const x = p.x - s * (1.5 + k * 1.0), z = p.z + 1.7 + k * 1.0; d.put('bench', x, z, { gap: 0.3, flip: s < 0, hide: 30 }); if (k !== 1) d.put('corpse_seated', x + s * 0.3, z - 0.75, { gap: 0.05, exact: true }); }
  } },
  pupitre: { kinds: ['page'], run(d, C, splat) { page(d, C, splat); const m = d.marks.page; for (let k = 0; k < 7; k++) { const a = (k * TAU) / 7; d.put('candles', m.x + Math.cos(a) * 1.9, m.z + Math.sin(a) * 1.6, { gap: 0.2 }); } } },
  // The gate of the castle and the last fire before it. Who sat there: camps.js.
  porte: { form: 'front', kinds: ['feu'], run(d, C, splat) { const s = C.side, f = camp(d, C.x - s * d.r.range(0.7, 1.2), C.z + d.r.range(-0.8, 0.6), s, splat); weight(d, splat, [[-s * 3.4, C.z - 3.4], [-s * 4.6, C.z - 2.6], [f.x - s * 6, C.z - 1]]); } },
  barbacane: { form: 'angle', kinds: ['feu'], run(d, C, splat) { const s = -Math.sign(d.exits[0]?.x || 1); camp(d, C.x + s * d.r.range(1.2, 2.4), C.z + d.r.range(-0.9, 0.5), s, splat); weight(d, splat, [[C.x - s * 4.3, C.z + 1.3], [C.x - s * 3.4, C.z + 2.3], [C.x - s * 5, C.z + 0.6]]); } },
};
// One thing on the other side of the court: the picture needs it, and the fire must not be alone.
function weight(d, splat, spots) {
  const id = d.r.pick(['statue_headless', 'statue_veiled', 'well', 'bell', 'tree_red', 'sarcophagus', 'stakes', 'cage']);
  for (const [x, z] of spots) { const p = d.put(id, x, z, { gap: 0.3, hide: 30 }); if (p) { splat.dab(p.x, p.z + 0.1, 1.2, 1, 0.75, d.noise, 1.2); d.put('ivy', p.x + 0.8, p.z + 0.3, { gap: 0.3 }); d.put('grass_a', p.x - 0.8, p.z + 0.5, { gap: 0.3 }); return; } }
}
