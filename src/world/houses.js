// The houses of the village: where their walls are, what is inside when the roof is gone, and what burns there.
import { exact as Math } from '../core/exact.js';
import { line, clipped } from './masonry.js';
import { shape } from './shapes.js';
import { COT } from './draft.js';

const WHOLE = /^(cottage|cottage_burnt|roof_down|house_\w+|furnace_\w+)$/;
export const isHouse = (id) => WHOLE.test(id);
// The four corners of a house on the ground: the one nearest to us, its right, the far one, its left.
export const corners = (p) => { const m = p.flip ? -p.s : p.s, q = shape(p.id).box.map(([a, c]) => [p.x + a * m, p.z + c * p.s]); return p.flip ? [q[0], q[3], q[2], q[1]] : q; };
export const middle = (p) => { const q = corners(p); return [(q[1][0] + q[3][0]) / 2, (q[0][1] + q[2][1]) / 2]; };

// The two walls that look at us. fn(a, b, nx, nz, l): from one end to the other, where it looks, how long it is.
export const faces = (c, fn) => { for (const [a, b] of [[c[3], c[0]], [c[0], c[1]]]) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), k = dx > 0 ? 1 : -1; fn(a, b, (-dz / l) * k, (dx / l) * k, l); } };

// Behind a house, a small thing would show its top over the wall, as if it lay on the roof. How high the wall that hides a point of the ground is, seen from us: 0 when nothing does.
export function behindWalls(d, x, z) {
  let most = 0;
  for (const p of d.props) {
    if (!isHouse(p.id) || p.z < z || Math.abs(p.x - x) > 3.2) continue; const c = corners(p), tall = p.id === 'roof_down' ? 1.6 : /^(house|furnace)_/.test(p.id) ? 3.6 : 3;
    for (let i = 0; i < 4; i++) { const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4], k = (x - ax) / (bx - ax || 1e-6); if (k < -0.06 || k > 1.06) continue; const f = az + (bz - az) * k; if (f > z) most = Math.max(most, tall * p.s - (f - z) / COT); }
  }
  return most;
}

// A house that is still on fire: heaps of it in several places, and one column of smoke.
export function hearth(d, x, z, s = 1, k = 1) {
  const { r } = d, m = r.sign(), at = (a, b) => [r2(a * m * s), r2(b * s)], fire = (a, b, y, size) => { const [u, v] = at(a, b); return [u, y, v, size]; };
  d.light('camp', x, z, { y: 0.5, up: 1.3, radius: 8.6 * k, intensity: 1.7 * k, size: 1.25 * k, also: [fire(0.95, -0.35, 0.35, 0.95 * k), fire(-0.9, -0.1, 0.4, 0.75 * k), fire(0.15, -0.95, 1.15, 0.7 * k), fire(-0.35, 0.75, 0.25, 0.6 * k)] });
  d.smoke(x + 0.1, z - 0.3, { y: 1.1, w: 1.1 * k, h: 9.5, k: 0.8, hot: 1 });
}
const r2 = (v) => Math.round(v * 100) / 100;


// Four walls and nothing over them: { x, z: the middle, w, h: half of its width and of its depth, a: how it is turned, side: 1 or -1, which end is the far one from the way }.
export const roomAt = (q) => { const c = Math.cos(q.a), s = Math.sin(q.a); return (u, v) => [q.x + u * c - v * s, q.z + u * s + v * c]; };
// Its walls: the far ones are high, the near ones are down to the field stones.
// open: nothing is left of the front.
export function walls(d, q, { open = false, ...o } = {}) {
  const n = roomAt(q), W = (a, b, c, e, h, ruin) => clipped(d, line(...n(a, b), ...n(c, e), 0.4), { h, ruin, t: 0.46, min: 0.5, edge: true, tall: true, ...o }), { w, h } = q;
  return { back: W(-w, -h, w, -h, 2.3, 0.42), left: W(-w, -h, -w, h, 1.5, 0.55), right: W(w, -h, w, h, 1.5, 0.55), front: open ? null : W(-w, h, w, h, 0.5, 0.5) };
}
const INSIDE = [
  [['bed', -0.62, -0.45], ['chair', -0.2, -0.62], ['cradle', -0.7, 0.25], ['timbers', 0.62, -0.42]], [['table', 0.5, -0.4], ['chair', 0.24, -0.55], ['bowls', 0.52, -0.02], ['barrel_burnt', -0.68, -0.62], ['beam', -0.55, 0.2]],
  [['loom', -0.55, -0.45], ['bench', 0.5, -0.5], ['bundle', 0.65, 0.1], ['ash_heap', -0.5, 0.35]], [['chimney', 0.5, -0.62], ['pot', 0.62, 0.15], ['timbers', -0.55, -0.4], ['ash_heap', 0.05, -0.55]],
];
export function furnish(d, q, splat) {
  const { r } = d, n = roomAt(q), m = q.side; splat.dab(q.x, q.z, 3, 2, 0.75, d.noise, 1.15, q.a); splat.dab(q.x, q.z, 1.9, 0, 0.55, d.noise, 1.2, q.a);
  walls(d, q); for (const [id, u, v] of r.pick(INSIDE)) d.put(id, ...n(u * m * q.w, v * q.h), { gap: 0.3, hide: 10, s: r.range(0.92, 1.02), flip: undefined });
  d.decal('ash', ...n(0.3 * m, -0.3), 2.4, { alpha: 0.8 }); d.decal('cracks', ...n(-0.5 * m, 0.4), 1.7, { alpha: 0.6 }); if (r.chance(0.6)) d.smoke(...n(0.6 * m * q.w, -0.7 * q.h), { y: 0.4, w: 0.6, h: 6.5, k: 0.55, hot: 0.4 });
}

// Lengths of a fence, one after the other, along the edge of the way: what they had round their gardens.
export const rail = (d, x, z, n, k, o = {}) => { let m = 0; for (let i = 0; i < n; i++) if (d.put('fence', x + k * 1.16 * i, z + 0.64 * i, { gap: 0.25, s: 1, flip: k > 0, hide: 12, ...o })) m++; return m; };
