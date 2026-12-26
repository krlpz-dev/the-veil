// Four walls across the way, with a doorway to the south and another to the north: a house whose roof is gone, a hall, a church. Before the land is cut the way is made straight there.
//   o: w, h      half of its width and of its depth       often    how many times out of one there is room for it and it is there
//      off       how far aside its middle can be          jamb     from the middle of a doorway to its jamb
//      high      [south, north, sides]: how high the walls are       paved    the layer of its floor       ruin    how much of the sides is gone
// Returns { x, z, w, h, s, n: where the way goes in and out, stands(splat) }, or null.
import { exact as Math } from '../core/exact.js';
import { slab } from './geom.js';
import { clamp, smoothstep } from '../core/mathx.js';

const REST = 0.7, BEND = 3.6;                                                    // metres on both sides of it where the way is straight, and those it takes to be itself again
export function across(d, C, F, { w, h, often = 1, off = [0.5, 1.1], jamb = 1.3, high = [0.75, 2.5, 1.5], paved, ruin = 0.12 }) {
  const { r } = d; if (!r.chance(often)) return null; const l = d.lanes[0], edge = d.W / 2 - w - 0.6; let best = null, bv = 1e9;
  for (let z = d.entry.z - h - 3.6; z > (d.lanes[1]?.[0][1] ?? d.exits[0].z + 1) + h + REST + 2; z -= 0.4) {
    const on = l.filter((q) => Math.abs(q[1] - z) < h + REST), x = clamp(on.reduce((a, q) => a + q[0], 0) / on.length, -edge, edge); if (Math.hypot(x - C.x, z - C.z) < C.r + h + 0.7) continue;
    const v = Math.max(...on.map((q) => Math.abs(q[0] - x))) + r.next() * 0.6; if (v < bv && v < 2.4) { bv = v; best = { x, z }; }
  }
  if (!best) return null; const { x: a, z } = best, t = 0.4, x = clamp(a + r.sign() * r.range(...off), -edge, edge); let s = 0;
  l.forEach((q, i) => { const k = 1 - smoothstep(h + REST, h + REST + BEND, Math.abs(q[1] - z)); q[0] += (a - q[0]) * k; if (i) s += Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]); q.s = s; }); l.total = s; F.ribbon(l.filter((q) => Math.abs(q[1] - z) < h + REST + BEND + 1).map((q) => [q[0], q[1], 1.7]));
  F.cut(slab(0, z, d.W, h + 0.55), 0.25); F.add(slab(x, z, w - 0.1, h + 0.2, 0, 0.1), 0.02); for (const k of [1, -1]) F.add(slab(a, z + k * (h + 0.6), jamb + 0.45, 1.3), 0.2);
  return { x, z, w, h, a, stands(splat) {
    const W = (x1, z1, x2, z2, o) => d.wall([[x1, z1], [x2, z2]], { t, ruin: 0, ...o }), [south, north, sides] = high; d.keep.push([x, z, 0.1]); splat.dab(x, z, Math.max(w, h) * 1.05, paved, 0.75, null, 1);
    for (const [k, H] of [[1, south], [-1, north]]) { W(x - w, z + k * h, a - jamb - t / 2, z + k * h, { h: H }); W(a + jamb + t / 2, z + k * h, x + w, z + k * h, { h: H }); } for (const k of [-1, 1]) W(x + k * w, z + h, x + k * w, z - h, { h: sides, ruin }); d.decal('stain', x + r.range(-1, 1), z + 0.4, 1.6, { alpha: 0.6 });
  } };
}
