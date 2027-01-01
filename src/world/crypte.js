// Under the ground: ways cut square, as wide as one weapon, that turn and open into low rooms. All the rest is earth, and earth is black.
// No wall ever hides anything: each is drawn only as high as what lies to the north of it allows, like a house cut open. For whoever is in there they all go up to the vault.
import { exact as Math } from '../core/exact.js';
import { TAU, clamp, lerp, smoothstep } from '../core/mathx.js';
import { COT, Draft, HIGH } from './draft.js';
import { Splat } from './splat.js';
import { disc, simplify, slab } from './geom.js';
import { shape } from './shapes.js';
import { SCENES, sceneNames, play } from './scenes.js';
import { page } from './scenes.foret.js';
import { desk } from './scenes.crypte.js';
import * as cellar from './cellar.js';
import { clues } from './clues.js';
import { meets } from './meets.js';
import { MEETS } from '../data/meets.js';
import { GRAVE } from '../anim/grave.js';

const SIZE = { solitude: [17.4, 31, 35], meute: [18, 32, 36], silence: [17, 28, 32], embuscade: [17.4, 32, 36], feu: [16.5, 27, 29], page: [16.5, 27, 29.5], depart: [16, 27, 27] };
const HALF = 1.35, THICK = 0.5, LOW = 0.25, EARTH = [2.3, 2.9];       // half of a way; a wall; how high it stays in front of us; what is left of the earth between two of them
export const CELL = 1.9, LEDGE = 0.63;                                 // the painted wall: from one niche to the next, and how high somebody lies in it
// What lies in its niches, row by row from the ground, four of each: a slab shuts some of them.
const INSIDE = [['bones', 'shut', 'shroud', 'skulls'], ['shroud', 'skulls', 'bones', 'shut'], ['bones', 'shut', 'shroud', 'skulls'], ['loose', 'shroud', 'bones', 'shut']];

// salle: one room. nef: a larger one, on pillars. croix: four short arms, two of which lead nowhere. rotonde: a round one. galerie: a long one, with cells on both sides. boyau: small rooms, and nearly nothing but ways.
const FORMS = {
  salle: { wide: [7.6, 8.8], deep: [7, 8.2] }, nef: { wide: [8.8, 9.6], deep: [8.8, 10.4] }, croix: { wide: [9.2, 9.8], deep: [8.4, 9.2] },
  rotonde: { wide: [8.6, 9], deep: [8.6, 9] }, galerie: { wide: [4.4, 4.9], deep: [11, 12.6] }, boyau: { wide: [4.6, 5.4], deep: [4.2, 4.8] },
};
const SUITS = { solitude: ['salle', 'salle', 'nef', 'croix', 'rotonde', 'galerie'], meute: ['nef', 'nef', 'salle'], silence: ['salle', 'rotonde', 'croix'], embuscade: ['boyau', 'galerie', 'boyau'], feu: ['salle'], page: ['salle', 'rotonde'], depart: ['salle'] };

export function crypte(node, meta) {
  const under = node.scene === 'dormeurs' && { kinds: [], run: cellar.run }, own = under ? cellar : SCENES.crypte[node.scene]?.plan, [W, l0, l1] = (typeof own?.SIZE === 'function' ? own.SIZE(node) : own?.SIZE) || SIZE[node.kind] || SIZE.solitude, d = new Draft(node, meta, W, (l) => l.range(l0, l1)), { r } = d, kind = node.kind; d.limit = 126; d.earth = 1; d.abyss = d.under = d.inside = true;
  const name = under || (node.scene && SCENES.crypte[node.scene]) ? node.scene : r.pick(sceneNames('crypte', kind)), scene = under || SCENES.crypte[name]; if (own?.LITTER) d.litter = own.LITTER; d.scene = name;
  const goes = scene.form?.split(' '), suits = goes ? SUITS[kind].filter((f) => goes.includes(f)) : SUITS[kind], form = d.form = r.pick(suits.length ? suits : goes);

  // 1. what was dug
  const C = own ? own.digs(d) : dig(d, form, !!scene.wake), F = d.field(); for (const [x0, z0, x1, z1] of d.boxes) F.add(slab((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2), 0.01); for (const q of d.rounds) F.add(disc(q.x, q.z, q.r), 0.01);
  d.land(F, 0.05, false, true); d.reserve(d.entry.x, d.entry.z, 1.7); d.open();

  // 2. its walls, and what this place is about
  const splat = d.splat = ground(d), shut = MEETS[node.meet]?.under; if (scene.sealed || shut) d.sealed = blank(d, C, shut); walls(d); pillars(d, C);
  play(d, scene, C, splat); if (kind === 'page') page(d, C, splat, desk(d, C)); d.guard(d.landmark);
  if (d.nook) lootNook(d, d.nook, splat); meets(d); chapels(d); comesDown(d); if (!own || d.rooms) lights(d, C); litter(d); small(d); soils(d, splat); clues(d); echoes(d);
  return d;
}

// ---------------------------------------------------------------- the plan
// boxes: [x0, z0, x1, z1], cut out of the earth. The way goes from one to the next, square; where it crosses a room it goes as it likes.
// wakes: the room he was buried in. No way leads down to it, he can only go on.
function dig(d, form, wakes) {
  const { r, b, node } = d, { kind } = node, T = FORMS[form], two = node.exits.length > 1, A = d.W / 2 - 4.3, m = wakes ? -1 : r.sign(), zi = b.maxZ - (wakes ? 5.8 : 5.6), zo = b.minZ + 4.6;
  const boxes = d.boxes = [], rounds = d.rounds = [], way = (x0, z0, x1, z1) => boxes.push([Math.min(x0, x1) - HALF, Math.min(z0, z1) - HALF, Math.max(x0, x1) + HALF, Math.max(z0, z1) + HALF]);
  // does it turn before the room, and after it? It does at least once: a way that turns shows its wall
  const h = wakes ? 7.5 : r.range(...T.deep), hw = wakes ? 4.05 : r.range(...T.wide) / 2, e1 = r.range(...EARTH), e2 = r.range(...EARTH), straight = 1.7, pre = 1.2 + 2 * HALF + e1, post = e2 + 2 * HALF + 0.9;
  let last = two || wakes || r.chance(0.55), first = !wakes && (!last || r.chance(0.55)); if (first && last && zi - zo - h < pre + post) { if (two) first = false; else if (r.chance(0.5)) first = false; else last = false; }
  const spare = Math.max(0, zi - zo - h - (first ? pre : straight) - (last ? post : straight)), s1 = wakes ? -straight - 3.4 : spare * r.range(0.3, 0.6), s2 = wakes ? Math.max(0, zi + 3.4 - h - zo - post) * r.range(0.4, 0.9) : spare - s1;
  const z1 = zi - 1.2 - HALF - s1 * 0.6, zs = first ? z1 - HALF - e1 - s1 * 0.4 : zi - straight - s1, zn = zs - h, z2 = zn - e2 - HALF - s2 * 0.5, zc = (zs + zn) / 2;
  // where its doors are
  const cx = clamp(r.range(-1.1, 1.1), -(d.W / 2 - 0.8 - hw), d.W / 2 - 0.8 - hw), reach = form === 'croix' ? 0.3 : form === 'rotonde' ? 1.6 : form === 'galerie' ? hw - 1.75 : hw - 1.6, cross = r.chance(0.6) && !wakes ? -1 : 1;      // beside his own grave there is another one, on the left
  const sd = clamp(cx - m * r.range(0.35, 1) * reach, -A, A), nd = clamp(two ? cx + r.range(-0.4, 0.4) * reach : cx - m * cross * r.range(0.45, 1) * reach, -A, A), off = (x, k) => { let o = x + k * r.range(3.4, 5.4); if (Math.abs(o) > A) o = x - k * r.range(3.4, 5.4); return clamp(o, -A, A); };
  const ex = first ? off(sd, m) : sd, ox = two ? [-A * 0.98, A * 0.98] : [last ? off(nd, -Math.sign(nd - sd || m)) : nd];
  if (!wakes) way(ex, b.maxZ - 0.4 - HALF, ex, first ? z1 : zs); if (first) { way(ex, z1, sd, z1); way(sd, z1, sd, zs); }
  if (last) { way(nd, zn, nd, z2); way(Math.min(nd, ...ox), z2, Math.max(nd, ...ox), z2); for (const x of ox) way(x, z2, x, b.minZ + 0.4 + HALF); } else way(nd, zn, nd, b.minZ + 0.4 + HALF);

  // A way that once went on. It stops after a few steps, and somebody is there.
  const stops = (x, z, k) => { const o = x + k * r.range(2.5, 3.1); if (Math.abs(o) + HALF > d.W / 2 - 0.7) return null; way(x, z, o, z); return { x: o, z, s: k }; }, on = !/depart|boss/.test(kind), k1 = -Math.sign(sd - ex || m), k2 = -Math.sign(ox[0] - nd || m);
  if (on) d.nook = (last && !two && stops(nd, z2, k2)) || (first && stops(ex, z1, k1)) || null;

  // the room
  const side = Math.abs(sd + nd - 2 * cx) > 0.8 ? -Math.sign(sd + nd - 2 * cx) : r.sign(), C = { x: cx + side * 0.2, z: zc, r: Math.min(hw, h / 2) - 0.15, side };
  if (form === 'croix') { boxes.push([cx - 2.7, zc - 2.7, cx + 2.7, zc + 2.7], [cx - 1.85, zn, cx + 1.85, zs], [cx - hw, zc - 1.75, cx + hw, zc + 1.75]); C.x = cx + side * 1.7; C.r = 3.3; }
  else if (form === 'rotonde') rounds.push({ x: cx, z: zc, r: hw });
  else boxes.push([cx - hw, zn, cx + hw, zs]);
  if (form === 'galerie') cells(d, cx, hw, zn, zs, C);
  d.hall = { x0: cx - hw, x1: cx + hw, z0: zn, z1: zs };

  // the way itself
  const go = wakes ? [] : [[ex, b.maxZ - 3.6]], square = (p, a, q) => { const ux = Math.sign(a[0] - p[0]), uz = Math.sign(a[1] - p[1]), vx = Math.sign(q[0] - a[0]), vz = Math.sign(q[1] - a[1]); return [[a[0] - ux * 1.3, a[1] - uz * 1.3], [a[0] + (vx - ux) * 0.34, a[1] + (vz - uz) * 0.34], [a[0] + vx * 1.3, a[1] + vz * 1.3]]; };
  const line = (corners) => { const out = [corners[0]]; for (let i = 1; i < corners.length - 1; i++) out.push(...square(corners[i - 1], corners[i], corners[i + 1])); out.push(corners.at(-1)); return out; };
  if (wakes) go.push([cx + 0.3, zi], [cx, zi - 1.0]); else go.push(...line([[ex, zi], ...(first ? [[ex, z1], [sd, z1]] : []), [sd, zs - 0.2]])); const mid = form === 'galerie' ? [[sd, zs - 1.4], [cx, zc], [nd, zn + 1.4]] : wakes ? [[lerp(cx, nd, 0.7), zc - 0.6], [nd, zn + 1.4]] : [[lerp(sd, nd, 0.18), zs - h * 0.24], [lerp(sd, nd, 0.5) - side * 0.35, zc], [lerp(sd, nd, 0.82), zn + h * 0.24]];
  const end = b.minZ + 1.6, tail = (x) => (last ? line([[nd, zn + 0.2], [nd, z2], [x, z2], [x, end]]) : [[nd, zn + 0.2], [nd, lerp(zn, end, 0.5)], [nd, end]]), W0 = 1.2, wide = (p) => [p[0], p[1], inside(d.hall, p) ? 2 : W0];
  d.lane([...go, ...mid, ...tail(ox[0])].map(wide)); if (two) d.lane([[nd, zn - 0.6], ...line([[nd, zn - 1], [nd, z2], [ox[1], z2], [ox[1], end]])].map(wide));
  d.entry = wakes ? { x: cx + 0.3, z: zi, yaw: GRAVE.turn } : { x: ex, z: zi, yaw: Math.PI }; const names = two ? ['left', 'right'] : ['only']; node.exits.forEach((e, i) => d.exits.push({ x: ox[Math.min(i, ox.length - 1)], z: zo, r: 1.5, side: names[i], next: e.next, to: e.to }));
  C.lane = d.at(d.uAt(zc)); d.clearings.push({ x: C.x, z: C.z, r: C.r }); if (kind === 'meute') d.choke = { x: sd, z: zs + 0.2, r: HALF };
  // doors: where a way leaves a wall that looks at us. gates: where one goes out
  d.bend = last ? { x: nd, z: z2 - HALF } : null; d.doors = [[nd, zn], ...(first ? [[sd, z1 - HALF]] : []), ...(last ? ox.filter((x) => Math.abs(x - nd) > 2.7 || two).map((x) => [x, z2 - HALF]) : [])];
  return C;
}
const inside = (h, [x, z]) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1;
// Cells along a gallery, one side after the other. The one in the middle is a chapel.
function cells(d, cx, hw, zn, zs, C) {
  const { r } = d, zc = (zn + zs) / 2, x = cx + C.side * hw; d.cells = [];
  const cell = (s, z, deep, tall, big) => { const a = cx + s * hw, q = [Math.min(a, a + s * deep), z - tall / 2, Math.max(a, a + s * deep), z + tall / 2]; d.boxes.push(q); d.cells.push({ x: a + s * deep / 2, z, s, deep, tall, big }); };
  cell(C.side, zc, 2.6, 3.7, true); for (const k of [-1, 1]) { const z = zc + k * r.range(4.1, 4.4); if (z - 1.3 > zn && z + 1.3 < zs) cell(C.side, z, r.range(1.9, 2.2), 2.4); } for (const k of [-1.5, -0.5, 0.5, 1.5]) { const z = zc + k * 3.3 + r.range(-0.2, 0.2); if (z - 1.3 > zn && z + 1.3 < zs && r.chance(0.8)) cell(-C.side, z, r.range(1.9, 2.2), 2.4); }
  C.x = x - C.side * 0.6; C.r = 3.2;
}

// ---------------------------------------------------------------- its walls
// How high a wall may be drawn at that point: it stops where it would hide the next floor behind it.
function drawn(d, x, z) {
  const { F } = d; for (let q = THICK / 2 + 0.05; q < HIGH * COT + 0.7;) { const f = Math.min(F.at(x - 0.2, z - q), F.at(x, z - q), F.at(x + 0.2, z - q)); if (f < 0.02) return clamp((q - THICK / 2 - 0.1) / COT, LOW, HIGH); q += clamp(f, 0.08, 0.5); }
  return HIGH;
}
function walls(d) {
  const ring = d.sealed ? opened(d, d.polys[0]) : d.polys[0], n = ring.length, path = [], cut = [], faces = []; d.niches = [];
  // out: the same outline, half a wall farther
  const nor = ring.map((p, i) => { const q = ring[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; let nx = dz / l, nz = -dx / l; if (d.F.at((p[0] + q[0]) / 2 + nx * 0.15, (p[1] + q[1]) / 2 + nz * 0.15) < d.F.at((p[0] + q[0]) / 2 - nx * 0.15, (p[1] + q[1]) / 2 - nz * 0.15)) { nx = -nx; nz = -nz; } return { nx, nz, l }; });
  d.feet = ring.flatMap((p, i) => { const q = ring[(i + 1) % n], { nx, nz, l } = nor[i], m = Math.max(1, Math.round(l / 0.2)); return Array.from({ length: m }, (_, k) => ({ x: p[0] + (q[0] - p[0]) * (k + 0.5) / m, z: p[1] + (q[1] - p[1]) * (k + 0.5) / m, nx, nz })); });
  const out = ring.map((p, i) => { const a = nor[(i + n - 1) % n], b = nor[i], k = (THICK / 2) / Math.max(0.4, 1 + a.nx * b.nx + a.nz * b.nz); return [p[0] + (a.nx + b.nx) * k, p[1] + (a.nz + b.nz) * k]; });
  for (let i = 0; i < n; i++) {
    const a = out[i], b = out[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(l / 0.24)), { nx, nz } = nor[i], hs = []; if (l < 0.02) continue;
    for (let k = 0; k <= m; k++) { const u = clamp(k / m, 0.05 / l, 1 - 0.05 / l); hs.push([(k / m) * l, drawn(d, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)]); }
    const knots = simplify(hs, 0.07), face = nz < -0.9 && !d.plain && !bare(d, ring[i], ring[(i + 1) % n]) ? niches(d, ring[i], ring[(i + 1) % n], hs, l) : { plain: true };
    for (let k = 1; k < knots.length; k++) { const u = knots[k - 1][0] / l; path.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); cut.push([knots[k - 1][1], knots[k][1]]); faces.push(face); }
  }
  d.wall(path, { h: HIGH, t: THICK, closed: true, cut, faces, ruin: 0.05 });
  for (const [x, z] of d.doors) { const h = Math.min(drawn(d, x - HALF - 0.4, z - THICK / 2), drawn(d, x + HALF + 0.4, z - THICK / 2)); if (h > 1.5) d.arch(x, z - THICK / 2, 0, { w: HALF * 2, h: 2.6, t: THICK, crenel: false }); }
  for (const e of d.exits) if (!e.back && !e.out?.[0] && !d.doors.some(([x, z]) => Math.abs(x - e.x) < 0.5 && Math.abs(z - e.z) < 2.4)) d.arch(e.x, e.z - 0.9, 0, { w: HALF * 2, h: 2.6, t: THICK, crenel: false });
}
// Where something is to be set into a wall that looks at us, that wall is bare: { x, z }. At the end of a passage for whoever knocks (bend), or else in the room, away from its door. All of it is seen and lit, and one can stand before it without leaving the way far behind.
const BLANK = 0.78;
function blank(d, C, bend) {
  const ring = d.polys[0], w = (bend && d.bend) || { x: C.x + C.side * 0.9, z: d.hall.z0 }; let best = null, least = 99;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], x0 = Math.min(p[0], q[0]) + BLANK + 0.12, x1 = Math.max(p[0], q[0]) - BLANK - 0.12, z = (p[1] + q[1]) / 2; if (Math.abs(p[1] - q[1]) > 0.1 || x1 < x0 || d.F.at((x0 + x1) / 2, z + 0.3) > 0) return;
    for (let k = 0, n = Math.ceil((x1 - x0) / 0.2) || 1; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n; if (d.doors.some(([u, v]) => Math.abs(v - z) < 0.4 && Math.abs(u - x) < HALF + BLANK + 0.2) || drawn(d, x, z - THICK / 2) < HIGH - 0.05) continue;
      const off = d.toLane(x, z + 1), v = Math.hypot(x - w.x, z - w.z) + (off > 4.5 ? (off - 4.5) * 3 : 0) + (off < 0.9 ? 1 : 0) + Math.max(0, d.b.minZ + 4.4 - z) * 4; if (v < least) { least = v; best = { x, z }; }
    }
  });
  return best;
}
// The outline, with that piece of it as a side of its own.
function opened(d, ring) {
  const q = d.sealed, out = []; let at = -1, near = 0.7; ring.forEach((p, i) => { const e = ring[(i + 1) % ring.length], v = Math.abs((p[1] + e[1]) / 2 - q.z); if (Math.abs(p[1] - e[1]) < 0.1 && Math.min(p[0], e[0]) < q.x - BLANK && Math.max(p[0], e[0]) > q.x + BLANK && v < near) { near = v; at = i; } });
  if (at < 0) { d.sealed = null; return ring; } ring.forEach((p, i) => { out.push(p); if (i !== at) return; const e = ring[(i + 1) % ring.length], k = Math.sign(e[0] - p[0]), z = (p[1] + e[1]) / 2; q.z = z; out.push([q.x - k * BLANK, z], [q.x + k * BLANK, z]); }); return out;
}
const bare = (d, p, q) => d.sealed && Math.abs((p[0] + q[0]) / 2 - d.sealed.x) < 0.05 && Math.abs(p[1] - d.sealed.z) < 0.05 && Math.abs(q[0] - p[0]) < BLANK * 2 + 0.05;
// A wall that looks at us holds as many niches as it has room for, whole ones, in the middle of it. Without room for one, plain stone.
function niches(d, p, q, hs, l) {
  const { r } = d, x0 = Math.min(p[0], q[0]), len = Math.abs(q[0] - p[0]), n = Math.floor((len + 0.12) / CELL); if (n < 1) return { plain: true };
  const row = r.int(0, 3), col = r.int(0, 3), left = x0 + (len - n * CELL) / 2, z = (p[1] + q[1]) / 2, flip = p[0] > q[0], at = (x) => { const u = (flip ? p[0] - x : x - p[0]) / len; return hs[Math.round(clamp(u) * (hs.length - 1))][1]; };
  for (let k = 0; k < n; k++) { const x = left + CELL * (k + 0.5), h = Math.min(at(x - 0.6), at(x + 0.6)); d.niches.push({ x, z, h, what: INSIDE[row][(col + k) % 4], off: d.toLane(x, z) }); }
  return { u: left - CELL * col, v: CELL * row };
}

// ---------------------------------------------------------------- what stands there
function pillars(d, C) {
  const { r, hall: h } = d; if (d.form !== 'nef') return; const w = h.x1 - h.x0, x = w / 2 - 2.55, n = 3;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) d.put('vault_pillar', (h.x0 + h.x1) / 2 + s * x, lerp(h.z0 + 1.5, h.z1 - 1.5, i / (n - 1)), { s: r.range(0.98, 1.04), gap: 0.35, hide: 9, flip: s < 0 });
}
// Whoever got no further than the end of a passage that goes nowhere.
function lootNook(d, n, splat) {
  const { r } = d, k = n.s, p = d.put(r.chance(0.3) ? 'corpse_seated_2' : 'corpse_seated', n.x + k * 0.55, n.z - 0.45, { s: 1, flip: k > 0, gap: 0.1, exact: true }) || d.put('corpse_lying', n.x + k * 0.2, n.z, { s: 1, gap: 0.1 }); if (!p) return;
  d.marks.loot = { x: p.x, z: p.z }; d.samples.push([p.x, p.z, 6]); splat.dab(p.x, p.z + 0.1, 1.2, 1, 0.8, d.noise, 1.3); d.decal('stain', p.x, p.z + 0.1, 1.3, { alpha: 0.7 }); d.put(r.pick(['bundle', 'blankets', 'bag', 'bowls']), p.x - k * 0.8, p.z + 0.35, { gap: 0.3, s: 0.9 });
}
// The way he has come in by, when it is also the way out: it stays open behind him, and a little of the night comes down there. He sees it from the room, and from nowhere else.
export function comesDown(d) { for (const e of d.exits) if (e.back) d.light('moon', e.x, e.z, { radius: 4.4, intensity: 1.15, far: true }); }
// The cells that the scene has left empty.
function chapels(d) {
  const { r } = d; for (const c of d.cells || []) { if (d.props.some((p) => Math.abs(p.x - c.x) < c.deep * 0.6 && Math.abs(p.z - c.z) < c.tall * 0.5)) continue; const f = c.s < 0, x = c.x + c.s * 0.1, z = c.z;
    const id = r.pick(['urns', 'bone_stack', 'shroud_bench', 'coffins', 'rubble_a', 'skulls']); d.set(id, id === 'shroud_bench' ? x - c.s * 0.35 : x, z + (id === 'shroud_bench' ? 0.45 : 0.1), { s: id === 'coffins' ? 0.8 : 0.92, gap: 0.1, hide: 24, flip: f, exact: true, over: true }); d.put(r.pick(['bones', 'rubble_b', 'bones']), c.x - c.s * 0.6, z + 0.6, { gap: 0.4, s: 0.8 }); }
}
// It is dark down there. One good flame to a room: what the scene has lit, or a torch on a wall that looks at us, or a brazier among the pillars. Then one or two on the way, far from it and from each other: a torch, or candles that somebody has put among the bones not long ago.
const FAR = 7.4, DARK = 0.72, TORCH = { y: 1.74, radius: 5.6, intensity: 1.1 };
// Where a torch can hang: plain stone as high as the vault, beside the niches and the doors, and nothing tall in front of it.
function brackets(d) {
  const tall = d.props.filter((p) => !p.y && p.wall === undefined && shape(p.id).h * p.s > 1.2), on = (x, z) => d.F.at(x, z) < 0;
  return d.feet.filter(({ x, z, nx, nz }) => nz < -0.72 && [-0.36, 0.36].every((u) => on(x - nz * u - nx * 0.15, z + nx * u - nz * 0.15) && !on(x - nz * u + nx * 0.25, z + nx * u + nz * 0.25)) && drawn(d, x + nx * THICK / 2, z + nz * THICK / 2) > 2.1
    && !d.niches.some((q) => Math.abs(q.z - z) < 0.4 && Math.abs(q.x - x) < 0.74) && !d.doors.some(([u, v]) => Math.abs(v - z) < 0.8 && Math.abs(u - x) < HALF + 0.55) && !(d.sealed && Math.hypot(d.sealed.x - x, d.sealed.z - z) < BLANK + 0.35)
    && !tall.some((p) => Math.abs(p.x - x) < 0.5 && p.z > z - 0.2 && p.z - z < 1.3) && !d.props.some((p) => (p.y || p.wall !== undefined) && Math.hypot(p.x - x, p.z - z) < 0.5));
}
function lights(d, C) {
  const { r, hall: h } = d, near = (q, list) => list.reduce((a, l) => Math.min(a, Math.hypot(l.x - q.x, l.z - q.z)), 99), flames = () => d.lights.filter((l) => l.kind !== 'moon'), walls = brackets(d);
  const torch = (q) => { d.hang('sconce', q.x - q.nx * 0.05, q.z - q.nz * 0.05, Math.atan2(-q.nx, -q.nz), { y: 1.12, s: 1.12, force: true }); d.light('torch', q.x - q.nx * 0.3, q.z - q.nz * 0.3, TORCH); d.lit = true; };
  const wax = (q) => { const x = q.x + r.sign() * r.range(0.3, 0.46); d.set('candles', x, q.z + 0.05, { y: LEDGE, s: r.range(0.72, 0.84), force: true }); d.light('candles', x, q.z + 0.24, { y: 0.98, radius: 4.6, intensity: 0.95 }); d.lit = true; };
  // the room
  const room = (h, C, about) => {
    const own = (l) => l.x > h.x0 - 2.8 && l.x < h.x1 + 2.8 && l.z > h.z0 - 0.4 && l.z < h.z1 + 0.4; if (d.sky || flames().some(own)) return;
    const q = walls.filter((p) => own(p)).sort((a, b) => Math.hypot(a.x - about.x, a.z - about.z) - Math.hypot(b.x - about.x, b.z - about.z))[0], mid = d.form === 'nef' && [[0.9, 0], [1.2, 0.5], [0.8, -0.8], [1.3, -0.6], [0.9, 1.1]].reduce((a, [u, v]) => a || d.set('brazier', (h.x0 + h.x1) / 2 + C.side * u, C.z + v, { s: 1, gap: 0.3, exact: true, hide: 14 }), null);
    if (mid) d.light('brazier', mid.x, mid.z, { radius: 6.4, intensity: 1.3 }); else if (q) torch(q); else { const p = d.feet.filter((p) => own(p) && p.nz < 0.3 && (!d.rooms || !d.doors.some(([u]) => Math.abs(u - p.x) < HALF + 0.4))).sort((a, b) => Math.hypot(a.x - about.x, a.z - about.z) - Math.hypot(b.x - about.x, b.z - about.z)).reduce((a, p) => a || d.set('candles', p.x - p.nx * 0.45, p.z - p.nz * 0.45, { s: 1, gap: 0.1, hide: 40, exact: true }), null); if (p) d.light('candles', p.x, p.z + 0.2, { y: 0.55, radius: 4.8, intensity: 1 }); }
  };
  if (d.rooms) { for (const [i, q] of d.rooms.entries()) if (q.role !== 'start' && (q.role === 'end' || r.chance(DARK))) room(d.halls[i], { ...q, side: r.sign() }, q.role === 'end' && d.landmark || q); } else room(h, C, d.landmark || C);      // some of them have none at all
  // the way
  let want = r.int(1, 2); const ways = [...r.shuffle(walls).map((q) => [torch, q]), ...r.shuffle(d.niches.filter((q) => q.h > 1.3 && q.what !== 'shut')).map((q) => [wax, q])]; if (r.chance(0.4)) ways.reverse();
  for (const [make, q] of ways) { if (want <= 0) break; if (near(q, flames()) < FAR || Math.hypot(q.x - d.entry.x, q.z - d.entry.z) < 2) continue; make(q); want--; }
}
// Along the walls. Large things come once or twice in a place, and never all of them: each crypt has its own.
const LARGE = ['urns', 'roots', 'bone_stack', 'coffin_open', 'shroud_bench', 'root_mass', 'rubble_a', 'rubble_a'], FOOT = ['bones', 'skulls', 'rubble_b', 'bones', 'mushrooms', 'rubble_b', 'skulls'], LOWS = ['bones', 'rubble_b', 'mushrooms', 'bowls', 'bones', 'rubble_b'];
function litter(d) {
  const { r, rim } = d, { large: L1 = LARGE, foot: F1 = FOOT, lows: L2 = LOWS } = d.litter || {}, n = rim.length, from = r.int(0, n - 1), large = r.shuffle([...L1]).slice(0, 4), had = {}; let skip = 0, bag = [], since = 9;
  for (let k = 0; k < n; k++) {
    const p = rim[(k + from) % n]; if (skip-- > 0 || Math.abs(p.z) > d.L / 2 - 1.5) continue; const back = p.nz < -0.7, side = Math.abs(p.nx) > 0.7; if (!bag.length) bag = r.shuffle([...F1]);
    const big = (back || side) && ++since > 3 ? large.find((id) => (had[id] || 0) < (id === 'rubble_a' ? 2 : 1)) : null, id = big || (back || side ? bag.pop() : r.pick(L2)), S = shape(id), o = Math.max(S.foot * 0.62, 0.22) + 0.06, m = S.mid || [0, 0], f = p.nx < 0, x = p.x - p.nx * o - (f ? -m[0] : m[0]), z = p.z - p.nz * o - m[1] * 0.6;
    if (d.set(id, x, z, { s: r.range(0.84, 1.04), gap: 0.62, hide: 4, ...(S.seg ? { flip: f } : null) })) { skip = r.int(1, back ? 2 : 4); if (big) { had[id] = (had[id] || 0) + 1; large.push(large.shift()); since = 0; } }
    else if (d.set(r.pick(L2), p.x - p.nx * 0.34, p.z - p.nz * 0.34, { s: r.range(0.7, 0.92), gap: 0.7 })) skip = r.int(1, 4);
  }
}
function small(d) {
  const { r } = d, lane = d.lanes[0], ids = ['bones', 'rubble_b', 'rubble_b', 'bones', 'skulls', 'mushrooms'], L2 = d.litter?.lows || LOWS; for (let s = 2; s < lane.total - 1.6; s += r.range(1.2, 2.3)) { const q = d.at(s / lane.total), k = r.sign(), o = r.range(0.62, 0.96) * q.w; d.put(r.pick(d.litter ? L2 : ids), q.x + q.nx * k * o, q.z + q.nz * k * o, { s: r.range(0.55, 0.85), gap: 0.7 }); }
  for (let k = 0; k < 90 && d.props.length < 66; k++) { const p = r.pick(d.feet), o = r.range(0.3, 0.75); if (Math.abs(p.z) < d.L / 2 - 1.5) d.put(r.pick(L2), p.x - p.nx * o, p.z - p.nz * o, { s: r.range(0.6, 0.95), gap: 0.5 }); }
}

// ---------------------------------------------------------------- the brush on the ground
// Slabs of tombs in the rooms, small paving in the ways, and the earth that has come up between them.
function ground(d) {
  const { noise, hall } = d, halls = d.halls || [hall];
  return new Splat(d.b, 4).fill((x, z, o) => {
    const n = noise(x, z, 2.6), n2 = noise(x, z, 0.8, 1), out = d.F.at(x, z), room = halls.reduce((m, h) => Math.max(m, Math.min(x - h.x0, h.x1 - x, z - h.z0, h.z1 - z)), -99), edge = smoothstep(-0.75, 0.1, out + n * 0.42 + n2 * 0.16), worn = clamp(smoothstep(0.35, 0.85, noise(x, z, 3.4, 5)) + edge), wet = smoothstep(0.55, 0.95, noise(x, z, 4.4, 7)) * (1 - edge * 0.4);
    const paved = (1 - worn) * (1 - wet); if (room > -0.6 + n2 * 0.1) o[0] = paved; else o[3] = paved; o[2] = wet; o[1] = Math.max(0.04, worn * (1 - wet));
  });
}
function soils(d, splat) {
  const { r } = d; for (const p of d.props) { if (p.y) continue; if (/^(root_mass|spade_lantern|slab_pushed|roots|grave_)/.test(p.id)) splat.dab(p.x + r.range(-0.2, 0.2), p.z + 0.1, shape(p.id).foot * p.s * r.range(1.2, 1.5), 1, 0.85, d.noise, 1.3); }
  for (let k = 0; k < 4; k++) { const q = d.at(r.range(0.08, 0.92)); d.decal(r.pick(['cracks', 'moss', 'cracks', 'stain']), q.x + r.range(-1.6, 1.6), q.z + r.range(-0.8, 0.8), r.range(1.5, 2.3), { alpha: r.range(0.45, 0.8) }); }
}
// What is heard there (src/game/echoes.js). Water comes through the vault in two or three places, always the same ones, and has made a pool. In some of them somebody counts, beyond the way out.
const APART = 4.5;
export function echoes(d, drips = [1, 3], counts = 0.36) {
  const { r } = d, list = [], most = r.int(...drips);
  for (let k = 0; k < 60 && list.length < most; k++) {
    const q = d.at(r.range(0.06, 0.94), r.pick(d.lanes)), m = r.range(-1.5, 1.5), x = Math.round((q.x + q.nx * m) * 100) / 100, z = Math.round((q.z + q.nz * m) * 100) / 100;
    if (d.depth(x, z) < 0.8 || Math.hypot(d.entry.x - x, d.entry.z - z) < 2.4 || list.some((p) => Math.hypot(p[0] - x, p[1] - z) < APART) || d.props.some((p) => !p.y && Math.hypot(p.x - x, p.z - z) < 0.55 + shape(p.id).foot * p.s)) continue;
    d.decal('puddle', x, z, r.range(1.0, 1.4), { alpha: 0.6 }); list.push([x, z]);
  }
  if (list.length) d.marks.drips = list; const out = r.pick(d.exits); if (/^(solitude|silence|embuscade|page)$/.test(d.node.kind) && r.chance(counts)) d.marks.counts = { x: out.x, z: Math.round((out.z - 3) * 100) / 100 };
}
