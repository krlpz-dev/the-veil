// Ruins: what still stands on the terrace, and what it was for. C {x, z, r, side}, seen from the south.
// form: the plan that a scene needs (nef: a nave, cloitre: a square garden one walks round, rotonde: a hall round a hole). Without it the terraces decide.
import { exact as Math } from '../core/exact.js';
import { TAU } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { listeners, onTable, onWall, page } from './scenes.foret.js';
import { arc, clipped, line } from './masonry.js';
import { camp } from './camps.js';
import { folk, gaze, rows } from './folk.js';
import { leads } from './donjon.js';
import { NOTCH } from '../anim/notch.js';
import { CARVES } from '../anim/beside.js';

const brazier = (d, x, z, o = {}) => { const p = d.put('brazier', x, z, { s: 1, gap: 0.4, hide: 30, ...o }); if (p) d.light('brazier', p.x, p.z); return p; };
const candle = (d, x, z, s = 1) => d.put('candles', x, z, { gap: 0.15, s, hide: 30 });

// The same nave where the dead knight kneels: all of its columns are still up, both walls too, and when there is only one way out it goes under the great arch behind him.
function nave(d, C, P, a, splat) {
  const { r } = d;
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) d.put('column', ...P(k * 3.3, -5.1 + i * 3.35), { gap: 0.4, hide: 14, s: r.range(1.08, 1.16) });
  for (const k of [-1, 1]) for (const [v0, v1] of [[-7.3, -3.9], [-2.9, 1.2], [2.4, 7]]) clipped(d, line(...P(k * 4.6, v0), ...P(k * 4.6, v1)), { h: k * v0 > 0 ? r.range(2.6, 3.4) : r.range(1.2, 1.9), t: 0.5, ruin: 0.45, min: 1.2, edge: true });
  const m = P(0, -2.4); d.marks.knight = { x: m[0], z: m[1] }; d.landmark = { x: m[0], z: m[1] }; d.light('moon', m[0], m[1], { radius: 4.6, intensity: 0.9, far: true });
  if (d.lanes.length === 1) { const q = d.at(d.uAt(C.z - 7.7)); d.arch(q.x, q.z, Math.atan2(-q.tx, -q.tz), { w: 3.6, h: 4.6, t: 0.8 }); }      // where two ways part there is no room for it
  for (const k of [-1, 1]) candle(d, ...P(k * 2.2, -4.4), 0.9); splat.dab(m[0], m[1], 2.6, 2, 0.5, d.noise, 1.8, a + 1.57);
}
// Where a wall w metres wide on each side can stand across, near the clearing, and look at whoever comes up the way: { x, z }, the middle of it. before: [x, z] from there, somebody who has to stand in front of it.
function facing(d, C, w, before) {
  let best = null;
  for (const [k, far, room] of [[1, 0, 1], [0.8, 1.6, 1], [0.8, 3, 0.6]]) for (let v = -4 - far; v <= 2.4 + far && (!best || (best.k === k && best.far === far)); v += 0.4) for (let u = -5; u <= 5; u += 0.4) {
    const x = C.x + u, z = C.z + v, way = d.at(d.uAt(z + 2.6)), score = Math.abs(x + 0.4 - way.x) + Math.abs(v) * 0.22; if (best && score >= best.score) continue;
    let ok = d.depth(x + 0.6, z + 1.6) > room && d.depth(x + 0.4, z + 2.7) > room * 0.8; for (let i = 0; ok && i <= 8; i++) { const q = x + w * k * (i / 4 - 1); ok = d.clear(q, z, 0.42 * k) && d.depth(q, z) > 0.1; } if (ok && before) ok = d.depth(x + before[0], z + before[1]) > 0.3; if (ok) best = { x, z, score, k, far };
  }
  return best || { x: C.x + C.side * C.r * 0.5, z: C.z - C.r * 0.5, score: 99 };
}
// The bridge of `rubans`: where its posts stand on each side, metres along it and from its middle. The one in the middle of them stands on the point of the pier.
const POSTS = [[-4.9, 1.8], [-3.2, 1.8], [-1.42, 1.82], [0, 2.7], [1.42, 1.82], [3.2, 1.8], [4.9, 1.8]], HOLE = 0.84, STUB = 0.42, OLD = 28, MOST = 48, LINEN = 7;      // metres: how high the rope goes through a post, and through what is left of one; ribbons that have always been there; no more of his than that; his own cloth
const r3 = (v) => Math.round(v * 1000) / 1000;
export const SCENES = {
  // A nave without a roof. The columns no longer carry anything.
  colonnade: { form: 'nef', kinds: ['solitude', 'meute', 'silence', 'embuscade'], run(d, C, splat) {
    const { r } = d, a = d.tilt, c = Math.cos(a), s = Math.sin(a), P = (u, v) => [C.x + c * u - s * v, C.z + s * u + c * v];
    if (d.node.knight) { nave(d, C, P, a, splat); return; }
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
  // The guards' tower. A stroke in the wall for each night's round, by one hand after another, and the last ones are all by the same. He is still there (game/ai/garde.js), or he has sat down under them.
  ronde: { kinds: ['solitude', 'silence', 'embuscade'], run(d, C, splat) {
    const { x, z } = facing(d, C, 1.72), L = (a, b, c, e, o) => clipped(d, line(x + a, z + b, x + c, z + e), { t: 0.55, min: 0.8, edge: true, ...o }), late = d.node.kind === 'silence' || (d.node.step ?? 1) < 4;
    const back = L(-2.35, 0, 2.35, 0, { h: d.r.range(3.2, 3.6), ruin: 0.16, crenel: true, tall: true }); L(2.35, 0, 2.4, 2.6, { h: 1.9, ruin: 0.55 }); L(-2.35, 0, -2.4, 1.3, { h: 1.6, ruin: 0.55 }); d.landmark = { x, z: z + 0.8 };
    const p = onWall(d, back, 'rounds', x - 0.12, 0.92, 1, 2.2); if (!p) return; const face = p.z, next = x - 0.12 + 0.755; for (const k of [-1.3, 0, 1.3]) d.guard({ x: x + k, z: face + 0.4 }, 9);
    const fire = brazier(d, x - 1.75, face + 0.95, { gap: 0.05, hide: 60 }); d.light('brazier', fire?.x ?? x - 1.6, (fire?.z ?? face + 0.9) + 0.05, { y: 1.25, radius: 5.2, intensity: 0.7 });
    if (late) { d.put('corpse_seated', next + 0.15, face + 0.42, { gap: 0.02, hide: 40, flip: false }); d.decal('stain', next, face + 0.9, 1.2); } else { d.marks.duty = { wall: [next - NOTCH.side, face + NOTCH.ahead], yaw: Math.PI, next, step: 0.155, face, y: 0.97 }; for (const k of [0, 0.9, 1.8]) d.reserve(next + 0.25, face + NOTCH.ahead + k, 0.95); }
    d.put('weapon_rack', x + 1.95, face + 0.42, { gap: 0.05, hide: 40 }); d.put('helmets', x - 0.9, face + 0.5, { gap: 0.02, s: 0.9 }); d.put('firewood', x - 2.0, face + 2.0, { gap: 0.1, hide: 30, s: 0.85 }); d.put('bench', x + 1.8, face + 1.8, { gap: 0.15, hide: 30 });
    for (const k of [-1.3, 0, 1.3]) d.alone(x + k, face + 0.45, 0.75); splat.dab(x, face + 1.3, 2.3, 2, 0.7, d.noise, 1.3);
  } },
  // A block that was to be something else, and a man who had begun to cut his own face out of it. He got as far as the mouth. He is still standing there, his forehead against the stone (Garrison.cutter).
  tailleur: { kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { x, z } = facing(d, C, 1.3, [CARVES.x, CARVES.z]), p = d.put('portrait', x, z, { s: 1, gap: 0.02, hide: 60, exact: true, flip: false, force: true }); if (!p) return; d.landmark = { x: p.x, z: p.z + 0.5 };
    d.marks.cutter = { x: p.x + CARVES.x, z: p.z + CARVES.z, yaw: CARVES.yaw }; d.light('moon', p.x + 0.3, p.z + 1.7, { y: 1.7, radius: 5, intensity: 1.6, far: true }); splat.dab(p.x, p.z + 0.9, 1.9, 2, 0.7, d.noise, 1.3);
    d.put('bucket', p.x + 1.0, p.z + 0.62, { gap: 0.02, s: 0.95 }); d.put('stool', p.x + 1.45, p.z + 1.25, { gap: 0.05, hide: 30 }); d.put('rubble_b', p.x - 1.35, p.z + 0.1, { gap: 0.02, hide: 30 }); d.put('slab', p.x + 1.7, p.z - 0.5, { gap: 0.05, hide: 30 });
    for (const k of [-1, 0, 1]) d.guard({ x: p.x + k, z: p.z + 1 }, 10); d.alone(p.x, p.z + 1, 1.35);
  } },
  // A table set for six, and those who died round it.
  table: { idea: 'table', people: true, kinds: ['silence', 'meute', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, f = s > 0, z = C.z - C.r * 0.26, p = d.first('table_long', [[C.x + s * C.r * 0.24, z], [C.x + s * C.r * 0.45, z], [C.x + s * C.r * 0.6, C.z - C.r * 0.05]], { s: 1.2, gap: 0.25, hide: 60, wide: 1.8, flip: f, exact: true }); if (!p) return; d.landmark = p;
    onTable(d, p, 0.82, 0.95); splat.dab(p.x, p.z + 0.3, 2.3, 2, 0.6, d.noise, 1.3); folk(d, [['body', 0, -1.2], ['body', 0, 0]], p.x - s * 0.3, p.z + 1.25, f, { gap: 0.02 }); folk(d, [['body', 0, 0], ['body', -0.2, 1.05]], p.x + s * 2.0, p.z + 0.7, f, { gap: 0.05 });
    d.put('chair', p.x - s * 1.3, p.z - 1.15, { gap: 0.15, flip: s > 0 }); d.decal('stain', p.x + s * 0.2, p.z + 1.2, 2); clipped(d, line(p.x - 2.6, p.z - 2.1, p.x + 2.9, p.z - 2.3), { h: 2.4, t: 0.5, ruin: 0.55, min: 1.2, tall: true });
  } },
  // Tombs in rows. One lid is on the floor.
  crypte: { kinds: ['solitude', 'embuscade', 'silence', 'meute'], run(d, C, splat) {
    let near = 9; const s = C.side;
    for (const [a, b] of [[0.25, -0.66], [0.72, -0.38], [0.74, 0.24], [0.24, 0.66], [-0.5, -0.6]]) { const p = d.first('sarcophagus', [[C.x + s * C.r * a, C.z + C.r * b]], { gap: 0.75, hide: 20, s: 1.05, wide: 1.25 }); if (p) { splat.dab(p.x, p.z + 0.2, 1.4, 1, 0.65, d.noise, 1.3); const v = d.toLane(p.x, p.z); if (v < near) { near = v; d.landmark = p; } } }
    d.put('skulls', C.x + s * C.r * 0.5, C.z - C.r * 0.05, { gap: 0.5 }); const c = candle(d, C.x + s * C.r * 0.42, C.z - C.r * 0.3); if (c) d.light('candles', c.x, c.z, { radius: 3.6, intensity: 0.85 }); d.put('statue_veiled', C.x + s * C.r * 0.05, C.z - C.r * 0.9, { gap: 0.5, hide: 14 });
  } },
  // They died before a woman of stone.
  autel: { idea: 'genoux', people: true, kinds: ['silence', 'solitude', 'meute'], run(d, C, splat) {
    const s = C.side, f = s > 0, x = C.x + s * C.r * 0.34, p = d.first('statue_veiled', [[x, C.z - C.r * 0.62], [C.x + s * C.r * 0.5, C.z - C.r * 0.5], [C.x + s * C.r * 0.62, C.z - C.r * 0.2]], { s: 1.25, gap: 0.3, hide: 60, wide: 0.9 }); if (!p) return; d.landmark = p;
    clipped(d, arc(p.x, p.z + 0.6, 2.5, Math.PI * 1.08, Math.PI * 0.84), { h: 2.6, t: 0.5, ruin: 0.45, min: 1.2, tall: true }); for (const k of [-1, 1]) candle(d, p.x + k * 0.95, p.z + 0.5, 0.95); d.light('candles', p.x, p.z + 0.8, { radius: 4.8, intensity: 1 });
    const g = gaze(f), w = rows(d, ['body'], [2, 3, 2], p.x - g[0] * 1.9, p.z - g[1] * 2.1, f, { side: s, step: 1.0, deep: 1.05 }); splat.dab(w.x, w.z, 2, 2, 0.7, d.noise, 1.3);
  } },
  // Where they threw them.
  fosse: { kinds: ['meute', 'embuscade', 'solitude'], run(d, C, splat) {
    const s = C.side, p = d.first('corpse_pile', [[C.x + s * C.r * 0.48, C.z - C.r * 0.38], [C.x + s * C.r * 0.66, C.z - C.r * 0.15], [C.x + s * C.r * 0.3, C.z - C.r * 0.62]], { s: 1.15, gap: 0.4, hide: 60 }); d.landmark = p || { x: C.x, z: C.z }; if (!p) return;
    d.put('cart', p.x - s * 0.6, p.z - 1.9, { gap: 0.4, hide: 20 }); d.put('skulls', p.x - s * 1.4, p.z + 0.8, { gap: 0.4 }); d.put('corpse_lying', p.x - s * 2, p.z - 0.3, { gap: 0.4 }); d.decal('stain', p.x, p.z + 0.5, 3); d.decal('drag_marks', p.x - s * 2, p.z + 0.8, 3); d.put('cage', p.x + s * 1.6, p.z - 0.9, { gap: 0.4, hide: 12 });
    splat.dab(p.x, p.z + 0.3, 2.3, 2, 0.7, d.noise, 1.3); brazier(d, p.x - s * 0.3, p.z + 2.6);
  } },
  // A well in the middle of nothing: the rope goes down farther than the ground.
  puits: { idea: 'puits', kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, p = d.first('well', [[C.x + C.side * C.r * 0.25, C.z - C.r * 0.1], [C.x + C.side * C.r * 0.48, C.z - C.r * 0.1], [C.x + C.side * C.r * 0.68, C.z]], { s: 1.1, gap: 0.3, hide: 60 }); if (!p) return; d.landmark = p;
    clipped(d, arc(p.x, p.z, 2.7, r.range(0, TAU), 3.4), { h: 0.7, t: 0.42, ruin: 0.5, min: 1 }); splat.dab(p.x, p.z, 1.8, 1, 0.7, d.noise); d.decal('puddle', p.x - C.side * 1.3, p.z + 0.9, 1.6); d.put('bucket', p.x - C.side * 1.15, p.z + 0.55, { gap: 0.3 }); d.put('bench', p.x + C.side * 0.6, p.z - 1.7, { gap: 0.4 });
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
    const k = candle(d, p.x - C.side * (p.r + 0.75), p.z + 0.5) || candle(d, p.x, p.z + p.r + 0.8); if (k) d.light('candles', k.x, k.z, { radius: 4, intensity: 0.9 }); d.put('cage', p.x + C.side * (p.r + 0.9), p.z - p.r * 0.6, { gap: 0.4, hide: 20 }); splat.dab(p.x, p.z, p.r + 0.9, 2, 0.75, d.noise);
  } },
  // The road by which the great chest is taken away (game/haul.js). What is left of the walls stands along it on both sides, and there is room behind each piece for somebody who does not want to be seen.
  cortege: { form: 'cortege', kinds: [], run(d, C, splat) {
    const { r } = d, l = d.lanes[0], n = Math.round(l.total / 0.5), path = [], hides = [], side = r.sign(); for (let i = n; i >= 0; i--) { const u = i / n; if (u < 0.03) continue; const q = d.at(u); if (d.exits.some((e) => Math.hypot(e.x - q.x, e.z - q.z) < 3.6 || q.z < e.z)) continue; path.push([+q.x.toFixed(2), +q.z.toFixed(2)]); }
    d.marks.haul = { path, flip: r.chance(0.5) }; d.landmark = { x: C.lane.x, z: C.lane.z }; d.light('moon', C.lane.x, C.lane.z, { radius: 5, intensity: 0.8, far: true });
    for (const u of [0.2, 0.43, 0.66]) for (const k of [-1, 1]) {
      const q = d.at(u + r.range(-0.02, 0.02) + k * side * 0.05), a = Math.min(q.w + 0.6, 2.35), P = (s, o) => [q.x + q.nx * k * o + q.tx * s, q.z + q.nz * k * o + q.tz * s], [w] = clipped(d, line(...P(-2.5, a), ...P(2.5, a)), { h: r.range(1.9, 2.5), t: 0.5, ruin: r.range(0.15, 0.4), min: 3.6, tall: true });
      if (!w) continue; const [e, g] = [w.path[0], w.path.at(-1)], [x, z] = [(e[0] + g[0]) / 2 + q.nx * k * 0.78, (e[1] + g[1]) / 2 + q.nz * k * 0.78]; hides.push({ x: +x.toFixed(2), z: +z.toFixed(2) }); d.reserve(x, z, 0.85); d.reserve(...P(-1.3, a + 1), 0.6); d.reserve(...P(1.3, a + 1), 0.6); for (const s of [-1, 1]) if (r.chance(0.5)) d.put(r.chance(0.35) ? 'column' : 'column_broken', ...P(s * 3.1, a), { gap: 0.1, hide: 30 }); splat.dab(x, z, 1.6, 1, 0.8, d.noise);
    }
    d.marks.haul.hides = hides; for (let u = 0.7; u < 0.95; u += 0.07) { const q = d.at(u); d.decal('drag_marks', q.x, q.z, 2.4, { rot: Math.atan2(q.tx, q.tz), alpha: 0.8 }); }
  } },
  // One of the dead beside the road, his back against what is left of a wall, and an open purse on his knees (game/behind.js). There is nothing else to see there.
  derriere: { kinds: [], run(d, C, splat) {
    const { r } = d, s = C.side, u = 0.34, q = d.at(u), off = q.w * 0.5 + 0.35, x = q.x + q.nx * s * off, z = q.z + q.nz * s * off, yaw = Math.atan2(-q.nx * s, -q.nz * s + 0.75), bx = x + q.nx * s * 0.75, bz = z + q.nz * s * 0.75 - 0.15;
    clipped(d, line(bx - q.tx * 1.5, bz - q.tz * 1.5, bx + q.tx * 1.5, bz + q.tz * 1.5), { h: r.range(0.9, 1.3), t: 0.45, ruin: 0.55, min: 0.8, edge: true }); d.landmark = { x, z }; d.marks.behind = { x, z, yaw, to: { x: x + Math.sin(yaw) * 1.05, z: z + Math.cos(yaw) * 1.05 } }; d.reserve(x, z, 1.3);
    d.light('moon', x, z, { radius: 3.8, intensity: 0.95, far: true }); splat.dab(x, z, 1.8, 2, 0.7, d.noise, 1.4); d.decal('stain', x, z, 1.4, { alpha: 0.7 });
    for (const [id, v, o] of [['bones', 0.2, -1.5], ['column_broken', 0.52, 2.1], ['corpse_lying', 0.45, -1.9], ['cart', 0.68, 2.3], ['bones', 0.8, 1.7]]) { const p = d.at(v); d.put(id, p.x + p.nx * o * s, p.z + p.nz * o * s, { gap: 0.4, hide: 14 }); }
  } },
  // A bridge of boards over a gulf, a cart overturned in the middle of it with its chest still in chains, and a crowd on the other side (game/bridge.js). A ledge goes round the gulf: whoever takes it hears them go by.
  pont: { form: 'passerelle', kinds: [], run(d, C, splat) {
    const { r } = d, B = d.bridge, z = (B.a + B.b) / 2 - 0.3, s = r.sign(), post = (k) => d.depth(B.x + k * 1.7, B.a + 0.95), side = post(1) > post(-1) ? 1 : -1; d.landmark = { x: B.x, z };
    d.marks.bridge = { ...B, s, cart: { x: B.x - s * 0.72, z: z - 0.1 }, chest: { x: B.x - s * 0.5, z: z + 0.95 }, to: { x: B.x + s * 0.3, z: z + 1.45 }, moor: { x: B.x + side * 1.7, z: B.a + 0.95 }, far: { x: B.x, z: B.b - 1.2 } };
    d.light('moon', B.x, z, { radius: 6, intensity: 1.05, far: true }); splat.dab(B.x, B.a + 1.4, 2, 2, 0.7, d.noise, 1.4); splat.dab(B.x, B.b - 1.4, 2, 2, 0.7, d.noise, 1.4);
    for (const [id, x, q] of [['stakes', -side * 2.2, B.a + 1.4], ['corpse_lying', -side * 2, B.a + 2.8], ['stakes_2', -side * 2.2, B.b - 1.6], ['bones', side * 1.8, B.b - 1.5]]) d.put(id, B.x + x, q, { gap: 0.3 });
  } },
  // They fought for this terrace, and nobody has come to bury them. In the middle they lie on top of one another, and an arm comes out of it with a sword (game/heap.js).
  bras: { kinds: [], run(d, C, splat) {
    const { r } = d, s = C.side, x = C.x + s * C.r * 0.12, z = C.z - C.r * 0.18, put = (id, a, b, o) => d.put(id, x + a, z + b, { force: true, exact: true, ...o });
    put('corpse_pile', -0.75, -0.35, { s: 1.05, flip: false }); put('corpse_pile', 0.8, -0.3, { s: 1, flip: true }); put('corpse_pile', 0.05, 0.4, { s: 1.12, flip: s < 0 }); d.landmark = { x, z }; d.marks.heap = { x, z, side: s, to: { x, z: z + 1.75 } }; d.reserve(x, z, 2.1); d.light('moon', x, z, { radius: 5.2, intensity: 1, far: true });
    splat.dab(x, z, 3.2, 2, 0.8, d.noise, 1.4); d.decal('stain', x, z + 0.6, 4.2); for (let k = 0; k < 7; k++) { const a = r.range(0, TAU), q = r.range(2, C.r); d.decal('stain', x + Math.sin(a) * q, z + Math.cos(a) * q, r.range(1.2, 2.2), { alpha: 0.8 }); }
    let n = 0; for (let k = 0; k < 40 && n < 13; k++) { const q = d.at(r.range(0.14, 0.94)), o = r.sign() * r.range(0.5, 2.6), p = d.set('corpse_lying', q.x + q.nx * o, q.z + q.nz * o, { gap: 0.55 }); if (p) n++; }
    for (const [id, u, o] of [['stakes', 0.3, 2.2], ['skulls', 0.62, -1.8], ['bones', 0.42, 1.8], ['cart', 0.72, 2.4], ['bones', 0.8, -1.6]]) { const q = d.at(u); d.put(id, q.x + q.nx * o * s, q.z + q.nz * o * s, { gap: 0.4, hide: 14 }); }
  } },
  // An old bridge over a gulf. Those who crossed it have tied ribbons to its ropes. There is one more of the same linen for every life that has been lost, and the last one is of today (gfx/fx/ribbons.js).
  rubans: { form: 'viaduc', kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, { P } = C, first = r.chance(0.5), ropes = [], spans = [];
    for (const s of [-1, 1]) {
      const stub = (s < 0) === first ? 1 : 5, out = stub === 1 ? 0 : 6, at = POSTS.map(([t, v], i) => { let [x, z] = P(t, s * v); for (let k = 1; k < 12 && d.depth(x, z) < 0.03; k++) [x, z] = P(t, s * (v - 0.03 * k)); const p = d.put(i === stub ? 'bollard_b' : 'bollard', x, z, { s: 1, force: true, exact: true, flip: r.chance(0.5) }); return [p.x, i === stub ? STUB : HOLE, p.z]; });
      for (let i = 0; i < at.length - 1; i++) {
        const a = at[i], b = at[i + 1]; if (Math.min(i, i + 1) === Math.min(stub, out)) continue;                // there it has given way: nothing holds back whoever is pushed
        const sag = r.range(0.09, 0.17); ropes.push({ p: [a, b], sag }); spans.push({ a, b, sag, s, i }); d.solids.push({ type: 'seg', x1: a[0], z1: a[2], x2: b[0], z2: b[2], r: 0.05, h: HOLE, open: true });
      }
      const k = Math.sign(POSTS[stub][0] - POSTS[out][0]), [t, v] = POSTS[out], over = (u, w, y) => { const [x, z] = P(t + k * u, s * w); return [r3(x), y, r3(z)]; }; ropes.push({ p: [at[out], over(0.3, v + 0.2, 0.05), over(0.42, v + 0.62, -0.9)], sag: 0 });
    }
    // his own, on the side where the wind comes from: it flies over the way
    const q = makeRng(hash(d.node.seed >>> 0, 1873)), tied = [], on = ({ a, b, sag }, k) => ({ x: r3(a[0] + (b[0] - a[0]) * k), y: r3(a[1] + (b[1] - a[1]) * k - 4 * sag * k * (1 - k)), z: r3(a[2] + (b[2] - a[2]) * k), free: r3(4 * k * (1 - k)) });
    const tie = (o) => { let best = null; for (let n = 0; n < 6; n++) { const p = on(q.pick(spans), q.range(0.07, 0.93)), far = Math.min(...tied.map((e, i) => Math.hypot(e.x - p.x, e.z - p.z) - (i ? 0 : 0.3))); if (!best || far > best.far) best = { far, p }; } tied.push({ ...best.p, long: r3(q.range(0.5, 0.95)), wide: r3(q.range(0.065, 0.11)), dye: q.int(0, LINEN - 1), worn: r3(q.range(0.35, 1)), ink: 0, at: r3(q.range(0, TAU)), ...o }); };
    const mine = on(spans.find((e) => e.s < 0 && e.i === 2), 0.56), lives = Math.min(d.meta.deaths ?? 0, MOST); tied.push({ ...mine, long: 1, wide: 0.115, dye: LINEN, worn: 0, ink: 1, at: 1.3 });
    for (let n = 0; n < OLD; n++) tie(); for (let n = 1; n <= lives; n++) tie({ dye: LINEN, worn: r3(0.25 + 0.7 * (n / (lives + 1))), ink: r3(0.7 * (1 - n / (lives + 1))) });
    d.marks.ribbons = { ropes, tied }; d.landmark = { x: mine.x, z: mine.z }; d.light('moon', C.x, C.z, { radius: 7.5, intensity: 1.1, far: true });
    for (const [t, v] of [[-4.5, 1.55], [2.6, 1.6], [-0.5, -2.2], [4.3, -1.55]]) { const [x, z] = P(t, v); d.put(r.pick(['grass_a', 'grass_b']), x, z, { s: r.range(0.6, 0.8), force: true }); }
    for (const t of [-4.4, -2.2, 0, 2.2, 4.4]) d.alone(...P(t), 2.3); for (const s of [-1, 1]) d.alone(...P(0, s * 2.2), 1.2);
  } },
  // They took off their shoes before they went. It is the only place where one sees that.
  souliers: { idea: 'souliers', kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d; let best = null, bs = -1e9;
    for (const q of d.rim) { const e = Math.hypot(q.x - C.x, q.z - C.z), v = -Math.abs(e - C.r * 0.85) - Math.max(0, q.nz + 0.2) * 4 + Math.abs(q.nx) * 0.6 - Math.abs(3.2 - Math.min(4.9, d.toLane(q.x, q.z))) * 1.5; if (v > bs) { bs = v; best = q; } }
    const tx = -best.nz, tz = best.nx, at = (a, o) => [best.x - best.nx * o + tx * a, best.z - best.nz * o + tz * a]; d.landmark = { x: best.x, z: best.z }; d.reserve(best.x, best.z, 1.5);
    let n = 0; for (let k = 0; k < 6; k++) { const p = at((k - 2.5) * 0.92, 0.55 + Math.abs(k - 2.5) * 0.08), q = d.put('shoes', p[0], p[1], { s: r.range(0.82, 0.96), gap: 0.3 }); if (q) n++; }
    d.put('doll', ...at(1.9, 1.15), { gap: 0.2 }); const c = candle(d, ...at(-2.9, 0.9)); if (c) d.light('candles', c.x, c.z, { radius: 4.2, intensity: 0.95 }); d.put('statue_veiled', C.x + C.side * C.r * 0.55, C.z - C.r * 0.62, { gap: 0.4, hide: 20 }); d.put('bundle', ...at(2.8, 1.0), { gap: 0.3 });
  } },
  // Somebody wove in a house without a roof. The cloth has no end.
  metier: { idea: 'metier', people: true, kinds: ['silence', 'solitude'], run(d, C, splat) {
    const s = C.side, f = s > 0, g = gaze(f), p = d.first('loom', [[C.x + s * C.r * 0.34, C.z - C.r * 0.45], [C.x + s * C.r * 0.5, C.z - C.r * 0.35], [C.x + s * C.r * 0.62, C.z - C.r * 0.08]], { s: 1.12, gap: 0.25, hide: 60, wide: 1.3, flip: !f, exact: true }); if (!p) return; d.landmark = p;
    clipped(d, line(p.x - 2.7, p.z - 1.15, p.x + 2.7, p.z - 1.35), { h: 2.6, t: 0.5, ruin: 0.5, min: 1.2, tall: true }); clipped(d, line(p.x + s * 2.8, p.z - 1.2, p.x + s * 3, p.z + 1.7), { h: 1.1, t: 0.46, ruin: 0.5 });
    folk(d, [['body', 0, 0]], p.x - g[0] * 1.45, p.z - g[1] * 1.25, f, { gap: 0.05 }); folk(d, [['body', 0, 0]], p.x + s * 1.75, p.z + 0.95, !f, { gap: 0.1 }); candle(d, p.x + s * 1.35, p.z + 0.1); candle(d, p.x - s * 1.6, p.z + 0.2, 0.9); d.light('candles', p.x, p.z + 0.8, { radius: 4.6, intensity: 1 });
    d.put('blankets', p.x + s * 2.0, p.z + 1.75, { gap: 0.1 }); splat.dab(p.x, p.z + 0.6, 2.2, 2, 0.6, d.noise);
  } },
  // The door is shut, and somebody has pushed things against it, from this side. Those who did it died there.
  maison: { people: true, at: [0.34, -0.26, 1.8], kinds: ['silence', 'embuscade', 'solitude', 'meute'], run(d, C, splat) {
    const s = C.side, f = s > 0, x = C.x + s * C.r * 0.34, z = C.z - C.r * 0.26, L = (a, b, c, e, o) => clipped(d, line(x + s * a, z + b, x + s * c, z + e), { t: 0.5, min: 0.7, edge: true, ...o });
    const back = L(-2.1, -1.95, 2.6, -2.05, { h: 2.9, ruin: 0.3, tall: true }); L(2.6, -2.05, 2.7, 1.2, { h: 1.8, ruin: 0.6 }); L(-2.1, -1.95, -2.15, -0.9, { h: 1.5, ruin: 0.55 }); d.landmark = { x, z: z - 1.4 };
    for (const u of [0.15, 0.7, 1.25, -0.4, 1.6, -0.9]) if (onWall(d, back, 'door', x + s * u, 0, 1.02)) { d.landmark = { x: x + s * u, z: z - 1.4 }; d.put('crates', x + s * (u - 0.6), z - 1.2, { gap: 0.1, hide: 30 }); d.put('barrel', x + s * (u + 0.75), z - 1.15, { gap: 0.1, hide: 30 }); break; }
    folk(d, [['body', 0, 0], ['couple', -0.5, 1.3], ['body', 0.55, -0.9]], x + s * 0.2, z + 0.75, f, { side: s, gap: 0.2 }); const c = candle(d, x + s * 1.75, z - 1.0); d.light('candles', c?.x ?? x, (c?.z ?? z - 1) + 0.3, { radius: 4.4, intensity: 1 }); splat.dab(x + s * 0.4, z, 2.3, 2, 0.75, d.noise, 1.2); d.put('rubble_a', x + s * 3.2, z + 1.6, { gap: 0.3 });
  } },
  // Cages in a row, and stools in front of them. They came to see, and died there.
  gibets: { idea: 'gibet', people: true, kinds: ['meute', 'silence', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, f = s > 0; let n = 0, m = null; for (let k = 0; k < 4; k++) { const p = d.put('cage', C.x + s * C.r * (0.12 + k * 0.27), C.z - C.r * (0.74 - k * 0.17), { s: r.range(0.98, 1.12), gap: 0.4, hide: 24, flip: s < 0 }); if (p) { d.decal('stain', p.x, p.z + 0.4, 1.5); if (r.chance(0.7)) d.put('bones', p.x + 0.25, p.z + 0.65, { gap: 0.2 }); if (n++ < 2) m = d.landmark = p; } }
    m ||= d.landmark = { x: C.x + s * C.r * 0.4, z: C.z - C.r * 0.5 }; const g = gaze(f); folk(d, [['body', 0, -0.9], ['body', 0, 0.1], ['couple', -1.1, 0.4], ['body', 0.05, 1.15]], m.x - g[0] * 2.4, m.z - g[1] * 2.3, f, { side: s, gap: 0.15 });
    brazier(d, C.x - s * C.r * 0.45, C.z - C.r * 0.72); splat.dab(C.x + s * C.r * 0.5, C.z - C.r * 0.3, 2, 2, 0.6, d.noise, 1.5, s * 0.7);
  } },
  // Stairs under the terrace. Whoever dug them started from below.
  escalier: { idea: 'escalier', kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = d.first('stairs_down', [[C.x + s * C.r * 0.3, C.z - C.r * 0.25], [C.x + s * C.r * 0.48, C.z - C.r * 0.2], [C.x + s * C.r * 0.62, C.z]], { s: 1.1, gap: 0.25, hide: 60, wide: 1.5, flip: s > 0, exact: true, soft: true }); if (!p) return; d.landmark = p; leads(d, p.x, p.z + 0.1, 'tombeau');
    for (const [a, b, q] of [[-1.35, 0.35, 1], [1.35, 0.3, 0.9], [0.1, -1.15, 0.85]]) candle(d, p.x + a, p.z + b, q); d.light('candles', p.x, p.z + 0.4, { y: 0.35, radius: 4.8, intensity: 1.05 }); for (const [a, b, w] of [[-1.7, 1.3, 0.75], [-0.6, 2, 1.1]]) d.decal('drag_marks', p.x + s * a, p.z + b, 2.8, { rot: s > 0 ? -w : Math.PI + w });
    d.put('bundle', p.x - s * 1.6, p.z + 1.2, { gap: 0.1 }); clipped(d, arc(p.x, p.z + 0.2, 2.6, s > 0 ? -2.2 : Math.PI + 0.6, 1.7), { h: 2.4, t: 0.5, ruin: 0.55, min: 1.2, tall: true }); splat.dab(p.x, p.z, 1.9, 2, 0.6, d.noise);
  } },
  // They died at the edge.
  rebord: { idea: 'citerne', people: true, kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    let best = null, bs = -1e9; for (const q of d.rim) { const e = Math.hypot(q.x - C.x, q.z - C.z), v = -Math.abs(e - C.r * 0.9) + Math.abs(q.nx) * 1.4 - Math.max(0, q.nz + 0.15) * 5 - Math.abs(3 - Math.min(4.9, d.toLane(q.x, q.z))) * 1.6; if (v > bs) { bs = v; best = q; } }
    const f = best.nx > 0, tx = -best.nz, tz = best.nx, at = (a, o) => [best.x - best.nx * o + tx * a, best.z - best.nz * o + tz * a]; d.landmark = { x: best.x - best.nx, z: best.z - best.nz }; let k = 0;
    for (const id of ['body', 'body', 'body', 'body', 'couple']) folk(d, [[id, 0, 0]], ...at((k++ - 2) * 0.95, 0.75), f, { gap: 0.15 });
    const c = candle(d, ...at(-2.9, 1.0)); d.light('candles', c?.x ?? d.landmark.x, c?.z ?? d.landmark.z, { radius: 4.6, intensity: 1 }); splat.dab(...at(0, 1.2), 2, 2, 0.6, d.noise, 1.4); brazier(d, C.x - C.side * C.r * 0.5, C.z - C.r * 0.6);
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
  // A hand of stone, palm up.
  main: { kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = d.first('hand_stone', [[C.x + s * C.r * 0.24, C.z - C.r * 0.3], [C.x + s * C.r * 0.48, C.z - C.r * 0.28], [C.x + s * C.r * 0.7, C.z - C.r * 0.1]], { s: 1.15, gap: 0.3, hide: 60, flip: s < 0 }); if (!p) return; d.landmark = p;
    splat.dab(p.x, p.z + 0.2, 2, 1, 0.75, d.noise, 1.15); for (let k = 0; k < 5; k++) { const a = 0.35 + k * 0.62; candle(d, p.x + Math.cos(a) * 1.5, p.z + Math.sin(a) * 1.25, 0.85); } d.light('candles', p.x, p.z + 1, { radius: 5, intensity: 1 }); d.put('bowls', p.x - s * 0.3, p.z + 1.7, { gap: 0.1 });
    for (const k of [-1, 1]) d.put('column_broken', p.x + k * 2.6, p.z - 0.9, { gap: 0.4, hide: 14 }); d.put('ivy', p.x + s * 1.2, p.z - 0.7, { gap: 0.2 });
  } },
  // A fire in a broken tower, in the corner of a room, or among columns at the feet of somebody made of stone. Who sat there: camps.js.
  feu: { kinds: ['feu'], run(d, C, splat) {
    const { r } = d, s = C.side, { x, z, id } = camp(d, C.x, C.z, s, splat), low = () => clipped(d, arc(x, z, C.r * 0.8, s > 0 ? 0.1 : Math.PI - 1.2, 1.1), { h: 0.7, t: 0.5, ruin: 0.4, min: 1 });
    if (id === 'statue') { for (const [a, c] of [[-2.6, -1.9], [3.1, -1.7], [3.2, 1.3]]) d.put('column_broken', x + s * a, z + c, { gap: 0.4, hide: 14 }); d.put('ivy', x + s * 2.2, z - 2.2, { gap: 0.2 }); low(); }
    else if (id === 'colonne' || (id !== 'repas' && r.chance(0.5))) { clipped(d, arc(x + s * 0.3, z - 0.4, C.r * 0.74, s > 0 ? -Math.PI * 0.8 : -Math.PI * 0.95, Math.PI * 0.75), { h: r.range(2.2, 2.9), t: 0.55, ruin: 0.55, min: 1.2, tall: true }); low(); }
    else { clipped(d, line(x - 3, z - 2.65, x + 3, z - 2.85), { h: r.range(2.3, 2.9), t: 0.5, ruin: 0.5, min: 1.2, tall: true }); clipped(d, line(x + s * 3.25, z - 2.7, x + s * 3.45, z + 1.7), { h: 1.3, t: 0.48, ruin: 0.5, min: 0.9 }); }
  } },
  pupitre: { people: true, idea: 'lecture', kinds: ['page'], run(d, C, splat) { page(d, C, splat); const m = d.marks.page; listeners(d, C, splat); for (const a of [3.6, 5.8]) d.put('column_broken', m.x + Math.cos(a) * 2.3, m.z + Math.sin(a) * 1.9, { gap: 0.2, hide: 14 }); clipped(d, arc(m.x, m.z, 3, Math.PI * 1.1, Math.PI * 0.8), { h: 2.4, t: 0.5, ruin: 0.55, min: 1.2, tall: true }); } },
  boss: { kinds: ['boss'], run(d, C) { d.marks.medallion = { x: C.x, z: C.z }; d.decal('medallion', C.x, C.z, 7.2, { rot: 0 }); d.landmark = { x: C.x, z: C.z }; for (const k of [-1, 1]) brazier(d, C.x + k * C.r * 0.8, C.z - C.r * 0.5); } },
};
