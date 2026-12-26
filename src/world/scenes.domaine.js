// The domain: what the Nobles had put in their park to be looked at, and what they do there now. C.side: the side of the heart of the place where the way does not go.
// form: the only plans it goes with. way(zi, zo, m): the way itself, for whoever begins there. size: how large it is, when it is not like the others. open: no hedge but the great one. empty: nothing on the lawns. dark: no lamp (src/world/domaine.js).
import { exact as Math } from '../core/exact.js';
import { page, show, dead, chest, stash } from './scenes.foret.js';
import { camp } from './camps.js';

const LAWN = 0, LEAVES = 1, GRAVEL = 2, SLABS = 3, r2 = (v) => Math.round(v * 100) / 100;
const about = (d, C, t) => { d.landmark = t || { x: C.x, z: C.z }; if (t) show(d, t, 14); return t; };
// The free side of the heart of the place, from its middle outwards.
const open = (C, k = 1, n = 26) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, q = 0.4 * Math.sqrt(i) * k; return [C.x + C.side * (1.2 + q * Math.cos(a)), C.z - 0.4 + q * Math.sin(a)]; });
const large = (d, C, id, o = {}, k = 1) => d.first(id, open(C, k), { gap: 0.3, hide: 40, wide: 1.6, exact: true, ...o });
// Around it, s: towards which side. Nothing there was put down by chance: what is on the left is on the right too.
const around = (d, p, s, list) => { for (const [id, x, z, k = 1, o] of list) d.set(id, p.x + s * x, p.z + z, { s: k, gap: 0.2, hide: 26, any: true, ...o }); };
const twice = (d, p, list) => { for (const [id, x, z, k = 1, o] of list) for (const m of [-1, 1]) d.set(id, p.x + m * x, p.z + z, { s: k, gap: 0.2, hide: 30, any: true, exact: true, flip: m > 0, ...o }); };
const lamp = (d, x, z, o = {}) => { const p = d.set('lamp_iron', x, z, { s: 1, gap: 0.2, hide: 60, exact: true, flip: false, any: true, ...o }); if (p && !o.out) { d.light('candles', p.x, p.z + 0.1, { y: 2.1, radius: 5.8, intensity: 1.1 }); d.lit = true; } return p; };

export const SCENES = {
  // One hedge on each side, and it goes on for as far as one can see.
  allee: { kinds: ['solitude', 'embuscade', 'meute'], form: 'allee', run(d, C, splat) {
    const p = large(d, C, 'statue_hound', { s: 1.05 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 1.9, SLABS, 0.8, d.noise, 1.2); twice(d, p, [['urn_reeds', 1.7, 0.3], ['topiary', 2.9, -1.1, 0.95]]); dead(d, 'corpse_seated', p.x + C.side * 0.95, p.z + 0.75, { any: true });
  } },
  // Nobody has seen the bottom of it for a long time.
  bassin: { kinds: ['solitude', 'silence', 'meute'], form: 'rond terrasse', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'basin', { s: 1.1 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z - 0.2, 2.9, SLABS, 0.95, d.noise, 1.1); twice(d, p, [['urn_reeds', 2.4, -0.7], ['statue_hood', 3.1, -2.0, 0.98]]); around(d, p, s, [['bench_stone', 1.9, 1.7, 1, { flip: s > 0 }], ['corpse_lying_2', -0.6, 1.9]]);
  } },
  // They all look at the ground, and one of them no longer has a head to do it.
  statues: { kinds: ['silence', 'solitude', 'embuscade'], form: 'terrasse rond allee', run(d, C, splat) {
    const { r } = d; let first = null; splat.dab(C.x + C.side, C.z - 0.4, 3.9, SLABS, 0.55, d.noise, 1.1); const none = r.int(0, 5);
    for (let k = 0; k < 6; k++) { const x = C.x + C.side * (0.5 + (k % 3) * 1.95), z = C.z - 2.3 + ((k / 3) | 0) * 3.3, p = d.set(k === none ? 'statue_headless' : 'statue_hood', x, z, { s: 1.02, flip: false, gap: 0.3, hide: 60, exact: true }); if (p) first ||= p; } about(d, C, first); if (first) around(d, first, C.side, [['urn_reeds', 1.0, 1.5], ['corpse_seated_2', 2.9, 1.7]]);
  } },
  // Somebody still cuts them.
  topiaires: { kinds: ['solitude', 'embuscade', 'meute'], form: 'carres terrasse', run(d, C, splat) {
    let first = null; const s = C.side; splat.dab(C.x + s, C.z, 3.6, LEAVES, 0.7, d.noise, 1.2); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const p = d.set('topiary', C.x + s * (0.1 + i * 2.05), C.z - 2.6 + j * 2.35, { s: 1.02 - j * 0.1, flip: i === 1, gap: 0.3, hide: 26, exact: true }); if (p) first ||= p; }
    const l = d.set('ladder_white', C.x + s * 1.15, C.z - 1.4, { gap: 0.1, hide: 60, any: true }); about(d, C, l || first);
  } },
  // From here they could see the whole park, and who was running in it.
  terrasse: { kinds: ['solitude', 'meute', 'silence'], form: 'terrasse', run(d, C, splat) {
    const s = C.side; let first = null; splat.dab(C.x + s * 0.9, C.z - 0.6, 4.3, SLABS, 0.9, d.noise, 1.2); for (let k = -3; k <= 3; k++) { const p = d.set('balustrade', C.x + s * 1.1 + k * 1.1, C.z - 2.9, { s: 1, flip: false, gap: 0.05, hide: 90, exact: true }); if (p) first ||= p; }
    const b = large(d, C, 'bench_stone', { s: 1.05, flip: s > 0 }); about(d, C, b || first); if (b) twice(d, b, [['urn_reeds', 1.75, 0.1], ['statue_hound', 3.1, -0.4]]); around(d, C, s, [['corpse_seated', -0.6, 1.7]]);
  } },
  // What the day had brought was laid out here, in a row, and then shared.
  curee: { kinds: ['meute', 'solitude', 'silence'], form: 'terrasse rond', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'spear_rack', { s: 1.05, flip: s < 0 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z + 0.9, 3.3, LAWN, 0.9, d.noise, 1.3);
    for (let k = 0; k < 5; k++) { const x = p.x + (k - 2) * 1.35, z = p.z + 1.7; if (d.toLane(x, z) > 1.5) dead(d, k === 2 ? 'corpse_lying' : k & 1 ? 'corpse_lying_2' : 'corpse_lying', x, z, { flip: false, gap: 0.02, exact: true }); } lamp(d, p.x - s * 1.5, p.z - 0.2); around(d, p, s, [['kennel', 2.7, -0.5], ['bones', 1.2, 0.6], ['skulls', -0.7, -0.9]]);
  } },
  // It has no roof left. Three windows are lit.
  manoir: { kinds: ['silence', 'solitude'], form: 'terrasse allee', run(d, C, splat) {
    const p = large(d, C, 'basin', { s: 1 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.7, SLABS, 0.95, d.noise, 1.1); twice(d, p, [['statue_hood', 2.5, -0.8], ['topiary', 3.3, -2.4]]); around(d, p, C.side, [['corpse_seated', -1.3, 1.6]]);
  } },
  // Every alley comes to this one place, so that nobody could get past it unseen.
  rond: { kinds: ['meute', 'embuscade', 'solitude'], form: 'rond', run(d, C, splat) {
    const p = large(d, C, 'statue_hood', { s: 1.15 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.4, SLABS, 0.85, d.noise, 1.1); twice(d, p, [['urn_reeds', 1.25, 0.2], ['bench_stone', 2.7, -0.3]]); around(d, p, C.side, [['corpse_lying', 0.4, 1.4]]);
  } },
  // She is on the bench, and they all walk past her (src/game/ring.js).
  banc: { kinds: [], form: 'terrasse rond', run(d, C, splat) {
    const p = large(d, C, 'basin', { s: 1.05 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z - 0.2, 2.7, SLABS, 0.95, d.noise, 1.1); twice(d, p, [['urn_reeds', 2.3, -0.6], ['topiary', 3.1, -2.1]]);
  } },
  // He has the same ring as she has. His dogs lie down where he stops (src/game/ring.js).
  chasseur: { kinds: [], form: 'terrasse', run(d, C, splat) {
    const x = C.x + C.side * 0.6, z = C.z - 0.4; about(d, C, { x, z }); splat.dab(x, z, 2.6, SLABS, 0.7, d.noise, 1.1); d.alone(x, z, 2.3); d.reserve(x, z, 1.2); d.marks.husband = { x: r2(x), z: r2(z), dogs: [[-1.5, 0.5], [1.4, 0.2]].map(([a, b]) => ({ x: r2(x + a), z: r2(z + b) })) };
    twice(d, { x, z }, [['statue_hound', 3.2, -1.2, 1.05], ['urn_reeds', 3.0, 1.5]]); around(d, { x, z }, C.side, [['corpse_lying', 0.5, 2.6]]);
  } },
  // He has been at the same one since this morning, or for years (src/game/gardener.js).
  jardinier: { kinds: [], form: 'carres', run(d, C, splat) {
    const s = C.side, p = large(d, C, 'ladder_white', { s: 1.05, flip: s < 0 }); about(d, C, p); if (!p) return; splat.dab(p.x, p.z, 2.6, LEAVES, 1, d.noise, 1.2); twice(d, p, [['topiary', 1.6, -0.7], ['topiary', 3.0, 0.7, 0.92]]); around(d, p, s, [['bucket', 0.8, 0.8], ['bench_stone', 2.1, 2.1]]);
  } },
  // A name over each door. The dogs are out (src/game/oldest.js).
  chenil: { kinds: [], form: 'terrasse', empty: true, run(d, C, splat) {
    const s = C.side, x = C.x + s * 1.2, z = C.z - 1.6; splat.dab(x, z + 0.9, 4, GRAVEL, 0.8, d.noise, 1.4); let first = null; for (const k of [0, 1, -1, 2]) { const p = d.set('kennel', x + s * k * 2.15, z, { s: 1.02, flip: false, gap: 0.2, hide: 90, exact: true }); if (p) first ||= p; }
    about(d, C, first); if (!first) return; d.marks.kennel = { x: r2(first.x), z: r2(first.z + 0.55) }; d.reserve(first.x, first.z + 1.1, 0.8); for (const [id, a, b] of [['bones', -1.1, 1.3], ['bowls', 1.0, 1.0], ['bones_2', 2.4, 1.6], ['skulls', -2.3, 1.7]]) d.set(id, first.x + a, first.z + b, { gap: 0.1, hide: 60, any: true }); lamp(d, first.x + s * 3.6, z + 0.9); around(d, first, s, [['spear_rack', -2.4, 0.3]]);
  } },
  // Whoever has the key can go in (src/game/oldest.js).
  pavillon: { kinds: [], form: 'terrasse', empty: true, run(d, C, splat) {
    const s = C.side, p = d.first('lodge', open(C, 2.4, 44).map(([x, z]) => [x + s * 1.1, z - 1.7]), { gap: 0.2, hide: 90, wide: 2.2, exact: true, s: 1, flip: false }) || d.put('lodge', C.x + s * 1.6, C.z - 2, { s: 1, force: true, exact: true, flip: false }); about(d, C, p); splat.dab(p.x, p.z + 0.7, 3, SLABS, 0.95, d.noise, 1.5);
    d.marks.lodge = { x: r2(p.x), z: r2(p.z + 0.35) }; d.reserve(p.x, p.z + 0.9, 0.8); d.light('candles', p.x - 1.5, p.z + 0.4, { y: 1.3, radius: 4.6, intensity: 0.9 }); d.light('candles', p.x + 1.5, p.z + 0.4, { y: 1.3, radius: 4.6, intensity: 0.9 }); twice(d, p, [['urn_reeds', 1.0, 0.75], ['topiary', 3.4, 0.1], ['statue_hound', 2.4, 1.3, 0.98]]);
  } },
  // Five of them wait at a gate, and there is nothing in their hands yet (src/game/chase.js).
  chasse: { kinds: [], form: 'terrasse', open: true, empty: true, run(d, C, splat) {
    const s = C.side, q = C.lane, z = C.z - 1.6, x = q.x; about(d, C, { x: x + s * 1.9, z }); splat.dab(x + s * 1.6, z + 0.6, 3.8, GRAVEL, 0.95, d.noise, 1.3); d.alone(x + s * 2.2, z + 0.6, 2.6);
    for (const k of [-1, 1]) { d.put('gate_park', x + k * 3.3, z - 1.4, { s: 1, flip: k > 0, force: true, exact: true, any: true }); for (let i = 0; i < 2; i++) { const wx = x + k * (6.4 + i * 2.6); if (Math.abs(wx) < d.W / 2 - 1.6) d.put('wall_park', wx, z - 1.4 + 0.1 * i, { s: 1, flip: k > 0, force: true, exact: true, any: true }); } }
    d.marks.hunt = { x: r2(x + s * 1.35), z: r2(z + 1.1), glass: { x: r2(x + s * 2.55), z: r2(z + 0.55) }, five: [[1.35, 0.1], [2.5, -0.35], [3.6, 0.1], [4.35, 1.1], [3.1, 1.35]].map(([a, b]) => ({ x: r2(x + s * a), z: r2(z + b) })).filter((p) => d.depth(p.x, p.z) > 0.5) };
    for (const k of [-1, 1]) lamp(d, x + k * 1.75, z - 0.3); twice(d, { x, z }, [['statue_hound', 5.4, 2.7], ['urn_reeds', 6.6, 0.4]]);
  } },
  // The other end of the park (src/game/chase.js).
  grille: { kinds: [], form: 'terrasse', empty: true, run(d, C, splat) {
    const e = d.exits[0], z = e.z + 2.1; about(d, C, { x: e.x, z }); splat.dab(e.x, z, 3, GRAVEL, 0.95, d.noise, 1.3); for (const k of [-1, 1]) { d.put('gate_park', e.x + k * 3.3, z - 0.9, { s: 1, flip: k > 0, force: true, exact: true, any: true }); lamp(d, e.x + k * 1.75, z + 0.2); }
    d.marks.goal = { x: r2(e.x + (e.x > 0 ? -1 : 1) * 1.3), z: r2(z + 1.7) }; twice(d, { x: e.x, z }, [['statue_hood', 2.6, 1.5], ['urn_reeds', 3.8, 1.9]]);
  } },
  // Square rings, one inside the other. The gold cup is in the middle of them (src/game/maze.js).
  labyrinthe: { kinds: [], form: 'dedale', size: [25, 33, 33], round: 1.5, empty: true, dark: true, lane: (zi, zo, m, H) => [[m * (H - 1.8), zi, 1.6], [m * (H - 1.6), zi - 5, 1.5], [m * (H - 1.4), 0, 1.5], [m * (H - 1.4), zo + 5, 1.5], [m * (H - 1.8), zo, 1.7]], heart: (m, H) => ({ x: -m * (H - MAZE.half[2] - 0.1), z: -0.6, side: -m }),
    run(d, C, splat) {
      const [a, b, c] = MAZE.half, M = { x: C.x, z: C.z, out: [], lamps: [], half: c }; about(d, C, { x: C.x, z: C.z }); splat.dab(C.x, C.z, 2.2, SLABS, 1, null, 1); for (const k of [(a + b) / 2, (b + c) / 2]) for (let i = 0; i < 40; i++) { const q = (i / 40) * 8, e = q | 0, t = ((q % 2) - 1) * k, [u, v] = [[t, -k], [k, t], [t, k], [-k, t]][(e / 2) | 0]; splat.dab(C.x + u, C.z + v, 1.5, GRAVEL, 0.75, d.noise, 1); }
      const p = d.put('altar', C.x, C.z - 0.45, { s: 0.82, force: true, exact: true, flip: false }); d.marks.cup = { x: r2(C.x), z: r2(C.z - 0.35), high: r2(0.8 * p.s) };
      // the lanterns, in the order in which one passes them on the way in: they go out from the last to the first
      const o = c - 0.62, i = b - 0.62, L = [[1.35, c + 0.75], [-o, o], [o, -o], [-i, -i], [i, i], [-0.95, -0.95]];
      for (const [u, v] of L) { const q = d.put('lantern_post', C.x + u, C.z + v, { s: 0.92, force: true, exact: true, live: true, flip: u > 0 }); d.light('candles', q.x + 0.4 * (q.flip ? -1 : 1), q.z + 0.12, { y: 1.45, radius: 5.4, intensity: 1.05 }); M.lamps.push({ i: d.props.length - 1, light: d.lights.length - 1, x: q.x, z: q.z }); d.lit = true; }
      M.door = { x: r2(C.x), z: r2(C.z + c + 0.9) }; d.marks.maze = M;
    }, maze(d, C) {
      // each of them has one door, and never on the same side: from the south, round to the north, and round again
      const { r } = d, [a, b, c] = MAZE.half, o = { h: MAZE.h, t: MAZE.t }, gap = MAZE.door / 2, X = C.x, Z = C.z, side = r.sign();
      const ring = (k, door) => { const P = [[-k, -k], [k, -k], [k, k], [-k, k]]; for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; if (i !== door.at) { d.wall([[X + p[0], Z + p[1]], [X + q[0], Z + q[1]]], o); continue; } const u = i & 1 ? [0, 1] : [1, 0], s = i > 1 ? -1 : 1, e = door.off || 0; d.wall([[X + p[0], Z + p[1]], [X + u[0] * (e - s * gap) + (i & 1 ? p[0] : 0), Z + u[1] * (e - s * gap) + (i & 1 ? 0 : p[1])]], o); d.wall([[X + u[0] * (e + s * gap) + (i & 1 ? p[0] : 0), Z + u[1] * (e + s * gap) + (i & 1 ? 0 : p[1])], [X + q[0], Z + q[1]]], o); } };
      ring(c, { at: 2 }); ring(b, { at: 0, off: side * 1.6 }); ring(a, { at: 2, off: -side * 0.35 });
    } },
  // Where a life begins. Somebody had got into the other wardrobe, and has stopped knocking.
  armoire: { kinds: ['depart'], form: 'terrasse', wake: 'wardrobe', open: true, empty: true, dark: true, way: (zi, zo, m) => [[0, zi, 1.6], [m * 0.5, zi - 2.0, 1.6], [m * 1.1, zi - 5.0, 1.7], [m * 0.4, zi - 8.4, 1.9], [-m * 0.8, zi - 11.5, 2.2], [-m * 1.6, zi - 14, 2.2]], run(d, C, splat) {
    const m = C.side, { x, z } = C, sure = { s: 1, force: true, exact: true, flip: false }, n = (a, b) => [x + a, z + b], q = d.at(d.uAt(z - 6.6)); d.landmark = { x, z: z - 0.4 };
    for (let i = -5; i <= 5; i++) for (let j = 0; j < 7; j++) splat.dab(...n(i, 1.6 - j * 1.2), 1.1, SLABS, 1, null, 1); d.put('wardrobe_shut', ...n(0, -1.05), { ...sure, live: true }); d.marks.wardrobe = { x: r2(x), z: r2(z - 1.05), s: 1 };
    // what is left of the room: the wall at the back is behind him, and the park has come in on the other side
    const back = z - 6.6, L = -5.6, R = 5.6; d.wall([n(L, 2.6), n(L, 0.2), n(L, -3), [x + L, back]], { h: 1.6, t: 0.42, ruin: 0.55, built: true }); d.wall([n(R, 2.6), n(R, 0.2), n(R, -3), [x + R, back]], { h: 1.6, t: 0.42, ruin: 0.6, built: true }); d.wall([[x + L, back], [q.x - 1.5, back]], { h: 2.6, t: 0.42, ruin: 0.35, built: true }); d.wall([[q.x + 1.5, back], [x + R, back]], { h: 2.6, t: 0.42, ruin: 0.45, built: true });
    show(d, d.put('wardrobe_shut', ...n(-2.6 * m, -1.35), sure), 16); d.put('bed', ...n(3.3 * m, -2.9), { ...sure, flip: m < 0, s: 1.1 }); d.put('mirror', ...n(-4.4 * m, -3.6), { ...sure, any: true }); d.set('chair', ...n(-3.4 * m, 0.5), { gap: 0.1, any: true, hide: 60 }); d.set('clothes_folded', ...n(1.6 * m, 0.4), { gap: 0.1, any: true, hide: 60 }); d.set('candles', ...n(2.2 * m, -4.7), { gap: 0.1, any: true, hide: 60, s: 1.1 }); d.light('candles', ...n(2.2 * m, -4.6), { radius: 5, intensity: 1.1 });
    chest(d, 'trunk', ...n(3.1 * m, 0.4), { flip: m > 0, force: true }); Object.assign(d.marks.chest, { id: 'chest', art: 'trunk', open: true }); dead(d, 'corpse_seated', ...n(-4.3 * m, -1.6), { any: true }); d.light('candles', x + 0.8, z + 0.6, { y: 1.2, radius: 4.4, intensity: 0.7 }); d.lit = true; stash(d, n(-3.0 * m, 1.9), n(4.4 * m, 1.7), n(-2.0 * m, -4.6));
    for (const [id, a, b, s] of [['topiary', 4.8, -9.6, 1], ['topiary', -5.0, -9.6, 1], ['statue_hood', 3.9, -12.4, 1], ['bench_stone', -4.8, -12.6, 1]]) d.set(id, ...n(a, b), { s, gap: 0.2, hide: 24, any: true, flip: false });
  } },
  feu: { kinds: ['feu'], run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.15, C.z, C.side, splat, GRAVEL); } },
  // An invitation, on a stand, where everybody could read it.
  billet: { idea: 'lecture', kinds: ['page'], run(d, C, splat) {
    const s = C.side, q = open(C, 1.5).find(([x, z]) => d.toLane(x, z) > 1.9 && d.depth(x, z) > 0.9); page(d, C, splat, q && { x: q[0], z: q[1] }); const m = d.marks.page; twice(d, m, [['urn_reeds', 1.55, -0.2], ['topiary', 2.7, -0.9]]); around(d, m, s, [['bench_stone', 1.9, 1.5, 1, { flip: s > 0 }]]);
    for (const [a, b] of [[-1.0, -0.35], [0.9, -0.5]]) d.put('candles', m.x + s * a, m.z + b, { gap: 0.1, s: 0.9, hide: 40 });
  } },
};
// Metres from the cup to each of the three rings; how high and how thick they are; how wide a door is.
export const MAZE = { half: [1.75, 4.1, 6.5], h: 1.5, t: 0.55, door: 1.7 };
