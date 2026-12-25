// The town that shut its gates. What was a street has become somewhere to hold out, one house after the other. C.side: the side of the heart of the place where the way does not go.
// form: the only plans it goes with. bare: fewer houses there. whole: nobody has built a house across the way there (src/world/ville.js).
import { page, show, dead } from './scenes.foret.js';
import { camp } from './camps.js';

const DIRT = 1, MUD = 2, FLAGS = 3;
const about = (d, C, t) => { d.landmark = t || { x: C.x, z: C.z }; if (t) show(d, t, 14); return t; };
// The free side of the heart of the place, from its middle outwards.
const open = (C, k = 1, n = 26) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, q = 0.4 * Math.sqrt(i) * k; return [C.x + C.side * (1.2 + q * Math.cos(a)), C.z - 0.4 + q * Math.sin(a)]; });
const large = (d, C, id, o = {}, k = 1) => d.first(id, open(C, k), { gap: 0.3, hide: 40, wide: 1.6, exact: true, ...o });
const around = (d, p, s, list) => { for (const [id, x, z, k = 1, o] of list) d.set(id, p.x + s * x, p.z + z, { s: k, gap: 0.2, hide: 26, any: true, ...o }); };

export const SCENES = {
  // They had stopped drinking from it before the end. The buckets are still full.
  fontaine: { kinds: ['solitude', 'meute', 'silence'], form: 'place', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'fountain', { s: 1.05 }, 1.6); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 3.4, FLAGS, 0.8, d.noise, 1.3); splat.dab(p.x, p.z + 0.9, 1.6, MUD, 0.7, d.noise, 1.5); d.decal('puddle', p.x - s * 1.3, p.z + 0.8, 2, { alpha: 0.7 });
    around(d, p, s, [['bucket', -1.5, 0.75], ['bucket', 1.65, 0.6, 0.95], ['corpse_seated', 1.9, -0.6, 1, { flip: s > 0 }], ['bucket', 0.4, 1.15], ['bench', 2.9, 0.7]]);
  } },
  // It was the day of the market. Everything that could be eaten is gone, and nobody has touched the rest.
  marche: { kinds: ['meute', 'solitude', 'embuscade'], form: 'place rue ruelle', run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.6, MUD, 0.6, d.noise, 1.4);
    for (const [a, b, k] of [[1.6, -1.2, 1.05], [3.6, 0.5, 1], [-2.9, -2.3, 1], [2.6, 2.6, 0.95]]) { const p = d.set('market_stall', C.x + s * a, C.z + b, { s: k, gap: 0.35, hide: 34, exact: true, flip: r.chance(0.5) }); if (p) first ||= p; } about(d, C, first);
    around(d, C, s, [['sacks', 0.3, -2.7], ['crates', 2.7, -0.4, 0.95], ['handcart', 1.2, 1.9], ['bucket', -1.8, -1.2], ['barrel', 4.3, -1.1]]); if (first) dead(d, 'corpse_lying', first.x - s * 0.4, first.z + 1.0, { any: true });
  } },
  // Everything they had, across the street. It held on that side.
  barricade: { kinds: ['embuscade', 'meute', 'solitude'], form: 'rue ruelle', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'barricade', { s: 1.1, wide: 1.2 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 3, DIRT, 0.7, d.noise, 1.4);
    around(d, p, s, [['barricade', 2.9, -0.7, 1], ['sacks', -1.9, -0.5], ['crates', 1.4, -1.6], ['barrel', -0.5, -1.7], ['shutters_down', 2.2, 1.0, 0.95]]); dead(d, 'corpse_seated', p.x + s * 0.4, p.z - 1.5, { any: true, flip: s > 0 }); dead(d, 'corpse_lying', p.x - s * 0.5, p.z + 1.05, { any: true });
  } },
  // Those who had wanted to open the gate again.
  pilori: { kinds: ['silence', 'solitude'], form: 'place', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'pillory', { s: 1.1 }, 1.4); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.8, FLAGS, 0.85, d.noise, 1.3); dead(d, 'corpse_seated', p.x + s * 0.85, p.z + 0.2, { any: true, flip: s > 0, exact: true });
    around(d, p, s, [['gibbet', 2.4, -0.9, 1.05], ['gibbet', -2.1, -1.5, 1, { flip: s > 0 }], ['shoes', 2.5, 0.1], ['shoes', -1.9, -0.6], ['bench', 0.3, 1.9], ['bench', 2.1, 1.6]]);
  } },
  // One pair at the foot of every bed. They had taken them off before they went out.
  cordonnier: { kinds: ['solitude', 'embuscade', 'silence'], form: 'rue ruelle', run(d, C, splat) {
    const { r } = d, s = C.side, p = large(d, C, 'sign_boot', { s: 1.1, flip: s < 0 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.6, DIRT, 0.7, d.noise, 1.4); around(d, p, s, [['bench', 1.5, 0.2], ['crates', 2.6, -0.5], ['table', 1.3, -1.35]]);
    for (let k = 0; k < 9; k++) d.set('shoes', p.x + s * (-0.8 + (k % 5) * 0.85) + r.range(-0.1, 0.1), p.z + 0.95 + Math.floor(k / 5) * 0.7, { s: r.range(0.85, 1), gap: 0.1, hide: 80, any: true });
  } },
  // From up there one could see who was coming.
  marches: { kinds: ['solitude', 'embuscade'], form: 'rue ruelle', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'street_steps', { s: 1.25, flip: s < 0 }, 1.3); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.8, FLAGS, 0.7, d.noise, 1.4); dead(d, 'corpse_seated', p.x - s * 0.9, p.z + 0.65, { any: true, flip: s > 0 }); around(d, p, s, [['street_steps', 2.3, -0.9, 1.15, { flip: s < 0 }], ['barrel', 1.5, 0.8], ['bucket', -1.7, 0.1], ['bundle', 0.5, 1.2]]);
  } },
  // The sick were brought down into the street, each of them with some straw.
  paille: { kinds: ['silence', 'solitude', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.6, DIRT, 0.7, d.noise, 1.3);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const p = d.set('straw_box', C.x + s * (0.9 + i * 2.35), C.z - 2.1 + j * 1.8, { s: 1, flip: s < 0, gap: 0.3, hide: 60, exact: true }); if (!p) continue; first ||= p; if (r.chance(0.35)) d.set('blankets', p.x + 0.2, p.z + 0.8, { gap: 0.05, s: 0.8, hide: 80, any: true }); }
    about(d, C, first); around(d, C, s, [['bucket', -0.7, 1.7], ['corpse_pile', 3.4, -3.1], ['handcart', -1.9, -2.5], ['bucket', 2.0, 2.6]]);
  } },
  // The gate opens inwards. There were too many of them against it.
  porte: { kinds: ['meute', 'silence', 'solitude'], form: 'place rue', run(d, C, splat) {
    const s = C.side, p = d.first('gate_town', open(C, 2.2, 40).map(([x, z]) => [x + s * 0.6, z - 1]), { gap: 0.3, hide: 60, wide: 1.8, exact: true, s: 1.05, flip: false }) || large(d, C, 'pillory'); about(d, C, p); if (!p) return; splat.dab(p.x, p.z + 1, 3, FLAGS, 0.85, d.noise, 1.3);
    if (p.id === 'gate_town') for (const k of [-1, 1]) { const x = p.x + k * 1.72; let l = 0; while (l < 3 && d.toLane(x, p.z - 0.25) > 1.6 && d.toLane(x + k * (l + 0.4), p.z - 0.25) > 1.75) l += 0.4; if (l > 0.7) d.wall([[x, p.z - 0.25], [x + k * l, p.z - 0.25]], { h: 2.6, t: 0.5, ruin: 0.25 }); }
    around(d, p, 1, [['corpse_pile', 0.1, 0.85, 1.1], ['corpse_pile', -1.4, 1.1, 0.95], ['corpse_lying', 1.5, 1.2], ['bundle', 2.1, 0.7], ['handcart', -2.8, 1.5], ['shoes', 0.9, 2.0]]);
  } },
  // Chairs in a row, in front of a wall. They had put on their best clothes.
  chaises: { kinds: ['silence', 'solitude'], form: 'place rue', run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3, FLAGS, 0.75, d.noise, 1.3);
    for (let j = 0; j < 2; j++) for (let k = 0; k < 5; k++) { const x = C.x + s * (0.4 + k * 1.02), z = C.z - 0.5 + j * 1.35, p = d.set(r.chance(0.45) ? 'corpse_seated' : 'chair', x, z, { s: 1, flip: false, gap: 0.12, hide: 60, any: true }); if (p) first ||= p; }
    around(d, C, s, [['table', 2.4, -2.1], ['street_lamp', -0.5, -1.5], ['barrel', 4.4, -1.7]]); about(d, C, first); const l = d.props.find((p) => p.id === 'street_lamp'); if (l) d.light('candles', l.x, l.z + 0.1, { y: 2.3, radius: 5.8, intensity: 1.2 });
  } },
  feu: { kinds: ['feu'], run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.15, C.z, C.side, splat, DIRT); } },
  // What the watch wrote every night is on the table, next to the lamp.
  registre: { kinds: ['page'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'table', { s: 1.1 }); about(d, C, p); if (p) { splat.dab(p.x, p.z, 2.4, FLAGS, 0.8, d.noise, 1.3); around(d, p, s, [['chair', 0.9, -0.55], ['corpse_seated', -1.0, -0.5, 1, { flip: s < 0 }], ['crates', 2.2, -0.4], ['spears', 1.7, -1.5]]); d.light('candles', p.x, p.z + 0.15, { y: 1.45, radius: 5, intensity: 1.1 }); d.set('candles', p.x, p.z + 0.02, { force: true, y: 0.8, s: 0.8, any: true }); } page(d, C, splat);
  } },
};
