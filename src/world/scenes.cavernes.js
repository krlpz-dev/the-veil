// Under the rock: what water has done there, what those who dug have left, and who has gone down since. Seen from the south, with C.side the side of the room where the way does not go.
// form: the only plans it goes with (src/world/cavernes.js).
import { exact as Math } from '../core/exact.js';
import { page, show, dead } from './scenes.foret.js';
import { camp } from './camps.js';
import { shape } from './shapes.js';
import { shore } from './shore.js';
import * as donjon from './donjon.js';

const EARTH = 1, SHINGLE = 3, TURN = (nx, nz) => Math.atan2(-nx, -nz);
// The foot of the rock round the room, the nearest to `at` first. on: 'north' the one that looks at us, 'side' the free side, 'back' all but those we see from behind. m: metres from the rock.
const foot = (d, C, on, m, at = C, far = C.r + 2.2) => d.rim.filter((p) => Math.hypot(p.x - C.x, p.z - C.z) < far && (!d.lake || shore(d.lake, p.x + p.nx * 0.5, p.z + p.nz * 0.5) > 0.4) && (on === 'north' ? p.nz < -0.72 : on === 'side' ? p.nx * C.side > 0.6 : p.nz < 0.35)).map((p) => ({ x: p.x - p.nx * m, z: p.z - p.nz * m, nx: p.nx, nz: p.nz })).sort((p, q) => Math.hypot(p.x - at.x, p.z - at.z) - Math.hypot(q.x - at.x, q.z - at.z));
const put = (d, id, spots, o = {}) => { const S = shape(id), m = S.mid || [0, 0]; for (const p of spots) { const q = d.set(id, p.x - m[0] * (o.s ?? 1), p.z - m[1] * (o.s ?? 1), { gap: 0.2, hide: 24, exact: true, ...o }); if (q) return q; } return null; };
const about = (d, C, t) => { d.landmark = t || { x: C.x, z: C.z }; if (t) show(d, t, 14); return t; };
// A lantern on its post beside p, a to the right of it and b in front: it hangs towards p, or the post would throw its shadow there. What we see of a thing is lit from before it, never from behind.
const lamp = (d, p, spots, l) => { for (const [a, b] of spots) if (d.post(p.x + a, p.z + b, { hide: 60, flip: a > 0 }, l)) return true; return false; };
const candle = (d, x, z, o = {}, l = {}) => { const c = d.set(d.r.pick(['candles', 'candles_2']), x, z, { gap: 0.08, s: 0.95, hide: 40, exact: true, ...o }); if (!c) return null; if (!o.out) { d.light('candles', c.x, c.z + 0.2, { y: 0.55, radius: 4.8, intensity: 1, ...l }); d.lit = true; } return c; };
// On the far side of the lake: k of its half width from the middle, towards the way when k is under zero. A step from the water.
const bank = (d, C, k) => { const l = d.lake, x = l.x + C.side * k * l.rx; let z = l.z; while (z > l.z - l.rz * 1.6 && shore(l, x, z) < 0.42) z -= 0.05; return [x, z]; };
// What goes up on the far side is upside down in the water, and the taller it is the more one sees of it.
const stands = (d, C, list) => { for (const [k, id, s] of list) { const [x, z] = bank(d, C, k); d.set(id, x, z + 0.12, { s, gap: 0.15, any: true, hide: 60 }); } };
const open = (d, C, k = 1) => Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, q = 0.35 * Math.sqrt(i) * k; return { x: C.x + C.side * (0.9 + q * Math.cos(a)), z: C.z - 0.4 + q * Math.sin(a) }; });      // the free side of the room, from its middle outwards

export const SCENES = {
  // Behind a hole in the rock, beside the way (src/data/dungeons.js). No way goes there by itself.
  gouffre: { kinds: [], plan: donjon, run: donjon.run },
  // The black lake. On the far side somebody has planted a torch, and nobody is there.
  lac: { form: 'lac', kinds: ['solitude', 'silence'], run(d, C, splat) {
    const [x, z] = bank(d, C, -0.78), s = C.side, p = d.set('cairn', x + s * 0.34, z - 0.16, { s: 0.72, gap: 0, any: true, hide: 60 }) || { x, z }; d.set('peg', x, z, { s: 1.3, force: true, any: true }); d.light('torch', x, z, { y: 1.16, radius: 8, intensity: 1.6 }); about(d, C, { x, z }); splat.dab(x, z, 1.3, SHINGLE, 0.8, d.noise, 1.4); (d.marks.drips ||= []).push([d.lake.x - s * d.lake.rx * 0.45, d.lake.z - 0.3]);
    d.set('planks', x + s * 1.75, z + 0.55, { s: 0.95, flip: s < 0, gap: 0.1, any: true, over: true }); stands(d, C, [[0.05, 'limestone_tall', 1], [0.42, 'cone_c', 0.9], [0.8, 'stalagmites', 0.95]]);
  } },
  // He had been thirsty for a long time.
  noye: { form: 'lac', kinds: ['solitude', 'silence', 'meute'], run(d, C, splat) {
    const [x, z] = bank(d, C, -0.86), s = C.side, on = x > d.lake.x ? 1 : -1; const p = d.set('corpse_lying_2', x, z + 0.3, { s: 1.06, flip: on < 0, gap: 0.1, any: true, exact: true, hide: 40 }) || { x, z }; about(d, C, p); splat.dab(p.x, p.z, 1.4, SHINGLE, 0.7, d.noise, 1.4); (d.marks.drips ||= []).push([d.lake.x - s * d.lake.rx * 0.45, d.lake.z - 0.3]);
    const l = { radius: 6.2, intensity: 1.5 }; lamp(d, p, [[1.3, 0.45], [1.3, 0.2], [1.6, 0.6], [1.5, 0.95], [1.2, -0.1], [1.9, 0.3]].map(([a, b]) => [on * a, b]), l) || candle(d, p.x + on * 1.15, p.z + 0.5, {}, l) || candle(d, p.x + on * 0.9, p.z + 0.75, { any: true, force: true }, l); d.put('bag', p.x + on * 0.6, p.z - 0.85, { gap: 0.2, s: 0.9 }); d.reserve(p.x, p.z, 1.9); stands(d, C, [[0.08, 'limestone_tall', 1], [0.5, 'cone_b', 1.1], [0.85, 'cone_a', 1.05]]);
  } },
  // White water. A flight of steps comes down to it out of the rock, and goes on under it.
  fond: { form: 'bassin', kinds: ['page', 'silence'], run(d, C, splat) {
    const l = d.lake, s = C.side, x = l.x - s * l.rx * 0.22, edge = (k) => { let z = l.z; while (shore(l, x, z) < 0) z += k * 0.05; return z; }, z = edge(-1) + 1.85, near = { x, z: edge(1) + 0.85 };
    d.set('steps_dry', x, z, { s: 1, force: true, any: true, exact: true }); l.stairs = { x, z, w: 3.4 }; about(d, C, { x, z: l.z }); splat.dab(near.x, near.z, 1.9, SHINGLE, 0.85, d.noise, 1.5); (d.marks.drips ||= []).push([l.x + s * l.rx * 0.5, l.z + 0.5]);
    d.set('candles', x - s * 0.4, z + 0.03, { s: 0.85, y: 3.33, force: true, any: true }); d.light('candles', x - s * 0.4, z + 0.45, { y: 3.8, radius: 9.5, intensity: 1.75 }); d.lit = true;
    if (d.node.kind === 'page') page(d, C, splat, near); else candle(d, near.x + s * 1.3, near.z - 0.1, {}, { radius: 4.4, intensity: 0.8 });
  } },
  // Picks against the rock. Farther along, somebody has gone on without one.
  pioches: { form: 'salle chapelet', kinds: ['solitude', 'meute', 'embuscade'], run(d, C) {
    const p = put(d, 'pickaxes', [...foot(d, C, 'north', 0.62, { x: C.x + C.side, z: C.z - C.r }), ...foot(d, C, 'north', 0.5, C, 40), ...foot(d, C, 'back', 1.1)], { s: 1.05, hide: 30 }), q = p && { x: p.x, z: p.z }; about(d, C, p); if (!q) return; let n = 0, last = q.x;
    for (const w of foot(d, C, 'north', 0.02, q, 40)) { if (Math.hypot(w.x - q.x, w.z - q.z) > 5) break; if (n >= 3) break; if (Math.abs(w.x - q.x) < 1.55 || Math.abs(w.x - last) < 0.8) continue; d.hang('nail_marks', w.x, w.z, TURN(w.nx, w.nz), { y: 0.42 + n * 0.16, s: 1.05 - n * 0.08, force: true }); last = w.x; if (!n) { const l = { radius: 5.6, intensity: 1.25 }; candle(d, q.x + (w.x - q.x) * 0.55, q.z + 1.05, {}, l) || candle(d, w.x + 0.2, w.z + 0.75, {}, l); } n++; }
    d.put('bucket', q.x + 1.5, q.z + 0.6, { gap: 0.2 }); d.put('rubble_b', q.x - 1.5, q.z + 0.5, { s: 0.8, gap: 0.2 });
  } },
  // A hole in the rock, and all that has come out of it is on this side.
  percee: { form: 'salle chapelet boyau', kinds: ['solitude', 'silence', 'embuscade'], run(d, C, splat) {
    const p = put(d, 'rock_hole', [...foot(d, C, 'north', 0.14, { x: C.x + C.side * 0.6, z: C.z - C.r }), ...foot(d, C, 'north', 0.14, C, 40)], { s: 1.08, gap: 0, hide: 30, any: true, over: true }); about(d, C, p); if (!p) return;
    for (const [a, b, k, id] of [[-1.25, 0.75, 0.85, 'rubble_b'], [1.35, 0.6, 0.7, 'wet_rocks'], [0.5, 1.5, 0.7, 'rubble_b'], [-0.6, 1.15, 0.6, 'boulders_b']]) d.set(id, p.x + a, p.z + b, { s: k, gap: 0.15, hide: 24 }); splat.dab(p.x, p.z + 0.9, 1.5, EARTH, 0.85, d.noise, 1.4); candle(d, p.x + C.side * 1.15, p.z + 1.5) || candle(d, p.x - C.side * 1.15, p.z + 1.5); donjon.leads(d, p.x, p.z + 0.5, 'gouffre', 0.8);
  } },
  // She has knelt under a drip. It has gone on.
  pierre: { form: 'salle chapelet', kinds: ['silence', 'solitude'], run(d, C) {
    const p = put(d, 'stone_woman', [...open(d, C), ...foot(d, C, 'back', 1.1)], { s: 1.05, gap: 0.4 }); about(d, C, p); if (!p) return; (d.marks.drips ||= []).push([p.x, p.z]);
    for (const [id, a, b, k] of [['cone_a', -1.0, 0.25, 0.9], ['cone_b', 1.05, -0.3, 1], ['cone_c', 0.85, 0.65, 0.7], ['cone_a', -0.75, -0.75, 1.1]]) d.set(id, p.x + a, p.z + b, { s: k, gap: 0.1, hide: 30 }); candle(d, p.x - C.side * 1.35, p.z + 0.75);
  } },
  // Rails, a cart, and rock at the end of them.
  wagonnet: { form: 'salle chapelet', kinds: ['meute', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, f = C.side > 0; let p = null, k = f ? 1 : -1;
    search: for (const w of [...foot(d, C, 'north', 0, { x: C.x + C.side * C.r * 0.7, z: C.z - C.r }), ...foot(d, C, 'north', 0, C, 40)]) for (const far of [0, 0.45, 0.9]) {
      const x = w.x - k * (0.75 + far * 0.8), z = w.z + 0.75 + far * 0.6; p = d.set('ore_cart', x - k * 0.7, z + 0.55, { s: 1, flip: !f, gap: 0.2, hide: 40, exact: true }); if (!p) continue;
      d.set('rails', x - k * 0.05, z + 0.12, { s: 1.02, flip: !f, force: true }); d.set('pit_prop', w.x - k * 0.1, w.z + 0.35, { s: 0.98, flip: !f, force: true, exact: true }); break search;
    }
    about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 1.9, EARTH, 0.6, d.noise, 1.5, -0.6 * k); d.set('rubble_a', p.x + k * 1.9, p.z - 1.5, { s: 0.9, gap: 0.1, any: true, hide: 30 }); const l = { radius: 5.6, intensity: 1.2 }; lamp(d, p, [[1.55, 0.7], [1.7, 0.4], [1.4, 1.05], [1.95, 0.7]].map(([a, b]) => [-k * a, b]), l) || candle(d, p.x - k * 1.1, p.z + 1.0, {}, l); d.put('bucket', p.x + k * 0.2, p.z + 1.15, { gap: 0.2 });
  } },
  // Bowls that water has made, and fills one drop at a time.
  vasques: { form: 'salle chapelet', kinds: ['silence', 'solitude'], run(d, C, splat) {
    const p = put(d, 'rock_basin', [...open(d, C), ...foot(d, C, 'back', 1.2)], { s: 1.1, gap: 0.4 }); about(d, C, p); if (!p) return; const list = (d.marks.drips ||= []); list.push([p.x, p.z]); splat.dab(p.x, p.z + 0.2, 2, SHINGLE, 0.8, d.noise, 1.3);
    let n = 0; for (const [a, b, k] of [[C.side * 2.1, 0.9, 0.7], [-C.side * 1.9, -1.3, 0.8], [C.side * 1.6, -1.7, 0.62], [C.side * 0.4, 2.1, 0.6]]) if (n < 2) { const q = d.set('rock_basin', p.x + a, p.z + b, { s: k, gap: 0.3, hide: 20, flip: a > 0 }); if (q) { n++; list.push([q.x, q.z]); } } candle(d, p.x - C.side * 1.4, p.z + 0.9);
  } },
  // A winch over a hole. The rope goes down, and the bucket has come up again.
  seau: { form: 'salle chapelet', kinds: ['solitude', 'embuscade', 'silence'], run(d, C, splat) {
    const p = put(d, 'shaft_winch', [...open(d, C, 1.2), ...foot(d, C, 'back', 1.3)], { s: 1.05, gap: 0.4 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 1.9, EARTH, 0.85, d.noise, 1.25); d.put('bucket', p.x + C.side * 1.35, p.z + 0.75, { gap: 0.15 }); d.put('firewood', p.x + C.side * 1.6, p.z - 0.7, { gap: 0.2, s: 0.9 }); const l = { radius: 5.6, intensity: 1.2 }; lamp(d, p, [[1.6, 0.6], [1.75, 0.3], [1.45, 1], [2, 0.6]].map(([a, b]) => [-C.side * a, b]), l) || candle(d, p.x - C.side * 1.2, p.z + 1, {}, l); d.put('bundle', p.x - C.side * 0.3, p.z + 1.3, { gap: 0.15 });
  } },
  // They grow where there is something to grow on.
  champignons: { form: 'salle chapelet boyau', kinds: ['silence', 'solitude', 'meute'], run(d, C, splat) {
    const { r } = d; let p = null; for (const q of open(d, C)) if ((p = d.set('corpse_lying', q.x, q.z, { s: 1, gap: 0.4, hide: 20 }))) break; about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 1.7, EARTH, 0.9, d.noise, 1.4); d.decal('moss', p.x, p.z, 2.4, { alpha: 0.8 });
    for (let k = 0, n = 0; k < 120 && n < 22; k++) { const a = r.range(0, 6.283), q = 0.55 + r.next() * 1.35; if (d.set('mushrooms', p.x + Math.cos(a) * q * 1.25, p.z + Math.sin(a) * q * 0.85, { s: r.range(0.55, 1.35), gap: 0.42, hide: 30 })) n++; } candle(d, p.x - C.side * 1.6, p.z - 0.5);
  } },
  // The vault has a hole in it, a long way up. Grass grows as far as the light goes, and no farther.
  jour: { form: 'salle', kinds: ['solitude', 'silence', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side, p = put(d, 'boulders_a', open(d, C), { s: 0.95, gap: 0.3 }) || { x: C.x + s * 1.2, z: C.z - 0.4 }; about(d, C, p); d.sky = { x: Math.round(p.x * 100) / 100, z: Math.round((p.z + 0.3) * 100) / 100, r: 2.3 }; d.light('moon', p.x, p.z + 0.4, { y: 1.5, radius: 6, intensity: 0.85, far: true });
    splat.dab(p.x, p.z + 0.3, 2.7, EARTH, 0.95, d.noise, 1.2); for (let k = 0; k < 4; k++) d.decal('moss', p.x + r.range(-1.4, 1.4), p.z + r.range(-0.9, 1.4), r.range(1.6, 2.3), { alpha: 0.9 }); d.decal('leaves_brown', p.x + 0.4, p.z + 0.9, 1.8, { alpha: 0.7 });
    for (let k = 0, n = 0; k < 90 && n < 22; k++) { const a = r.range(0, 6.283), q = Math.sqrt(r.next()) * 2.2; if (d.set(r.pick(['grass_a', 'grass_b', 'grass_a', 'fern_green', 'grass_b']), p.x + Math.cos(a) * q, p.z + 0.35 + Math.sin(a) * q * 0.8, { s: r.range(0.65, 1), gap: 0.42, hide: 30 })) n++; }
  } },
  // Here the vault has come down on whoever was holding it up.
  eboulement: { form: 'boyau chapelet', kinds: ['embuscade', 'solitude', 'meute'], run(d, C, splat) {
    const p = put(d, 'pit_prop_b', [...open(d, C), ...foot(d, C, 'back', 1.2)], { s: 1, gap: 0.2, hide: 40 }); about(d, C, p); if (!p) return; const s = C.side;
    for (const [id, a, b, k] of [['wet_rocks', 1.35, -0.7, 0.95], ['rubble_a', -1.1, -0.75, 1], ['wet_rocks', 0.4, -1.3, 0.8], ['rubble_b', 0.9, 0.85, 1], ['boulders_b', -1.35, 0.55, 0.9]]) d.set(id, p.x + s * a, p.z + b, { s: k, gap: 0.12, hide: 30, any: true }); splat.dab(p.x, p.z, 2.1, EARTH, 0.8, d.noise, 1.3); dead(d, 'corpse_lying', p.x - s * 0.55, p.z + 0.95);
  } },
  feu: { kinds: ['feu'], run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.15, C.z, C.side, splat, EARTH); } },
  // Somebody went on reading, long after the candles.
  pupitre: { idea: 'lecture', kinds: ['page'], run(d, C, splat) {
    const s = C.side, l = foot(d, C, 'north', 1.2, { x: C.x + s * 0.4, z: C.z - C.r }), q = [...l, ...open(d, C, 1.6)].find((p) => d.toLane(p.x, p.z) > 1.9 && d.depth(p.x, p.z) > 0.6) || l[0]; page(d, C, splat, q); const m = d.marks.page; for (const [a, b] of [[-1.05, -0.3], [1.0, -0.4], [1.25, 0.6], [-1.3, 0.55]]) candle(d, m.x + s * a, m.z + b, { out: true });
  } },
};
