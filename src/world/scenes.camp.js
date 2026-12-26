// The last camp: what soldiers had put up in a few days, and what was done to it in one night. C.side: the side of the heart of the place where the way does not go.
// form: the only plans it goes with. bare: hardly a tent there. quiet: nobody shoots there. land(d, F, C): what it changes in the land itself, before anything stands on it (src/world/camp.js).
import { exact as Math } from '../core/exact.js';
import { TAU, clamp } from '../core/mathx.js';
import { page, show, dead, chest, stash } from './scenes.foret.js';
import { camp } from './camps.js';
import { slab } from './geom.js';

const EARTH = 0, MUD = 1, TURF = 2, LAST = 3, r2 = (v) => Math.round(v * 100) / 100;
const about = (d, C, t) => { d.landmark = t || { x: C.x, z: C.z }; if (t) show(d, t, 14); return t; };
// The free side of the heart of the place, from its middle outwards.
const open = (C, k = 1, n = 26) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, q = 0.4 * Math.sqrt(i) * k; return [C.x + C.side * (1.2 + q * Math.cos(a)), C.z - 0.4 + q * Math.sin(a)]; });
const large = (d, C, id, o = {}, k = 1) => d.first(id, open(C, k), { gap: 0.3, hide: 40, wide: 1.6, exact: true, ...o });
const put = (d, p, list) => { const f = p.flip ? -1 : 1; for (const [id, x, z, s = 1, o] of list) d.set(id, p.x + f * x, p.z + z, { s, gap: 0.15, hide: 30, any: true, ...o }); };
const around = (d, p, s, list) => { for (const [id, x, z, k = 1, o] of list) d.set(id, p.x + s * x, p.z + z, { s: k, gap: 0.2, hide: 26, any: true, ...o }); };
// Ground those who shot that night still hear (src/game/volley.js). What stands in it says so.
export function rakes(d, x, z, R, splat) {
  const { r } = d, at = { x: r2(x), z: r2(z), r: r2(R) }; (d.marks.volley ||= []).push(at); splat?.dab(x, z, R * 0.9, EARTH, 0.75, d.noise, 1.1);
  for (let k = 0, n = 9; k < 70 && n > 0; k++) { const a = r.range(0, TAU), q = Math.sqrt(r.next()) * R, u = x + Math.cos(a) * q, v = z + Math.sin(a) * q; if (d.depth(u, v) > 0.3 && d.toLane(u, v) > 0.5 && !d.bumps(u, v, 0.18, 0.7) && d.set('arrows', u, v, { s: r.range(0.8, 1.15), force: true, soft: true })) n--; }
  return at;
}

// The ditch in front of the camp, and the bridge of one width over it. d.bridge { x, a, b, w }: from z a down to z b.
const WIDTH = 1.4, DITCH = 2.5;
export const SCENES = {
  // Where they waited to be told what to do. The largest tent was for those who decided.
  tentes: { kinds: ['solitude', 'meute', 'embuscade'], form: 'rues plaine', run(d, C, splat) {
    const s = C.side, p = d.first('tent_round', open(C, 2.2, 40).map(([x, z]) => [x + s * 0.9, z - 0.4]), { gap: 0.3, hide: 46, wide: 1.9, exact: true, s: 1.05, flip: s < 0 }) || large(d, C, 'drum'); about(d, C, p); if (!p) return; splat.dab(p.x, p.z - 0.6, 3.4, MUD, 0.7, d.noise, 1.4);
    around(d, p, s, [['banner_tall', -2.5, 0.2], ['drum', 1.5, 0.85], ['crates', 2.6, 0.1], ['spears', -1.2, 1.1], ['corpse_seated', -1.7, 0.75, 1, { flip: s > 0 }]]);
  } },
  // Row after row, and all of them point the same way. What they were waiting for came from the other side.
  pieux: { kinds: ['solitude', 'embuscade', 'meute'], form: 'plaine levee', bare: true, run(d, C, splat) {
    const { r } = d, s = C.side; let first = null;
    for (let j = 0; j < 4; j++) for (let i = -2; i <= 2; i++) { const x = C.x + s * 0.8 + i * 3.1 + (j & 1) * 1.3 + r.range(-0.12, 0.12), z = C.z - 3 + j * 1.75 + i * 0.5; if (d.depth(x, z) < 0.3) continue; const p = d.set(r.chance(0.86) ? 'stake_row' : 'spiked_log', x, z, { s: r.range(0.93, 1.03), flip: false, gap: 0.3, hide: 30, exact: true }); if (p && (!first || Math.abs(p.x - C.x) < Math.abs(first.x - C.x))) first = p; }
    about(d, C, first); splat.dab(C.x, C.z, 5, MUD, 0.5, d.noise, 1.4); for (const [a, b] of [[1.4, 1.1], [-2.2, -1.2], [3.4, -0.4]]) dead(d, r.pick(['corpse_lying', 'corpse_lying_2']), C.x + s * a, C.z + b, { any: true });
  } },
  // A field that looks as if it had been sown.
  fleches: { kinds: ['meute', 'solitude', 'silence'], form: 'plaine', bare: true, run(d, C, splat) {
    const { r } = d, s = C.side, p = large(d, C, 'mantlet', { s: 1.05, flip: s < 0 }); about(d, C, p); splat.dab(C.x, C.z, 4.6, EARTH, 0.8, d.noise, 1.3); if (p) put(d, p, [['corpse_seated', 0.95, 0.75, 1, { exact: true }], ['shields', -1.35, 0.35, 0.95]]);
    for (let k = 0, n = 0; k < 220 && n < 34; k++) { const a = r.range(0, TAU), q = Math.sqrt(r.next()) * 5.6, x = C.x + Math.cos(a) * q * 1.25, z = C.z + Math.sin(a) * q; if (d.depth(x, z) < 0.2 || d.toLane(x, z) < 0.7) continue; if (d.set('arrows', x, z, { s: r.range(0.8, 1.15), gap: 0.35, hide: 200 })) n++; }
    if (d.node.kind !== 'silence') { const q = d.at(d.uAt(C.z + C.r * 0.5)); rakes(d, clamp((q.x + C.x) / 2, C.x - 2, C.x + 2), C.z + C.r * 0.35, 2.7, splat); }
  } },
  // It was still aimed when they left it.
  machines: { kinds: ['solitude', 'meute', 'embuscade'], form: 'plaine levee', bare: true, run(d, C, splat) {
    const s = C.side, p = d.first('trebuchet', open(C, 2.4, 44).map(([x, z]) => [x + s * 1.2, z - 0.2]), { gap: 0.3, hide: 60, wide: 1.8, exact: true, s: 1, flip: false }) || large(d, C, 'mantlet'); about(d, C, p); if (!p) return; splat.dab(p.x - 0.2, p.z - 1.4, 3.6, MUD, 0.85, d.noise, 1.3);
    for (const [id, x, z, k = 1, o] of [['boulders_b', 2.6, 0.2, 0.8], ['mantlet', -3.4, 0.2, 1, { flip: false }], ['wheel_off', 1.5, 0.9], ['corpse_lying', -1.3, 1.0, 1], ['boulders_b', 3.5, 1.1, 0.7], ['crates', 3.3, -1.3]]) d.set(id, p.x + x, p.z + z, { s: k, gap: 0.2, hide: 26, any: true, ...o });
  } },
  // The beds are in line, and they were made again.
  infirmerie: { kinds: ['silence', 'solitude'], form: 'rues plaine', quiet: true, run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.8, TURF, 0.6, d.noise, 1.3);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const p = d.set('cot', C.x + s * (0.1 + i * 2.15), C.z - 2.2 + j * 1.75, { s: 1, flip: false, gap: 0.35, hide: 60, exact: true }); if (p && !first) first = p; if (p && r.chance(0.3)) d.set('blankets', p.x + 0.2, p.z + 0.8, { gap: 0.1, s: 0.8, hide: 60 }); }
    about(d, C, first); const t = d.set('table_tools', C.x - s * 1.2, C.z - 2.9, { gap: 0.2, hide: 40, any: true, flip: s < 0 }); if (t) d.post(t.x - s * 1.1, t.z - 0.1, { hide: 60, any: true }, { radius: 5, intensity: 1 }); around(d, C, s, [['tent_torn', 2.2, -3.6, 1.05, { flip: s > 0 }], ['bucket', -0.6, 1.9], ['bucket', 4.6, 0.4]]);
  } },
  // Somebody was to beat it when it was time to fall back.
  tambour: { kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, p = large(d, C, 'drum', { s: 1.1 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.6, MUD, 0.7, d.noise, 1.4); around(d, p, s, [['corpse_seated', 0.95, -0.15, 1, { exact: true, flip: s > 0 }], ['banner_tall', -1.25, -0.6]]);
    for (let k = 0; k < 6; k++) { const x = p.x + (k - 2.5) * 1.75, z = p.z + 2.3 + r.range(-0.1, 0.1); if (d.toLane(x, z) > 1.6) dead(d, 'corpse_lying', x, z, { flip: false, gap: 0.05, exact: true }); }
  } },
  // One for each company. The wind has eaten them, and one can no longer tell which is which.
  bannieres: { kinds: ['silence', 'meute', 'solitude'], form: 'plaine levee', bare: true, run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.6, EARTH, 0.7, d.noise, 1.3);
    for (let k = 0; k < 9; k++) { const a = -2.7 + k * 0.6, x = C.x + s * 1.5 + Math.cos(a) * 3.1, z = C.z + 0.3 + Math.sin(a) * 2.7; if (d.toLane(x, z) < 1.5) continue; const p = d.set('banner_tall', x, z, { s: r.range(0.88, 1.06), gap: 0.2, hide: 60, any: true }); if (p) first ||= p; }
    const m = d.set('mound', C.x + s * 1.5, C.z + 0.2, { s: 1.1, gap: 0.1, hide: 60, any: true }); about(d, C, m || first); around(d, C, s, [['helmets', 1.9, 1.2], ['shields', 0.3, 0.9, 0.9], ['corpse_seated_2', 2.6, -0.6]]);
  } },
  // They had begun to bury them. Then there were too many, and then there was nobody.
  fosse: { kinds: ['silence', 'solitude', 'meute'], form: 'plaine levee', bare: true, quiet: true, run(d, C, splat) {
    const { r } = d, s = C.side, p = large(d, C, 'corpse_pile', { s: 1.15 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z - 0.2, 3.8, EARTH, 1, d.noise, 1.5); around(d, p, s, [['corpse_pile', 2.1, -0.5, 1.1], ['corpse_pile', -1.9, -0.9, 1], ['corpse_pile', 1.0, -1.7, 1.1], ['mound', -3.3, 0.5, 1.1], ['mound', 3.9, 0.6, 1], ['cart', 0.3, -3.3, 1], ['wheel_off', -2.6, 1.3], ['blankets', 1.1, 1.0]]);
  } },
  // The last thing they had time for.
  palissade: { kinds: ['embuscade', 'meute', 'solitude'], form: 'levee plaine', bare: true, run(d, C, splat) {
    const s = C.side, p = large(d, C, 'spiked_log', { s: 1.05, flip: false, wide: 1.2 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 3, MUD, 0.7, d.noise, 1.5); for (const [id, x, z, k = 1, o] of [['spiked_log', 2.4, -0.95, 1, { flip: false }], ['spiked_log', -2.4, 0.95, 1, { flip: false }], ['mantlet', 1.2, -2.0, 1], ['arrow_barrel', -0.4, -1.3], ['arrow_rack', -1.5, -1.1], ['corpse_seated', 0.4, 1.0, 1]]) d.set(id, p.x + x, p.z + z, { s: k, gap: 0.15, hide: 26, any: true, ...o });
  } },
  // One comes in this way: a ditch in front of the camp, and over it a bridge as wide as one man and his shield.
  pont: { kinds: [], form: 'plaine', bare: true, quiet: true, last: 'flags',
    land(d, F, C) {
      const z = d.at(0.3).z, q = d.at(0.3), x = q.x; F.cut(slab(0, z, d.W, DITCH), 0.25); F.add(slab(x, z, WIDTH, DITCH + 1.4), 0.05); for (const s of [-1, 1]) F.add(slab(x, z + s * (DITCH + 1.5), 2.8, 1.5, 0, 0.6), 0.3); d.bridge = { x, z, a: z + DITCH, b: z - DITCH, w: WIDTH };
    }, run(d, C, splat) {
      const { r } = d, B = d.bridge; about(d, C, { x: B.x, z: B.z }); for (let x = d.b.minX; x < d.b.maxX; x += 1.6) for (const k of [-1.4, 0, 1.4]) if (Math.abs(x - B.x) > WIDTH + 0.8) splat.dab(x, B.z + k, 1.5, MUD, 1, d.noise, 1.3), k || d.decal('ash', x, B.z + r.range(-0.7, 0.7), r.range(3.4, 4.2), { alpha: 1 });
      for (let k = -3; k <= 3; k++) splat.dab(B.x, B.z + k, 1.35, LAST, 0.95, null, 1); for (const s of [-1, 1]) d.wall([[B.x + s * (WIDTH - 0.02), B.a + 0.7], [B.x + s * (WIDTH - 0.02), B.z], [B.x + s * (WIDTH - 0.02), B.b - 0.7]], { h: 0.55, t: 0.36, ruin: 0.18 });
      for (let x = d.b.minX - 0.5, i = 0; x < d.b.maxX + 1; x += 3, i++) if (Math.abs(x - B.x) > WIDTH + 1.7) d.set(i % 3 === 1 ? 'spiked_log' : 'stake_row', x + r.range(-0.2, 0.2), B.z + r.range(-0.9, 0.9), { s: 1, flip: false, gap: 0.2, hide: 60, any: true });
      for (const [a, z] of [[2.9, 0.4], [-3.2, -0.7], [4.9, 0.9]]) d.set('corpse_lying', B.x + a, B.z + z, { s: 1, gap: 0.05, hide: 60, any: true }); for (const s of [-1, 1]) d.set('banner_tall', B.x + s * 2.1, B.b - 1.1, { s: 1, gap: 0.1, hide: 80, any: true });
      d.marks.courier = { x: r2(B.x + r.sign() * 2.0), z: r2(B.a + 1.75) };                                    // whoever carried the order did not get over it (game/quests.js)
    } },
  // Those who were told to stand there still do. Their captain is in front of them.
  rangs: { kinds: [], form: 'plaine', bare: true, quiet: true, run(d, C, splat) {
    const s = C.side, at = [], x0 = C.x + s * 0.7, z0 = C.z - 0.3; about(d, C, { x: x0, z: z0 }); splat.dab(x0, z0, 4.4, EARTH, 0.85, d.noise, 1.4); d.alone(x0, z0, 2.9);
    for (let j = 0; j < 2; j++) for (let i = -2; i <= 2; i++) at.push({ x: r2(x0 + i * 1.25 + (j ? 0.6 : 0)), z: r2(z0 - 1.5 - j * 1.35) }); d.marks.captain = { x: r2(x0), z: r2(z0 + 0.6) }; d.marks.company = at.filter((p) => d.depth(p.x, p.z) > 0.4); d.reserve(x0, z0 + 0.6, 1.3);
    around(d, { x: x0, z: z0 }, s, [['banner_tall', -3.4, -1.4], ['banner_tall', 4.1, -1.7], ['tent_square', 0.6, -4.9, 1.02], ['spears', 3.9, 0.6]]);
  } },
  // She has carried what she needs to where she is needed next (game/surgeon.js).
  chevet: { kinds: [], form: 'plaine rues', bare: true, quiet: true, run(d, C, splat) {
    const s = C.side, p = d.first('tent_long', open(C, 2.2, 40).map(([x, z]) => [x + s * 1.4, z - 1.2]), { gap: 0.3, hide: 46, wide: 1.9, exact: true, s: 1.02, flip: s < 0 }) || large(d, C, 'cart'); about(d, C, p); if (!p) return; splat.dab(p.x, p.z + 0.6, 3.2, TURF, 0.7, d.noise, 1.4);
    around(d, p, s, [['cot', -2.9, 0.4, 1, { flip: false }], ['table_tools', -1.3, 1.3], ['bandage_post', 1.7, 1.2], ['bandage_post', -4.3, 1.1], ['bucket', -0.3, 1.5], ['blankets', -3.1, 1.5]]);
  } },
  // It was dug to be fought from. Strips of linen, on stakes, say where it is.
  tranchee: { kinds: [], form: 'levee', bare: true, quiet: true, run(d, C, splat) {
    const { r } = d, s = C.side, x = C.x + s * 1.1, z = C.z - 0.5; about(d, C, { x, z }); d.marks.aide = { x: r2(x), z: r2(z) }; splat.dab(x, z, 2.5, MUD, 1, d.noise, 1.7); d.alone(x, z, 1.1);
    for (const [id, a, b, k = 1, o] of [['hole', 1.9, -0.9, 1.1], ['mound', 3.1, -1.5, 1.1], ['stakes', -1.9, -1.4, 1], ['stakes', 0.1, -1.9, 1], ['cot', 2.4, 0.9, 1, { flip: false }], ['corpse_lying', -0.9, 1.4, 1], ['bucket', 1.2, 1.2]]) d.set(id, x + s * a, z + b, { s: k, gap: 0.12, hide: 40, any: true, ...o });
    d.marks.linen = []; for (let u = 0.1, k = r.sign(); u < d.uAt(C.z) - 0.04; u += 0.09, k = -k) { const q = d.at(u), p = d.set('bandage_post', q.x + q.nx * k * (q.w + 0.05), q.z + q.nz * k * (q.w + 0.05), { s: r.range(0.92, 1.05), gap: 0.2, hide: 80, any: true, exact: true }); if (p) d.marks.linen.push({ x: p.x, z: p.z }); }
  } },
  // All of them in their armour, in a heap, and every hand on the same pole (game/company.js).
  etendard: { kinds: [], form: 'plaine', bare: true, quiet: true, run(d, C, splat) {
    const s = C.side, x = C.x + s * 0.5, z = C.z - 0.2; about(d, C, { x, z }); splat.dab(x, z, 3.4, EARTH, 0.9, d.noise, 1.3); d.marks.standard = { x: r2(x), z: r2(z) }; d.alone(x, z, 2.1); d.reserve(x - s * 0.4, z + 1.3, 0.7);
    d.marks.fallen = [[-0.95, 0.15], [0.9, 0.25], [-0.45, -0.75], [0.6, -0.8], [-1.35, -0.45], [1.45, -0.35]].map(([a, b]) => ({ x: r2(x + a), z: r2(z + b), yaw: r2(Math.atan2(-a, -b)) })); around(d, { x, z }, s, [['shields', 2.9, 0.4], ['shields', -2.8, -0.6, 0.9], ['spears', 2.7, -1.6], ['helmets', -2.3, 1.2], ['wheel_off', 3.6, -1.1]]);
  } },
  // It is loaded. Something taller than the tents is coming up the road (game/siege.js).
  machine: { kinds: [], form: 'plaine', bare: true, quiet: true, run(d, C, splat) {
    const z = Math.min(d.entry.z - 7.5, C.z + 2.2), q = d.at(d.uAt(z)), s = q.x > 0 ? -1 : 1, x = q.x + s * 3.2; const p = d.put('trebuchet', x, z, { s: 0.98, flip: false, force: true, exact: true }); about(d, C, { x: p.x, z: p.z }); splat.dab(x - 0.3, z - 1.4, 3.6, MUD, 0.9, d.noise, 1.3);
    d.marks.siege = { x: p.x, z: p.z, side: s, crank: { x: r2(x - s * 1.7), z: r2(z + 0.75) } }; d.reserve(x - s * 1.7, z + 0.75, 0.7); const e = d.exits[0]; d.marks.tide = { x: r2(clamp(e.x, d.b.minX + 4, d.b.maxX - 4)), z: r2(d.b.minZ - 1.5) };
    for (const [id, a, b, k = 1] of [['boulders_b', s * 2.9, 0.4, 0.75], ['boulders_b', s * 3.7, 1.0, 0.7], ['arrow_barrel', s * 3.4, -0.9], ['corpse_lying', s * 1.4, 1.5]]) d.set(id, x + a, z + b, { s: k, gap: 0.1, hide: 40, any: true });
  } },
  // Where a life begins. They had put him with the dead, and somebody had closed his eyes. The coachman is still on his seat.
  charrette: { kinds: ['depart'], form: 'plaine', wake: 'cart', quiet: true, way: (zi, zo, m) => [[0, zi, 1.6], [-m * 1.5, zi - 1.6, 1.6], [-m * 3.0, zi - 4.3, 1.9], [-m * 2.4, zi - 7.2, 2.2], [m * 0.4, zi - 10, 2.4], [m * 1.9, zi - 12.6, 2.4]], run(d, C, splat) {
    const m = C.side, { x, z } = C, sure = { s: 1, force: true, exact: true }, n = (a, b) => [x + a, z + b], cx = x + 1.35, cz = z - 0.55; d.landmark = { x: cx, z: cz - 1 }; splat.dab(cx, cz - 0.8, 3.2, MUD, 0.9, d.noise, 1.4, -0.4); show(d, d.put('cart_dead', cx, cz, { ...sure, live: true, flip: false }), 16); d.marks.hearse = { x: r2(cx), z: r2(cz), s: 1 };
    // under his seat, what the coachman kept for himself
    chest(d, 'crates', ...n(-1.9, -1.0), { flip: false, s: 0.8, force: true }); Object.assign(d.marks.chest, { id: 'chest', art: 'crates' }); dead(d, 'corpse_lying', ...n(-3.3, 1.1), { flip: true, any: true }); show(d, dead(d, 'corpse_lying_2', ...n(m * 2.6 - 1.4, -4.9), { any: true }), 8); dead(d, 'corpse_seated', ...n(3.6, 0.9), { any: true });
    for (const [id, a, b, s] of [['wheel_off', 4.4, -1.5, 1], ['banner_tall', -4.3, -1.3, 1], ['shields', 2.3, -5.6, 0.95], ['stake_row', -4.9, -5.2, 1], ['corpse_pile', 4.9, -6.4, 1.05], ['arrow_barrel', -2.5, -8.6, 1]]) d.set(id, ...n(a, b), { s, gap: 0.2, hide: 24, any: true, flip: false }); stash(d, n(3.4, -3.8), n(-4.0, -3.4), n(3.9, 2.3), n(-3.0, 2.8));
  } },
  feu: { kinds: ['feu'], quiet: true, run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.15, C.z, C.side, splat, EARTH); } },
  ordres: { idea: 'lecture', kinds: ['page'], quiet: true, run(d, C, splat) {
    const s = C.side, q = open(C, 1.5).find(([x, z]) => d.toLane(x, z) > 1.9 && d.depth(x, z) > 0.9); page(d, C, splat, q && { x: q[0], z: q[1] }); const m = d.marks.page; around(d, m, s, [['tent_torn', 0.6, -1.9, 1.05, { flip: s > 0 }], ['drum', 1.6, 0.1], ['stool', -1.3, 0.4], ['banner_tall', 2.3, -0.8]]);
    for (const [a, b] of [[-1.1, -0.35], [1.0, -0.5]]) d.put('candles', m.x + s * a, m.z + b, { gap: 0.1, s: 0.9, hide: 40 });
  } },
};
