// The town that shut its gates. What was a street has become somewhere to hold out, one house after the other. C.side: the side of the heart of the place where the way does not go.
// form: the only plans it goes with. bare: fewer houses there. whole: nobody has built a house across the way there (src/world/ville.js).
import { exact as Math } from '../core/exact.js';
import { page, show, dead } from './scenes.foret.js';
import { camp } from './camps.js';
import { inPoly, simplify, slab } from './geom.js';
import { clamp } from '../core/mathx.js';
import { stands } from './folk.later.js';

const DIRT = 1, MUD = 2, FLAGS = 3, PASS = 1.15;                                 // metres from the middle of the way to the end of a wall
const about = (d, C, t) => { d.landmark = t || { x: C.x, z: C.z }; if (t) show(d, t, 14); return t; };
// The free side of the heart of the place, from its middle outwards.
const open = (C, k = 1, n = 26) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, q = 0.4 * Math.sqrt(i) * k; return [C.x + C.side * (1.2 + q * Math.cos(a)), C.z - 0.4 + q * Math.sin(a)]; });
const large = (d, C, id, o = {}, k = 1) => d.first(id, open(C, k), { gap: 0.3, hide: 40, wide: 1.6, exact: true, ...o });
const around = (d, p, s, list) => { for (const [id, x, z, k = 1, o] of list) d.set(id, p.x + s * x, p.z + z, { s: k, gap: 0.2, hide: 26, any: true, ...o }); };

const r2 = (v) => Math.round(v * 100) / 100;
// Houses whose doors one can stand at, on both sides of the way, from where one comes in. Each: { x, z } where one stands, dx, dz the door itself, h the picture. A door is on the side of the house that looks at the way.
const RIGHT = ['house_shut', 'house_steps'], LEFT = ['house_lit', 'house_gallery'], SILL = [1.02, -0.62], BEFORE = [0.42, 0.52];
export function fronts(d, n, { from = 0.2, to = 0.9, ids = [...RIGHT, ...LEFT], far = 3.6 } = {}) {
  const out = []; let k = d.r.sign();
  for (let i = 0; i < 90 && out.length < n; i++) {
    const u = from + ((to - from) * (i % 30)) / 29, q = d.at(u); if (i % 30 === 0) k = -k; const s = i < 60 ? (out.length % 2 ? -k : k) : k, id = ids[(out.length + d.node.seed) % ids.length], flip = LEFT.includes(id) ? s < 0 : s > 0, x = q.x + s * (q.w + 2.05 + 0.15 * Math.floor(i / 30)), z = q.z, a = x - s * SILL[0], b = z + SILL[1], at = { x: r2(a - s * BEFORE[0]), z: r2(b + BEFORE[1]) };
    if (d.depth(at.x, at.z) < 0.32 || out.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < far) || d.exits.some((e) => Math.hypot(e.x - at.x, e.z - at.z) < 3) || Math.hypot(d.entry.x - at.x, d.entry.z - at.z) < 4) continue;
    if (!d.put(id, x, z, { s: 1, flip, gap: 0.2, hide: 70, any: true, exact: true })) continue; d.reserve(at.x, at.z, 0.7); d.guard(at, 9); out.push({ ...at, dx: r2(a), dz: r2(b), side: s });
  }
  return out;
}

export const SCENES = {
  // They had stopped drinking from it before the end. The buckets are still full.
  fontaine: { kinds: ['solitude', 'meute', 'silence'], form: 'place', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'fountain', { s: 1.05 }, 1.6); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 3.4, FLAGS, 0.8, d.noise, 1.3); splat.dab(p.x, p.z + 0.9, 1.6, MUD, 0.7, d.noise, 1.5); d.decal('puddle', p.x - s * 1.3, p.z + 0.8, 2, { alpha: 0.7 });
    around(d, p, s, [['bucket', -1.5, 0.75], ['bucket', 1.65, 0.6, 0.95], ['corpse_seated', 1.9, -0.6, 1, { flip: s > 0 }], ['bucket', 0.4, 1.15], ['bench', 2.9, 0.7]]);
  } },
  // It was the day of the market. Everything that could be eaten is gone, and nobody has touched the rest.
  marche: { kinds: ['meute', 'solitude', 'embuscade'], form: 'place rue ruelle', run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.6, MUD, 0.6, d.noise, 1.4);
    for (const [a, b, k] of [[1.6, -1.2, 1.05], [3.6, 0.5, 1], [-2.9, -2.3, 1], [2.6, 2.6, 0.95]]) { const p = d.set('market_stall', C.x + s * a, C.z + b, { s: k, gap: 0.35, hide: 34, exact: true, flip: r.chance(0.5) }); if (p) first ||= p; } about(d, C, first);
    around(d, C, s, [['sacks', 0.3, -2.7], ['crates', 2.7, -0.4, 0.95], ['handcart', 1.2, 1.9], ['bucket', -1.8, -1.2], ['barrel', 4.3, -1.1]]); if (first) dead(d, 'corpse_lying', first.x - s * 0.4, first.z + 1.0, { any: true });
  } },
  // Everything they had, across the street. It held on that side.
  barricade: { kinds: ['embuscade', 'meute', 'solitude'], form: 'rue ruelle', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'barricade', { s: 1.1, wide: 1.2 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 3, DIRT, 0.7, d.noise, 1.4);
    around(d, p, s, [['barricade', 2.9, -0.7, 1], ['sacks', -1.9, -0.5], ['crates', 1.4, -1.6], ['barrel', -0.5, -1.7], ['shutters_down', 2.2, 1.0, 0.95]]); dead(d, 'corpse_seated', p.x + s * 0.4, p.z - 1.5, { any: true, flip: s > 0 }); dead(d, 'corpse_lying', p.x - s * 0.5, p.z + 1.05, { any: true });
  } },
  // Those who had wanted to open the gate again.
  pilori: { kinds: ['silence', 'solitude'], form: 'place', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'pillory', { s: 1.1 }, 1.4); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.8, FLAGS, 0.85, d.noise, 1.3); dead(d, 'corpse_seated', p.x + s * 0.85, p.z + 0.2, { any: true, flip: s > 0, exact: true });
    around(d, p, s, [['gibbet', 2.4, -0.9, 1.05], ['gibbet', -2.1, -1.5, 1, { flip: s > 0 }], ['shoes', 2.5, 0.1], ['shoes', -1.9, -0.6], ['bench', 0.3, 1.9], ['bench', 2.1, 1.6]]);
  } },
  // One pair at the foot of every bed. They had taken them off before they went out.
  cordonnier: { kinds: ['solitude', 'embuscade', 'silence'], form: 'rue ruelle', run(d, C, splat) {
    const { r } = d, s = C.side, p = large(d, C, 'sign_boot', { s: 1.1, flip: s < 0 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.6, DIRT, 0.7, d.noise, 1.4); around(d, p, s, [['bench', 1.5, 0.2], ['crates', 2.6, -0.5], ['table', 1.3, -1.35]]);
    for (let k = 0; k < 9; k++) d.set('shoes', p.x + s * (-0.8 + (k % 5) * 0.85) + r.range(-0.1, 0.1), p.z + 0.95 + Math.floor(k / 5) * 0.7, { s: r.range(0.85, 1), gap: 0.1, hide: 80, any: true });
  } },
  // From up there one could see who was coming.
  marches: { kinds: ['solitude', 'embuscade'], form: 'rue ruelle', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'street_steps', { s: 1.25, flip: s < 0 }, 1.3); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.8, FLAGS, 0.7, d.noise, 1.4); dead(d, 'corpse_seated', p.x - s * 0.9, p.z + 0.65, { any: true, flip: s > 0 }); around(d, p, s, [['street_steps', 2.3, -0.9, 1.15, { flip: s < 0 }], ['barrel', 1.5, 0.8], ['bucket', -1.7, 0.1], ['bundle', 0.5, 1.2]]);
  } },
  // The sick were brought down into the street, each of them with some straw.
  paille: { kinds: ['silence', 'solitude', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3.6, DIRT, 0.7, d.noise, 1.3);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const p = d.set('straw_box', C.x + s * (0.9 + i * 2.35), C.z - 2.1 + j * 1.8, { s: 1, flip: s < 0, gap: 0.3, hide: 60, exact: true }); if (!p) continue; first ||= p; if (r.chance(0.35)) d.set('blankets', p.x + 0.2, p.z + 0.8, { gap: 0.05, s: 0.8, hide: 80, any: true }); }
    about(d, C, first); around(d, C, s, [['bucket', -0.7, 1.7], ['corpse_pile', 3.4, -3.1], ['handcart', -1.9, -2.5], ['bucket', 2.0, 2.6]]);
  } },
  // The gate opens inwards. There were too many of them against it.
  porte: { kinds: ['meute', 'silence', 'solitude'], form: 'place rue', run(d, C, splat) {
    const s = C.side, p = d.first('gate_town', open(C, 2.2, 40).map(([x, z]) => [x + s * 0.6, z - 1]), { gap: 0.3, hide: 60, wide: 1.8, exact: true, s: 1.05, flip: false }) || large(d, C, 'pillory'); about(d, C, p); if (!p) return; splat.dab(p.x, p.z + 1, 3, FLAGS, 0.85, d.noise, 1.3);
    if (p.id === 'gate_town') for (const k of [-1, 1]) { const x = p.x + k * 1.72; let l = 0; while (l < 3 && d.toLane(x, p.z - 0.25) > 1.6 && d.toLane(x + k * (l + 0.4), p.z - 0.25) > 1.75) l += 0.4; if (l > 0.7) d.wall([[x, p.z - 0.25], [x + k * l, p.z - 0.25]], { h: 2.6, t: 0.5, ruin: 0.25 }); }
    around(d, p, 1, [['corpse_pile', 0.1, 0.85, 1.1], ['corpse_pile', -1.4, 1.1, 0.95], ['corpse_lying', 1.5, 1.2], ['bundle', 2.1, 0.7], ['handcart', -2.8, 1.5], ['shoes', 0.9, 2.0]]);
  } },
  // Chairs in a row, in front of a wall. They had put on their best clothes.
  chaises: { kinds: ['silence', 'solitude'], form: 'place rue', run(d, C, splat) {
    const { r } = d, s = C.side; let first = null; splat.dab(C.x + s, C.z, 3, FLAGS, 0.75, d.noise, 1.3);
    for (let j = 0; j < 2; j++) for (let k = 0; k < 5; k++) { const x = C.x + s * (0.4 + k * 1.02), z = C.z - 0.5 + j * 1.35, p = d.set(r.chance(0.45) ? 'corpse_seated' : 'chair', x, z, { s: 1, flip: false, gap: 0.12, hide: 60, any: true }); if (p) first ||= p; }
    around(d, C, s, [['table', 2.4, -2.1], ['street_lamp', -0.5, -1.5], ['barrel', 4.4, -1.7]]); about(d, C, first); const l = d.props.find((p) => p.id === 'street_lamp'); if (l) d.light('candles', l.x, l.z + 0.1, { y: 2.3, radius: 5.8, intensity: 1.2 });
  } },
  // An old woman under a porch has the keys of the street on her knees (src/game/lodger.js). Three of the houses are hers.
  loges: { kinds: [], form: 'rue place', whole: true, quiet: true, run(d, C, splat) {
    const l = fronts(d, 3); d.marks.rooms = l; about(d, C, l[0] || { x: C.x + C.side, z: C.z }); for (const p of l) splat.dab(p.x, p.z, 1.3, FLAGS, 0.8, d.noise, 1.3); for (const p of l) d.decal('puddle', p.x + 0.3, p.z + 0.5, 1.2, { alpha: 0.4 });
  } },
  // One of the aldermen. They hanged him over the square, high enough for everybody to see the key on his belt (src/game/aldermen.js).
  pendu: { kinds: [], form: 'place', whole: true, quiet: true, run(d, C, splat) {
    const s = C.side, p = large(d, C, 'gibbet', { s: 1.25 }, 1.5) || { x: C.x + s * 1.4, z: C.z - 0.5 }; about(d, C, p); splat.dab(p.x, p.z, 3.2, FLAGS, 0.85, d.noise, 1.3); d.marks.gallows = { x: r2(p.x + (p.flip ? -0.62 : 0.62)), z: r2(p.z + 0.12), flip: !!p.flip }; d.reserve(d.marks.gallows.x, p.z + 0.7, 0.7);
    around(d, p, s, [['bench', 2.3, 1.7], ['bench', -1.9, 1.9], ['shoes', 1.2, 0.8], ['pillory', 3.2, -1.3]]); stands(d, { x: p.x, z: p.z }, [['gueux', 1.9, 1.3], ['frais', -1.5, 1.5], ['gueux', 0.2, 2.5], ['frais_f', 3.0, -0.2], ['frais', -2.6, 0.3]], { group: 'square', trigger: 'near', pose: 'stand', gaze: true });
  } },
  // The second had shut himself in with everything he had. The third is in the street, and he walks east with the others.
  conseil: { kinds: [], form: 'rue', whole: true, quiet: true, run(d, C, splat) {
    const [p] = fronts(d, 1, { from: 0.52, to: 0.85, ids: RIGHT }); if (!p) return; about(d, C, p); splat.dab(p.x, p.z + 0.4, 2.4, DIRT, 0.7, d.noise, 1.4); d.marks.council = p; const s = -p.side;
    for (const [id, a, b, k] of [['barricade', 1.5, 0.7, 0.95], ['sacks', 0.4, 1.7, 0.9], ['corpse_lying', 1.9, 1.7, 1]]) d.set(id, p.x + s * a, p.z + b, { s: k, gap: 0.15, hide: 50, any: true });
    stands(d, p, [['garde', s * 0.9, 0.5, { weapon: 'epee_rouillee' }], ['garde', s * 0.3, 1.6, { weapon: 'troncon' }]], { group: 'council', trigger: 'sight', pose: 'stand', gaze: true });
    const l = d.lanes[0], road = []; for (let u = 0.97; u > 0.02; u -= 0.05) { const q = d.at(u, l); road.push([r2(q.x + 0.3), r2(q.z)]); } d.marks.walker = road;
  } },
  // What the town had put aside for the day it would open again.
  tresor: { kinds: [], form: 'place rue', whole: true, quiet: true, run(d, C, splat) {
    const s = C.side, z = C.z - C.r * 0.55, x = C.x + s * 0.8, p = d.put('door_treasury', x, z - 0.35, { s: 1.05, flip: false, force: true, live: true, any: true, exact: true }); about(d, C, { x, z }); d.marks.treasury = { x: r2(x), z: r2(z + 0.35), dz: r2(z - 0.35), i: d.props.indexOf(p) };
    for (const k of [-1, 1]) { let far = 1; while (far < 3.4 && d.toLane(x + k * (far + 0.2), z - 0.6) > PASS) far += 0.2; if (far > 1.5) d.wall([[x + k, z - 0.6], [x + k * far, z - 0.6]], { h: 2.9, t: 0.6, ruin: 0.12 }); }          // the wall stops where the way goes by: with a house on the other side of it nobody would get out any more d.bar(x - 1.1, z - 0.45, x + 1.1, z - 0.45, 0.25, 2); splat.dab(x, z + 0.6, 3, FLAGS, 0.9, d.noise, 1.2); d.reserve(x, z + 0.6, 1);
    for (const k of [-1, 1]) d.set('street_lamp', x + k * 1.6, z + 0.15, { s: 0.95, gap: 0.1, hide: 60, any: true }); d.light('candles', x, z + 0.5, { y: 2.2, radius: 5.5, intensity: 1.1 }); around(d, { x, z }, s, [['corpse_pile', -2.5, 1.2, 1], ['strongbox', 2.6, 0.8, 1], ['shoes', 1.3, 1.6]]);
  } },
  // The last cart that wanted to come in. Whoever drove it is against the gates, and he had something to hand over (src/game/daughter.js).
  convoi: { kinds: [], form: 'place rue', whole: true, quiet: true, run(d, C, splat) {
    const s = C.side, p = d.first('handcart', open(C, 1.4, 30), { gap: 0.3, hide: 60, exact: true, s: 1.15, flip: s < 0 }) || { x: C.x + s, z: C.z }; about(d, C, p); splat.dab(p.x, p.z, 3, MUD, 0.8, d.noise, 1.4); const q = { x: r2(p.x - s * 1.5), z: r2(p.z + 0.75) }; d.put('corpse_seated', q.x, q.z, { s: 1, force: true, any: true, exact: true, flip: s > 0 }); d.marks.convoy = { x: q.x, z: r2(q.z + 0.35) }; d.reserve(q.x, q.z + 0.6, 0.7);
    around(d, p, s, [['bundle', 1.6, 0.6], ['sacks', 1.1, -1.3], ['corpse_lying', 2.4, 1.3], ['wheel_off', -0.7, -1.4], ['shoes', 0.4, 1.4]]);
  } },
  // Three doors, and the same name on each of them.
  noms: { kinds: [], form: 'rue place', whole: true, quiet: true, run(d, C, splat) { const l = fronts(d, 3); d.marks.names = l; about(d, C, l[0] || { x: C.x + C.side, z: C.z }); for (const p of l) splat.dab(p.x, p.z, 1.2, FLAGS, 0.7, d.noise, 1.3); } },
  // A cart like the others, off the way.
  charrette: { kinds: [], form: 'place rue', whole: true, quiet: true, run(d, C, splat) {
    const s = C.side, p = d.first('cart', open(C, 1.7, 40), { gap: 0.3, hide: 60, exact: true, s: 1.1, flip: s < 0 }) || large(d, C, 'handcart', { s: 1.2 }) || { x: C.x + s, z: C.z }; about(d, C, p); splat.dab(p.x, p.z, 3, MUD, 0.7, d.noise, 1.4); d.marks.cart = { x: r2(p.x - s * 0.5), z: r2(p.z + 1.05) }; d.reserve(d.marks.cart.x, d.marks.cart.z, 0.7); around(d, p, s, [['bundle', 2.1, 0.3], ['sacks', -1.9, -0.7], ['corpse_lying', 2.5, 1.4]]);
    stands(d, p, [['gueux', 1.9, 0.9], ['frais', -2.2, 1.4], ['gueux', 0.8, -1.9]], { group: 'cart', trigger: 'near', pose: 'stand' });
  } },
  // From one roof to the next, over boards (src/game/roofs.js). Everything below is the street, and they are all in it.
  toits: { kinds: [], form: 'rue', bare: true, whole: true, quiet: true, high: true, last: 'slates', islands: true, land: roofs, run(d, C, splat) {
    const { r } = d, L = d.marks.roofs; about(d, C, { x: L.chest.x, z: L.chest.z }); splat.fill((x, z, o) => { o[0] = o[2] = 0; o[1] = clamp(d.noise(x, z, 1.7) * 0.5 - 0.1); o[3] = 1; });
    d.put('chest', L.chest.x, L.chest.z, { s: 1.25, force: true, live: true, any: true, exact: true, flip: false }); d.light('candles', L.chest.x, L.chest.z + 0.3, { y: 1.1, radius: 4.6, intensity: 0.9 });
    for (const [i, t] of L.tops.entries()) if (i && i < L.tops.length - 1) for (const k of [-1, 1]) if (r.chance(0.75)) d.put(k > 0 ? 'stack' : r.pick(['stack', 'crates', 'shutters_down']), t.x + k * (t.w - 0.65), t.z - t.h * 0.45, { s: 0.75, gap: 0.1, any: true });
    stands(d, { x: 0, z: 0 }, L.ridge.map((p, i) => ['veilleur', p.x, p.z, { group: 'roof' + i, exact: true, weapon: 'hallebarde', more: { rounds: { x: p.x, z: p.z, r: 0.9, v: i % 2 ? 0.7 : -0.7 } } }]));
  } },
  // A platform, a block, and a crowd that looks at it (src/game/scaffold.js).
  echafaud: { kinds: [], form: 'place', bare: true, whole: true, quiet: true, run(d, C, splat) {
    const x = r2(C.x + C.side * 0.6), z = r2(C.z - 0.4); about(d, C, { x, z }); splat.dab(x, z, 4.6, FLAGS, 0.95, d.noise, 1.2); for (const k of [-1.4, 0, 1.4]) for (const j of [-0.9, 0.9]) splat.dab(x + k, z + j, 1.1, DIRT, 0.7, null, 1); d.alone(x, z, 3.6); d.marks.scaffold = { x, z, r: 2.9, him: { x: x + 0.3, z: r2(z - 1.0) }, saved: { x: r2(x - 1.0), z: r2(z - 0.7) }, step: { x, z: r2(z + 3.2) } };
    for (const k of [-1, 1]) d.set('gibbet', x + k * 4.6, z - 2.1, { s: 1.05, flip: k > 0, gap: 0.1, hide: 60, any: true }); for (const k of [-1, 1]) d.light('candles', x + k * 2.6, z - 2.2, { y: 1.2, radius: 5.4, intensity: 1.1 });
    d.put('block_high', x, z - 1.5, { s: 0.92, force: true, any: true, exact: true, flip: false }); stands(d, { x, z }, [['bourreau', 0.3, 0.1, { yaw: 0, trigger: 'wake', pose: 'stand', still: true, exact: true, group: 'scaffold' }], ['sauve', -1.5, 0.35, { yaw: 0.4, trigger: 'wake', pose: 'kneel', still: true, exact: true, group: 'saved', weapon: 'troncon' }]]);
    const n = 9; stands(d, { x, z }, Array.from({ length: n }, (_, i) => { const a = 0.55 + (i / (n - 1)) * (Math.PI * 2 - 1.1); return [i % 3 === 1 ? 'gueux' : i % 3 ? 'frais_f' : 'frais', Math.sin(a) * 4.35, Math.cos(a) * 3.9]; }), { group: 'crowd', trigger: 'wake', pose: 'stand', gaze: true, still: true, weak: true });
  } },
  feu: { kinds: ['feu'], run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.15, C.z, C.side, splat, DIRT); } },
  // What the watch wrote every night is on the table, next to the lamp.
  registre: { kinds: ['page'], run(d, C, splat) {
    const s = C.side, p = large(d, C, 'table', { s: 1.1 }); about(d, C, p); if (p) { splat.dab(p.x, p.z, 2.4, FLAGS, 0.8, d.noise, 1.3); around(d, p, s, [['chair', 0.9, -0.55], ['corpse_seated', -1.0, -0.5, 1, { flip: s < 0 }], ['crates', 2.2, -0.4], ['spears', 1.7, -1.5]]); d.light('candles', p.x, p.z + 0.15, { y: 1.45, radius: 5, intensity: 1.1 }); d.set('candles', p.x, p.z + 0.02, { force: true, y: 0.8, s: 0.8, any: true }); } page(d, C, splat);
  } },
};

// The roofs: [half width, half depth], from where one comes in to where one goes down again, and boards from one to the next. marks.roofs { tops, boards: [{ x, z, w, h }], chest, down }
const EDGE = 0.95;                                                                             // from the middle of a board to the corner of a roof, metres
function roofs(d, F) {
  d.abyss = true; const { r, b, W } = d, z0 = d.entry.z + 1.2, z1 = b.minZ + 3.2, n = 5, tops = [], boards = [], step = (z0 - z1) / n; F.cut(slab(0, (b.minZ + b.maxZ) / 2, W, d.L), 0.1);
  for (let i = 0; i < n; i++) { const z = z0 - step * (i + 0.5), q = d.at(d.uAt(z)); tops.push({ x: r2(q.x), z: r2(z), w: r2(i % 4 ? r.range(2.6, 3.1) : 2.4), h: r2(step / 2 - (i % 4 ? 0.95 : 0.7)) }); }
  for (let i = 1; i < n; i++) { const a = tops[i - 1], c = tops[i], far = a.w + c.w - EDGE * 2 - 0.1; c.x = r2(clamp(c.x, a.x - far, a.x + far)); }          // no roof is so far to the side that no board can reach it
  const low = tops[n - 1], ends = [low.x - low.w, low.x + low.w, ...d.exits.flatMap((e) => [e.x - 1.4, e.x + 1.4])], l0 = Math.min(...ends), l1 = Math.max(...ends); low.x = r2((l0 + l1) / 2); low.w = r2((l1 - l0) / 2);          // the last one reaches every way down
  for (let i = 1; i < n; i++) { const a = tops[i - 1], c = tops[i], za = a.z - a.h, zc = c.z + c.h, z = (za + zc) / 2, x0 = Math.max(a.x - a.w, c.x - c.w) + EDGE, x1 = Math.min(a.x + a.w, c.x + c.w) - EDGE, x = clamp(d.at(d.uAt(z)).x, x0, x1);          // both of its ends lie on a roof
    boards.push({ x: r2(x), z: r2(z), w: 0.85, h: r2((za - zc) / 2 + 0.3) }); }
  for (const t of tops) F.add(slab(t.x, t.z, t.w, t.h, 0, 0.3), 0.08); F.add(slab(d.entry.x, d.entry.z, 1.6, 1.8, 0, 0.3), 0.1); for (const e of d.exits) F.add(slab(e.x, (e.z + z1) / 2 - 0.4, 1.4, 2.4, 0, 0.3), 0.1);
  // What one can walk on as long as the boards hold, and then without the first of them, without the first two...
  const floors = boards.map((_, k) => { const G = Object.assign(d.field(), { d: F.d.slice() }); for (const p of boards.slice(k)) G.add(slab(p.x, p.z, p.w, p.h + 0.7), 0.02); const from = tops[k], l = G.outlines(1.2), main = l.find((q) => q.area > 0 && inPoly(from.x, from.z, q.ring)); return [main, ...l.filter((q) => q.area < 0 && inPoly(q.ring[0][0], q.ring[0][1], main.ring))].map((q) => simplify(q.ring, 0.04, true).map((v) => [r2(v[0]), r2(v[1])])); });
  floors.push([F.outlines(1.2).find((q) => q.area > 0 && inPoly(tops[n - 1].x, tops[n - 1].z, q.ring))].map((q) => simplify(q.ring, 0.04, true).map((v) => [r2(v[0]), r2(v[1])]))); d.whole = floors[0];
  const top = tops[3]; d.marks.roofs = { tops, boards, floors: floors.slice(1), chest: { x: r2(top.x + r.sign() * (top.w - 0.9)), z: r2(top.z - 0.2) }, ridge: tops.slice(1, 4).map((t) => ({ x: t.x, z: t.z })) };
}
