// The tracks in the snow. The first of these places is on his way like any other wood: somebody has left the path there, and has bled. The others are only reached by whoever follows, one clearing after the other: darker each time, and what has walked there takes longer and longer steps.
// Whoever follows can turn back in every one of them: the way out is behind him, where he has come in. What is there, and what comes after: src/game/tracks.js.
//   node.deep         0 the wood, then 1, 2, 3
//   exits             those of the wood, then one with `trail`, that follows the tracks; in a clearing: `trail`, except in the last one, and the way back, `back`
//   marks.tracks      { deep, prints: [x, z, yaw, half length], gift: { x, z } }
import { exact as Math } from '../core/exact.js';
import { lerp } from '../core/mathx.js';
import { Draft } from './draft.js';
import { backRow, frame, fringe, greatTrees, ground, groups, shade, way } from './foret.js';
import { oval, slab } from './geom.js';

export const LAST = 3;                                                              // the clearing where they stop
const STEP = [0.82, 1.05, 1.45, 1.95], FOOT = [0.19, 0.25, 0.35, 0.48], WIDE = [0.13, 0.17, 0.24, 0.33];       // metres from one print to the next; half its length; how far from the line it falls
const NIGHT = [1.45, 1.05, 0.66, 0.4], NEAR = [1, 0.93, 0.8, 0.68], ROUND = [4.2, 3.9, 4.1, 5.1];                 // what is left of the night's light, and of his own; radius of the clearing
const SENT = ['abomination', 'longues', 'gueule'], HURT = 0.55;                      // what is lying there, and what is left of it
const r2 = (v) => Math.round(v * 100) / 100;

export function traces(node, meta) {
  const deep = node.deep || 0, d = deep ? new Draft(node, meta, 17, deep === LAST ? 28 : 25) : new Draft(node, meta, 20, (l) => l.range(35, 39)), { r, b } = d; d.scene = 'traces'; d.snow = 1; d.limit = 118; d.quiet = true; d.dead = 1; d.mood = { night: NIGHT[deep], glow: NEAR[deep], near: NEAR[deep] };
  const F = d.field(), C = deep ? clearing(d, node, deep) : wood(d, node), trail = d.trail; for (const l of d.lanes) F.ribbon(l.filter((_, i) => i % 2 === 0 || i === l.length - 1));
  F.add(oval(C.x, C.z, C.r * 1.08, C.r * 0.98, r.range(-0.4, 0.4)), 1.2); F.rough(d.noise, 0.4, 3).rough(d.noise, 0.12, 0.9, 1); F.cut(slab(0, (deep ? b.maxZ : d.entry.z + 4) + 2.8, d.W, 5), 0.5); F.cut(slab(0, b.minZ - 2.3, d.W, 5), 0.5); d.land(F); d.reserve(d.entry.x, d.entry.z, 1.7); d.open();
  const splat = (d.splat = ground(d)), prints = steps(d, trail, deep); d.marks.tracks = { deep, prints }; bleeds(d, trail, deep);
  if (deep) { const s = r.sign(), g = { x: r2(C.x + s * (deep === LAST ? 0.2 : 1.25)), z: r2(C.z + (deep === LAST ? 0.95 : -0.2)) }; d.marks.tracks.gift = g; d.alone(g.x, g.z, 0.55); d.landmark = { x: C.x, z: C.z - 0.4 }; (deep === LAST ? lair : body)(d, C, g, s); }
  else d.landmark = { x: C.x, z: C.z };
  greatTrees(d, deep ? 1.15 : 1); groups(d); backRow(d); fringe(d); frame(d); shade(d, splat); return d;
}

// The path, and the tracks that leave it on the side where the wood opens.
function wood(d, node) {
  const C = way(d, 'sentier', { radius: { [node.kind]: ROUND[0] }, calm: 0.7 }), { r, b } = d, l = d.lanes[0], s = C.side, x = s * (d.W / 2 - 0.9), z = C.z - r.range(1.4, 2.8), i = l.findIndex((q) => q[1] < C.z + C.r * 0.45), q = l[i < 0 ? l.length >> 1 : i], e = node.exits[0];
  const t = d.lane([[q[0], q[1], 1.6], [lerp(q[0], x, 0.45), lerp(q[1], z, 0.35), 1.7], [x - s * 1.6, z, 1.6], [x + s * 1.6, z - 0.3, 1.5]]); d.exits.push({ x: r2(x), z: r2(z), r: 1.25, side: 'trail', next: e.next, to: e.to, trail: true });
  d.trail = [...l.slice(6, Math.max(7, i)), ...t]; void b; return C;
}
// A round clearing, and the wood shut all round it.
function clearing(d, node, deep) {
  const { r, b } = d, e = node.exits[0], zi = b.maxZ - 7.2, back = b.maxZ - 3.3, C = { x: r.range(0.4, 1.4) * r.sign(), z: b.minZ + (deep === LAST ? 10.2 : 10), r: ROUND[deep], side: r.sign() }, x0 = r.range(-1, 1), end = deep === LAST;
  const pts = [[x0, b.maxZ + 1, 1.5], [x0, zi, 1.6], [lerp(x0, C.x, 0.7), C.z + C.r * 0.8, 1.7], [C.x - C.side * 0.6, C.z + 0.6, 1.8]], xo = -Math.sign(C.x) * r.range(1.5, 3); if (!end) pts.push([lerp(C.x, xo, 0.6), C.z - C.r, 1.6], [xo, b.minZ + 4.4, 1.6], [xo, b.minZ - 1, 1.5]);
  d.trail = d.lane(pts); d.entry = { x: d.at(d.uAt(zi)).x, z: zi, yaw: Math.PI }; d.clearings.push(C); const g = d.at(d.uAt(back)); if (!end) d.exits.push({ x: d.at(d.uAt(b.minZ + 4.4)).x, z: b.minZ + 4.4, r: 1.4, side: 'trail', next: e.next, to: e.to, trail: true });
  d.exits.push({ x: g.x, z: back, r: 1.35, side: 'back', next: e.next, to: e.to, back: true, out: [0, 1] }); return C;
}
// One foot, then the other. They come in where he does, and do not always go straight.
function steps(d, lane, deep) {
  const out = [], { r } = d; let s = 0, k = 1, [px, pz] = lane[0]; for (const [x, z] of lane) {
    s += Math.hypot(x - px, z - pz); const yaw = Math.atan2(x - px, z - pz); px = x; pz = z; if (s < STEP[deep]) continue; s = r.range(-0.08, 0.08) * STEP[deep]; k = -k;
    const o = WIDE[deep] * k; if (Math.abs(z) < d.L / 2 - 1) out.push([r2(x + Math.cos(yaw) * o), r2(z - Math.sin(yaw) * o), r2(yaw + r.range(-0.12, 0.12) + k * 0.12), r2(FOOT[deep] * r.range(0.94, 1.06))]);
  } return out;
}
// It loses more of it as it goes.
function bleeds(d, lane, deep) {
  const { r } = d; let s = 2; for (let i = 6; i < lane.length; i++) { s -= 0.5; if (s > 0) continue; s = r.range(2.6, 5.2) - deep * 0.4; const [x, z] = lane[i]; if (Math.abs(z) < d.L / 2 - 1.5) d.bleed({ x: x + r.range(-0.35, 0.35), z: z + r.range(-0.3, 0.3), r: r.range(0.07, 0.12) + deep * 0.03 }); }
}
// Somebody it has met, or carried that far.
function body(d, C, g, s) {
  const { r } = d, p = d.put(d.node.deep > 1 ? 'corpse_pile' : 'corpse_lying', C.x + s * 0.35, C.z - 0.35, { s: 1, gap: 0.1, flip: s < 0, hide: 60 }) || d.put('corpse_lying', C.x, C.z - 0.9, { s: 1, gap: 0.1, hide: 60 }); if (!p) return; d.bleed({ x: p.x, z: p.z + 0.1, r: 0.5 }); d.bleed({ x: p.x - s * 0.7, z: p.z + 0.35, r: 0.3 });
  d.put(r.pick(d.node.deep > 1 ? ['bones', 'skulls'] : ['bundle', 'shoes', 'bag']), p.x - s * 1.5, p.z + r.range(-0.5, 0.6), { gap: 0.2, hide: 40 });
}
// It lies on what it has taken away.
function lair(d, C) {
  const { r } = d, x = r2(C.x), z = r2(C.z); d.spawns.push({ type: SENT[r.int(0, SENT.length - 1)], x, z, yaw: r2(Math.PI + r.range(-0.8, 0.8)), group: 0, trigger: 'sight', weapon: null, pose: 'lie', lairs: HURT }); d.bleed({ x, z: z + 0.3, r: 0.85 }); d.bleed({ x: x + 0.7, z: z - 0.4, r: 0.5 });
  for (const [a, q] of [[1.9, 3.1], [4.2, 3.3], [5.5, 2.9]]) d.put(r.pick(['bones', 'corpse_lying', 'skulls']), x + Math.sin(a) * q, z + Math.cos(a) * q, { gap: 0.2, hide: 40 });
}
