// What goes up beside the way: banks, faces of rock, the meadow above. One height for every CELL metres, over all that the lens can see of a place.
// It is drawn by gfx/crag.js; it stops the light and the bodies; things stand on it. The way itself stays flat: nobody walks up there.
import { clamp, lerp, smoothstep } from '../core/mathx.js';
import { nearestOnPath, inPoly } from './geom.js';
import { COT } from './draft.js';

export const CELL = 0.3, DEEP = -8, NONE = -32768;            // DEEP: where a face that falls towards the sea is lost in the mist. NONE: nothing to draw there
const AROUND = { x: 7.5, n: 13, s: 10.5 }, MM = 1000;         // metres seen beyond the place: on each side, ahead, behind

// up(x, z): metres inside what is raised, negative over the void. high(x, z): how high it goes there. ways: [[x, z, half width] ...], the paths that climb it, from the foot.
export function relief(d, { up, high, ways = [] }) {
  const { b, F, noise } = d, x0 = b.minX - AROUND.x, z0 = b.minZ - AROUND.n, w = Math.ceil((b.maxX + AROUND.x - x0) / CELL) + 1, h = Math.ceil((b.maxZ + AROUND.s - z0) / CELL) + 1, n = w * h;
  const land = new Float32Array(n), top = new Float32Array(n), y = new Int16Array(n).fill(NONE), far = new Uint8Array(n), path = new Uint8Array(n), fx1 = F.x0 + (F.nx - 1) * F.c, fz1 = F.z0 + (F.nz - 1) * F.c;
  // A scrap of land lost in the rock is rock: round it, how far one is from the real one.
  const lost = (d.lost || []).map((l) => { const c = (i) => l.map((p) => p[i]); return [Math.min(...c(0)) - 2.5, Math.max(...c(0)) + 2.5, Math.min(...c(1)) - 2.5, Math.max(...c(1)) + 2.5]; }), ring = d.polys[0], o = {};
  const real = (x, z, v) => (lost.some(([p, q, r, s]) => x > p && x < q && z > r && z < s) && !inPoly(x, z, ring) ? Math.max(v, nearestOnPath(x, z, ring, o, true).d) : v);
  // how far from the land one walks on, and the height that hides none of it. A slope that looks away from us stays gentle: as steep as our own look, it would be seen as a line
  for (let i = 0; i < w; i++) {
    const x = x0 + i * CELL; let last = -1e9;
    for (let j = 0; j < h; j++) {
      const z = z0 + j * CELL, k = j * w + i, v = land[k] = real(x, z, F.at(x, z) + Math.hypot(Math.max(0, F.x0 - x, x - fx1), Math.max(0, F.z0 - z, z - fz1)));
      if (v < -0.3) last = z; top[k] = 0.25 + ((z - last) / COT) * 0.52;
    }
  }
  least(top, w, h, 2); blur(top, w, h, 2);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const x = x0 + i * CELL, z = z0 + j * CELL, v = land[k]; if (v < -0.5) continue;
    let u = up(x, z); if (u < -2) { if (v < 1) continue; y[k] = DEEP * MM; continue; }
    u += noise(x, z, 1.2, 6) * 0.3;
    // the foot: a face of rock where it is high, a bank of grass where it is not
    const H = Math.min(high(x, z), top[k]), rock = smoothstep(0.7, 2, H), run = lerp(1.9, 1, rock), t = clamp((v + (noise(x, z, 1.5, 4) * 0.34 + noise(x, z, 0.6, 5) * 0.12) * rock - 0.05) / run), s = t * t * (3 - 2 * t), rise = lerp(s, 1 - (1 - t) * (1 - t), rock * 0.8);
    let q = v < 0 ? Math.max(-0.12, v * 0.6) : H * rise, on = 0;
    for (const p of ways) { const a = along(p, x, z); if (a.d > a.w + 1.1) continue; const e = a.d + noise(x, z, 0.8, 7) * 0.14, floor = Math.min(H, Math.max(0, a.s - 0.6) * p.slope) - 0.05, side = smoothstep(a.w, a.w + 0.95, e); if (floor < q) q = lerp(floor, q, side); on = Math.max(on, 1 - smoothstep(a.w * 0.5, a.w * 1.05, e)); }
    if (u > 0) q *= 1 - 0.3 * Math.exp(-u * 2.4); else q = Math.min(q * 0.7, u * 5);                       // the lip, worn, and the fall
    y[k] = Math.round(Math.max(DEEP, q) * MM); far[k] = clamp(v / 7) * 255; path[k] = on * 255;
  }
  return { x: x0, z: z0, cell: CELL, w, h, y, far, path };
}
// Nearest point of a path that climbs: how far (d), how wide it is there (w), how far one has come along it (s).
function along(p, x, z) {
  let best = 1e9, s = 0, w = 1, at = 0;
  for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1e-6, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (l * l)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best) { best = d; at = s + l * t; w = lerp(a[2], b[2], t); } s += l; }
  return { d: best, w, s: at };
}
function least(a, w, h, r) { const o = new Float32Array(w); for (let j = 0; j < h; j++) { for (let i = 0; i < w; i++) { let m = 1e9; for (let q = Math.max(0, i - r); q <= Math.min(w - 1, i + r); q++) m = Math.min(m, a[j * w + q]); o[i] = m; } a.set(o, j * w); } }
function blur(a, w, h, times) {
  for (let n = 0; n < times; n++) { for (let j = 0; j < h; j++) { let l = a[j * w]; for (let i = 0; i < w; i++) { const k = j * w + i, v = a[k]; a[k] = (l + 2 * v + a[i < w - 1 ? k + 1 : k]) / 4; l = v; } } for (let i = 0; i < w; i++) { let l = a[i]; for (let j = 0; j < h; j++) { const k = j * w + i, v = a[k]; a[k] = (l + 2 * v + a[j < h - 1 ? k + w : k]) / 4; l = v; } } }
}
// Is there land there, whatever its height? Not the place itself, and not what falls towards the sea.
export function stands(q, x, z) { const i = Math.round((x - q.x) / q.cell), j = Math.round((z - q.z) / q.cell), v = i < 0 || j < 0 || i >= q.w || j >= q.h ? NONE : q.y[j * q.w + i]; return v !== NONE && v > -300; }
// Its height at a point, 0 where there is none.
export function heightAt(q, x, z) {
  const u = (x - q.x) / q.cell, v = (z - q.z) / q.cell, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= q.w - 1 || j >= q.h - 1) return 0;
  const k = j * q.w + i, a = u - i, b = v - j, y = (n) => Math.max(q.y[n], DEEP * MM);
  if (q.y[k] === NONE || q.y[k + 1] === NONE || q.y[k + q.w] === NONE || q.y[k + q.w + 1] === NONE) return 0;
  return ((y(k) * (1 - a) + y(k + 1) * a) * (1 - b) + (y(k + q.w) * (1 - a) + y(k + q.w + 1) * a) * b) / MM;
}
