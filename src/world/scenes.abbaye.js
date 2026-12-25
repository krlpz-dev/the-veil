// The abbey. They prayed, they copied and they grew what heals. C.side: the side of the heart of the place where the way does not go.
// form: the only plans it goes with. bare: fewer arcades there. land, whole: see scenes.camp.js and scenes.ville.js.
import { page, show, dead } from './scenes.foret.js';
import { camp } from './camps.js';
import { pane } from './abbaye.js';

const FLAGS = 0, DIRT = 1, TURF = 2;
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
  feu: { kinds: ['feu'], run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.15, C.z, C.side, splat, DIRT); } },
  lutrin: { kinds: ['page'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'binder_table', { s: 1.05 }); about(d, C, p); if (p) { splat.dab(p.x, p.z, 2.4, FLAGS, 0.85, d.noise, 1.3); around(d, p, s, [['books_burnt', 1.3, 0.4], ['books_burnt', 0.7, 1.0, 0.9], ['book_desk', 2.0, -0.5], ['corpse_seated', -1.1, 0.1, 1, { flip: s < 0 }]]); } page(d, C, splat);
  } },
};
