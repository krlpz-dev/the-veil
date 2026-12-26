// Walls as polylines: arcs, straight runs, and the scissors that keep them on the floor, off the ways and out of the way of the eye.
import { exact as Math } from '../core/exact.js';
import { lerp, clamp } from '../core/mathx.js';

export const arc = (x, z, q, a0, da, n) => { const m = n || Math.max(3, Math.ceil((Math.abs(da) * q) / 0.45)), p = []; for (let k = 0; k <= m; k++) { const a = a0 + (da * k) / m; p.push([x + Math.cos(a) * q, z + Math.sin(a) * q]); } return p; };
export const line = (x0, z0, x1, z1, step = 0.5) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step)), p = []; for (let i = 0; i <= n; i++) p.push([lerp(x0, x1, i / n), lerp(z0, z1, i / n)]); return p; };

// How much of the ways a wall of this height would hide from the lens.
export function veil(d, path, h) {
  let n = 0; const deep = h * 1.11;
  for (const s of d.samples) for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]); if (s[0] < lo || s[0] >= hi) continue;
    const z = a[1] + ((b[1] - a[1]) * (s[0] - a[0])) / (b[0] - a[0] || 1e-6); if (s[1] < z && s[1] > z - deep) { n += s[2]; break; }
  }
  return n;
}
// Builds only the parts of a wall that stand on the floor and leave the way free; lowers what would hide it.
export function clipped(d, path, o = {}) {
  const t = o.t ?? 0.42, out = []; let run = [];
  const flush = () => {
    let l = 0; for (let i = 1; i < run.length; i++) l += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]);
    if (l > (o.min ?? 0.9)) { let h = o.h ?? 0.9; if (h > 1.15 && (!o.tall || d.bare) && veil(d, run, h) > (d.bare ? 0 : 2)) h = Math.min(h, d.r.range(0.85, 1.1)); out.push(d.wall(run, { ...o, h, t })); } run = [];
  };
  const ok = (x, z) => d.clear(x, z, t / 2 + 0.09 + (o.air ?? 0)) && (o.edge || d.depth(x, z) > t * 0.35) && !d.bumps(x, z, 0.12, 0.7); let last = path[0];
  for (const p of path) { // where a path leaps (the outside of a sharp bend), what lies between is looked at as well
    const n = Math.max(1, Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / 0.6)); for (let i = 1; i <= n; i++) { const q = i === n ? p : [lerp(last[0], p[0], i / n), lerp(last[1], p[1], i / n)]; if (ok(q[0], q[1])) run.push(q); else flush(); } last = p;
  }
  flush(); return out;
}

// Where two pieces of masonry leave a hole narrower than a man between two places where one can stand, their stones have fallen into it:
// there is a passage or there is none.
export function mend(d) {
  const { r } = d, S = d.solids.slice(), n = S.length, B = new Float32Array(n * 4), stone = S.map((s) => s.wall !== undefined || s.arch !== undefined), seen = [];
  S.forEach((s, i) => { const x = s.x1 ?? s.x, z = s.z1 ?? s.z, x2 = s.x2 ?? x, z2 = s.z2 ?? z; B[i * 4] = Math.min(x, x2) - s.r; B[i * 4 + 1] = Math.max(x, x2) + s.r; B[i * 4 + 2] = Math.min(z, z2) - s.r; B[i * 4 + 3] = Math.max(z, z2) + s.r; });
  const free = (x, z, m) => { for (let i = 0, k = 0; i < n; i++, k += 4) { if (B[k] > x + m || B[k + 1] < x - m || B[k + 2] > z + m || B[k + 3] < z - m) continue; const q = nearestOn(x, z, S[i]); if (Math.hypot(q[0] - x, q[1] - z) - S[i].r < m) return false; } return true; };
  const room = (x, z, a, b) => { for (const e of [0.55, 0.8, 1.1]) for (const f of [0, -0.3, 0.3]) { const p = x + a * e - b * f, q = z + b * e + a * f; if (free(p, q, 0.32) && d.depth(p, q) > 0.25) return true; } return false; };
  const look = (s, x, z) => {
    const m = 0.68 + s.r;
    for (let i = 0, k = 0; i < n; i++, k += 4) {
      if (B[k] > x + m || B[k + 1] < x - m || B[k + 2] > z + m || B[k + 3] < z - m || !stone[i]) continue; const o = S[i]; if (o.wall === s.wall && o.arch === s.arch) continue;
      const q = nearestOn(x, z, o), l = Math.hypot(q[0] - x, q[1] - z), gap = l - s.r - o.r; if (gap < 0.36 || gap > 0.68) continue;
      const ux = (q[0] - x) / l, uz = (q[1] - z) / l, mx = x + ux * (s.r + gap / 2), mz = z + uz * (s.r + gap / 2);
      if (!free(mx, mz, gap / 2 - 0.03) || seen.some((h) => Math.hypot(h[0] - mx, h[1] - mz) < h[2])) continue;
      const hole = d.clear(mx, mz, 0.36) && d.depth(mx, mz) > 0.2 && room(mx, mz, -uz, ux) && room(mx, mz, uz, -ux); seen.push([mx, mz, hole ? 0.75 : 0.12]); if (hole) d.set('rubble_a', mx, mz, { force: true, s: r.range(0.68, 0.8) });
    }
  };
  S.forEach((s, i) => { if (!stone[i]) return; if (s.type === 'seg') { look(s, s.x1, s.z1); look(s, s.x2, s.z2); } else look(s, s.x, s.z); });
}
function nearestOn(x, z, s) { // the nearest point of the axis of something solid
  if (s.type !== 'seg') return [s.x, s.z]; const dx = s.x2 - s.x1, dz = s.z2 - s.z1, t = clamp(((x - s.x1) * dx + (z - s.z1) * dz) / (dx * dx + dz * dz || 1e-9)); return [s.x1 + dx * t, s.z1 + dz * t];
}

// Plants keep to the stones: in some places they swallow the walls, in others they leave them bare. Nothing in the middle.
export function overgrow(d, splat, green = 1, dead = 3) { // the two layers of the brush that go with it
  const { r } = d;
  for (const w of d.walls.slice()) {
    let run = r.range(0.1, 0.8);
    for (let i = 1; i < w.path.length; i++) {
      const a = w.path[i - 1], q = w.path[i], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1; run -= l; if (run > 0) continue;
      const thick = d.noise(q[0], q[1], 5, 9) > -0.12; run = thick ? r.range(0.55, 1.25) : r.range(1.6, 3.4);
      let nx = -(q[1] - a[1]) / l, nz = (q[0] - a[0]) / l; if (nz < 0) { nx = -nx; nz = -nz; }
      const front = nz > 0.45, half = w.t / 2;
      if (thick && w.h > 1.7 && front) { d.hang('ivy_wall', (a[0] + q[0]) / 2 + nx * half, (a[1] + q[1]) / 2 + nz * half, Math.atan2(nx, nz), { s: clamp((w.h * (1 - w.ruin * 0.45)) / 1.95, 0.75, 1.5) }); continue; }
      if (thick && w.h < 1.3 && w.h > 0.5 && r.chance(0.42)) { d.put('ivy', q[0], q[1], { y: Math.max(0.25, w.h * (1 - w.ruin * 0.5) - 0.22), gap: 0.45, s: r.range(0.75, 1), any: true, over: true }); continue; }
      const k = d.depth(q[0] + nx * 0.7, q[1] + nz * 0.7) > 0.3 ? 1 : -1, o = half + r.range(0.12, 0.4), id = thick ? r.pick(['ivy', 'ivy', 'ivy', 'bush_dark', 'fern_green', 'ivy', 'bush_red']) : r.pick(['grass_a', 'fern_bronze', 'grass_b', 'rubble_b', 'fern_green', 'ivy']);
      const p = d.put(id, q[0] + nx * k * o, q[1] + nz * k * o, { gap: 0.45, s: r.range(0.85, 1.25) }); if (p && id !== 'rubble_b') splat.dab(p.x, p.z, r.range(0.7, 1.2), r.chance(0.8) ? green : dead, 0.8, d.noise);
    }
  }
}
