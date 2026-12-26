// The castle: a court turned at 45 degrees, high walls behind, low battlements in front, mist all round.
// The same bones serve three places: the court (walls on two sides), the gate seen at an angle, the gate seen from the front.
import { exact as Math } from '../core/exact.js';
import { TAU, clamp, lerp, smoothstep } from '../core/mathx.js';
import { Draft } from './draft.js';
import { Splat } from './splat.js';
import { slab, oval } from './geom.js';
import { SCENES, sceneNames } from './scenes.js';
import { arc, clipped, line, mend } from './masonry.js';
import { clues, crowns } from './clues.js';
import { meets } from './meets.js';
import { shape } from './shapes.js';
import { salle } from './salle.js';

const Q = Math.SQRT1_2, R2 = Math.SQRT2, GATE = 2.7;

// The plans, all in the same grammar. The scene asks for one (form); without it the court is square.
// nef: a long hall. lice: a passage between two walls, cut by low ones. aile: a side has come down. puits: the middle is a hole, one walks round it.
// yard and chapel: seen from the front, under a wall that looks south. In the first one goes along that wall to a gate at its far end; one comes into the second by the middle.
export function cour(node, meta) {
  if (node.scene === 'salle') return salle(node, meta);
  const S = SCENES.cour, names = sceneNames('cour', node.kind, node.exits.length);
  const d = new Draft(node, meta, 18, (l) => (node.kind === 'boss' ? 31 : node.kind === 'feu' || /nef|lice|yard|chapel/.test(S[node.scene]?.form) ? l.range(28.5, 31) : l.range(31, 34)));
  d.scene = names.includes(node.scene) || S[node.scene]?.kinds.length === 0 ? node.scene : d.r.pick(names); d.abyss = d.inside = true; d.limit = 140; const form = d.form = S[d.scene].form || 'carre';
  return form === 'front' ? gatehouse(d, node) : form === 'yard' || form === 'chapel' ? facing(d, node, form) : court(d, node, form);
}

// ---------------------------------------------------------------- the court
function court(d, node, form) {
  const { r, b } = d, kind = node.kind, boss = kind === 'boss', throne = d.scene === 'trone', cage = form === 'cage', exits = throne ? node.exits.slice(0, 1) : node.exits, two = exits.length > 1, outside = form === 'angle', long = form === 'nef' || form === 'lice', up = r.sign();
  // la, lb: the two sides. up: the long one runs towards the upper right (1) or the upper left (-1)
  const sq = boss ? 12.3 : 2 * (outside ? r.range(5.3, 5.8) : cage || form === 'puits' || form === 'aile' ? r.range(6.05, 6.25) : r.range(5.7, 6.25)), la = form === 'nef' ? r.range(15.4, 16.2) : form === 'lice' ? r.range(16.4, 17.2) : sq, lb = form === 'nef' ? r.range(7.8, 8.2) : form === 'lice' ? r.range(6.9, 7.2) : sq;
  const L = { [-1]: up > 0 ? la : lb, 1: up > 0 ? lb : la }, tx = ((L[-1] - L[1]) * Q) / 2, tz = b.minZ + 4.4, cz = tz + ((la + lb) * Q) / 2, a = lb / 2;
  // P(k, s, o): on the high wall of side k (-1 left, 1 right), s metres from the outer corner, o metres in from its axis. H(along, across): from the middle, towards the far end, towards the long high wall
  const P = (k, s, o) => [tx + k * (Q * (L[k] - s) - Q * o), tz + Q * (L[k] - s) + Q * o], H = (u, v) => [up * Q * (u - v), cz - Q * (u + v)], T = [tx, tz], B = [-tx, tz + (la + lb) * Q], E = { [-1]: P(-1, 0, 0), 1: P(1, 0, 0) };
  const m = long ? -up : r.sign(), ex = long ? -up * r.range(4.6, 5.2) : m * r.range(2, 3.5), zi = b.maxZ - 5.2, by = (ex - B[0]) * 1 < 0 ? E[-1][1] + ex - E[-1][0] : B[1] - ex + B[0];
  // k is the side of the gate when there is one only
  const k1 = throne ? -up : long ? up : m > 0 ? -1 : 1, sides = exits.length ? (two ? [-1, 1] : [k1]) : [], C = d.C = { x: 0, z: cz, r: long ? 4.3 : a * 0.92, side: two || !exits.length ? r.sign() : -k1, a, up, L, P, H, k: k1, form };
  d.clearings.push(long ? { x: H(0.4, -0.5)[0], z: H(0.4, -0.5)[1], r: 4 } : { x: 0, z: cz, r: a * 0.86 });
  const place = (k, off) => (long ? (k === up ? L[k] / 2 - (form === 'nef' ? 0.5 : 0) : throne ? L[k] / 2 - 1.4 : L[k] - 3.5) : a + off), gate = (k, off, shut = false) => { const s = place(k, off), p = P(k, s, 0); return { x: p[0], z: p[1], k, s, shut }; }, sg = form === 'aile' || boss ? 0 : r.range(-0.9, 0.9), gates = sides.map((k) => gate(k, two ? 0 : sg));
  const shut = gates.length && !two && !boss && form === 'carre' && r.chance(0.42) ? gate(-sides[0], r.range(-1.4, 0.6), true) : null, gateOf = (k) => gates.find((q) => q.k === k) || (shut && shut.k === k ? shut : null); // the great gate, straight ahead, stays shut: the way is elsewhere
  const start = [[ex, b.maxZ - 2.4, 1.9], [ex, zi, 1.9], [ex * 0.97, by, 1.9]];
  const mid = (g) => (throne ? [[...H(-la / 2 + 3, -1.3), 2.2], [...H(-1.6, -0.8), 2.4], [...H(-1.4, 1.4), 2.2]] : form === 'nef' ? [[...H(-la / 2 + 3, -1.3), 2.2], [...H(0, -1.45), 2.4], [...(g.k === up ? H(la / 2 - 3, -1.1) : H(la / 2 - 5, -0.5)), 2.2]]
    : form === 'lice' ? [[...H(-la / 2 + 2.6, 0.1), 2], [...H(-la * 0.17, 1.45), 1.9], [...H(la * 0.17, -1.45), 1.9], [...(g.k === up ? H(la / 2 - 2.9, -0.4) : H(la / 2 - 4.6, -0.2)), 2]]
    : cage || form === 'puits' ? [...(ex * g.k < 0 ? [[g.k * 0.3, cz + 5.25, 2]] : []), [g.k * 3.15, cz + 3.25, 2], [g.k * 4.95, cz + 0.2, 2], [g.k * 3.8, cz - 2, 2]]
    : form === 'aile' ? [[...P(g.k, 6.9, 8.1), 2.1], [...P(g.k, 6.1, 6.1), 2.1], [...P(g.k, 5.2, 4.2), 2.1]]
    : [[ex * 0.5, cz + a * 0.45, 3], [g.k * a * 0.2, cz - a * 0.14, 3]]);
  if (gates.length) for (const g of gates) d.lane([...start, ...mid(g), [g.x - g.k * 1.6, g.z + 1.6, 2.1], [g.x, g.z, 1.8], [g.x + g.k * 1.7, g.z - 1.7, 1.7]]); else d.lane([...start, [ex * 0.4, cz + a * 0.4, 3], [0, cz, 3]]);
  d.entry = { x: ex, z: zi, yaw: Math.PI };
  exits.forEach((e, i) => { const g = gates[i]; d.exits.push({ x: g.x + g.k * 0.35, z: g.z - 0.35, r: 1.3, side: two ? (i ? 'right' : 'left') : 'only', next: e.next, to: e.to, out: [g.k * Q, -Q] }); });

  const F = d.field(); F.add(slab(0, cz, L[1] / 2 + 0.5, L[-1] / 2 + 0.5, Math.PI / 4, 0.1), 0.05);
  // a side court hangs beside the bridge, or a piece of the court has gone
  const plain = !boss && !long && !cage && form !== 'puits', lower = plain && r.chance(0.55), hole = plain && form !== 'aile' && r.chance(0.6);
  if (lower) { const x = -m * r.range(3, 4), z = by + r.range(1.4, 2.4); F.add(slab(x, z, 2.6, 1.9, Math.PI / 4, 0.3), 0.3); d.lower = { x, z }; }
  if (hole) { const k = lower ? m : -m, p = [k * a * Q * 1.12, cz + a * Q * 1.12]; if (d.toLane(p[0], p[1]) > 3.2) F.cut(oval(p[0], p[1], r.range(1.2, 1.9), r.range(1.2, 1.7), r.range(0, 3)), 0.25); }
  if (form === 'aile') { C.breach = { k: -k1, s0: L[-k1] * 0.27, s1: L[-k1] * 0.7 }; const p = P(-k1, L[-k1] * 0.48, -0.5); F.cut(oval(p[0], p[1], 2.7, 1.5, -k1 * Math.PI / 4), 0.3); }
  if (form === 'puits') { F.cut(slab(0, cz, HOLE, HOLE, Math.PI / 4, 0.1), 0.05); F.cut(slab(0, cz - (HOLE * R2 + a * R2) / 2 - 0.2, 0.17, (a * R2 - HOLE * R2) / 2 + 0.7, 0), 0.02); } // the slit that opens it to the outside hides under a wall
  F.rough(d.noise, 0.05, 0.8, 1); F.ribbon([[ex, b.maxZ - 2.4, 2.05], [ex, by + 0.5, 2.05]]); for (const g of shut ? [...gates, shut] : gates) F.ribbon([[g.x, g.z, 1.75], [g.x + g.k * 1.9, g.z - 1.9, 1.75]]);
  d.land(F, 0.04); d.reserve(ex, zi, 1.7); d.open(); if (boss) d.reserve(0, cz, 4.7); if (shut) d.reserve(shut.x - shut.k * 1.1, shut.z + 1.1, 0.95);

  // masonry: high walls behind, towers at the corners, battlements in front
  const H1 = r.range(3.95, 4.35), t = 0.9, high = outside ? sides : [-1, 1], splat = d.splat = cobbles(d, C, boss);
  for (const k of [-1, 1]) {
    const g = gateOf(k), S = (s) => P(k, s, 0), l = L[k];
    if (!high.includes(k)) { battlement(d, line(...S(0.9), ...S(l - 0.9)), boss, 0.2); continue; }
    if (g) { d.wall([S(g.s - GATE / 2), S(0)], { h: H1, t, crenel: true, trim: 0.5 }); d.wall([S(g.s + GATE / 2), S(l)], { h: H1, t, crenel: true, trim: 0.5 }); d.arch(g.x, g.z, k > 0 ? Math.PI * 0.75 : -Math.PI * 0.75, { w: GATE, h: H1, t }); grille(d, g.x, g.z, -k * Math.PI / 4, H1, GATE, t, g.shut, boss); }
    else if (C.breach) { const { s0, s1 } = C.breach; d.wall([S(0), S(s0)], { h: H1, t, ruin: 0.6 }); d.wall([S(l), S(s1)], { h: H1, t, ruin: 0.55, crenel: true }); for (const [s, o, q] of [[s0 + 0.7, 1.5, 1], [s1 - 0.6, 1.3, 0.85]]) { const p = P(k, s, o); d.put('collapse', p[0], p[1], { gap: 0.2, hide: 60, s: q, flip: k > 0 }); } }
    else if (!boss && r.chance(0.3)) { const u = r.range(0.35, 0.65) * l; d.wall([S(0), S(u)], { h: H1, t, ruin: 0.35 }); d.wall([S(u), S(l)], { h: H1, t, crenel: true }); } else d.wall([S(0), S(l)], { h: H1, t, crenel: true });
    hangings(d, C, k, g, boss, outside, H1);
  }
  if (shut) { const at = (s, o) => P(shut.k, shut.s + s, o), u = r.sign(), p = at(u * 2.05, 1); d.put('corpse_seated', p[0], p[1], { gap: 0.3, flip: shut.k < 0 }); for (const [id, x, o] of [['bundle', -0.5 * u, 1.1], ['bowls', 0.5 * u, 1.05], ['candles', 1.2 * u, 0.85]]) { const q = at(x, o); d.put(id, q[0], q[1], { gap: 0.2 }); } } // somebody waited for it to open
  const round = r.chance(0.35), tower = (p, h, q) => d.wall(round ? arc(p[0], p[1], q, 0, TAU, 12).slice(0, -1) : [[p[0], p[1] - q], [p[0] + q, p[1]], [p[0], p[1] + q], [p[0] - q, p[1]]], { h, t: 0.9, crenel: true, closed: true });
  if (outside) for (const g of gates) { for (const u of [-1, 1]) tower(P(g.k, g.s + u * (GATE / 2 + 1.35), -0.25), H1 + 1.2, 0.85); tower(P(g.k, L[g.k], 0), 2.2, 0.8); } else { tower(T, H1 + 1.3, 1.05); for (const k of [-1, 1]) tower(E[k], H1 + 0.7, 1.05); }
  battlement(d, line(...E[-1], ...B), boss); battlement(d, line(...B, ...E[1]), boss);
  if (!boss && d.clear(B[0], B[1], 1.3)) { tower(B, 1.7, 0.72); d.put('brazier', B[0], B[1] + 0.02, { force: true, y: 1.62, s: 0.7, flip: false }); d.light('brazier', B[0], B[1] + 0.02, { y: 2.1, radius: 5, intensity: 1 }); } // the fire at the front corner
  bridge(d, ex, by, m, boss); if (d.lower) porch(d); inner(d, C, form, la, lb, splat);

  SCENES.cour[d.scene].run(d, C, splat); d.guard(d.landmark); meets(d);
  for (const k of high) bays(d, C, k, gateOf(k), boss, splat);
  mend(d); finishing(d, C, boss, splat);
  return d;
}
const HOLE = 1.75; // half a side of the great cistern
// What makes each plan another place: columns, low walls across, the curb of the cistern.
function inner(d, C, form, la, lb, splat) {
  const { r } = d, { H, P, k } = C, low = (p, q, o) => clipped(d, line(...p, ...q, 0.4), { edge: true, h: r.range(0.85, 1.05), t: 0.5, ruin: 0.18, min: 0.8, crenel: r.chance(0.5), ...o });
  if (form === 'nef') { for (let i = 0; i < 5; i++) { const u = -la / 2 + 2 + i * 2.9; d.put(r.chance(0.6) ? 'column' : 'column_broken', ...H(u, lb / 2 - 0.95), { gap: 0.4, hide: 30, s: 1.05 }); d.put('column_broken', ...H(u + 0.6, -lb / 2 + 0.75), { gap: 0.4, hide: 3, s: r.range(0.75, 0.95) }); } splat.dab(...H(0, -1.4), 2.4, 2, 0.35, d.noise, 1.6, -C.up * Math.PI / 4); }
  if (form === 'lice') { low(H(-la * 0.17, -lb / 2 + 0.3), H(-la * 0.17, -0.05)); low(H(la * 0.17, lb / 2 - 0.4), H(la * 0.17, 0.05)); }
  if (form === 'aile') { low(P(k, 0.5, 8.1), P(k, 5.3, 8.1), { ruin: 0.4 }); low(P(k, 11.7, 4.2), P(k, 6.8, 4.2), { ruin: 0.45 }); low(P(k, 0.5, 4.1), P(k, 2.8, 4.1), { ruin: 0.5 }); for (const [s, o] of [[9.6, 6.6], [10.6, 2.4], [7.9, 5.4]]) d.put(r.pick(['rubble_a', 'rubble_b']), ...P(k, s, o), { gap: 0.5 }); }
  if (form === 'puits') {
    const q = HOLE + 0.24, c = [P(1, C.a - q, C.a - q), P(1, C.a - q, C.a + q), P(1, C.a + q, C.a + q), P(1, C.a + q, C.a - q)]; for (let i = 0; i < 4; i++) d.wall([c[i], c[(i + 1) % 4]], { h: 0.62, t: 0.5, ruin: 0.12 });
    clipped(d, line(0, C.z - q * R2, 0, C.z - C.a * R2 + 0.9, 0.4), { edge: true, h: 1, t: 0.62, ruin: 0.2, min: 0.5, crenel: true });
  }
}

// The iron of a gate. Shut, it is down and stops everybody; open, only its teeth show, close behind the face of the wall or the vault would hide them
// (two halves, so that it stays inside the stones).
// guarded: it is down as well, and it goes up when nobody guards it any more (src/game/portcullis.js).
function grille(d, x, z, yaw, H, w, t, shut, guarded = false) {
  const ax = Math.cos(yaw), az = -Math.sin(yaw), z2 = (w + 0.1) / 4, f = t / 2 - 0.16;
  if (guarded) { d.bar(x - (ax * w) / 2, z - (az * w) / 2, x + (ax * w) / 2, z + (az * w) / 2, 0.3, H); const s = d.solids.length - 1; (d.marks.portcullis ||= []).push({ x, z, yaw, s: (w + 0.06) / 2, solid: s, teeth: [-1, 1].map((k) => ({ x: x + ax * k * z2 + Math.sin(yaw) * f, z: z + az * k * z2 + Math.cos(yaw) * f, y: Math.min(2.08, H - 0.08 - 2.61 * z2), s: z2, flip: k < 0 })) }); return; }
  if (shut) { d.hang('portcullis', x, z, yaw, { force: true, y: 0, s: (w + 0.06) / 2 }); d.bar(x - (ax * w) / 2, z - (az * w) / 2, x + (ax * w) / 2, z + (az * w) / 2, 0.3, H); return; }
  for (const k of [-1, 1]) d.hang('portcullis', x + ax * k * z2 + Math.sin(yaw) * f, z + az * k * z2 + Math.cos(yaw) * f, yaw, { force: true, y: Math.min(2.08, H - 0.08 - 2.61 * z2), s: z2, flip: k < 0 });
}
// What hangs along one straight face, side by side: nothing covers its neighbour. at(s, o): the point s metres along the wall, o metres in front of it.
const HEIGHT = { window_bars: 1.85, chains: 0.8, coats: 0.75, plaque_eye: 1.75, door: 0, banner: 1.2, ivy_wall: 0 };
function row(d, at, yaw, flip) {
  const taken = [], half = (id, z) => shape(id).w * z * 0.5;
  const fits = (id, s, z = 1) => taken.every((q) => Math.abs(q[0] - s) > q[1] + half(id, z) + 0.08);
  const hang = (id, s, y, z = 1, off = 0) => { const p = at(s, off); taken.push([s, half(id, z)]); return d.hang(id, p[0], p[1], yaw, { force: true, y, s: z, flip }); };
  return {
    taken, fits, hang, some: (id, s, z = 1) => fits(id, s, z) && hang(id, s, HEIGHT[id], z),
    fire(s) { const p = at(s, 0.2); hang('sconce', s, 1.5, 1.3, 0.06); d.light('torch', p[0], p[1], { y: 2.24 }); }, // the flame is on the head of the torch, 0.55 above its foot at scale 1
    // a door that nobody opens any more; the ground in front of it stays free
    door(a, b) { for (let i = 0; i < 14; i++) { const s = d.r.range(a, b); if (!fits('door', s, 1.06)) continue; const p = at(s, 0.9); d.reserve(p[0], p[1], 0.7); hang('door', s, 0, 1.06); return s; } return null; },
    ivy(s, H) { const z = d.r.range(0.9, 1.2); if (fits('ivy_hang', s, z)) hang('ivy_hang', s, H - 1.78 * z + 0.1, z); },
  };
}
// Flames and banners on a high wall; between them a door, a barred window, chains, coats that nobody came back for, and ivy falling from the battlements.
function hangings(d, C, k, g, boss, outside, H) {
  const { r } = d, len = C.L[k], w = row(d, (s, o) => C.P(k, s, 0.45 + o), (-k * Math.PI) / 4, k < 0); (C.rows ||= {})[k] = w;
  const flag = (s) => { if (s > 1.3 && s < len - 1.3) w.some('banner', s, r.range(1, 1.14)); };
  if (C.breach?.k === k) { const { s0, s1 } = C.breach; w.taken.push([(s0 + s1) / 2, (s1 - s0) / 2]); w.fire(s1 + 1.5); flag(s0 - 1.6); return; }
  if (g) {
    w.taken.push([g.s, GATE / 2 + 0.36]); w.hang('plaque_eye', g.s, H - 0.76, 0.84); const u = GATE / 2 + (g.shut ? 0 : outside ? 2.3 : 0.5);
    if (!g.shut) { w.fire(g.s - u); w.fire(g.s + u); } for (const e of [-1, 1]) flag(g.s + e * (u + 1.45)); if (r.chance(0.6)) flag(g.s - u - 3.5);
  } else if (boss) { for (const s of [0.24, 0.5, 0.76]) flag(s * len); if (!d.node.end) { w.fire(0.37 * len); w.fire(0.63 * len); } } else {
    if (r.chance(0.5)) C.door = [k, w.door(2.2, len - 2.6)]; const n = r.int(2, 4); w.fire(C.door?.[1] ? C.door[1] + r.sign() * 1.3 : lerp(1.9, len - 1.9, 0.5 / Math.max(1, n - 1))); for (let i = 0; i < n; i++) flag(lerp(1.9, len - 1.9, n > 1 ? i / (n - 1) : 0.5));
  }
  const rest = boss ? ['window_bars'] : r.shuffle(['window_bars', 'chains', 'coats', 'window_bars', 'plaque_eye']);
  for (let s = r.range(1.2, 2); s < len - 1.2; s += r.range(0.5, 1)) if (rest.length && r.chance(boss ? 0.2 : 0.4)) { if (w.some(rest[rest.length - 1], s)) rest.pop(); } else if (r.chance(0.4)) w.ivy(s, H);
}

// What stands against the walls, bay after bay. [id, metres along the wall, metres in front of it, scale]
const BAYS = {
  arms: [['weapon_rack', 0, 0.95, 1], ['barrel', 1.25, 0.95, 1], ['bones', -0.5, 1.7, 1]], bench: [['bench', 0, 0.95, 1], ['corpse_seated', 1.35, 0.9, 1], ['ivy', -1.2, 0.75, 1]],
  rail: [['iron_fence', -0.6, 1.0, 1], ['iron_fence', 0.62, 1.0, 1], ['ivy', 0, 0.7, 1.1], ['grass_a', 1.3, 0.8, 1]], store: [['crates', 0, 1.0, 1], ['barrel', 1.05, 0.9, 1], ['barrel', 0.6, 1.6, 0.9], ['bucket', -0.9, 1.1, 1]],
  statue: [['statue_veiled', 0, 1.05, 1.05], ['candles', -0.65, 1.5, 0.9], ['candles', 0.75, 1.4, 0.8], ['ivy', 1.4, 0.75, 1]], creeper: [['ivy_wall', -0.55, 0.45, 1.6], ['ivy_wall', 0.6, 0.45, 1.35], ['bush_dark', 0, 0.9, 1], ['ivy', 1.2, 0.8, 1.1]],
  relics: [['skulls', 0, 0.95, 1], ['candles', 0.7, 1.05, 0.9], ['bones', -0.8, 1.2, 1]], tomb: [['sarcophagus', 0, 1.25, 1], ['grass_b', 1.3, 1.1, 1], ['ivy', -1.2, 0.8, 1.1]],
};
function bays(d, C, k, g, boss, splat) {
  const { r } = d; let bag = [];
  for (let s = r.range(1.9, 2.5); s < C.L[k] - 1.7; s += r.range(2.5, 3.3)) {
    if ((C.breach?.k === k && s > C.breach.s0 - 0.8 && s < C.breach.s1 + 0.8) || (g && Math.abs(s - g.s) < 2.6) || (C.door?.[0] === k && Math.abs(s - C.door[1]) < 2)) continue; if (!bag.length) bag = r.shuffle(boss || C.form === 'nef' ? ['rail', 'creeper', 'bench', 'creeper'] : // no tomb, no stock in a hall where people sit
      ['rail', 'creeper', 'bench', 'store', 'arms', 'statue', 'relics', 'tomb', 'creeper', 'rail']);
    const id = bag.pop(), dir = r.sign(); let n = 0; for (const [q, u, o, c] of BAYS[id]) { const p = C.P(k, s + u * dir, o); if (q === 'ivy_wall' ? C.rows[k].some(q, s + u * dir, c * r.range(0.9, 1.1)) : d.put(q, p[0], p[1], { s: c * r.range(0.95, 1.06), gap: 0.4, hide: 24, flip: q === 'sarcophagus' ? k > 0 : q === 'bench' || q === 'iron_fence' ? k < 0 : undefined })) n++; }
    if (n) { const p = C.P(k, s, 0.9); splat.dab(p[0], p[1], r.range(0.9, 1.4), 1, 0.7, d.noise, 1.5, k * Math.PI / 4); }
  }
}
// Low walls one sees over; a stretch of them has gone somewhere.
function battlement(d, path, boss, ruin = 0.12) {
  const n = path.length, u = boss ? 9 : d.r.range(0.2, 0.8), w = boss ? 0 : d.r.range(1.1, 1.9), run = [[], []];
  path.forEach((p, i) => { const s = (i / (n - 1) - u) * n * 0.5; if (Math.abs(s) > w) run[s < 0 || boss ? 0 : 1].push(p); });
  for (const q of run) if (q.length > 2) clipped(d, q, { edge: true, h: 0.95, t: 0.6, crenel: true, ruin: boss ? 0 : ruin, min: 0.8, air: 0.2 });
}
// The way in: a long bridge with what is left of its parapets, two posts where it meets the court.
function bridge(d, ex, by, m, boss) {
  const { r, b } = d, z0 = b.maxZ - 2.6;
  for (const k of [-1, 1]) {
    const x = ex + k * 1.82; for (let z = z0; z > by + 1.4;) { const l = r.range(1.8, 4), z1 = Math.max(by + 1.1, z - l); if (z - z1 > 1) clipped(d, line(x, z, x, z1), { edge: true, h: r.range(0.62, 0.85), t: 0.4, ruin: r.range(0.1, 0.45), crenel: r.chance(0.4), min: 0.8 }); z = z1 - r.range(0.7, 1.9); }
    const p = [ex + k * 1.95, by + 0.35 - k * m * 0.4], w = 0.3; if (d.clear(p[0], p[1], 0.55)) { d.wall([[p[0] - w, p[1] - w], [p[0] + w, p[1] - w], [p[0] + w, p[1] + w], [p[0] - w, p[1] + w]], { h: 1.55, t: 0.4, closed: true }); if (boss || r.chance(0.6)) { d.put('brazier', p[0], p[1] + 0.02, { force: true, y: 1.5, s: 0.62, flip: false }); d.light('brazier', p[0], p[1] + 0.02, { y: 1.95, radius: 4.8, intensity: 0.95 }); } }
  }
}
// The small court beside the bridge: one thing on it, nobody comes.
function porch(d) {
  const { r } = d, { x, z } = d.lower; d.group(r.pick([[['statue_headless', 0, -0.4, 1], ['ivy', 1, 0.2, 1], ['bench', -1.2, 0.5, 1]], [['well', 0, -0.2, 1], ['bucket', 1.2, 0.4, 1], ['ivy', -1.2, 0, 1]], [['tree_red', 0, -0.2, 1], ['bush_dark', 1.1, 0.2, 1], ['ivy', -1, 0.3, 1.1]], [['cage', 0, -0.3, 1], ['bones', -0.7, 0.4, 1], ['skulls', 1, 0.3, 1]], [['grave_a', -0.7, -0.4, 1], ['grave_b', 0.3, -0.5, 1], ['grave_a', 1.2, -0.3, 0.95], ['grass_a', 0, 0.4, 1]]]), x, z, 1, 0, 0, 1, { mirror: r.chance(0.5) });
}

// ---------------------------------------------------------------- the gate seen from the front, with a fire at its foot
function gatehouse(d, node) {
  const { r, b } = d, m = r.sign(), ex = -m * r.range(1.6, 3), zi = b.maxZ - 5.2, zw = b.minZ + 6.2, gx = m * r.range(0, 1.4), C = { x: gx + m * 1.7, z: zw + 7.2, r: 4.6, side: m };
  d.lane([[ex, b.maxZ - 2.4, 1.9], [ex, zi, 1.9], [ex * 0.8 + gx * 0.2, zw + 11.5, 1.9], [gx - m * 1.2, zw + 7.5, 2.4], [gx, zw + 3.2, 2.2], [gx, zw, 1.9], [gx, zw - 2.4, 1.7]]);
  d.entry = { x: ex, z: zi, yaw: Math.PI }; const e = node.exits[0] || { next: 'boss' }; d.exits.push({ x: gx, z: zw - 0.5, r: 1.3, side: 'only', next: e.next, to: e.to }); d.clearings.push({ x: C.x, z: C.z, r: C.r });
  const F = d.field(); F.add(slab(gx * 0.6, zw + 5.2, 7.3, r.range(5.2, 5.8), r.range(-0.05, 0.05), 1.6), 0.6); if (r.chance(0.7)) F.cut(oval(-m * 7.6, zw + r.range(7.5, 9.5), r.range(2, 3.2), r.range(1.6, 2.6), 0), 0.5); F.rough(d.noise, 0.14, 1.6);
  F.ribbon([[ex, b.maxZ - 2.4, 2.05], [ex, zi, 2.05], [ex * 0.8 + gx * 0.2, zw + 11.5, 2.15], [gx - m * 1.2, zw + 7.5, 2.3]]); F.add(slab(gx, zw - 1.2, 1.9, 2.2, 0, 0.1), 0.05);
  d.land(F, 0.05); d.reserve(ex, zi, 1.7); d.reserve(gx, zw - 0.5, 1.3); d.reserve(gx, zw + 1.6, 1.4);
  const H = r.range(4.3, 4.9), t = 1, round = r.chance(0.5); d.arch(gx, zw, 0, { w: 2.8, h: H, t }); grille(d, gx, zw, 0, H, 2.8, t); d.hang('plaque_eye', gx, zw + t / 2, 0, { force: true, y: H - 0.98, s: 1.05 });
  const beside = r.shuffle(['coats', 'window_bars', 'door', 'chains']);
  for (const k of [-1, 1]) {
    d.wall([[gx + k * 1.4, zw], [k * 8.9, zw]], { h: H, t, crenel: true, trim: 0.55 });
    const tx = gx + k * 3.1; d.wall(round ? arc(tx, zw + 0.75, 0.75, 0, TAU, 12).slice(0, -1) : [[tx - 0.7, zw + 0.55], [tx + 0.7, zw + 0.55], [tx + 0.7, zw + 1.5], [tx - 0.7, zw + 1.5]], { h: H + 1.1, t: 0.8, crenel: true, closed: true });
    const w = row(d, (s, o) => [gx + k * s, zw + t / 2 + o], 0, k < 0), end = 8.6 - k * gx; w.taken.push([3.1, 1.2]); w.fire(1.85); w.some('banner', r.range(5.25, 5.5), 1.12); const q = r.range(7, 7.3), id = beside.pop();
    if (q + 0.8 < end && w.some(id, q) && id === 'door') d.reserve(gx + k * q, zw + 1.4, 0.7);
    for (let s = 4.6; s < end - 0.5; s += r.range(0.5, 0.9)) if (r.chance(0.5)) w.ivy(s, H); else w.some('ivy_wall', s, r.range(1.1, 1.5));
  }
  const p = d.rim.filter((q) => q.nz > -0.3 && q.z > zw + 2.5); let run = [], last = null; const flush = () => { if (run.length > 3) clipped(d, run, { edge: true, h: r.range(0.75, 0.95), t: 0.5, ruin: r.range(0.1, 0.4), crenel: r.chance(0.5), min: 1 }); run = []; };
  for (const q of p) { if (last && (q.i - last.i > 1 || r.chance(0.07))) flush(); run.push([q.x - q.nx * 0.28, q.z - q.nz * 0.28]); last = q; } flush();
  const splat = d.splat = cobbles(d, C, false); SCENES.cour[d.scene].run(d, C, splat); d.guard(d.landmark); meets(d);
  // against the wall, on both sides of the gate
  for (const k of [-1, 1]) for (let x = gx + k * 4.7; Math.abs(x) < 8; x += k * r.range(2.2, 2.9)) { const l = r.pick([[['weapon_rack', 0, 0, 1], ['barrel', 1.1, 0.1, 1]], [['statue_veiled', 0, 0, 1.05], ['candles', 0.7, 0.4, 0.9]], [['crates', 0, 0, 1], ['barrel', 1, 0, 1], ['bucket', -0.8, 0.3, 1]], [['corpse_seated', 0, 0, 1], ['bones', 0.9, 0.3, 1]], [['stakes', 0, 0.2, 1], ['skulls', 1, 0.1, 1]], [['bush_dark', 0, 0, 1.1], ['ivy', 0.9, 0.2, 1.1]]]); d.group(l, x, zw + 1.35, 1, 0, 0, 1, { mirror: r.chance(0.5) }); }
  finishing(d, C, false, splat);
  return d;
}

// ---------------------------------------------------------------- seen from the front, under a wall that looks south: what stands before that wall is the scene's
function facing(d, node, form) {
  const { r, b } = d, yard = form === 'yard', m = r.sign(), zi = b.maxZ - 5.2, zw = b.minZ + 6.2, t = 1, H = r.range(4.3, 4.8), gx = m * r.range(4.6, 4.9), ex = yard ? -m * r.range(4.2, 4.7) : r.range(-0.8, 0.8), deep = yard ? 9.4 : 12.3, wide = yard ? 8 : 6.5, zs = zw + deep;
  const C = d.C = { x: yard ? -m * 0.6 : 0, z: zw + (yard ? 6 : 6.6), r: yard ? 4.4 : 4.2, side: -m, m, gx, zw, zs, wall: zw + t / 2 };
  d.lane(yard ? [[ex, b.maxZ - 2.4, 1.9], [ex, zi, 1.9], [ex, zs, 1.9], [ex * 0.86, zw + 6.9, 2.1], [ex * 0.3, zw + 5.5, 2.3], [gx * 0.42, zw + 5.2, 2.3], [gx * 0.88, zw + 4.2, 2.1], [gx, zw + 2.4, 1.9], [gx, zw, 1.8], [gx, zw - 2.4, 1.7]]
    : [[ex, b.maxZ - 2.4, 1.9], [ex, zi, 1.9], [0, zs + 0.9, 1.9], [0, zs - 1.2, 1.7], [0, zw + 6, 1.5], [0, zw + 4.45, 1.6], [m * 1.25, zw + 3.15, 1.8], [m * 3.2, zw + 2.8, 1.9], [gx, zw + 1.9, 1.8], [gx, zw, 1.8], [gx, zw - 2.4, 1.7]]);
  d.entry = { x: ex, z: zi, yaw: Math.PI }; const e = node.exits[0] || { next: 'boss' }; d.exits.push({ x: gx, z: zw - 0.5, r: 1.3, side: 'only', next: e.next, to: e.to }); d.clearings.push({ x: C.x, z: C.z, r: C.r });
  const F = d.field(); F.add(slab(0, zw + deep / 2 - 0.4, wide, deep / 2 + 0.4, yard ? r.range(-0.03, 0.03) : 0, yard ? 1.2 : 0.2), yard ? 0.5 : 0.1); F.rough(d.noise, yard ? 0.12 : 0.05, 1.6);
  F.ribbon([[ex, b.maxZ - 2.4, 2.05], [ex, zi, 2.05], [yard ? ex : 0, zs - 0.6, 2.05]]); F.add(slab(gx, zw - 1.2, 1.9, 2.2, 0, 0.1), 0.05);
  d.land(F, 0.05); d.reserve(ex, zi, 1.7); d.reserve(gx, zw - 0.5, 1.3); d.reserve(gx, zw + 1.6, 1.4); d.open();
  d.arch(gx, zw, 0, { w: 2.8, h: H, t }); grille(d, gx, zw, 0, H, 2.8, t);
  // the wall, on both sides of the gate; beyond it, the corner of another building
  const end = wide + 0.9; for (const k of [-1, 1]) d.wall([[gx + k * 1.4, zw], [k * end, zw]], { h: H, t, crenel: true, trim: 0.55 });
  const w = C.row = row(d, (s, o) => [s, C.wall + o], 0, m < 0); w.taken.push([gx, 1.75]); w.fire(gx + m * 1.78); // nothing of a wall hangs behind what stands before it: the scene says where there is room
  if (yard) {
    d.wall([[m * 7.75 - 0.7, zw + 0.55], [m * 7.75 + 0.7, zw + 0.55], [m * 7.75 + 0.7, zw + 1.5], [m * 7.75 - 0.7, zw + 1.5]], { h: H + 1.1, t: 0.8, crenel: true, closed: true });
    let run = [], last = null; const flush = () => { if (run.length > 3) clipped(d, run, { edge: true, h: r.range(0.75, 0.95), t: 0.5, ruin: r.range(0.1, 0.4), crenel: r.chance(0.5), min: 1 }); run = []; };
    for (const q of d.rim.filter((p) => p.nz > -0.3 && p.z > zw + 2.5)) { if (last && (q.i - last.i > 1 || r.chance(0.07))) flush(); run.push([q.x - q.nx * 0.28, q.z - q.nz * 0.28]); last = q; } flush();
  } else {
    // its two sides, and what is left of the one we come in by: the jambs of the door stand
    for (const k of [-1, 1]) { d.wall([[k * 6.75, zw + 0.2], [k * 6.75, zs - 0.2]], { h: H - 0.4, t: 0.8, ruin: 0.35 }); const x = k * 1.95, q = 0.32; d.wall([[x - q, zs - q], [x + q, zs - q], [x + q, zs + q], [x - q, zs + q]], { h: 1.45, t: 0.4, closed: true }); clipped(d, line(k * 2.5, zs, k * 6.4, zs), { edge: true, h: r.range(0.7, 0.95), t: 0.6, ruin: r.range(0.25, 0.5), min: 0.8 }); }
  }
  const splat = d.splat = cobbles(d, C, false); SCENES.cour[d.scene].run(d, C, splat); d.guard(d.landmark); meets(d);
  finishing(d, C, false, splat);
  return d;
}

// ---------------------------------------------------------------- green at the foot of the stones, crowns of drowned trees in the mist
function finishing(d, C, boss, splat) {
  const { r, b } = d;
  for (const w of d.walls) { const n = w.path.length + (w.closed ? 1 : 0); for (let i = 1; i < n; i++) {
    const a = w.path[i - 1], q = w.path[i % w.path.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.3) continue;
    for (let s = r.range(0.1, 1.2); s < l; s += r.range(boss ? 0.9 : 0.75, boss ? 2.1 : 1.8)) {
      const x = a[0] + ((q[0] - a[0]) * s) / l, z = a[1] + ((q[1] - a[1]) * s) / l, nx = -(q[1] - a[1]) / l, nz = (q[0] - a[0]) / l, k = d.depth(x + nx, z + nz) > 0.4 ? 1 : -1, o = w.t / 2 + r.range(0.12, 0.3), thick = d.noise(x, z, 4, 9) > -0.05;
      if (!thick && r.chance(0.5)) continue; const p = d.put(thick ? r.pick(['ivy', 'ivy', 'grass_a', 'ivy', 'bush_dark']) : r.pick(['grass_a', 'grass_b', 'rubble_b', 'grass_b']), x + nx * k * o, z + nz * k * o, { gap: 0.55, s: r.range(0.8, 1.15) }); if (p) splat.dab(p.x, p.z, 0.75, 1, 0.65, d.noise);
    }
  } }
  for (let k = 0; k < (boss ? 14 : 18); k++) { const a = r.range(0, TAU), q = Math.sqrt(r.next()) * C.r * 1.08, [x, z] = C.H && C.L[1] !== C.L[-1] ? C.H(r.range(-0.48, 0.48) * Math.max(C.L[1], C.L[-1]), r.range(-0.46, 0.46) * C.a * 2) : [C.x + Math.cos(a) * q, C.z + Math.sin(a) * q]; if (d.depth(x, z) < 0.6 || (boss && Math.hypot(x - C.x, z - C.z) < 3.8)) continue; if (d.put(r.pick(['grass_a', 'grass_b', 'grass_b']), x, z, { gap: 1.1, s: r.range(0.7, 0.95) })) splat.dab(x, z, r.range(0.4, 0.8), 1, 0.85, d.noise); if (r.chance(0.4)) d.decal(r.chance(0.5) ? 'moss' : 'moss_2', x, z, r.range(1.5, 2.6), { alpha: 0.8 }); }
  for (let k = 0; k < 4; k++) { const a = r.range(0, TAU), q = r.range(0.55, 0.95); d.decal(r.chance(0.5) ? 'cracks' : 'cracks_2', C.x + Math.cos(a) * C.r * q, C.z + Math.sin(a) * C.r * q, r.range(2.2, 3.4), { alpha: 0.8 }); }
  for (let k = 0; k < 900 && d.props.length < 66; k++) { const q = d.rim[r.int(0, d.rim.length - 1)], o = r.range(0.3, 0.7), x = q.x - q.nx * o, z = q.z - q.nz * o; if (Math.abs(z) < d.L / 2 - 2.5) d.put(r.pick(['ivy', 'grass_a', 'grass_b', 'rubble_b', 'ivy']), x, z, { gap: k < 200 ? 0.6 : k < 500 ? 0.4 : 0.2, s: r.range(0.8, 1.1) }); }
  crowns(d);
  clues(d);
}

function cobbles(d, C, boss) {
  const { noise } = d;
  return new Splat(d.b, 4).fill((x, z, o) => {
    const e = -d.F.at(x, z), n = noise(x, z, 1.6), n2 = noise(x, z, 0.6, 1), rr = Math.hypot(x - C.x, z - C.z);
    const g = clamp(smoothstep(0.62, 0.95, n + n2 * 0.3) * 0.8 + (1 - smoothstep(0.2, 0.9, e + n * 0.45)) * 0.4), dirt = smoothstep(0.6, 1, noise(x, z, 3.6, 2)) * 0.45, flags = boss ? 0 : C.form === 'nef' ? 0.8 * smoothstep(-0.5, 0.1, n2 + e * 0.4) : (1 - smoothstep(0.7, 1.2, e)) * 0.4;
    o[1] = g * (boss ? smoothstep(3.6, 4.6, rr) : 1); o[2] = dirt * (1 - g); o[3] = flags * (1 - g); o[0] = Math.max(0.05, 1 - o[1] - o[2] - o[3]);
  });
}
