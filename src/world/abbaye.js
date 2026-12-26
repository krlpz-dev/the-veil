// The abbey. It has no roof any more; its glass is whole. Where the moon goes through it there are patches of colour on the ground, and the dead stop at their edge (src/game/panes.js).
import { exact as Math } from '../core/exact.js';
import { lays, wet, clamp, smoothstep } from './lay.js';
import { across } from './across.js';

export const FLAGS = 0, DIRT = 1, TURF = 2, LEAVES = 3;                        // the brush
const r2 = (v) => Math.round(v * 100) / 100, TINT = { glass_blue: [0.16, 0.36, 1.1], glass_red: [1.1, 0.15, 0.12] };
const K = {
  land: 'abbaye', earth: DIRT, limit: 130, dense: 7.4, houses: ['cloister', 'cloister_broken', 'cloister'], lamps: 2, spaced: 4,
  size: { solitude: [18.5, 35, 40], meute: [20, 37, 43], silence: [18.5, 30, 35], embuscade: [19.5, 37, 43], feu: [18, 28, 31], page: [18, 28, 31] },
  radius: { solitude: 4.4, meute: 5.5, silence: 4.5, embuscade: 4.9, feu: 4.6, page: 4.3 },
  // cloitre: arcades round a square of grass. nef: one goes through the church. jardin: between the beds of herbs.
  forms: { cloitre: { calm: 0.55, wide: [1.95, 2.3], half: [3.4, 4.2], houses: 1, room: 1.1 }, nef: { calm: 0.5, wide: [1.95, 2.2], half: [2.9, 3.6], houses: 0.8, through: true, paved: true }, jardin: { calm: 0.7, wide: [1.95, 2.3], half: [3.9, 4.8], houses: 0.55, green: true } },
  suits: { solitude: ['cloitre', 'nef', 'jardin'], meute: ['cloitre', 'jardin', 'nef'], silence: ['nef', 'cloitre', 'jardin'], embuscade: ['nef', 'cloitre'], feu: ['cloitre', 'jardin'], page: ['cloitre', 'nef'] },
  once: /^(well_cross|bell_tower|altar_stone|font|mortar_great|apothecary|binder_table|cell_door)$/,
  brush(d, x, z, n, n2, t, out, T) {
    const turf = smoothstep(T.green ? -2.2 : -1.1, T.green ? 0.2 : 0.9, out + n * 1.1 + n2 * 0.3) * 0.9, leaf = smoothstep(0.35, 0.8, d.noise(x, z, 3.4, 14)) * 0.5 * (1 - turf * 0.4), dirt = clamp(wet(x, z, d, n) * 0.6 + (T.green ? (1 - smoothstep(0.4, 1.3, t)) * 0.7 : 0)) * (1 - leaf);
    return [Math.max(0.05, 1 - turf - leaf - dirt), dirt, turf * (1 - dirt * 0.6), leaf];
  },
  under: [[/^(herb_bed|mortar)/, DIRT, 0.9], [/^(cloister|bell_tower|cell_door|glass)/, FLAGS, 0.6]], stains: ['cracks', 'stain', 'cracks', 'puddle'],
  heaps: [
    [['herb_bed', 0, 0.8, 1], ['bucket', 1.7, 0.3, 1]], [['prayer_bench', 0, 0.8, 1], ['books_burnt', 1.6, 0.3, 1]], [['glass_broken', 0, 0.7, 1], ['rubble_b', 1.2, 0.5, 1], ['rubble_a', -1.4, 0.6, 1]], [['monk_bed', 0, 0.9, 1], ['shoes', 1.4, 0.1, 1]], [['column_broken', 0, 0.6, 1], ['column_fallen', 2.0, 0.7, 1]],
    [['book_desk', 0, 0.6, 1], ['books_burnt', 1.1, 0.4, 1]], [['grave_b', 0, 0.6, 1], ['grave_a', 1.3, 0.8, 1], ['grass_b', -1.1, 0.5, 1]], [['statue_headless', 0, 0.7, 1], ['candles', 0.9, 0.3, 1]], [['herb_bed', 0, 0.8, 1], ['herb_bed', 2.5, 1.0, 0.95]], [['prayer_bench', 0, 0.8, 1], ['prayer_bench', 2.2, 0.9, 1]],
  ],
  low: [[['rubble_b', 0, 0.5, 1], ['grass_b', 1.0, 0.5, 1]], [['grave_b', 0, 0.6, 0.95]], [['books_burnt', 0, 0.4, 1], ['rubble_b', 1.1, 0.5, 0.9]], [['herb_bed', 0, 0.7, 0.95]], [['bones', 0, 0.4, 1], ['grass_a', 0.9, 0.4, 1]]],
  fringe: ['rubble_a', 'rubble_b', 'column_broken', 'grass_b', 'bush_dark', 'rubble_b', 'grave_b'], sills: ['grass_a', 'grass_b', 'rubble_b', 'grass_a', 'ivy', 'grass_b'], back: ['rubble_a', 'bush_dark', 'column_broken', 'grave_a'], tall: ['column', 'glass_broken', 'column'], lens: ['column', 'candelabra', 'glass_broken'], nook: ['prayer_bench', 'monk_bed', 'column_fallen', 'crates'],
  lamp: (d, x, z) => { const p = d.put('candelabra', x, z, { s: 1, gap: 0.4, hide: 26 }); if (p) d.light('candles', p.x, p.z + 0.1, { y: 1.8, radius: 5, intensity: 1.05 }); return p; },
  room(d, C, F) {
    const q = across(d, C, F, { w: 4, h: 4.2, jamb: 1.4, high: [0.8, 2.6, 1.6], paved: FLAGS, off: [0.1, 0.6], ruin: 0.3 }); if (!q) return null; const { r } = d, { x, z, w, h, a } = q;
    return { stands(splat) { q.stands(splat); for (const k of [-1, 1]) { pane(d, x + k * (w - 1.05), z - h + 0.95, k > 0 === r.chance(0.5) ? 'glass_blue' : 'glass_red', true); for (const v of [0.2, 0.62]) d.set('prayer_bench', x + k * (w - 1.1), z + h * v, { gap: 0.2, hide: 40, any: true, flip: k > 0 }); } if (Math.abs(a - x) > 1.6) d.set('font', x, z, { gap: 0.2, any: true }); } };
  },
  after(d) { const { r } = d; if (!d.playing) for (const p of d.props) if (p.id === 'herb_bed' && (d.marks.herbs?.length || 0) < 6 && d.toLane(p.x, p.z) < 2.9 && !d.marks.herbs?.some((q) => q.x === p.x && q.z === p.z)) (d.marks.herbs ||= []).push({ x: p.x, z: p.z }); if (d.marks.boards) return; for (let k = 0, n = d.marks.panes?.length || 0; k < 60 && n < 2; k++) { const q = d.at(r.range(0.2, 0.8)), s = r.sign(), o = r.range(1.9, 2.8); const wide = d.marks.office ? 3.6 : 2, down = d.marks.office ? 11 : 6; if (d.landmark && Math.abs(q.x + q.nx * s * o - d.landmark.x) < wide && q.z - d.landmark.z > 0.6 && q.z - d.landmark.z < down) continue; if ((d.marks.panes || []).some((p) => Math.hypot(p.x - q.x - q.nx * s * o, p.z - q.z) < 6)) continue; if (pane(d, q.x + q.nx * s * o, q.z + q.nz * s * o - 1.2, r.pick(['glass_blue', 'glass_red']))) n++; } },
};
// A window that is still standing, and what it lets through on the ground in front of it.
//   marks.panes [{ x, z, r, id }]
export function pane(d, x, z, id, force) {
  const p = d.put(id, x, z, { s: 1, gap: 0.3, hide: force ? 60 : 18, exact: true, any: !!force, flip: false }); if (!p) return null; const at = { x: r2(p.x), z: r2(p.z + 1.75), r: 1.45, id };
  (d.marks.panes ||= []).push(at); d.light('moon', at.x, at.z, { y: 0.9, radius: 3.1, intensity: 2.6, far: true, color: TINT[id] || TINT.glass_blue }); d.guard({ x: at.x, z: at.z }, 12); return p;
}
// One that has been boarded up: src/game/windows.js takes the boards away, and puts the glass and its light there. open: it is one of those that were uncovered before.
export function boarded(d, x, z, id = d.r.pick(['glass_blue', 'glass_red']), open = false) {
  const p = d.put('glass_boarded', x, z, { s: 1, force: true, exact: true, any: true, flip: false, live: true }), q = { x: r2(p.x), z: r2(p.z), id, i: d.props.indexOf(p) }; if (!open) d.marks.boards = q; d.reserve(q.x, q.z + 0.8, 0.9); d.guard({ x: q.x, z: q.z + 1.7 }, 12); return q;
}
export { TINT };
export const abbaye = (node, meta) => lays(node, meta, K);
