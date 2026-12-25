// The forges. They made everything the kingdom held in its hand; now nobody comes to fetch it. C.side: the side of the heart of the place where the way does not go.
// form: the only plans it goes with. bare: fewer furnaces there. dry: no metal runs there. land, whole: see scenes.camp.js and scenes.ville.js.
import { page, show, dead } from './scenes.foret.js';
import { camp } from './camps.js';
import { hearth } from './forges.js';
import { gutter } from './pour.js';

const FLAGS = 0, DIRT = 1, ASH = 2;
const about = (d, C, t) => { d.landmark = t || { x: C.x, z: C.z }; if (t) show(d, t, 14); return t; };
const open = (C, k = 1, n = 26) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, q = 0.4 * Math.sqrt(i) * k; return [C.x + C.side * (1.2 + q * Math.cos(a)), C.z - 0.4 + q * Math.sin(a)]; });
const large = (d, C, id, o = {}, k = 1) => d.first(id, open(C, k), { gap: 0.3, hide: 40, wide: 1.6, exact: true, ...o });
const around = (d, p, s, list) => { for (const [id, x, z, k = 1, o] of list) d.set(id, p.x + s * x, p.z + z, { s: k, gap: 0.2, hide: 26, any: true, ...o }); };

export const SCENES = {
  // Somebody was working here. He put his hammer down, and it is still where he put it.
  enclume: { kinds: ['solitude', 'silence', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'anvil_forge', { s: 1.25 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.8, ASH, 0.85, d.noise, 1.4); hearth(d, p.x + s * 1.7, p.z - 0.9, true); around(d, p, s, [['quench', -1.55, -0.7], ['corpse_seated', 1.1, 0.75, 1, { flip: s > 0 }], ['ingots', 2.6, 0.6], ['tool_rack', -0.2, -1.8]]);
  } },
  // The river that turned it has been going round by another way for years.
  roue: { kinds: ['solitude', 'silence', 'meute'], form: 'cour canal', bare: true, run(d, C, splat) {
    const s = C.side, p = large(d, C, 'mill_wheel', { s: 1.05, flip: s < 0 }, 2) || large(d, C, 'bellows'); about(d, C, p); if (!p) return; splat.dab(p.x, p.z - 0.4, 3.2, DIRT, 0.8, d.noise, 1.4); d.decal('puddle', p.x, p.z + 0.9, 2.2, { alpha: 0.7 }); around(d, p, s, [['bellows', 2.7, 0.4], ['corpse_lying', -1.4, 1.0], ['firewood', -2.6, 0.1], ['bucket', 1.3, 1.1]]);
  } },
  // They had to be kept awake, those who fed the fires.
  soufflets: { kinds: ['solitude', 'embuscade', 'meute'], run(d, C, splat) {
    const s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.4, ASH, 0.8, d.noise, 1.3); for (const [a, b, k] of [[1.0, -1.7, 1.05], [3.3, -0.8, 1], [1.6, 1.5, 1]]) { const p = d.set('bellows', C.x + s * a, C.z + b, { s: k, gap: 0.3, hide: 40, exact: true, flip: s < 0 }); if (p) { first ||= p; dead(d, 'corpse_seated', p.x - s * 1.05, p.z + 0.5, { any: true, flip: s < 0 }); } } about(d, C, first); around(d, C, s, [['chain_hook', 2.7, 0.7], ['coal_bin', -1.2, -2.4], ['charcoal', 0.2, 2.2]]);
  } },
  // Twelve hundred swords had been ordered. The iron came. The order that followed it did not.
  lingots: { kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.4, FLAGS, 0.8, d.noise, 1.3);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const p = d.set('ingots', C.x + s * (0.5 + i * 1.65), C.z - 1.9 + j * 1.5, { s: r.range(0.95, 1.08), gap: 0.35, hide: 50, exact: true }); if (p) first ||= p; } about(d, C, first); around(d, C, s, [['coal_cart', -2.0, -2.5], ['corpse_seated', -0.6, 0.9, 1, { flip: s > 0 }], ['weapon_rack', 3.0, -3.2]]);
  } },
  // What has cooled in it will never come out again.
  creuset: { kinds: ['solitude', 'meute', 'silence'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'crucible', { s: 1.25, flip: s < 0 }, 1.3); about(d, C, p); if (!p) return; splat.dab(p.x, p.z + 0.4, 3, ASH, 0.95, d.noise, 1.5); d.decal('ash', p.x - s * 0.5, p.z + 0.9, 2.4, { alpha: 0.9 }); dead(d, 'corpse_lying', p.x - s * 0.9, p.z + 1.1, { any: true }); around(d, p, s, [['chain_hook', 0.8, -1.3, 1.1], ['slag', 1.8, 0.5], ['slag', 2.7, -0.6, 0.9], ['tool_rack', -1.8, -0.9]]);
  } },
  // The heap is higher than a man. They were burnt in the order in which they stopped.
  charbon: { kinds: ['meute', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'coal_cart', { s: 1.1, flip: s < 0 }, 1.4); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 3.8, ASH, 1, d.noise, 1.4); around(d, p, s, [['coal_heap', 1.9, 0.3, 1.25], ['coal_heap', 2.9, -0.8, 1.2], ['coal_heap', -1.8, -0.5, 1.15], ['charcoal', 0.4, 1.1, 1.1], ['coal_bin', 1.2, -1.6], ['corpse_pile', -1.4, 1.2, 0.9]]);
  } },
  // Hooks, and what still hangs from them.
  crochets: { kinds: ['embuscade', 'silence', 'meute'], run(d, C, splat) {
    const s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.2, DIRT, 0.8, d.noise, 1.3); for (const [a, b, k, f] of [[0.7, -1.4, 1.1, 1], [2.5, -0.6, 1.05, 1], [-1.6, -2.3, 1, 0], [3.9, 0.9, 1, 0]]) { const p = d.set('chain_hook', C.x + s * a, C.z + b, { s: k, gap: 0.3, hide: 50, exact: true, flip: f ? s < 0 : s > 0 }); if (p) first ||= p; } about(d, C, first); around(d, C, s, [['cage', 1.7, 1.2], ['corpse_pile', 3.2, -1.9, 0.95], ['ingots', -0.5, 2.1], ['bones', 1.0, 0.2]]);
  } },
  // Two gutters come together there. It was the heart of the whole place, and it has not stopped.
  confluent: { kinds: ['meute', 'solitude'], form: 'cour canal', bare: true, run(d, C, splat) {
    const s = C.side, x = C.x + s * 1.1, z = C.z - 0.6; splat.dab(x + s, z, 3.4, ASH, 0.85, d.noise, 1.3); const l = [[x + s * 3.1, z - 2.6], [x + s * 2.6, z - 1.9], [x + s * 2.0, z - 1.0], [x + s * 1.5, z], [x + s * 1.3, z + 1.0], [x + s * 1.35, z + 2.1]].filter(([a, b]) => d.toLane(a, b) > 1.72 && d.depth(a, b) > 0.2); const p = large(d, { ...C, z: C.z + 0.2 }, 'valve', { s: 1.05 }); about(d, C, p);
    if (l.length > 3 && !(p && l.some(([a, b]) => Math.hypot(a - p.x, b - p.z) < 1.2))) gutter(d, l); around(d, C, s, [['slag', 3.6, 0.8], ['tool_rack', -1.4, -2.7]]);
  } },
  feu: { kinds: ['feu'], dry: true, run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.15, C.z, C.side, splat, ASH); } },
  // The book in which every blade had its number.
  commandes: { kinds: ['page'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'tool_rack', { s: 1.1 }); about(d, C, p); if (p) { splat.dab(p.x, p.z, 2.6, FLAGS, 0.8, d.noise, 1.3); around(d, p, s, [['anvil_forge', 1.5, 0.4], ['corpse_seated', -1.3, 0.2, 1, { flip: s < 0 }], ['ingots', 2.5, -0.5]]); } page(d, C, splat);
  } },
};
