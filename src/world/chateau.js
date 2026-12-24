// The castle of the scholars, from as near as one can come: a forecourt under the snow, and a door five times as high as it needs to be. Nobody stands there.
// It is a place of the cliffs, for its sheet of pictures and its mist. The door itself: src/game/gate.js.
import { clamp, smoothstep } from '../core/mathx.js';
import { Draft } from './draft.js';
import { slab } from './geom.js';
import { clipped } from './masonry.js';
import { Splat } from './splat.js';

export const GATE = { w: 3.2, h: 4.7 };                                             // metres
const T = 1.1, HIGH = 7.2;

export function chateau(node, meta) {
  const d = new Draft(node, meta, 20, 33), { r, b } = d, zw = b.minZ + 8.5, x0 = r.range(1.2, 2.6) * r.sign(), C = { x: 0, z: zw + 6.2, r: 5, side: r.sign() }; d.scene = 'chateau'; d.snow = 1; d.abyss = true; d.earth = 1; d.sea = C.side; d.limit = 126;

  // 1. a way that comes out of the mist, and the forecourt
  d.lane([[x0, b.maxZ - 2.4, 1.8], [x0, b.maxZ - 6, 1.8], [x0 * 0.7, zw + 13.5, 2], [0, zw + 9, 2.6], [0, zw + 4, 2.4], [0, zw, 1.6], [0, zw - 2.2, 1.6]]);
  d.entry = { x: x0, z: b.maxZ - 5.2, yaw: Math.PI }; const e = node.exits[0] || { next: 'solitude' }; d.exits.push({ x: 0, z: zw - 1.1, r: 0.9, side: 'only', next: e.next, to: e.to }); d.clearings.push({ x: C.x, z: C.z, r: C.r });
  const F = d.field(); F.add(slab(0, zw + 4.6, 7.6, 5.4, 0, 1.4), 0.6); F.rough(d.noise, 0.16, 1.7); F.ribbon(d.lanes[0]); F.add(slab(0, zw - 1.2, 2, 2.2, 0, 0.1), 0.05);
  d.land(F, 0.05); for (const [x, z, q] of [[x0, d.entry.z, 1.7], [0, zw - 0.5, 1.6], [0, zw + 1.8, 2], [0, zw + 4.6, 1.6]]) d.reserve(x, z, q);

  // 2. the wall, and the door in it
  d.arch(0, zw, 0, { w: GATE.w, h: HIGH, t: T, crown: GATE.h }); d.marks.gate = { x: 0, z: zw, w: GATE.w, h: GATE.h, solid: d.solids.length };
  d.bar(-GATE.w / 2, zw, GATE.w / 2, zw, 0.32, GATE.h); d.landmark = { x: 0, z: zw + 1.2 };
  for (const k of [-1, 1]) {
    d.wall([[k * GATE.w / 2, zw], [k * 10.4, zw]], { h: HIGH, t: T, trim: 0.5 });
    for (const u of [3.3, 6.6]) d.wall([[k * u - 0.42, zw + 0.55], [k * u + 0.42, zw + 0.55], [k * u + 0.42, zw + 1.25], [k * u - 0.42, zw + 1.25]], { h: HIGH - 0.9, t: 0.6, closed: true });      // what holds the wall up
    d.put('statue_veiled', k * 4.95, zw + 1.35, { gap: 0.1, flip: k < 0, s: 1.05, hide: 60 });
  }
  const p = d.rim.filter((q) => q.nz > -0.3 && q.z > zw + 2.6 && Math.abs(q.x) > 3); let run = [], last = null; const flush = () => { if (run.length > 3) clipped(d, run, { edge: true, h: r.range(0.6, 0.8), t: 0.5, ruin: r.range(0.1, 0.35), min: 1 }); run = []; };
  for (const q of p) { if (last && (q.i - last.i > 1 || r.chance(0.08))) flush(); run.push([q.x - q.nx * 0.28, q.z - q.nz * 0.28]); last = q; } flush();

  // 3. snow over the stones, swept by those who came this far
  const { noise, A } = d, splat = d.splat = new Splat(d.b, 4).fill((x, z, o) => { const n = noise(x, z, 2.4), t = 1 - smoothstep(0.6, 1.5, A.at(x, z) + n * 0.3); o[1] = clamp(t * 0.9); o[2] = clamp(smoothstep(0.1, 0.7, noise(x, z, 3.2, 5)) * 0.8 * (1 - t)); o[0] = Math.max(0.04, 1 - o[1] - o[2]); o[3] = 0; });
  d.first('hawthorn', [0.8, 0.95, 0.65].flatMap((u) => [0.1, 0.4, -0.2].map((v) => [C.side * C.r * u, C.z + C.r * v])), { s: 1.1, flip: C.side > 0, gap: 0.2, hide: 60, exact: true });
  for (let i = 0; i < 16; i++) { const x = r.range(-7, 7), z = zw + r.range(1.4, 10); if (d.depth(x, z) > 0.5 && Math.abs(x) > 1.9) d.put(r.pick(['grass_a', 'grass_b', 'boulders_b', 'heather']), x, z, { gap: 0.9, s: r.range(0.55, 0.85) }); }
  splat.dab(0, zw + 1.6, 1.8, 1, 0.8, noise, 1.2); return d;
}
