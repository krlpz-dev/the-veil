// The abbey. They prayed, they copied and they grew what heals. C.side: the side of the heart of the place where the way does not go.
// form: the only plans it goes with. bare: fewer arcades there. land, whole: see scenes.camp.js and scenes.ville.js.
import { exact as Math } from '../core/exact.js';
import { page, show, dead } from './scenes.foret.js';
import { oval } from './geom.js';
import { camp } from './camps.js';
import { pane, boarded } from './abbaye.js';
import { leads } from './donjon.js';
import { stands } from './folk.later.js';

const FLAGS = 0, DIRT = 1, TURF = 2;
const r2 = (v) => Math.round(v * 100) / 100, candle = (d, x, z, o = {}) => { const q = d.set('candelabra', x, z, { s: 1, gap: 0.12, hide: 70, any: true, ...o }); if (q) d.light('candles', q.x, q.z + 0.1, { y: 1.8, radius: 5, intensity: 1.05 }); return q; };
const about = (d, C, t) => { d.landmark = t || { x: C.x, z: C.z }; if (t) show(d, t, 14); return t; };
const open = (C, k = 1, n = 26) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, q = 0.4 * Math.sqrt(i) * k; return [C.x + C.side * (1.2 + q * Math.cos(a)), C.z - 0.4 + q * Math.sin(a)]; });
const large = (d, C, id, o = {}, k = 1) => d.first(id, open(C, k), { gap: 0.3, hide: 40, wide: 1.6, exact: true, ...o });
const around = (d, p, s, list) => { for (const [id, x, z, k = 1, o] of list) d.set(id, p.x + s * x, p.z + z, { s: k, gap: 0.2, hide: 26, any: true, ...o }); };

export const SCENES = {
  // What grows there heals. It goes on growing.
  simples: { kinds: ['solitude', 'silence', 'meute'], form: 'jardin', bare: true, run(d, C, splat) {
    const s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.8, DIRT, 0.7, d.noise, 1.3); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const p = d.set('herb_bed', C.x + s * (0.7 + i * 2.6), C.z - 2.3 + j * 1.9, { s: 1.02, flip: s < 0, gap: 0.35, hide: 60, exact: true }); if (p) { first ||= p; (d.marks.herbs ||= []).push({ x: p.x, z: p.z }); } }
    about(d, C, first); around(d, C, s, [['bucket', -0.8, 0.6], ['corpse_seated', -1.2, -2.0, 1, { flip: s < 0 }], ['mortar_great', 4.1, -3.1]]);
  } },
  // A bed for each of them, and each of them is made.
  dortoir: { kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.6, FLAGS, 0.85, d.noise, 1.3); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const p = d.set('monk_bed', C.x + s * (0.7 + i * 2.55), C.z - 2.2 + j * 1.85, { s: 1, flip: s < 0, gap: 0.3, hide: 60, exact: true }); if (!p) continue; first ||= p; if (r.chance(0.5)) d.set('shoes', p.x - s * 0.2, p.z + 0.55, { gap: 0.05, hide: 90, any: true }); } about(d, C, first); around(d, C, s, [['candelabra', -0.9, -2.6], ['prayer_bench', -1.3, 1.9]]);
    const l = d.props.find((p) => p.id === 'candelabra'); if (l) d.light('candles', l.x, l.z + 0.1, { y: 1.8, radius: 5, intensity: 1.05 });
  } },
  // The glass is whole. It is the only thing here that nobody has broken.
  vitrail: { kinds: ['solitude', 'meute', 'silence'], run(d, C, splat) {
    const s = C.side; splat.dab(C.x + s, C.z + 0.4, 3.4, FLAGS, 0.9, d.noise, 1.3); const p = pane(d, C.x + s * 1.5, C.z - 2.0, 'glass_blue', true), q = pane(d, C.x + s * 3.7, C.z - 1.4, 'glass_red', true); about(d, C, p || q); around(d, C, s, [['prayer_bench', 0.3, 2.2], ['prayer_bench', 2.6, 2.4], ['corpse_seated', 2.5, 0.9, 1, { flip: s > 0 }], ['column_broken', -0.7, -2.6]]);
  } },
  // Bread was cut there, in silence, twice a day.
  refectoire: { kinds: ['meute', 'embuscade', 'solitude'], run(d, C, splat) {
    const { r } = d, s = C.side, p = large(d, C, 'table_long', { s: 1 }, 1.4) || large(d, C, 'table'); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 3.2, FLAGS, 0.9, d.noise, 1.3); around(d, p, s, [['bench', 0.2, 1.05], ['bench', 1.5, -1.0], ['corpse_seated', -1.6, 0.2, 1, { flip: s < 0 }], ['bowls', 1.0, 1.4], ['bowls', -0.9, 1.3], ['barrel', 2.6, -0.4], ['prayer_bench', -2.0, -1.6]]);
  } },
  // One well for all of them. The cross was put up afterwards.
  puits: { kinds: ['silence', 'solitude', 'meute'], form: 'cloitre jardin', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'well_cross', { s: 1.1 }, 1.4); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 3.2, TURF, 0.8, d.noise, 1.4); d.decal('puddle', p.x - s * 1.2, p.z + 0.7, 1.7, { alpha: 0.7 }); around(d, p, s, [['bucket', -1.35, 0.4], ['corpse_seated', 1.45, 0.25, 1, { flip: s > 0 }], ['grave_b', 2.6, -0.8], ['grave_a', 3.5, 0.2], ['grave_b', 1.9, -1.6]]);
  } },
  // They were copying the same page, all of them.
  copistes: { kinds: ['solitude', 'embuscade', 'silence'], form: 'nef cloitre', run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.4, FLAGS, 0.9, d.noise, 1.3); for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { const p = d.set('book_desk', C.x + s * (0.4 + i * 1.55), C.z - 1.3 + j * 1.7, { s: 1, flip: false, gap: 0.25, hide: 60, exact: true }); if (!p) continue; first ||= p; if (r.chance(0.5)) d.set('books_burnt', p.x + 0.6, p.z + 0.35, { gap: 0.05, hide: 90, any: true }); } about(d, C, first); around(d, C, s, [['binder_table', 1.8, -3.0], ['corpse_seated', -0.8, 0.9, 1, { flip: s > 0 }], ['candelabra', 4.7, -1.2]]); const l = d.props.find((p) => p.id === 'candelabra'); if (l) d.light('candles', l.x, l.z + 0.1, { y: 1.8, radius: 5, intensity: 1.05 });
  } },
  // Everything has its label. One shelf is empty.
  apothicairerie: { kinds: ['solitude', 'silence', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'apothecary', { s: 1.1, flip: s < 0 }, 1.2); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.8, FLAGS, 0.9, d.noise, 1.3); around(d, p, s, [['mortar_great', 1.9, 0.5], ['apothecary', 2.3, -0.9, 1], ['monk_bed', -2.0, 0.6], ['bucket', 0.6, 1.0], ['herb_bed', 0.2, -2.0]]);
  } },
  // Somebody still puts candles there.
  autel: { kinds: ['silence', 'solitude', 'meute'], form: 'nef cloitre', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'altar_stone', { s: 1.15 }, 1.4); about(d, C, p); if (!p) return; splat.dab(p.x, p.z + 0.4, 3.2, FLAGS, 0.95, d.noise, 1.3); for (const k of [-1, 1]) { const q = d.set('candelabra', p.x + k * 1.5, p.z - 0.15, { s: 1, gap: 0.15, hide: 60, any: true }); if (q) d.light('candles', q.x, q.z + 0.1, { y: 1.8, radius: 4.8, intensity: 1 }); } around(d, p, s, [['prayer_bench', 0.4, 2.0], ['prayer_bench', 2.4, 1.8], ['corpse_lying', -0.9, 1.0], ['font', 3.1, 0.1]]);
  } },
  // ---- what is only there when something is to be done (src/data/quests.js, src/data/seldom.js) ----
  // Whoever came in here was written down, with what was wrong with him (src/game/cell.js).
  malades: { kinds: [], form: 'cloitre nef', whole: true, run(d, C, splat) {
    const s = C.side; splat.dab(C.x + s, C.z, 3.6, FLAGS, 0.9, d.noise, 1.3); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) d.set('monk_bed', C.x + s * (1.6 + i * 2.5), C.z - 2.5 + j * 2.0, { s: 1, flip: s < 0, gap: 0.3, hide: 60, exact: true }); const p = large(d, C, 'book_desk', { s: 1.05, flip: false }, 1.3) || { x: C.x + s, z: C.z + 1 }; about(d, C, p); d.marks.register = { x: r2(p.x), z: r2(p.z + 0.6) }; d.reserve(p.x, p.z + 0.7, 0.7); candle(d, p.x + s * 1.0, p.z - 0.2); around(d, p, s, [['corpse_seated', -1.1, -0.1, 1, { flip: s < 0 }], ['bucket', 2.1, 0.7]]);
  } },
  // He had the keys. He did not get as far as the door.
  portier: { kinds: [], form: 'cloitre nef', whole: true, quiet: true, run(d, C, splat) {
    const s = C.side; splat.dab(C.x + s, C.z, 3.6, FLAGS, 0.9, d.noise, 1.3); const beds = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const p = d.set('monk_bed', C.x + s * (1.3 + i * 2.55), C.z - 2.3 + j * 1.85, { s: 1, flip: s < 0, gap: 0.3, hide: 60, exact: true }); if (p) beds.push(p); }
    const p = d.first('corpse_seated', open(C, 0.9).map(([x, z]) => [x - s * 1.3, z + 0.5]), { gap: 0.1, hide: 60, exact: true, any: true, flip: s < 0 }) || { x: C.x, z: C.z }; about(d, C, p); d.marks.porter = { x: r2(p.x), z: r2(p.z + 0.35) }; d.reserve(p.x, p.z + 0.6, 0.7); candle(d, p.x + s * 0.9, p.z - 0.5);
    stands(d, C, [['gueux', s * 0.4, -2.9, {}], ['frais', -s * 1.4, -1.6, {}]], { group: 'ward' }); stands(d, { x: 0, z: 0 }, beds.slice(0, 2).map((b) => ['rampant', b.x, b.z + 0.75, { trigger: 'near', pose: 'lie', group: 'under' }]));      // they wait under the beds
  } },
  // A door that shuts from this side, and a voice behind it.
  cellule: { kinds: [], form: 'cloitre', bare: true, whole: true, quiet: true, run(d, C, splat) {
    const s = C.side, at = open(C, 1.5, 40).map(([x, z]) => [x + s * 0.6, z - 1.2]), p = d.first('cell_door', at, { gap: 0.3, hide: 60, wide: 1.6, exact: true, flip: false, s: 1 }) || d.put('cell_door', C.x + s * 1.6, C.z - 2, { s: 1, force: true, any: true, exact: true, flip: false }); about(d, C, p); splat.dab(p.x, p.z + 0.8, 3, FLAGS, 0.9, d.noise, 1.3); const x = r2(p.x - 0.5); d.marks.cell = { x, z: r2(p.z + 0.65) }; d.reserve(x, p.z + 0.7, 0.9); candle(d, p.x + 1.9, p.z + 0.35);
    let q = null; for (let k = 0; k < 60 && !q; k++) { const a = k * 2.4, w = 1.7 + 0.05 * k, X = p.x + Math.cos(a) * w, Z = p.z + 2.2 + Math.sin(a) * w * 0.7; if (Z < p.z + 1.3 || d.depth(X, Z) < 1 || d.toLane(X, Z) < 1.3) continue; q = d.set('trapdoor', X, Z, { s: 1, gap: 0.35, hide: 20, exact: true, live: true, any: true }); }
    if (q) { leads(d, q.x, q.z + 0.1, 'tombeau', 0.62); d.marks.passage = { x: r2(q.x), z: r2(q.z), i: d.props.indexOf(q) }; } around(d, p, s, [['prayer_bench', -2.4, 1.3], ['bowls', 0.5, 1.0]]); stands(d, p, [['gueux', -2.6, 2.6, {}]], { group: 'cell' });
  } },
  // Somebody has nailed boards over it from inside (src/game/windows.js).
  fenetre: { kinds: [], form: 'nef cloitre', whole: true, run(d, C, splat) { const s = C.side, p = boarded(d, C.x + s * 1.9, C.z - 1.7); about(d, C, p); splat.dab(p.x, p.z + 1, 3.2, FLAGS, 0.9, d.noise, 1.3); around(d, { x: p.x, z: p.z }, s, [['prayer_bench', -2.3, 2.6], ['prayer_bench', 1.9, 2.3], ['crates', 1.7, 0.2], ['column_broken', -2.2, -0.4]]); } },
  // Two of the windows have been uncovered, or have not. They all look at the same stone.
  dalle: { kinds: [], form: 'nef', whole: true, run(d, C, splat) {
    const s = C.side, p = boarded(d, C.x + s * 1.6, C.z - 2.0, 'glass_blue'), l = [[-2.5, 0.35, 'glass_red'], [2.5, 0.35, 'glass_blue']].map(([a, b, id]) => ({ ...boarded(d, p.x + a, p.z + b, id, true) })); about(d, C, p); splat.dab(p.x, p.z + 1.6, 3.6, FLAGS, 0.95, d.noise, 1.3); d.marks.slab = { x: r2(p.x), z: r2(p.z + 1.95), lit: l }; d.decal('cracks', p.x, p.z + 1.95, 1.5, { alpha: 0.8 }); d.reserve(p.x, p.z + 2, 1.2); around(d, p, s, [['prayer_bench', -2.6, 3.0], ['prayer_bench', 2.6, 3.1]]);
  } },
  // Somebody reads, and as long as he does they stay on their knees (src/game/office.js).
  office: { kinds: [], form: 'nef', bare: true, whole: true, quiet: true, land(d, F, C) { F.add(oval(C.x, C.z, 5.6, 5.4), 0.7); }, run(d, C, splat) {
    const x = r2(C.x + C.side * 0.8), z = r2(C.z - 3.0); about(d, C, { x, z }); splat.dab(x, z + 2, 4.8, FLAGS, 0.95, d.noise, 1.2); d.put('altar_stone', x, z - 1.3, { s: 1.1, force: true, any: true, exact: true, flip: false }); for (const k of [-1, 1]) candle(d, x + k * 1.6, z - 1.1, { force: true, exact: true }); d.put('book_desk', x, z + 0.45, { s: 1, force: true, any: true, exact: true, flip: false }); d.marks.office = { x, z, r: 6.4 }; d.reserve(x, z + 1.2, 0.8);
    stands(d, { x, z }, [['erudit', 0, -0.35, { yaw: 0, trigger: 'wake', pose: 'stand', still: true, exact: true, group: 'reader' }]]); const rows = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = (i < 2 ? i - 2.05 : i - 0.95) * 1.25; rows.push([(i + j) % 3 ? 'gueux' : 'frais', a, 2.1 + j * 1.25]); }
    stands(d, { x, z }, rows, { group: 'office', trigger: 'wake', pose: 'kneel', gaze: true, still: true, weak: true, weapon: '', spread: 0.6 });
  } },
  // Five floors, and a door that does not shut any more (src/game/belfry.js).
  tour: { kinds: [], form: 'cloitre', bare: true, whole: true, run(d, C, splat) {
    const s = C.side, p = d.first('bell_tower', open(C, 1.8, 50).map(([x, z]) => [x + s * 0.9, z - 1.4]), { gap: 0.3, hide: 60, wide: 1.6, exact: true, flip: false, s: 0.95 }) || d.put('bell_tower', C.x + s * 2.6, C.z - 2.4, { s: 0.95, force: true, any: true, exact: true, flip: false }); about(d, C, p); splat.dab(p.x, p.z + 0.9, 3, FLAGS, 0.85, d.noise, 1.3);
    const e = d.node.exits[0]; d.exits.push({ x: r2(p.x), z: r2(p.z + 0.35), r: 0.75, side: 'trail', next: e.next, to: e.to, trail: true }); d.marks.below = { skin: 'clocher', size: 'tour', floors: 5, vault: false }; d.marks.tower = { x: r2(p.x), z: r2(p.z + 0.35) }; d.reserve(p.x, p.z + 1, 1); d.light('candles', p.x, p.z + 0.5, { y: 1, radius: 4.2, intensity: 1 }); around(d, p, s, [['grave_b', -2.9, 1.3], ['rubble_a', 2.6, 0.9], ['corpse_lying', -1.7, 1.9]]);
  } },
  feu: { kinds: ['feu'], run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.15, C.z, C.side, splat, DIRT); } },
  lutrin: { kinds: ['page'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'binder_table', { s: 1.05 }); about(d, C, p); if (p) { splat.dab(p.x, p.z, 2.4, FLAGS, 0.85, d.noise, 1.3); around(d, p, s, [['books_burnt', 1.3, 0.4], ['books_burnt', 0.7, 1.0, 0.9], ['book_desk', 2.0, -0.5], ['corpse_seated', -1.1, 0.1, 1, { flip: s < 0 }]]); } page(d, C, splat);
  } },
};
