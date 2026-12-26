// The ruins: broad paved terraces eaten by the void, cut into rooms by low curved walls, overgrown wherever nobody walks any more.
// The way stays bare stone. Everything beside it is ivy, grass and what was left behind.
import { exact as Math } from '../core/exact.js';
import { TAU, clamp, lerp, smoothstep } from '../core/mathx.js';
import { Draft, LANE } from './draft.js';
import { Splat } from './splat.js';
import { oval, disc, slab, inPoly, simplify, Field } from './geom.js';
import { arc, clipped, mend, overgrow } from './masonry.js';
import { SCENES, sceneNames, play } from './scenes.js';
import { page } from './scenes.foret.js';
import { clues, crowns } from './clues.js';
import { detour, wider } from './detour.js';
import { meets } from './meets.js';

const SIZE = { solitude: [18, 37, 42], meute: [18, 39, 45], silence: [17.5, 30, 35], embuscade: [18, 38, 44], feu: [17, 28, 31], page: [17, 28, 31], boss: [18, 32, 35] };
const RADIUS = { solitude: 4.5, meute: 5.3, silence: 4.4, embuscade: 4.9, feu: 4.5, page: 4.2, boss: 6.4 };
const FIGURES = [
  [-0.6, 0.3, 0.8, 0.0, -0.5], [0.2, 0.85, 0.1, -0.75, -0.2], [-0.1, -0.85, 0, 0.8, 0.3], [0.75, 0.2, -0.7, -0.3, 0.55],
  [0, 0.7, -0.5, 0.6, 0.1], [-0.85, -0.5, 0.2, 0.75, 0.4], [0.4, -0.5, -0.9, -0.1, 0.6],
];

export function ruines(node, meta) {
  const [W, l0, l1] = SIZE[node.kind], d = new Draft(node, meta, W + wider(node), (l) => l.range(l0, l1)), { r } = d, kind = node.kind; d.abyss = true; d.limit = 144;
  const name = node.scene && SCENES.ruines[node.scene] ? node.scene : r.pick(sceneNames('ruines', kind)), scene = SCENES.ruines[name];
  d.scene = name; const form = d.form = scene.form || r.pick(['terrasses', 'terrasses', 'terrasses', 'pont']);

  const C = way(d, form), F = d.field();
  land(d, F, C, form);
  const isles = islands(d, F, C); d.land(F, 0.06, true); if (form === 'passerelle') span(d, F, C);
  d.reserve(d.entry.x, d.entry.z, 1.7); d.open();

  const M = C.terrace || C, splat = d.splat = paving(d, M);                        // M: where they fight
  d.exits.forEach((e, i) => gate(d, e, d.lanes[Math.min(i, d.lanes.length - 1)]));
  play(d, scene, C, splat); if (kind === 'page') page(d, C, splat); d.guard(d.landmark);
  if (d.nook) corpse(d, d.nook, splat);
  if (d.bastions) for (const t of d.bastions) d.wall(arc(t.x, t.z, t.r, 0, TAU, 14).slice(0, -1), { h: t.h, t: 0.42, crenel: true, closed: true, ruin: 0.12 });
  meets(d); partitions(d, M, form); jambs(d, M); rampart(d, M); isles(); annexes(d, M, splat); mend(d); ivy(d, splat); small(d, M); crowns(d); clues(d);
  return d;
}

// ---------------------------------------------------------------- the way
function way(d, form) {
  const { r, b, node } = d, kind = node.kind, W = d.W - wider(node), two = node.exits.length > 1, A = W / 2 - 4.5, m = r.sign();
  const calm = form === 'nef' || form === 'cortege' ? 0.25 : form === 'cloitre' || form === 'rotonde' ? 0.7 : 1, f = r.pick(FIGURES).map((v) => clamp(v * m * calm + r.range(-0.1, 0.1), -1, 1) * A);
  const zi = b.maxZ - 5.6, zo = b.minZ + 5.4, zAt = (u) => lerp(zi, zo, u), uc = r.range(0.47, 0.57), R = RADIUS[kind] * r.range(0.95, 1.05);
  const xAt = (u) => { const k = clamp(u) * 4, i = Math.min(3, Math.floor(k)), t = k - i, s = t * t * (3 - 2 * t); return f[i] + (f[i + 1] - f[i]) * s; };
  if (two) { f[4] = -A * 0.98; f[3] = clamp(f[3], -A * 0.4, A * 0.4); }
  if (Math.abs(f[0] - xAt(uc)) > 4.4) f[0] = xAt(uc) + Math.sign(f[0] - xAt(uc)) * 4.4;
  const neck = () => (form === 'cortege' ? r.range(1.6, 1.75) : r.range(1.8, 2.15)), pts = [[f[0], b.maxZ - 3.9, 1.9], [f[0], zi, 2.1]]; let C;
  if (form === 'passerelle') { // a gulf across the whole place: a bridge goes straight over it (span() below), and a ledge round it, along its side
    const q = 5.1, x = clamp(xAt(uc), -(W / 2 - q - 1.9), W / 2 - q - 1.9), z = zAt(uc), k = r.sign(), o = 5; pts.push([lerp(f[0], x, 0.7), lerp(zi, z + q + 1.4, 0.55), 2], [x, z + q + 1.4, 2.1], [x + k * o * 0.8, z + q * 0.62, 1.15], [x + k * o * 1.04, z, 1.05], [x + k * o * 0.8, z - q * 0.62, 1.15], [x, z - q - 1.4, 2.1]);
    C = { x, z, r: q, side: -k, k };
  } else if (form === 'viaduc') { // a bridge of stone, a little askew, over a gulf that goes from one side of the place to the other. P(t, v): t metres along it from its middle, v metres to the right of whoever crosses it
    const q = 5.2, k = r.sign(), o = r.range(0.25, 0.33), a = [k * Math.sin(o), -Math.cos(o)], u = kind === 'silence' ? r.range(0.47, 0.53) : r.range(0.37, 0.42), x = clamp(xAt(u), -(W / 2 - 5.4), W / 2 - 5.4), z = zAt(u), P = (t, v = 0) => [x + a[0] * t - a[1] * v, z + a[1] * t + a[0] * v];
    pts.push([...P(-q - 1.7), 2.1], [...P(-3), 2], [...P(0), 2], [...P(3), 2], [...P(q + 1.7), 2.1]); C = d.gulf = { x, z, r: 2, side: -k, k, q, a, P, house: { x0: b.minX, x1: b.maxX, z0: z - q, z1: z + q } };
  } else if (form === 'cloitre' || form === 'rotonde') { // the middle is taken: the way goes round it
    const q = form === 'cloitre' ? 5.3 : R + 0.9, x = clamp(xAt(uc), -(W / 2 - q - 1.1), W / 2 - q - 1.1), z = zAt(uc), k = r.sign(), o = form === 'cloitre' ? 3.75 : q * 0.62;
    pts.push([lerp(f[0], x + k * o, 0.6), lerp(zi, z + q, 0.62), neck()], [x + k * o * 0.98, z + q * 0.72, 1.7], [x + k * o * 1.04, z, 1.6], [x + k * o * 0.98, z - q * 0.72, 1.7]);
    C = { x, z, r: q, side: -k, k };
  } else for (const u of [0.14, 0.27, 0.4, 0.53, 0.66, 0.76]) pts.push([xAt(u) + r.range(-0.2, 0.2), zAt(u), neck()]);
  const last = pts[pts.length - 1], zs = Math.min(zAt(0.78), last[1] - 1.2);
  if (two) pts.push([clamp(last[0] * 0.5, -1.2, 1.2), zs, 2], [-A * 0.66, zAt(0.89), 1.9]); else if (last[1] - zo > 5) pts.push([lerp(last[0], f[4], 0.55), lerp(last[1], zo, 0.55), neck()]);
  pts.push([f[4], zo + 1.4, 1.9], [f[4], zo - 1.2, 1.8], [f[4], b.minZ + 1.6, 1.7]);
  if (kind === 'meute' && !C) { const zt = zAt(uc) + R + 0.8, q = pts.reduce((a, p) => (Math.abs(p[1] - zt) < Math.abs(a[1] - zt) ? p : a)); q[1] = zt; q[2] = 1.7; d.choke = { x: q[0], z: q[1], r: 1.6 }; }
  if (kind === 'boss') { while (pts[pts.length - 1][1] < zAt(uc) + 1.5) pts.pop(); pts.push([xAt(uc), zAt(uc), 3]); }
  d.lane(pts);
  if (two) { const s = d.at(d.uAt(zs)); d.lane([[s.x, s.z, 1.9], [A * 0.64, zAt(0.89), 1.9], [A * 0.98, zo + 1.4, 1.9], [A * 0.98, zo - 1.2, 1.8], [A * 0.98, b.minZ + 1.6, 1.7]]); }
  d.entry = { x: d.at(d.uAt(zi)).x, z: zi, yaw: Math.PI };
  const sides = two ? ['left', 'right'] : ['only'];
  node.exits.forEach((e, i) => { const l = d.lanes[Math.min(i, d.lanes.length - 1)], q = d.at(d.uAt(zo, l), l); d.exits.push({ x: q.x, z: zo, r: 1.35, side: sides[i], next: e.next, to: e.to }); });
  if (!C) { const c = d.at(d.uAt(zAt(uc))), side = c.x > 0.6 ? -1 : c.x < -0.6 ? 1 : r.sign(); C = { x: clamp(c.x + side * R * 0.42, b.minX + R + 1.1, b.maxX - R - 1.1), z: c.z, r: R, side, lane: c }; }
  C.lane = C.lane || d.at(d.uAt(C.z));
  if (form === 'viaduc' && kind !== 'silence') { const c = d.at(d.uAt(C.z - C.q - 1.2 - R * 0.85)), side = c.x > 0 ? -1 : 1; C.terrace = { x: clamp(c.x + side * R * 0.42, b.minX + R + 1.1, b.maxX - R - 1.1), z: c.z, r: R, side, lane: c }; }     // they fight on the other side of it
  const M = C.terrace || C; d.clearings.push({ x: M.x, z: M.z, r: M.r }); detour(d, C);
  return C;
}

// ---------------------------------------------------------------- the land: a wide terrace, then the bites of the void, then the way put back over them
function land(d, F, C, form) {
  const { r, b, W, L } = d, rib = () => { for (const l of d.lanes) F.ribbon(l.filter((_, i) => i % 2 === 0 || i === l.length - 1)); };
  if (form === 'pont') { // a long causeway with bastions, nothing on either side
    rib(); d.bastions = []; let k = r.sign();
    for (const u of [0.2, 0.33, 0.7, 0.82]) { const q = d.at(u + r.range(-0.03, 0.03)); k = -k; const x = q.x + q.nx * k * (q.w + 1.1), z = q.z + q.nz * k * (q.w + 1.1); if (Math.hypot(x - C.x, z - C.z) < C.r + 1.6 || Math.abs(x) > W / 2 - 1.7) continue; const s = r.range(1.5, 2.1); F.add(disc(x, z, s), 0.3); if (d.toLane(x, z) > s + 1.15 && r.chance(0.6)) d.bastions.push({ x, z, r: s - 0.42, h: r.range(0.95, 1.3) }); }
  } else if (form === 'cortege') { d.bastions = []; F.add(slab(0, -0.6, W / 2 - 0.9, L / 2 - 2.4, r.range(-0.03, 0.03), 2.2), 0.4); F.rough(d.noise, 1.1, 6, 2); for (let z = b.maxZ - 6, k = r.sign(); z > b.minZ + 6; z -= r.range(5, 8), k = -k) F.cut(oval(k * (W / 2 + 0.2), z, r.range(1.6, 2.6), r.range(1.8, 3), r.range(-0.4, 0.4)), 0.5); rib();
  } else {
    F.add(slab(0, -0.6, W / 2 - 0.9, L / 2 - 2.4, r.range(-0.03, 0.03), 2.2), 0.4); F.rough(d.noise, 1.1, 6, 2);
    // bays, one side after the other, deep enough to touch the way
    let k = d.at(0.25).x > 0 ? -1 : 1, z = b.maxZ - r.range(4.5, 7); d.bays = [];
    while (z > b.minZ + 5) {
      const rx = r.range(3, 5.4), rz = r.range(2.3, 4.1), q = d.at(d.uAt(z)), x = k > 0 ? Math.min(b.maxX + 0.6, q.x + q.w * 0.6 + rx) : Math.max(b.minX - 0.6, q.x - q.w * 0.6 - rx);
      F.cut(oval(x, z, rx, rz, r.range(-0.5, 0.5)), 0.5); d.bays.push({ x, z, rx, rz, k });
      z -= rz * r.range(0.95, 1.35) + r.range(0.6, 2.2); k = -k;
    }
    rib();
    // half towers on the corners of the bays
    d.bastions = [];
    for (const a of r.shuffle(d.bays)) { if (d.bastions.length > 1) break; const x = a.x - a.k * (a.rx * 0.45), z2 = a.z + (r.chance(0.5) ? 1 : -1) * a.rz * 0.98, s = r.range(1.45, 1.8); if (Math.abs(x) > W / 2 - 1.9 || d.toLane(x, z2) < s + 1.5 || Math.hypot(x - C.x, z2 - C.z) < C.r + s + 0.4 || Math.abs(z2) > L / 2 - 4 || gulf(d, z2, s + 0.6)) continue; F.add(disc(x, z2, s), 0.25); d.bastions.push({ x, z: z2, r: s - 0.42, h: r.range(1, 1.4) }); }
  }
  // the ground of the fight is always whole
  const tilt = r.range(-0.35, 0.35);
  if (form === 'nef') { d.tilt = r.range(-0.14, 0.14); F.add(slab(C.x, C.z, 4.7, 7.6, d.tilt, 0.5), 0.35); }
  else if (form === 'cloitre') { d.tilt = tilt * 0.5; F.add(slab(C.x, C.z, C.r + 0.25, C.r + 0.25, d.tilt, 0.6), 0.35); }
  else if (form === 'rotonde') F.add(disc(C.x, C.z, C.r + 0.2), 0.3);
  else if (form === 'passerelle') { F.cut(slab(C.x - C.k * (W / 2 + 0.4), C.z, W / 2 + 3.6, C.r - 0.4, 0, 1.2), 0.5); F.cut(oval(C.x + C.k * (C.r + 4.6), C.z, 3.4, C.r - 0.6), 0.4); for (const s of [-1, 1]) F.add(slab(C.x, C.z + s * (C.r + 1.3), 2.5, 1.5, 0, 0.5), 0.3); }
  else if (form === 'viaduc') {
    const a = Math.atan2(C.a[0], -C.a[1]), T = C.terrace; if (T) F.add(oval(T.x, T.z, T.r * 1.08, T.r * 0.98, tilt), 0.7);
    F.cut(slab(C.x, C.z, W + 4, C.q - 0.3), 0.5); for (const s of [-1, 1]) for (const e of [-1, 1]) F.cut(oval(C.x + e * r.range(4.6, 7.6), C.z + s * C.q, r.range(1.8, 3), r.range(0.9, 1.7), r.range(-0.3, 0.3)), 0.4);
    for (const s of [-1, 1]) { F.add(slab(...C.P(s * (C.q + 1.2)), 2.9, 1.6, a, 0.5), 0.3); F.add(slab(...C.P(0, s * 1.85), 0.95, 0.95, a + TAU / 8, 0.1), 0.05); }      // where it leans on the land; and in its middle the pier comes out on both sides, with its edge against a river that is not there any more
    d.spans = [{ x: C.x, z: C.z, a: C.a, w: 2.4, crown: 0.7, arches: [[-2.8, 1.55], [2.8, 1.55]] }];
  } else F.add(r.chance(0.5) ? oval(C.x, C.z, C.r * 1.08, C.r * 0.98, tilt) : slab(C.x, C.z, C.r * 0.97, C.r * 0.88, tilt, 1.4), 0.7);
  const e = d.entry; F.add(slab(clamp(e.x + r.range(-0.7, 0.7), b.minX + 3.6, b.maxX - 3.6), e.z - 0.4, r.range(2.8, 3.4), r.range(2.1, 2.6), r.range(-0.25, 0.25), 0.8), 0.5);
  for (const q of d.exits) F.add(slab(clamp(q.x, b.minX + 3.4, b.maxX - 3.4), q.z + 0.2, r.range(2.7, 3.2), r.range(2.6, 3.1), r.range(-0.15, 0.15), 0.8), 0.5);
  const n = d.nook = d.node.kind === 'boss' ? null : balcony(d, C.terrace || C); if (n) F.add(slab(n.x, n.z, 2.0, 1.8, r.range(-0.5, 0.5), 0.6), 0.5);
  // behind the hero the causeway has fallen
  const zb = e.z + 1.8; F.cut(slab(0, zb + 2.8, W, 2.8, r.range(-0.09, 0.09)), 0.25); for (const k of [-1, 1]) if (r.chance(0.7)) F.cut(oval(e.x + k * r.range(1.9, 3.4), zb + 0.15, r.range(0.7, 1.4), r.range(0.4, 0.8), r.range(-0.4, 0.4)), 0.3);
  if (r.chance(0.45)) { // a stump of it still stands in front of the lens, askew
    const x = e.x + r.range(-1.3, 1.3), q = r.range(1.6, 2.4), a = r.range(-0.3, 0.3), z0 = zb + r.range(1, 1.6), z1 = b.maxZ + 0.6 - Math.abs(Math.sin(a)) * q; F.add(slab(x, (z0 + z1) / 2, q, (z1 - z0) / 2, a, 0.4), 0.05);
    for (let k = 0; k < 2; k++) F.cut(oval(x + r.range(-1, 1) * q, z1 + 0.1, r.range(0.5, 1), r.range(0.3, 0.65), r.range(-0.5, 0.5)), 0.2);
  }
  if (form === 'passerelle' || form === 'viaduc') rib(); F.rough(d.noise, 0.17, 1.7).rough(d.noise, 0.06, 0.6, 1);
  // broken rims round the fight: chosen holes through which one falls
  if (form === 'terrasses' || form === 'pont') for (let k = 0; k < 6; k++) { const a = r.range(0, TAU), q = r.range(0.7, 1.4), x = C.x + Math.cos(a) * (C.r + q * 0.4), z = C.z + Math.sin(a) * (C.r + q * 0.4); if (d.toLane(x, z) > q + 2) F.cut(oval(x, z, q * r.range(0.9, 1.4), q, r.range(0, 3)), 0.25); }
  if (form === 'rotonde') { // a well as large as a room. The slit that opens it to the outside hides under a wall.
    const k = C.side, px = C.x + k * C.r * 0.18, pz = C.z + r.range(-0.4, 0.4), pr = C.r * r.range(0.3, 0.36); d.pit = { x: px, z: pz, r: pr, a: k > 0 ? r.range(-0.5, 0.5) : Math.PI + r.range(-0.5, 0.5) };
    F.cut(oval(px, pz, pr * 1.06, pr, r.range(0, 3)), 0.15); const c = Math.cos(d.pit.a), s = Math.sin(d.pit.a), l = C.r + 1.6; F.cut(slab(px + (c * l) / 2, pz + (s * l) / 2, l / 2 + 0.4, 0.17, d.pit.a), 0.02);
  }
}

// The bridge of `passerelle`: where the land ends on both sides of it, and the outline of the floor as long as it holds (d.whole). Nothing is ever put down on it: for whatever is placed there is no land there.
export const DECK = 1.35;                                                        // metres: half its width
function span(d, F, C) {
  const edge = (s) => { let z = C.z; while (Math.abs(z - C.z) < C.r + 2 && F.at(C.x, z) > -0.06) z += s * 0.05; return z; }, a = edge(1), b = edge(-1), G = Object.assign(d.field(), { d: F.d.slice() });
  G.add(slab(C.x, (a + b) / 2, DECK, (a - b) / 2 + 0.7), 0.02); const e = d.entry, l = G.outlines(1.2), main = l.find((q) => q.area > 0 && inPoly(e.x, e.z, q.ring)) || l[0]; d.whole = [main, ...l.filter((q) => q.area < 0 && inPoly(q.ring[0][0], q.ring[0][1], main.ring))].map((q) => simplify(q.ring, 0.04, true));      // with the ledge it goes all round the gulf: that is a hole in it
  d.bridge = { x: C.x, a, b, w: DECK, k: C.k }; for (const z of [a + 1, b - 1]) d.reserve(C.x, z, 1.5); for (const s of [-1, 1]) d.reserve(C.x + s * 1.7, a + 0.95, 0.75);
}

// Is this in the gulf of `viaduc`, or within m metres of it?
const gulf = ({ gulf: g }, z, m = 0) => !!g && Math.abs(z - g.z) < g.q + m;

// A small terrace beside the way, with somebody who did not leave.
function balcony(d, C) {
  const { r } = d;
  for (let k = 0; k < 16; k++) {
    const q = d.at(k % 2 ? r.range(0.2, 0.33) : r.range(0.7, 0.8)), s = q.x > 0 ? -1 : 1, x = q.x + s * (q.w + 1.3), z = q.z + r.range(-0.5, 0.5);
    if (Math.hypot(x - C.x, z - C.z) < C.r + 2.6 || Math.abs(x) > d.W / 2 - 2.4 || d.toLane(x, z) < 2.6 || (d.bastions || []).some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 2.2) || gulf(d, z, 2.6)) continue;
    return { x, z, s };
  }
  return null;
}
function corpse(d, n, splat) {
  const { r } = d, p = d.put(r.chance(0.25) ? 'corpse_seated_2' : 'corpse_seated', n.x + n.s * 0.85, n.z - 0.4, { s: 1, flip: n.s > 0, gap: 0.2, exact: true }) || d.put('corpse_lying', n.x + n.s * 0.5, n.z, { s: 1, gap: 0.2 }); if (!p) return;
  d.marks.loot = { x: p.x, z: p.z }; d.samples.push([p.x, p.z, 6]); d.decal('stain', p.x, p.z + 0.15, 1.4, { alpha: 0.75 });
  d.put(r.pick(['column_broken', 'rubble_a', 'ruin_corner', 'barrel']), p.x + n.s * 0.75, p.z - 0.85, { gap: 0.3 }); d.put('ivy', p.x - n.s * 0.2, p.z - 0.9, { gap: 0.2 }); d.put(r.pick(['blankets', 'bundle', 'bowls', 'bucket']), p.x - n.s * 0.75, p.z + 0.45, { gap: 0.3 });
}

// Pieces of floor that have come loose, too far to reach.
function islands(d, F, C) {
  const { r, b } = d, list = [];
  for (let k = 0; k < 60 && list.length < 5; k++) {
    const x = r.range(b.minX + 1, b.maxX - 1), z = r.range(b.minZ + 1.5, b.maxZ - 4), q = r.range(0.7, 1.6), e = F.at(x, z);
    if (e < q + 0.9 || (d.form === 'passerelle' && Math.abs(x - C.x) < q + 3.2 && Math.abs(z - C.z) < C.r + 1) || (gulf(d, z, q + 1) && Math.abs(x - C.x) < q + 5) || list.some((o) => Math.hypot(o.x - x, o.z - z) < o.q + q + 1.4)) continue;
    F.add(slab(x, z, q, q * r.range(0.7, 1), r.range(0, 3), q * 0.4), 0.05); list.push({ x, z, q });
  }
  return () => { for (const o of list) { const k = r.next(); if (k < 0.45) d.wall(arc(o.x, o.z, o.q * 0.62, r.range(0, TAU), r.range(2.4, 4.4)), { h: r.range(0.9, 2.3), t: 0.4, ruin: r.range(0.4, 0.9) }); else d.put(r.pick(['column_broken', 'column', 'rubble_a', 'ruin_corner', 'tree_dead_b', 'bush_dark', 'ivy', 'tree_red']), o.x, o.z, { force: true, s: 0.95 }); } };
}

// ---------------------------------------------------------------- masonry
function gate(d, e, lane) {
  const { r } = d, q = d.at(d.uAt(e.z, lane), lane), rot = Math.atan2(-q.tx, -q.tz) * 0.7, w = 2.6, h = r.range(3.1, 3.7); d.arch(e.x, e.z, rot, { w, h, t: 0.75 });
  const c = Math.cos(rot), s = -Math.sin(rot);
  for (const k of [-1, 1]) {
    const len = r.range(1.2, 3.4), bend = r.range(-0.25, 0.4), p = []; for (let i = 0; i <= 7; i++) { const a = w / 2 + (len * i) / 7, v = bend * (i / 7) * (i / 7) * len; p.push([e.x + c * k * a - s * v, e.z + s * k * a + c * v]); }
    while (p.length > 2 && d.depth(p[p.length - 1][0], p[p.length - 1][1]) < 0.1) p.pop();
    const near = p.findIndex((q, i) => i > 1 && d.exact(q[0], q[1]) < LANE + 0.42); if (near > 0) p.length = near; // the other way must stay free
    if (Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]) > 0.7) d.wall(p, { h: h - r.range(0, 0.6), t: 0.62, ruin: r.range(0.3, 0.7), trim: 0.35 });
  }
}

// Low walls between the way and what is beside it, with doors that nobody closes any more.
function partitions(d, C, form) {
  const { r } = d; if (form === 'pont' || form === 'cortege' || form === 'passerelle') return;
  for (const lane of d.lanes) for (const k of [-1, 1]) {
    let run = [], len = r.range(2.5, 6.5), hole = 0, o = r.range(0.45, 0.9);
    const flush = () => { if (run.length > 3) clipped(d, run, { h: r.chance(0.16) ? r.range(1.8, 2.6) : r.range(0.55, 1.0), t: r.range(0.38, 0.46), ruin: r.range(0.25, 0.7), min: 1.3 }); run = []; };
    for (let s = 2.5; s < lane.total - 3; s += 0.45) {
      if (hole > 0) { hole -= 0.45; continue; }
      const q = d.at(s / lane.total, lane), a = q.w + o + d.noise(q.x, q.z, 3, 5) * 0.35, x = q.x + q.nx * k * a, z = q.z + q.nz * k * a, x2 = q.x + q.nx * k * (a + 1.5), z2 = q.z + q.nz * k * (a + 1.5);
      const on = d.depth(x2, z2) > 0.25 && Math.hypot(x - C.x, z - C.z) > C.r + 0.2 && !gulf(d, z, 0.5); if (!on) { flush(); continue; }
      run.push([x, z]); len -= 0.45; if (len <= 0) { flush(); len = r.range(2.5, 6.5); hole = r.range(1.3, 2.6); o = r.range(0.4, 1.0); }
    }
    flush();
  }
  // the terrace of the fight keeps pieces of its own wall
  if (form === 'terrasses') { let a = r.range(0, TAU); for (let k = 0; k < 3; k++) { const da = r.range(0.6, 1.25); clipped(d, arc(C.x, C.z, C.r * r.range(0.94, 1.04), a, da), { h: r.chance(0.35) ? r.range(1.7, 2.8) : r.range(0.6, 1), t: 0.44, ruin: r.range(0.3, 0.75), min: 1.4 }); a += da + r.range(0.7, 1.5); } }
}

// Two uprights that were a door, on each side of the way.
function jambs(d, C) {
  const { r } = d; let n = 0;
  for (const u of r.shuffle([0.16, 0.3, 0.68, 0.8])) {
    if (n >= (r.chance(0.5) ? 1 : 2)) break;
    const q = d.at(u); if (Math.hypot(q.x - C.x, q.z - C.z) < C.r + 1 || Math.abs(q.tz) < 0.72 || gulf(d, q.z, 1.2)) continue;
    let ok = 0; for (const k of [-1, 1]) { const a = Math.max(q.w - 0.1, LANE + 0.45), x = q.x + q.nx * k * a, z = q.z + q.nz * k * a, h = r.range(2.2, 3.3); if (clipped(d, [[x, z], [x + q.nx * k * r.range(0.55, 1.1), z + q.nz * k * 0.7]], { h, t: 0.56, ruin: r.range(0.1, 0.35), min: 0.3, tall: true, edge: true }).length) ok = 1; }
    n += ok;
  }
}

// Walls that follow the edge: low towards the camera, tall at the back, and holes through which one falls.
function rampart(d, C) {
  const { r, rim } = d, n = rim.length; let k = r.int(0, n - 1), rest = n, open = 0;
  while (rest > 0) {
    const len = Math.round(r.range(3, 8) / 0.5), p = rim[(k + (len >> 1)) % n], near = Math.hypot(p.x - C.x, p.z - C.z) < C.r + 1.6, back = p.nz < -0.35, side = Math.abs(p.nz) <= 0.35;
    if (open < 1 && near ? r.chance(0.75) : r.chance(near ? 0.5 : 0.3)) { const l = Math.round(r.range(2.4, 4.4) / 0.5); if (near) open++; k += l; rest -= l; continue; }
    const t = 0.44, high = ((back && r.chance(0.6)) || (side && r.chance(0.22))) && !gulf(d, p.z, 2.4), path = [];
    for (let i = 0; i <= len; i++) { const q = rim[(k + i) % n]; path.push([q.x - q.nx * (t / 2 + 0.03), q.z - q.nz * (t / 2 + 0.03)]); }
    if (path.some(([x, z]) => gulf(d, z, 0.3) && Math.abs(x - d.gulf.x) < 6)) { k += len; rest -= len; continue; }                  // there are ropes on the bridge, no walls
    clipped(d, path, { edge: true, h: high ? r.range(1.9, 3.3) : r.range(0.7, 1.02), t, ruin: high ? r.range(0.4, 0.85) : r.range(0.2, 0.65), min: 1.2 });
    k += len; rest -= len;
  }
}

// ---------------------------------------------------------------- what grows, what was left
// The rooms beside the way: one subject each, then green.
const ROOMS = [
  [['sarcophagus', 0, 0, 1], ['ivy', -1.3, -0.5, 1], ['bones', 1.0, 0.9, 1], ['grass_a', 1.5, -0.3, 1]],
  [['column_broken', -0.8, -0.3, 1], ['column', 1.0, -0.6, 1], ['rubble_a', 0.2, 0.7, 0.9], ['ivy', -1.1, 0.5, 1]],
  [['tree_red', 0, 0, 0.95], ['ivy', 0.9, 0.4, 1.1], ['bush_dark', -1.1, 0.1, 1], ['fern_green', 0.2, 0.8, 0.9]],
  [['statue_headless', 0, -0.2, 1], ['ivy', -0.9, 0.3, 1], ['rubble_b', 1.0, 0.5, 1], ['grass_b', 0.3, 0.9, 1]],
  [['ruin_corner', 0, 0, 1], ['chair', 0.3, 0.9, 1], ['ivy', -1.4, 0.2, 1], ['bundle', 1.1, 0.8, 1]],
  [['tree_dead_b', 0, 0, 0.95], ['ivy', -1.0, 0.4, 1], ['grave_b', 1.2, 0.3, 1], ['grave_a', 1.9, -0.2, 0.95]],
  [['column_fallen', 0, 0, 1], ['fern_green', -1.2, 0.6, 0.9], ['ivy', 1.3, -0.5, 1.1], ['rubble_b', 0.6, 0.8, 1]],
  [['cage', 0, 0, 1], ['bones', -0.3, 0.7, 1], ['ivy', 1.0, 0.1, 1], ['skulls', -1.3, 0.1, 0.9]],
  [['bush_dark', 0, 0, 1.2], ['ivy', 1.3, 0.3, 1.15], ['ivy', -1.2, 0.5, 1], ['bush_red', 0.6, 0.9, 0.85]],
];
function annexes(d, C, splat) {
  const { r, b } = d; let bag = r.shuffle(ROOMS), n = 0; const at = [];
  for (let k = 0; k < 150 && n < 11; k++) {
    const x = r.range(b.minX + 1, b.maxX - 1), z = r.range(b.minZ + 2.5, b.maxZ - 4), l = d.toLane(x, z); if (l < 3 || Math.hypot(x - C.x, z - C.z) < C.r + 0.6 || at.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.9) || d.depth(x, z) < 0.9) continue;
    if (!bag.length) bag = r.shuffle(ROOMS); if (d.group(bag.pop(), x, z, 1, 0, 0, 1, { mirror: r.chance(0.5), k: r.range(0.95, 1.08) }) > 1) { at.push([x, z]); n++; splat.dab(x, z, r.range(1.3, 2.1), 1, 0.9, d.noise, 1.2, r.range(0, 3)); }
  }
  for (let k = 0; k < 90 && d.props.length < 112; k++) { const x = r.range(b.minX + 0.8, b.maxX - 0.8), z = r.range(b.minZ + 2, b.maxZ - 4); if (d.toLane(x, z) < 2.7 || Math.hypot(x - C.x, z - C.z) < C.r) continue; const p = d.put(r.pick(['ivy', 'ivy', 'bush_dark', 'fern_green', 'grass_b', 'ivy', 'fern_bronze', 'bush_dark', 'rubble_b', 'grass_a']), x, z, { gap: 0.6, s: r.range(0.9, 1.25) }); if (p && r.chance(0.6)) splat.dab(x, z, r.range(0.9, 1.6), r.chance(0.75) ? 1 : 3, 0.85, d.noise); }
}

function ivy(d, splat) {
  const { r } = d; overgrow(d, splat);
  // roots and creepers come out under the edges that look at us
  for (let i = r.int(0, 6); i < d.rim.length; i += r.int(5, 13)) { const q = d.rim[i]; if (q.nz > 0.62 && Math.abs(q.x) < d.W / 2 - 1 && q.z < d.b.maxZ - 5) { const s = r.range(0.85, 1.2); d.hang(r.chance(0.5) ? 'roots_hang' : 'ivy_hang', q.x, q.z, Math.atan2(q.nx, q.nz), { y: -1.72 * s, s }); } }
  for (const w of d.walls) if (w.h > 2.3 && w.path.length > 4 && r.chance(0.3)) { const k = r.int(1, w.path.length - 2), a = w.path[k - 1], q = w.path[k + 1], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1; let nx = -(q[1] - a[1]) / l, nz = (q[0] - a[0]) / l; if (nz < 0) { nx = -nx; nz = -nz; } if (nz > 0.6) d.hang(r.pick(['cloth_nailed', 'chains', 'plaque_eye']), w.path[k][0] + (nx * w.t) / 2, w.path[k][1] + (nz * w.t) / 2, Math.atan2(nx, nz), { y: r.range(0.5, 0.8) }); }
  // a narrow place has few walls: green comes over the edge instead
  for (let k = 0; k < 500 && d.props.length < 72; k++) { const q = d.rim[r.int(0, d.rim.length - 1)], o = r.range(0.25, 0.7), x = q.x - q.nx * o, z = q.z - q.nz * o; if (Math.abs(z) < d.L / 2 - 2.5 && d.put(r.pick(['ivy', 'ivy', 'grass_a', 'fern_green', 'rubble_b', 'grass_b', 'fern_bronze', 'bones']), x, z, { gap: k < 250 ? 0.6 : 0.4, s: r.range(0.8, 1.15) })) splat.dab(x, z, r.range(0.6, 1), 1, 0.75, d.noise); }
}

function small(d, C) {
  const { r } = d, lane = d.lanes[0];
  for (let s = 2; s < lane.total - 3; s += r.range(1.6, 3.4)) { const q = d.at(s / lane.total), k = r.sign(), o = r.range(0.6, 1.02) * q.w; d.put(r.pick(['grass_a', 'grass_b', 'rubble_b', 'grass_a', 'bones', 'grass_b']), q.x + q.nx * k * o, q.z + q.nz * k * o, { gap: 0.9, s: r.range(0.7, 0.95) }); }
  for (let k = 0; k < 6; k++) { const a = r.range(0, TAU), q = Math.sqrt(r.next()) * C.r * 0.9; d.put(r.pick(['grass_a', 'grass_b', 'rubble_b', 'bones']), C.x + Math.cos(a) * q, C.z + Math.sin(a) * q, { gap: 1.1, s: r.range(0.75, 1) }); }
  for (let k = 0; k < 8; k++) { const q = d.at(r.range(0.05, 0.95)), x = q.x + r.range(-2.4, 2.4), z = q.z + r.range(-1, 1); if (d.depth(x, z) > 1.3) d.decal(r.pick(['cracks', 'moss', 'moss_2', 'cracks_2', 'leaves_brown', 'moss']), x, z, r.range(1.8, 3.2), { alpha: r.range(0.55, 0.9) }); }
}
// ---------------------------------------------------------------- the brush: bare stone where one walks, green everywhere else
function paving(d, C) {
  const { noise } = d, P = new Field(d.b.minX - 1, d.b.minZ - 1, d.b.maxX + 1, d.b.maxZ + 1, 0.4); P.d.fill(4);
  for (const l of d.lanes) P.ribbon(l.filter((_, i) => i % 3 === 0 || i === l.length - 1).map((q) => [q[0], q[1], q[2] * 0.8]));
  P.add(disc(C.x, C.z, C.r * 0.8), 0.6);
  return new Splat(d.b, 4).fill((x, z, o) => {
    const e = -d.F.at(x, z), n = noise(x, z, 1.9), n2 = noise(x, z, 0.7, 1), n3 = noise(x, z, 4.4, 2), wild = smoothstep(0.1, 1.5, P.at(x, z) + n * 0.5);
    const grass = clamp(smoothstep(0.62 - 0.5 * wild, 0.98 - 0.3 * wild, n * 0.8 + n2 * 0.35 + 0.18) * 0.95 + (1 - smoothstep(0.05, 0.6, e + n * 0.35)) * 0.4), dirt = smoothstep(0.5, 0.95, -n3 + n2 * 0.25) * (0.25 + 0.45 * wild), leaves = smoothstep(0.6, 1, noise(x, z, 2.6, 4)) * 0.5 * wild;
    o[1] = grass; o[2] = dirt * (1 - grass); o[3] = leaves * (1 - grass) * (1 - dirt); o[0] = Math.max(0.05, 1 - o[1] - o[2] - o[3]);
  });
}
