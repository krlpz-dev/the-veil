// The forges. They made everything the kingdom held in its hand; now nobody comes to fetch it. C.side: the side of the heart of the place where the way does not go.
// form: the only plans it goes with. bare: fewer furnaces there. dry: no metal runs there. land, whole: see scenes.camp.js and scenes.ville.js.
import { exact as Math } from '../core/exact.js';
import { page, show, dead } from './scenes.foret.js';
import { camp } from './camps.js';
import { hearth } from './forges.js';
import { gutter } from './pour.js';
import { oval } from './geom.js';
import { stands } from './folk.later.js';

const FLAGS = 0, DIRT = 1, ASH = 2;
const r2 = (v) => Math.round(v * 100) / 100, spot = (x, z, o) => ({ x: r2(x), z: r2(z), ...o });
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

  // ---- what one is looking for from one hall to the next (src/data/quests.js) ----------------------------------------------
  // The blade is on the anvil, and it has nothing one could hold it by. Two guards hang on the rack beside it.
  lame: { kinds: [], form: 'cour', quiet: true, run(d, C, splat) {
    const s = C.side, p = large(d, C, 'anvil_forge', { s: 1.25 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 3, ASH, 0.85, d.noise, 1.4); const q = d.set('tool_rack', p.x + s * 1.9, p.z - 0.5, { s: 1.05, gap: 0.2, hide: 30, any: true, flip: s < 0 }) || { x: p.x + s * 1.9, z: p.z - 0.5 }; d.marks.bare = spot(p.x, p.z + 0.62); d.marks.guards = spot(q.x, q.z + 0.7); for (const k of [d.marks.bare, d.marks.guards]) { d.alone(k.x, k.z, 0.55); d.guard(k, 9); }
    hearth(d, p.x - s * 1.8, p.z - 0.8, true); dead(d, 'corpse_seated', p.x - s * 0.9, p.z + 1.2, { any: true, flip: s < 0 });
  } },
  // Those who made the pommels are still round their bench.
  pommeaux: { kinds: [], form: 'cour halle', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'quench', { s: 1.1 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.8, DIRT, 0.85, d.noise, 1.4); d.marks.pommels = spot(p.x, p.z + 0.72); d.alone(p.x, p.z + 0.7, 0.55); d.guard(d.marks.pommels, 9); around(d, p, s, [['ingots', 1.7, -0.3], ['anvil_forge', -1.6, -0.5], ['corpse_seated', 1.0, 0.9, 1, { flip: s > 0 }]]);
    stands(d, p, [['gueux', -s * 1.5, 1.1], ['fondeur', s * 0.4, -1.6], ['gueux', s * 2.1, 1.0]], { group: 'bench' });
  } },
  // From the hearth to the water there are a few steps, and all those who worked there.
  bassin: { kinds: [], form: 'cour', bare: true, land(d, F, C) { F.add(oval(C.x, C.z, 5.4, 5.2), 0.7); }, run(d, C, splat) {
    const s = C.side, near = (x, z) => Array.from({ length: 110 }, (_, i) => [x + 0.32 * Math.sqrt(i) * Math.cos(i * 2.4), z + 0.32 * Math.sqrt(i) * Math.sin(i * 2.4)]).filter(([u, v]) => d.toLane(u, v) > 1.05), a = d.first('hearth_lit', near(C.x - s * 2.4, C.z + 2.1), { s: 1.1, gap: 0.1, exact: true, any: true }), b = d.first('quench', near(C.x + s * 2.4, C.z - 2.3), { s: 1.3, gap: 0.1, exact: true, any: true }); about(d, C, b); if (!a || !b) return;
    d.light('brazier', a.x, a.z + 0.25, { y: 0.7, radius: 5.4, intensity: 1.2, color: [1, 0.44, 0.16] }); (d.marks.hearths ||= []).push(spot(a.x, a.z)); d.marks.basin = { from: spot(a.x + s * 0.2, a.z + 0.85), to: spot(b.x, b.z + 0.85) }; for (const k of [d.marks.basin.from, d.marks.basin.to]) { d.alone(k.x, k.z, 0.55); d.guard(k, 9); } splat.dab(a.x, a.z, 2.4, ASH, 0.9, d.noise, 1.3); splat.dab(b.x, b.z, 2.2, DIRT, 0.9, d.noise, 1.3); d.decal('puddle', b.x, b.z + 0.7, 1.7, { alpha: 0.8 });
    stands(d, C, [['gueux', 0, 0.2], ['bouclier', s * 1.2, -1.1], ['fondeur', s * 1.4, -2.7], ['gueux', -s * 0.9, -1.4], ['enchaine', s * 2.4, 0.4]], { group: 'basin' });
  } },
  // Somebody has struck the wall as he went by, and the next time he struck higher.
  coups: { kinds: [], form: 'cour halle', run(d, C, splat) {
    const s = C.side, z = C.z - 2.1; let first = null; splat.dab(C.x + s, C.z - 1, 3.2, FLAGS, 0.8, d.noise, 1.3); [[0.6, 0], [2.0, -0.15], [3.4, 0.05]].forEach(([a, b], i) => { const x = C.x + s * a; d.wall([[x - 0.62, z + b], [x + 0.62, z + b]], { h: 1.15 + 0.55 * i, t: 0.5, ruin: 0.75 }); first ||= { x, z: z + b }; d.set('rubble_b', x + s * 0.2, z + b + 0.72, { s: 0.9 + 0.1 * i, any: true, gap: 0.05 }); d.decal('cracks', x, z + b + 0.55, 1.3 + 0.35 * i, { alpha: 0.9 }); });
    d.marks.blows = spot(C.x + s * 2.0, z + 0.85); d.alone(d.marks.blows.x, d.marks.blows.z, 0.5); d.guard(d.marks.blows, 9); about(d, C, first); dead(d, 'corpse_lying', C.x + s * 0.7, C.z + 0.3, { any: true });
  } },
  // It has grown since it was his. The hammer has not.
  apprenti: { kinds: [], form: 'cour', bare: true, land(d, F, C) { F.add(oval(C.x, C.z, 5, 5), 0.7); }, run(d, C, splat) {
    const s = C.side, p = large(d, { ...C, z: C.z - 2.2 }, 'anvil_forge', { s: 1.2 }); about(d, C, p); splat.dab(C.x, C.z, 4, ASH, 0.9, d.noise, 1.4); for (const [a, b, k] of [[-1.7, 1.4, 1.8], [1.5, 0.6, 2.2], [0.2, -1.2, 1.6]]) d.decal('cracks', C.x + a, C.z + b, k, { alpha: 0.9 }); around(d, C, s, [['slag', 3.6, -1.2], ['corpse_pile', -3.2, -1.6, 0.9], ['rubble_a', 3.4, 1.7]]);
    stands(d, C, [['apprenti', s * 0.6, -0.7, { exact: true, trigger: 'near', group: 'apprenti' }]]); d.marks.apprentice = spot(C.x, C.z);
  } },
  // ---- the great forge: always the last place of that country (ENDS, src/data/quests.js) ------------------------------------
  geante: { kinds: [], form: 'cour', bare: true, dry: true, land(d, F, C) { F.add(oval(C.x, C.z - 0.3, 5.8, 5.6), 0.7); }, run(d, C, splat) {
    const s = C.side, x = r2(C.x + s * 1.2), z = r2(C.z - 2.5), p = d.put('forge_giant', x, z, { s: 1, force: true, any: true, exact: true, flip: false }); about(d, C, p || { x, z }); splat.dab(x, z + 1.6, 4.4, ASH, 1, d.noise, 1.4); d.marks.giant = { x, z, at: spot(x, z + 0.95), mouth: spot(x, z + 0.12) }; d.alone(x, z + 1, 0.9); d.guard({ x, z: z + 1 }, 9); for (const k of [-1, 1]) hearth(d, x + k * 3.5, z + 0.9, true);
    around(d, { x, z }, s, [['anvil_forge', 2.0, 1.5], ['chain_hook', -2.3, 0.9, 1.1], ['crucible', 2.9, 2.6], ['ingots', -2.9, 2.4]]); stands(d, { x: C.x, z: C.z }, [['ancien', -s * 1.4, 0.2, { trigger: 'sight' }], ['garde', s * 1.8, 1.0], ['fondeur', s * 0.2, -0.4], ['bouclier', -s * 0.6, 1.5]], { group: 'forge' });
  } },
  // ---- the two events (PLACES, src/data/seldom.js) ---------------------------------------------------------------------------
  // The hall under the furnace. The gutters are empty, and those who ought to be at work stand in the way of them.
  coulee: { kinds: [], form: 'cour', bare: true, whole: true, dry: true, quiet: true, land(d, F, C) { F.add(oval(C.x + C.side * 1.9, C.z, 5.9, 6.3), 0.8); }, run(d, C, splat) {
    const s = C.side, x = r2(C.x + s * 1.9), z = r2(C.z), P = (l) => l.map(([a, b]) => [x + s * a, z + b]), along = (l) => { const out = [l[0]]; for (let i = 1; i < l.length; i++) for (let k = 1; k <= 4; k++) out.push([l[i - 1][0] + ((l[i][0] - l[i - 1][0]) * k) / 4, l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * k) / 4]); return out; };
    splat.dab(x, z, 5.4, FLAGS, 0.8, d.noise, 1.3); splat.dab(x, z - 4.4, 3.2, ASH, 1, d.noise, 1.3); d.put('furnace_lit', x, z - 5.3, { s: 1.1, force: true, any: true, exact: true, flip: false }); d.put('valve', x + s * 1.5, z - 4.2, { s: 1.05, force: true, any: true, exact: true, flip: s < 0 });
    const from = d.marks.molten?.length || 0, ways = [[[0, -4.2], [0, -3.4], [0, -2.6]], [[0, -2.6], [-1.1, -2.2], [-2.2, -1.5]], [[0, -2.6], [1.1, -2.2], [2.2, -1.5]], [[-2.2, -1.5], [-3.4, -0.5], [-3.9, 1.0], [-3.8, 2.8]], [[-2.2, -1.5], [-1.4, -0.5], [-0.5, 0.6], [-0.3, 2.9]], [[2.2, -1.5], [1.4, -0.5], [0.5, 0.6], [0.3, 2.9]], [[2.2, -1.5], [3.4, -0.5], [3.9, 1.0], [3.8, 2.8]]]; for (const l of ways) gutter(d, along(P(l)), { dry: true, w: 0.27 });
    const at = (a, b) => spot(x + s * a, z + b); d.marks.casting = { x, z, s, from, chest: at(0, 1.5), valve: at(1.5, -3.5), mouth: at(0, -4.4), points: [at(-0.75, -2.95), at(-2.9, -1.9), at(2.9, -1.9)] }; for (const q of [d.marks.casting.valve, ...d.marks.casting.points]) d.alone(q.x, q.z, 0.4); d.alone(x, z + 1.5, 0.7); about(d, C, { x, z });
    for (const q of d.marks.casting.points) d.put('valve', q.x, q.z - 0.35, { s: 0.55, force: true, any: true, exact: true, flip: false });
    stands(d, { x, z }, [['gueux', -s * 3.6, 1.2], ['frais', -s * 3.5, 2.4], ['frais_f', -s * 3.0, 0], ['gueux', -s * 0.6, 0.6], ['frais', s * 0.6, 0.5], ['gueux', s * 0.1, 2.5], ['bouclier', -s * 0.4, 3.1], ['frais', s * 0.8, -0.3], ['gueux', s * 3.6, 0.9], ['fondeur', s * 3.6, 2.1], ['frais_f', s * 3.1, 0]].map(([t, a, b], i) => [t, a, b, { yaw: r2(Math.PI + (i * 1.9 % 1.6) - 0.8) }]), { group: 'casting', trigger: 'sight', pose: 'stand', exact: true });
  } },
  // He goes round and round, between the fires and the water.
  fer: { kinds: [], form: 'cour', bare: true, whole: true, dry: true, quiet: true, land(d, F, C) { F.add(oval(C.x, C.z, 6, 5.6), 0.8); }, run(d, C, splat) {
    const s = C.side, x = r2(C.x), z = r2(C.z - 0.2); about(d, C, { x, z }); splat.dab(x, z, 5, FLAGS, 0.8, d.noise, 1.3); const w = d.put('mill_wheel', x + s * 3.4, z - 3.0, { s: 1.1, force: true, any: true, exact: true, flip: s < 0 }), l = [];
    for (const [a, b] of [[-3.6, -2.2], [-4.2, 1.0]]) { const p = hearth(d, x + s * a, z + b, true); if (p) l.push(spot(p.x, p.z)); } d.marks.welded = { x, z, water: spot(x + s * 2.7, z - 1.5), hot: l }; for (const k of [0, 1]) d.decal('puddle', x + s * (2.7 - k * 0.3), z - 1.5 + k * 0.6, 2.6 - k * 0.8, { alpha: 0.85 }); splat.dab(x + s * 2.7, z - 1.4, 1.9, DIRT, 0.9, d.noise, 1.3); void w;
    stands(d, { x, z }, [['soude', -s * 1.6, -0.6, { exact: true, trigger: 'near', group: 'welded', more: { rounds: { x: r2(x - s * 0.2), z: r2(z - 0.4), r: 1.9, v: 0.6 } } }]]); around(d, { x, z }, s, [['chain_hook', -2.2, -3.4], ['ingots', 4.2, 1.6], ['corpse_pile', -4.4, 2.8, 0.9]]);
  } },
};
