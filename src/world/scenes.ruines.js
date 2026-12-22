// Ruins: what still stands on the terrace, and what it was for. C {x, z, r, side}, seen from the south.
// form: the plan that a scene needs (nef: a nave, cloitre: a square garden one walks round, rotonde: a hall round a hole). Without it the terraces decide.
import { TAU } from '../core/mathx.js';
import { page } from './scenes.foret.js';
import { arc, clipped, line } from './masonry.js';
import { camp } from './camps.js';

const brazier = (d, x, z, o = {}) => { const p = d.put('brazier', x, z, { s: 1, gap: 0.4, hide: 30, ...o }); if (p) d.light('brazier', p.x, p.z); return p; };
const candle = (d, x, z, s = 1) => d.put('candles', x, z, { gap: 0.15, s, hide: 30 });

export const SCENES = {
  // A nave without a roof. The columns no longer carry anything.
  colonnade: { form: 'nef', kinds: ['solitude', 'meute', 'silence', 'embuscade'], run(d, C, splat) {
    const { r } = d, a = d.tilt, c = Math.cos(a), s = Math.sin(a), P = (u, v) => [C.x + c * u - s * v, C.z + s * u + c * v];
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const p = P(k * 3.05, -5.1 + i * 3.35), q = r.next(); d.put(q < 0.45 ? 'column' : 'column_broken', p[0], p[1], { gap: 0.5, hide: 14, s: r.range(0.98, 1.1) }); }
    for (const k of [-1, 1]) for (const [v0, v1] of [[-7.3, -3.9], [-2.6, 1.2], [2.6, 7]]) if (r.chance(0.8)) clipped(d, line(...P(k * 4.5, v0), ...P(k * 4.5, v1)), { h: r.chance(0.3) ? r.range(1.8, 3) : r.range(0.6, 1.1), t: 0.5, ruin: r.range(0.3, 0.7), min: 1.2, edge: true });
    const e = P(C.side * 1.7, -6.3), p = d.put('statue_headless', e[0], e[1], { gap: 0.3, hide: 30, s: 1.12 }) || d.put('statue_headless', ...P(-C.side * 1.9, -6.3), { gap: 0.3, hide: 30 }); d.landmark = p || { x: C.x, z: C.z - 5 };
    if (p) { brazier(d, p.x - C.side * 1.35, p.z + 0.35); d.put('ivy', p.x + C.side * 0.9, p.z + 0.2, { gap: 0.2 }); }
    d.put('column_fallen', ...P(-C.side * 2.1, 1.2), { gap: 0.6, hide: 14 }); splat.dab(C.x, C.z, 2.2, 2, 0.5, d.noise, 1.8, a + 1.57);
  } },
  // Half a tower: a round room open on one side.
  tour: { kinds: ['solitude', 'meute', 'embuscade', 'silence', 'page'], run(d, C, splat) {
    const { r } = d, x = C.x + C.side * C.r * 0.2, z = C.z - C.r * 0.12, q = C.r * 0.8, mid = C.side > 0 ? -0.35 : Math.PI + 0.35;
    clipped(d, arc(x, z, q, mid - 2.05, 1.7), { h: r.range(3.2, 4), t: 0.6, ruin: 0.5, min: 1.2, crenel: true }); clipped(d, arc(x, z, q, mid - 0.3, 2.3), { h: r.range(0.9, 1.15), t: 0.6, ruin: 0.3, min: 1 });
    const p = d.put('stele_eye', x + C.side * 0.7, z - q * 0.5, { gap: 0.4, hide: 20, s: 1.15 }); d.landmark = p || { x, z };
    d.put('rubble_a', x + C.side * q * 0.55, z + q * 0.2, { gap: 0.5 }); d.put('bench', x + C.side * q * 0.45, z - q * 0.12, { gap: 0.4 }); d.put('bones', x - 0.4, z - q * 0.2, { gap: 0.4 }); splat.dab(x + C.side * q * 0.4, z, 1.6, 1, 0.7, d.noise);
    if (d.node.kind === 'page') page(d, C, splat); else brazier(d, x - C.side * q * 0.35, z - q * 0.62);
  } },
  // A table set for six. They are still at it.
  table: { kinds: ['silence', 'meute', 'solitude', 'embuscade'], run(d, C) {
    const { r } = d, x = C.x + C.side * C.r * 0.24, z = C.z - C.r * 0.3, p = d.first('altar', [[x, z], [C.x + C.side * C.r * 0.45, z], [C.x + C.side * C.r * 0.62, C.z - C.r * 0.1]], { s: 1.2, gap: 0.3, hide: 60, wide: 1.9 }); if (!p) return; d.landmark = p;
    candle(d, p.x - 0.7, p.z + 0.9); candle(d, p.x + 0.55, p.z + 1.0, 0.85); d.light('candles', p.x, p.z + 0.7, { y: 1.35, radius: 4.2, intensity: 0.95 });
    const s = C.side; for (const [a, b, id, f] of [[1.75, 0.2, 'corpse_seated', s > 0], [-0.75, -0.95, 'corpse_seated', s < 0], [0.85, -1.05, 'corpse_seated', s > 0], [-1.7, 0.4, 'chair', s < 0]]) d.put(id, p.x + s * a, p.z + b, { gap: 0.1, flip: f, s: 0.98, exact: true }); // the side of the way stays open: we see what is served
    d.put('bowls', p.x - 1.0, p.z + 1.35, { gap: 0.2 }); d.put('chair', p.x + C.side * 2.5, p.z + 1.2, { gap: 0.3 }); d.put('corpse_lying', p.x + C.side * 1.5, p.z + 1.7, { gap: 0.3 }); d.decal('stain', p.x, p.z + 0.9, 2.6);
  } },
  // Tombs in rows. One lid is on the floor.
  crypte: { kinds: ['solitude', 'embuscade', 'silence', 'meute'], run(d, C, splat) {
    let near = 9; const s = C.side;
    for (const [a, b] of [[0.25, -0.66], [0.72, -0.38], [0.74, 0.24], [0.24, 0.66], [-0.5, -0.6]]) { const p = d.first('sarcophagus', [[C.x + s * C.r * a, C.z + C.r * b]], { gap: 0.75, hide: 20, s: 1.05, wide: 1.25 }); if (p) { splat.dab(p.x, p.z + 0.2, 1.4, 1, 0.65, d.noise, 1.3); const v = d.toLane(p.x, p.z); if (v < near) { near = v; d.landmark = p; } } }
    d.put('skulls', C.x + s * C.r * 0.5, C.z - C.r * 0.05, { gap: 0.5 }); const c = candle(d, C.x + s * C.r * 0.42, C.z - C.r * 0.3); if (c) d.light('candles', c.x, c.z, { radius: 3.6, intensity: 0.85 }); d.put('statue_veiled', C.x + s * C.r * 0.05, C.z - C.r * 0.9, { gap: 0.5, hide: 14 });
  } },
  // Stone worn by knees.
  autel: { kinds: ['silence', 'solitude', 'page', 'meute'], run(d, C, splat) {
    const x = C.x + C.side * C.r * 0.14, z = C.z - C.r * 0.6, p = d.first('statue_veiled', [[x, z], [C.x + C.side * C.r * 0.4, C.z - C.r * 0.5], [C.x + C.side * C.r * 0.62, C.z - C.r * 0.2], [C.x - C.side * C.r * 0.6, C.z - C.r * 0.35]], { s: 1.22, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    clipped(d, arc(p.x, p.z + 0.6, 2.5, Math.PI * 1.08, Math.PI * 0.84), { h: 2.6, t: 0.5, ruin: 0.45, min: 1.2, tall: true });
    for (const k of [-1, 1]) { candle(d, p.x + k * 0.95, p.z + 0.6, 0.95); d.put('column_broken', p.x + k * 2.45, p.z + 1.1, { gap: 0.5, hide: 14 }); } candle(d, p.x - 0.2, p.z + 0.95, 0.8); d.light('candles', p.x, p.z + 0.8, { radius: 4.6, intensity: 0.95 });
    d.put('skulls', p.x + C.side * 1.4, p.z + 0.5, { gap: 0.4 }); splat.dab(p.x, p.z + 1.4, 1.5, 2, 0.6, d.noise, 1.4); if (d.node.kind === 'page') page(d, C, splat);
  } },
  // Where they threw them.
  fosse: { kinds: ['meute', 'embuscade', 'solitude'], run(d, C, splat) {
    const s = C.side, p = d.first('corpse_pile', [[C.x + s * C.r * 0.48, C.z - C.r * 0.38], [C.x + s * C.r * 0.66, C.z - C.r * 0.15], [C.x + s * C.r * 0.3, C.z - C.r * 0.62]], { s: 1.15, gap: 0.4, hide: 60 }); d.landmark = p || { x: C.x, z: C.z }; if (!p) return;
    d.put('cart', p.x - s * 0.6, p.z - 1.9, { gap: 0.4, hide: 20 }); d.put('skulls', p.x - s * 1.4, p.z + 0.8, { gap: 0.4 }); d.put('corpse_lying', p.x - s * 2, p.z - 0.3, { gap: 0.4 }); d.put('shoes', p.x + s * 0.4, p.z + 1.35, { gap: 0.2 }); d.decal('stain', p.x, p.z + 0.5, 3); d.decal('drag_marks', p.x - s * 2, p.z + 0.8, 3); d.put('cage', p.x + s * 1.6, p.z - 0.9, { gap: 0.4, hide: 12 });
    splat.dab(p.x, p.z + 0.3, 2.3, 2, 0.7, d.noise, 1.3); brazier(d, p.x - s * 0.3, p.z + 2.6);
  } },
  // A well in the middle of nothing: the rope goes down farther than the ground.
  puits: { kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, p = d.first('well', [[C.x + C.side * C.r * 0.25, C.z - C.r * 0.1], [C.x + C.side * C.r * 0.48, C.z - C.r * 0.1], [C.x + C.side * C.r * 0.68, C.z]], { s: 1.1, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    clipped(d, arc(p.x, p.z, 2.7, r.range(0, TAU), 3.4), { h: 0.7, t: 0.42, ruin: 0.5, min: 1 }); splat.dab(p.x, p.z, 1.8, 1, 0.7, d.noise); d.decal('puddle', p.x - C.side * 1.3, p.z + 0.9, 1.6); d.put('bucket', p.x - C.side * 1.15, p.z + 0.55, { gap: 0.3 }); d.put('shoes', p.x + C.side * 1.25, p.z + 0.6, { gap: 0.3 }); d.put('bench', p.x + C.side * 0.6, p.z - 1.7, { gap: 0.4 });
  } },
  // A garden kept by nobody: four low walls, one tree the colour of blood.
  cloitre: { form: 'cloitre', kinds: ['solitude', 'meute', 'silence', 'embuscade'], run(d, C, splat) {
    const { r } = d, a = d.tilt, c = Math.cos(a), s = Math.sin(a), q = 2.12, P = (u, v) => [C.x + c * u - s * v, C.z + s * u + c * v], gap = r.int(0, 3), dead = r.chance(0.3);
    const t = d.put(dead ? 'tree_dead_a' : r.chance(0.5) ? 'tree_red' : 'well', C.x, C.z - 0.1, { s: 1.25, gap: 0.2, hide: 60 }); d.landmark = t || C;
    [[-q, -q, q, -q], [q, -q, q, q], [q, q, -q, q], [-q, q, -q, -q]].forEach((e, i) => { const L = line(...P(e[0], e[1]), ...P(e[2], e[3]), 0.42), n = L.length >> 1; if (i === gap) { clipped(d, L.slice(0, n - 1), { h: 0.6, t: 0.42, ruin: 0.3, min: 0.5 }); clipped(d, L.slice(n + 2), { h: 0.6, t: 0.42, ruin: 0.3, min: 0.5 }); } else clipped(d, L, { h: r.range(0.55, 0.75), t: 0.42, ruin: r.range(0.1, 0.4), min: 0.8 }); });
    for (const u of [-1, 1]) for (const v of [-1, 1]) if (r.chance(0.85)) d.put(r.chance(0.5) && v < 0 ? 'column' : 'column_broken', ...P(u * q, v * q), { gap: 0.1, hide: 40, s: r.range(0.9, 1) });
    splat.dab(C.x, C.z, 2.5, 1, 1, null); splat.dab(C.x, C.z, 1.1, 2, 0.8, d.noise);
    for (const [u, v, id] of [[-1.3, 1.1, 'fern_green'], [1.2, 0.9, 'grass_a'], [0.2, 1.35, 'grass_b'], [-1.35, -0.6, 'bush_red'], [1.35, -0.8, 'fern_green'], [0.9, 0.2, 'mushrooms'], [-0.8, 0.5, 'grass_a']]) d.put(id, ...P(u, v), { gap: 0.3 });
    // the walls of the gallery outside, with their columns
    for (const [u0, v0, u1, v1] of [[-5.1, -5.1, 5.1, -5.1], [5.1, -5.1, 5.1, 5.1], [-5.1, 5.1, -5.1, -5.1]]) for (const [f0, f1] of [[0.02, 0.36], [0.62, 0.98]]) clipped(d, line(...P(u0 + (u1 - u0) * f0, v0 + (v1 - v0) * f0), ...P(u0 + (u1 - u0) * f1, v0 + (v1 - v0) * f1)), { h: v0 === v1 ? r.range(1.8, 3) : r.range(0.7, 1.1), t: 0.5, ruin: r.range(0.35, 0.7), min: 1.2, edge: true });
    const b = P(C.side * 4.2, -4.2); brazier(d, b[0], b[1]);
  } },
  // A hall built round a hole. Nobody knows which came first.
  gouffre: { form: 'rotonde', kinds: ['solitude', 'meute', 'embuscade', 'silence'], run(d, C, splat) {
    const { r } = d, p = d.pit, c = Math.cos(p.a), s = Math.sin(p.a); d.landmark = { x: p.x, z: p.z };
    clipped(d, line(p.x + c * p.r * 0.8, p.z + s * p.r * 0.8, p.x + c * (C.r + 1.6), p.z + s * (C.r + 1.6), 0.4), { h: r.range(0.9, 1.15), t: 0.62, ruin: 0.35, min: 0.6, edge: true });
    const a0 = p.a + 0.35; for (const [o, l] of [[0, 1.2], [2.0, 0.9], [3.6, 1.5]]) clipped(d, arc(p.x, p.z, p.r + 0.42, a0 + o, l), { h: r.range(0.45, 0.7), t: 0.36, ruin: 0.3, min: 0.7, edge: true });
    const n = 8; for (let k = 0; k < n; k++) { const a = p.a + ((k + 0.5) * TAU) / n, x = C.x + Math.cos(a) * C.r * 0.92, z = C.z + Math.sin(a) * C.r * 0.92; d.put(r.chance(0.5) ? 'column' : 'column_broken', x, z, { gap: 0.6, hide: 10 }); }
    const k = candle(d, p.x - C.side * (p.r + 0.75), p.z + 0.5) || candle(d, p.x, p.z + p.r + 0.8); if (k) d.light('candles', k.x, k.z, { radius: 4, intensity: 0.9 }); d.put('shoes', p.x - C.side * 0.6, p.z + p.r + 0.5, { gap: 0.2 }); d.put('cage', p.x + C.side * (p.r + 0.9), p.z - p.r * 0.6, { gap: 0.4, hide: 20 }); splat.dab(p.x, p.z, p.r + 0.9, 2, 0.75, d.noise);
  } },
  // They took off their shoes before they went, and folded their clothes. They put everything in order.
  souliers: { kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d; let best = null, bs = -1e9;
    for (const q of d.rim) { const e = Math.hypot(q.x - C.x, q.z - C.z), v = -Math.abs(e - C.r * 0.85) - Math.max(0, q.nz + 0.2) * 4 + Math.abs(q.nx) * 0.6 - Math.abs(3.2 - Math.min(4.9, d.toLane(q.x, q.z))) * 1.5; if (v > bs) { bs = v; best = q; } }
    const tx = -best.nz, tz = best.nx, at = (a, o) => [best.x - best.nx * o + tx * a, best.z - best.nz * o + tz * a]; d.landmark = { x: best.x, z: best.z }; d.reserve(best.x, best.z, 1.5);
    let n = 0; for (let k = 0; k < 6; k++) { const p = at((k - 2.5) * 0.92, 0.55 + Math.abs(k - 2.5) * 0.08), q = d.put('shoes', p[0], p[1], { s: r.range(0.82, 0.96), gap: 0.3 }); if (q) n++; }
    d.put('doll', ...at(1.9, 1.15), { gap: 0.2 }); for (const u of [-1.7, 0.5]) d.put('clothes_folded', ...at(u, 1.3), { gap: 0.2 }); const c = candle(d, ...at(-2.9, 0.9)); if (c) d.light('candles', c.x, c.z, { radius: 4.2, intensity: 0.95 }); d.put('statue_veiled', C.x + C.side * C.r * 0.55, C.z - C.r * 0.62, { gap: 0.4, hide: 20 }); d.put('bundle', ...at(2.8, 1.0), { gap: 0.3 });
  } },
  // A mirror under a cloth, a chair in front of it.
  miroir: { kinds: ['silence', 'solitude', 'page'], run(d, C, splat) {
    const s = C.side, p = d.first('mirror', [[C.x + s * C.r * 0.3, C.z - C.r * 0.45], [C.x + s * C.r * 0.5, C.z - C.r * 0.35], [C.x + s * C.r * 0.7, C.z - C.r * 0.05], [C.x - s * C.r * 0.6, C.z - C.r * 0.35]], { s: 1.12, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    d.put(d.r.chance(0.5) ? 'chair' : 'corpse_seated', p.x - s * 0.1, p.z + 1.35, { gap: 0.2, exact: true }); candle(d, p.x - 0.95, p.z + 0.4); candle(d, p.x + 0.9, p.z + 0.55, 0.9); d.light('candles', p.x, p.z + 0.7, { radius: 4.2, intensity: 0.95 });
    clipped(d, line(p.x - 2.6, p.z - 0.95, p.x + 2.6, p.z - 1.15), { h: 2.5, t: 0.5, ruin: 0.6, min: 1.2, tall: true }); clipped(d, line(p.x + s * 2.7, p.z - 1, p.x + s * 3, p.z + 1.7), { h: 1, t: 0.46, ruin: 0.5 }); d.put('ruin_corner', p.x + s * 1.9, p.z + 0.4, { gap: 0.4 }); d.decal('leaves_brown', p.x, p.z + 1, 2.4); if (d.node.kind === 'page') page(d, C, splat);
  } },
  // A house. Four walls less three, a cradle, the washing still out.
  maison: { at: [0.32, -0.28, 1.7], kinds: ['silence', 'embuscade', 'solitude', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side, x = C.x + s * C.r * 0.32, z = C.z - C.r * 0.28, w = 2.5, h = 1.9, L = (a, b, c, e, o) => clipped(d, line(x + s * a, z + b, x + s * c, z + e), { t: 0.5, min: 0.7, ...o });
    L(-w, -h, w, -h - 0.15, { h: 2.6, ruin: 0.55, tall: true }); L(w, -h, w + 0.1, h, { h: 1.5, ruin: 0.6 }); L(w, h, 0.9, h + 0.1, { h: 0.7, ruin: 0.4 }); L(-w, -h, -w, -h * 0.35, { h: 1.7, ruin: 0.5 });
    const bed = r.chance(0.45), p = d.put(bed ? 'bed' : 'cradle', x + s * (bed ? 0.95 : 1.2), z - (bed ? 0.95 : 0.75), { s: 1.05, gap: 0.2, hide: 40, flip: bed ? s < 0 : undefined }); d.landmark = p || { x, z }; // the bed keeps its head against the wall if (p) { d.put('doll', p.x - s * 0.7, p.z + 0.45, { gap: 0.2 }); const c = candle(d, p.x + s * 0.7, p.z + 0.35); if (c) d.light('candles', c.x, c.z, { radius: 3.8, intensity: 0.9 }); }
    d.put('chair', x - s * 0.5, z - 0.85, { gap: 0.3 }); d.put('bowls', x + s * 0.2, z + 0.4, { gap: 0.2 }); d.put('bucket', x + s * 2, z + 0.9, { gap: 0.3 }); d.put('clothesline', x - s * 1.2, z + h + 1.6, { gap: 0.4, hide: 30 }) || d.put('clothesline', x + s * 1.4, z + h + 1.4, { gap: 0.4, hide: 30 }); splat.dab(x + s * 0.6, z, 2.2, 2, 0.75, d.noise, 1.2);
  } },
  // Cages in a row, hung low enough for the children to see.
  gibets: { kinds: ['meute', 'silence', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side; let n = 0; for (let k = 0; k < 4; k++) { const p = d.put('cage', C.x + s * C.r * (0.05 + k * 0.29), C.z - C.r * (0.72 - k * 0.2), { s: r.range(0.98, 1.12), gap: 0.4, hide: 24, flip: s < 0 }); if (p) { d.decal('stain', p.x, p.z + 0.4, 1.5); if (r.chance(0.7)) d.put('bones', p.x + 0.25, p.z + 0.65, { gap: 0.2 }); if (!n++) d.landmark = p; } }
    if (!n) d.landmark = { x: C.x, z: C.z }; d.put('bench', C.x + s * C.r * 0.28, C.z + C.r * 0.12, { gap: 0.4 }); d.put('skulls', C.x + s * C.r * 0.8, C.z + C.r * 0.2, { gap: 0.4 }); brazier(d, C.x - s * C.r * 0.45, C.z - C.r * 0.72); splat.dab(C.x + s * C.r * 0.5, C.z - C.r * 0.3, 2, 2, 0.6, d.noise, 1.5, s * 0.7);
  } },
  // A head larger than a cart. It fell with its eyes closed.
  tete: { kinds: ['solitude', 'meute', 'embuscade', 'silence', 'page'], run(d, C, splat) {
    const s = C.side, p = d.first('head_fallen', [[C.x + s * C.r * 0.36, C.z - C.r * 0.36], [C.x + s * C.r * 0.55, C.z - C.r * 0.26], [C.x + s * C.r * 0.74, C.z]], { s: 1.1, gap: 0.3, hide: 60, flip: s < 0 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.2, 2.3, 1, 0.8, d.noise, 1.3); d.put('ivy', p.x + s * 1.7, p.z - 0.3, { gap: 0.2, s: 1.15 }); d.put('rubble_a', p.x - s * 1.9, p.z - 0.7, { gap: 0.3 }); d.put('rubble_b', p.x + s * 1.2, p.z + 1.4, { gap: 0.3 });
    for (const [x, z, q] of [[-0.9, 1.35, 1], [-0.2, 1.6, 0.85], [0.45, 1.45, 0.95]]) candle(d, p.x + s * x, p.z + z, q); d.light('candles', p.x - s * 0.3, p.z + 1.5, { radius: 4.8, intensity: 1 }); d.put('corpse_seated', p.x - s * 1.7, p.z + 1.3, { gap: 0.1, exact: true, flip: s < 0 });
    d.put('column_fallen', p.x - s * 0.8, p.z - 2.4, { gap: 0.4, hide: 14 }); if (d.node.kind === 'page') page(d, C, splat);
  } },
  // The bell came down one night. It had not stopped ringing.
  cloche: { kinds: ['solitude', 'silence', 'embuscade', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side, p = d.first('bell', [[C.x + s * C.r * 0.3, C.z - C.r * 0.2], [C.x + s * C.r * 0.5, C.z - C.r * 0.2], [C.x + s * C.r * 0.7, C.z]], { s: 1.2, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    clipped(d, arc(p.x, p.z - 0.2, 2.9, s > 0 ? -1.9 : Math.PI + 0.1, 1.8), { h: r.range(3, 3.8), t: 0.6, ruin: 0.55, min: 1.2, tall: true, crenel: true }); d.decal('cracks', p.x, p.z + 0.2, 3.6); d.decal('cracks_2', p.x - s * 0.8, p.z + 0.6, 2.6); d.put('log', p.x + s * 1.7, p.z + 0.4, { gap: 0.2, flip: s < 0 });
    d.put('rubble_b', p.x - s * 1.3, p.z - 0.6, { gap: 0.3 }); d.put('corpse_lying', p.x - s * 1.6, p.z + 0.9, { gap: 0.3 }); const c = candle(d, p.x + s * 0.3, p.z + 1.3); if (c) d.light('candles', c.x, c.z, { radius: 4.2, intensity: 0.95 }); splat.dab(p.x, p.z, 1.6, 2, 0.6, d.noise);
  } },
  // A hand, palm up. Something was put in it, and taken back.
  main: { kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = d.first('hand_stone', [[C.x + s * C.r * 0.24, C.z - C.r * 0.3], [C.x + s * C.r * 0.48, C.z - C.r * 0.28], [C.x + s * C.r * 0.7, C.z - C.r * 0.1]], { s: 1.15, gap: 0.3, hide: 60, flip: s < 0 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.2, 2, 1, 0.75, d.noise, 1.15); for (let k = 0; k < 5; k++) { const a = 0.35 + k * 0.62; candle(d, p.x + Math.cos(a) * 1.5, p.z + Math.sin(a) * 1.25, 0.85); } d.light('candles', p.x, p.z + 1, { radius: 5, intensity: 1 }); d.put('bowls', p.x - s * 0.3, p.z + 1.7, { gap: 0.1 }); d.put('shoes', p.x + s * 1.6, p.z + 1.4, { gap: 0.2 });
    for (const k of [-1, 1]) d.put('column_broken', p.x + k * 2.6, p.z - 0.9, { gap: 0.4, hide: 14 }); d.put('ivy', p.x + s * 1.2, p.z - 0.7, { gap: 0.2 });
  } },
  // A fire in a broken tower, in the corner of a room, or among columns at the feet of somebody made of stone. Who sat there: camps.js.
  feu: { kinds: ['feu'], run(d, C, splat) {
    const { r } = d, s = C.side, { x, z, id } = camp(d, C.x, C.z, s, splat), low = () => clipped(d, arc(x, z, C.r * 0.8, s > 0 ? 0.1 : Math.PI - 1.2, 1.1), { h: 0.7, t: 0.5, ruin: 0.4, min: 1 });
    if (id === 'statue') { for (const [a, c] of [[-2.6, -1.9], [3.1, -1.7], [3.2, 1.3]]) d.put('column_broken', x + s * a, z + c, { gap: 0.4, hide: 14 }); d.put('ivy', x + s * 2.2, z - 2.2, { gap: 0.2 }); low(); }
    else if (id === 'colonne' || (id !== 'repas' && r.chance(0.5))) { clipped(d, arc(x + s * 0.3, z - 0.4, C.r * 0.74, s > 0 ? -Math.PI * 0.8 : -Math.PI * 0.95, Math.PI * 0.75), { h: r.range(2.2, 2.9), t: 0.55, ruin: 0.55, min: 1.2, tall: true }); low(); }
    else { clipped(d, line(x - 3, z - 2.65, x + 3, z - 2.85), { h: r.range(2.3, 2.9), t: 0.5, ruin: 0.5, min: 1.2, tall: true }); clipped(d, line(x + s * 3.25, z - 2.7, x + s * 3.45, z + 1.7), { h: 1.3, t: 0.48, ruin: 0.5, min: 0.9 }); }
  } },
  pupitre: { kinds: ['page'], run(d, C, splat) { page(d, C, splat); const m = d.marks.page; for (let k = 0; k < 6; k++) { const a = 0.4 + (k * TAU) / 6; d.put(k % 2 ? 'candles' : 'column_broken', m.x + Math.cos(a) * 2.1, m.z + Math.sin(a) * 1.8, { gap: 0.2, hide: 14 }); } clipped(d, arc(m.x, m.z, 3, Math.PI * 1.1, Math.PI * 0.8), { h: 2.4, t: 0.5, ruin: 0.55, min: 1.2, tall: true }); } },
  boss: { kinds: ['boss'], run(d, C) { d.marks.medallion = { x: C.x, z: C.z }; d.decal('medallion', C.x, C.z, 7.2, { rot: 0 }); d.landmark = { x: C.x, z: C.z }; for (const k of [-1, 1]) brazier(d, C.x + k * C.r * 0.8, C.z - C.r * 0.5); } },
};
