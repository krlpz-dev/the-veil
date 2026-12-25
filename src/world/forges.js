// The forges of the kingdom. Black halls, towers of stone with a fire in them, gutters in which the metal still runs; nobody has given an order there for a long time.
// Whoever has a blade can heat it at any hearth, and whoever throws somebody into a gutter is rid of him (src/game/hearths.js, src/world/pour.js).
import { lays, wet, smoothstep } from './lay.js';
import { across } from './across.js';
import { beside } from './pour.js';

export const FLAGS = 0, DIRT = 1, ASH = 2, MUD = 3;                            // the brush
const FURNACES = ['furnace_lit', 'furnace_cold', 'furnace_dead', 'furnace_lit'], r2 = (v) => Math.round(v * 100) / 100;
const K = {
  land: 'forges', earth: DIRT, limit: 130, dense: 6.2, houses: FURNACES, lamps: 2, spaced: 3.9,
  size: { solitude: [18.5, 35, 40], meute: [20, 37, 43], silence: [18.5, 30, 35], embuscade: [19.5, 37, 43], feu: [18, 28, 31], page: [18, 28, 31] },
  radius: { solitude: 4.3, meute: 5.5, silence: 4.4, embuscade: 4.9, feu: 4.5, page: 4.2 },
  // cour: the yard between the furnaces. halle: one goes through a hall. canal: the metal runs beside the way.
  forms: { cour: { calm: 0.6, wide: [1.95, 2.3], half: [3.4, 4.1], houses: 1, room: 1.1, pours: 0.5 }, halle: { calm: 0.5, wide: [1.95, 2.2], half: [2.9, 3.5], houses: 0.9, through: true, pours: 0.6 }, canal: { calm: 0.5, wide: [1.95, 2.3], half: [3.5, 4.1], houses: 0.8, pours: 1 } },
  suits: { solitude: ['canal', 'halle', 'cour'], meute: ['cour', 'canal', 'halle'], silence: ['cour', 'halle', 'canal'], embuscade: ['halle', 'canal'], feu: ['cour'], page: ['cour', 'halle'] },
  once: /^(mill_wheel|valve|forge_giant|bellows|crucible|chain_hook|quench|coal_cart|tool_rack)$/,
  brush(d, x, z, n, n2, t, out) {
    const ash = smoothstep(0.1, 0.8, d.noise(x, z, 4.2, 14)) * 0.85, mud = wet(x, z, d, n) * 0.55 * (1 - ash), dirt = smoothstep(-0.9, 0.9, out + n * 0.9 + n2 * 0.3) * 0.7 * (1 - mud) * (1 - ash);
    return [Math.max(0.05, 1 - mud - dirt - ash), dirt, ash, mud];
  },
  under: [[/^furnace_|^hearth/, ASH, 0.95], [/^(coal|charcoal|slag|crucible|ingots|bellows)/, ASH, 0.8], [/^(anvil|quench|tool_rack)/, DIRT, 0.7]], stains: ['ash', 'cracks', 'ash', 'stain'],
  heaps: [
    [['coal_bin', 0, 0.7, 1], ['charcoal', 1.7, 0.4, 1], ['bucket', -1.4, 0.2, 1]], [['ingots', 0, 0.6, 1], ['ingots', 1.5, 0.8, 0.95]], [['coal_cart', 0, 0.9, 1], ['coal_heap', 1.9, 0.5, 1]], [['slag', 0, 0.7, 1], ['slag', 1.6, 0.9, 0.9], ['rubble_b', -1.4, 0.4, 0.9]],
    [['tool_rack', 0, 0.7, 1], ['anvil_forge', 1.6, 0.4, 1]], [['quench', 0, 0.7, 1], ['bucket', 1.2, 0.3, 1], ['barrel', -1.3, 0.6, 1]], [['hearth_out', 0, 0.8, 1], ['anvil_forge', -1.6, 0.4, 1], ['coal_heap', 1.6, 0.4, 0.9]], [['chain_hook', 0, 0.6, 1], ['ingots', 1.1, 0.5, 0.95]], [['coal_heap', 0, 0.5, 1.1], ['charcoal', 1.6, 0.5, 1], ['barrel', -1.3, 0.6, 1]],
  ],
  low: [[['charcoal', 0, 0.5, 1], ['bucket', 1.2, 0.3, 1]], [['slag', 0, 0.6, 0.9]], [['ingots', 0, 0.5, 0.95], ['rubble_b', 1.2, 0.4, 0.9]], [['coal_heap', 0, 0.5, 1], ['bones', 1.3, 0.4, 1]]],
  fringe: ['slag', 'rubble_b', 'coal_heap', 'coal_bin', 'charcoal', 'rubble_a', 'barrel', 'ingots'], sills: ['rubble_b', 'coal_heap', 'bones', 'charcoal', 'rubble_b', 'bucket'], back: ['slag', 'coal_bin', 'rubble_a', 'coal_heap'], tall: ['chain_hook', 'tool_rack', 'hearth_out'], lens: ['chain_hook', 'mill_wheel', 'chain_hook'], nook: ['coal_bin', 'ingots', 'slag', 'barrel'],
  lamp: hearth,
  room(d, C, F) {
    const q = across(d, C, F, { w: 3.9, h: 3.6, jamb: 1.45, high: [0.8, 2.7, 1.7], paved: FLAGS, off: [0.2, 0.7], ruin: 0.2 }); if (!q) return null; const { r } = d, { x, z, w, h, a } = q, s = a > x ? -1 : 1;
    return { stands(splat) { q.stands(splat); hearth(d, x + s * w * 0.62, z - h + 1.1, true); for (const [id, u, v] of r.pick([[['anvil_forge', 0.55, -0.1], ['ingots', 0.7, 0.45]], [['tool_rack', 0.62, 0.1], ['quench', 0.6, 0.62]], [['coal_bin', 0.62, 0.2], ['charcoal', 0.6, 0.66]]])) d.set(id, x + s * u * w, z + v * h, { gap: 0.2, hide: 40, any: true }); } };
  },
  after(d, C, splat, scene) {
    const { r } = d, T = K.forms[d.form]; if (!scene.dry && r.chance(T.pours)) for (let k = 0, n = 0; k < 26 && n < (d.form === 'canal' ? 2 : 1); k++) { const i = beside(d, r.range(0.14, 0.72), r.range(4.6, 8), r.sign()); if (i !== null) { n++; for (const [x, z] of d.marks.molten[i].path) splat.dab(x, z, 0.9, ASH, 0.6, d.noise, 1.2); } }
    if (!d.marks.casting && !d.marks.welded && !d.marks.giant && /solitude|silence|embuscade/.test(d.node.kind)) for (let k = 0; k < 60; k++) {      // one that is out, for whoever has embers (src/game/coaler.js)
      const q = d.at(r.range(0.25, 0.8)), s = r.sign(), o = r.range(1.9, 2.8), p = d.put('hearth_out', q.x + q.nx * s * o, q.z + q.nz * s * o, { s: 1, gap: 0.35, hide: 30, exact: true }); if (!p) continue; const e = Math.sign(p.x - q.x) || 1; d.marks.cold = { x: r2(p.x), z: r2(p.z), bag: { x: r2(p.x + e * 1.15), z: r2(p.z + 0.15) } }; d.alone(p.x, p.z + 0.7, 0.45); d.reserve(p.x + e * 1.15, p.z + 0.15, 0.4); break;
    }
    if (!d.marks.hearths?.length) for (let k = 0; k < 50; k++) { const q = d.at(r.range(0.25, 0.75)), s = r.sign(), o = r.range(2, 2.7); if (hearth(d, q.x + q.nx * s * o, q.z + q.nz * s * o, true)) break; }
  },
  // the furnaces that are not out light the ground in front of them
  dress(d, built) { for (const { t, id } of built) if (id === 'furnace_lit') { const m = t.flip ? -1 : 1; d.light('brazier', t.x + m * 1.05 * t.s, t.z - 0.25, { y: 0.6, radius: 5.4, intensity: 1.15, color: [1, 0.4, 0.13] }); d.smoke(t.x, t.z - 1.1, { y: 4.4, w: 0.9, h: 8, k: 0.6, hot: 0.5 }); (d.marks.hearths ||= []).push({ x: r2(t.x + m * 1.05 * t.s), z: r2(t.z - 0.35) }); } },
};
// A small fire at which one can hold a blade.
export function hearth(d, x, z, force) {
  const p = d.put('hearth_lit', x, z, { s: 1, gap: force ? 0.3 : 0.4, hide: 30, exact: true }); if (!p) return null; d.light('brazier', p.x + (p.flip ? -0.3 : 0.3), p.z + 0.25, { y: 0.7, radius: 5.4, intensity: 1.2, color: [1, 0.44, 0.16] }); (d.marks.hearths ||= []).push({ x: r2(p.x), z: r2(p.z) }); return p;
}
export const forges = (node, meta) => lays(node, meta, K);
