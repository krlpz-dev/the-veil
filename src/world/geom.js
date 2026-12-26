// Flat geometry used by the level generator: noise, curves, polygons, and a distance field with its outline.
import { exact as Math } from '../core/exact.js';
import { clamp } from '../core/mathx.js';
import { makeRng } from '../core/rng.js';

// ---------------------------------------------------------------- noise
// One tileable cloud computed once; every place reads it at its own random offset. Cheap enough for a splat map.
const N = 128, TILE = new Float32Array(N * N);
{
  const rng = makeRng(90210);
  let amp = 1;
  for (let p = 8; p <= 64; p *= 2, amp *= 0.55) {
    const g = new Float32Array(p * p), k = p / N;
    for (let i = 0; i < g.length; i++) g[i] = rng.next() * 2 - 1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x * k, v = y * k, i = u | 0, j = v | 0;
      let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      const i1 = (i + 1) % p, j1 = (j + 1) % p;
      TILE[y * N + x] += amp * ((g[j * p + i] * (1 - a) + g[j * p + i1] * a) * (1 - b) + (g[j1 * p + i] * (1 - a) + g[j1 * p + i1] * a) * b);
    }
  }
  let m = 0, s = 0;
  for (const v of TILE) m += v; m /= TILE.length;
  for (const v of TILE) s += (v - m) * (v - m); s = Math.sqrt(s / TILE.length);
  for (let i = 0; i < TILE.length; i++) TILE[i] = clamp((TILE[i] - m) / (s * 2), -1, 1);
}
// noise(x, z, size, channel): about -1..1, features of about `size` metres.
export function makeNoise(rng) {
  const ox = rng.next() * N, oz = rng.next() * N;
  return (x, z, size, ch = 0) => {
    const k = N / 8 / size, u = x * k + ox + ch * 41.3 + 8192, v = z * k + oz + ch * 17.9 + 8192;
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const i0 = i & 127, i1 = (i + 1) & 127, j0 = (j & 127) * N, j1 = ((j + 1) & 127) * N;
    return (TILE[j0 + i0] * (1 - a) + TILE[j0 + i1] * a) * (1 - b) + (TILE[j1 + i0] * (1 - a) + TILE[j1 + i1] * a) * b;
  };
}

// ---------------------------------------------------------------- curves, polygons ([x, z] pairs)
// Smooth curve through the points (centripetal Catmull-Rom), one point about every `step` metres. Extra columns are interpolated too.
export function spline(pts, step = 0.5) {
  const out = [], n = pts.length, dim = pts[0].length;
  if (n < 3) { return resample(pts, step); }
  const ext = [pts[0].map((v, i) => 2 * v - pts[1][i]), ...pts, pts[n - 1].map((v, i) => 2 * v - pts[n - 2][i])];
  for (let s = 0; s < n - 1; s++) {
    const p0 = ext[s], p1 = ext[s + 1], p2 = ext[s + 2], p3 = ext[s + 3];
    const d = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])));
    const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    const m = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < m; k++) {
      const t = t1 + (t2 - t1) * (k / m), q = new Array(dim);
      for (let i = 0; i < dim; i++) {
        const a1 = ((t1 - t) * p0[i] + t * p1[i]) / t1, a2 = ((t2 - t) * p1[i] + (t - t1) * p2[i]) / (t2 - t1), a3 = ((t3 - t) * p2[i] + (t - t2) * p3[i]) / (t3 - t2);
        const b1 = ((t2 - t) * a1 + t * a2) / t2, b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
        q[i] = ((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1);
      }
      out.push(q);
    }
  }
  out.push(pts[n - 1].slice());
  return out;
}

export function length(path) { let l = 0; for (let i = 1; i < path.length; i++) l += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); return l; }

export function resample(path, step, closed = false) {
  const p = closed ? [...path, path[0]] : path, total = length(p), n = Math.max(1, Math.round(total / step)), out = [];
  let i = 1, acc = 0, seg = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
  for (let k = 0; k <= n; k++) {
    if (closed && k === n) break;
    const s = (total * k) / n;
    while (i < p.length - 1 && acc + seg < s) { acc += seg; i++; seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); }
    const t = seg > 1e-9 ? clamp((s - acc) / seg) : 0;
    out.push(p[i - 1].map((v, c) => v + (p[i][c] - v) * t));
  }
  return out;
}

// Nearest point of a path. out: { d, x, z, i (segment), t, s (arc length), side (+1 right of the walking direction) }
export function nearestOnPath(x, z, path, out = {}, closed = false) {
  let best = 1e9, s = 0; const n = closed ? path.length : path.length - 1;
  for (let i = 0; i < n; i++) {
    const a = path[i], b = path[(i + 1) % path.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = l2 < 1e-9 ? 0 : clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2), px = a[0] + dx * t, pz = a[1] + dz * t;
    const d = (x - px) * (x - px) + (z - pz) * (z - pz), l = Math.sqrt(l2);
    if (d < best) { best = d; out.x = px; out.z = pz; out.i = i; out.t = t; out.s = s + l * t; out.side = dx * (z - a[1]) - dz * (x - a[0]) > 0 ? 1 : -1; }
    s += l;
  }
  out.d = Math.sqrt(best);
  return out;
}

export function inPoly(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

export function area(p) { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; }

// Douglas-Peucker. A closed ring keeps its first point and the one farthest from it.
export function simplify(path, tol, closed = false) {
  if (closed) {
    let far = 0, best = -1;
    for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i][0] - path[0][0], path[i][1] - path[0][1]); if (d > best) { best = d; far = i; } }
    const a = simplify(path.slice(0, far + 1), tol), b = simplify([...path.slice(far), path[0]], tol);
    return [...a.slice(0, -1), ...b.slice(0, -1)];
  }
  const keep = new Uint8Array(path.length); keep[0] = keep[path.length - 1] = 1;
  const stack = [[0, path.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); if (b - a < 2) continue;
    const ax = path[a][0], az = path[a][1], dx = path[b][0] - ax, dz = path[b][1] - az, l2 = dx * dx + dz * dz;
    let worst = -1, wi = -1;
    for (let i = a + 1; i < b; i++) {
      const t = l2 < 1e-9 ? 0 : clamp(((path[i][0] - ax) * dx + (path[i][1] - az) * dz) / l2);
      const d = Math.hypot(path[i][0] - ax - dx * t, path[i][1] - az - dz * t);
      if (d > worst) { worst = d; wi = i; }
    }
    if (worst > tol) { keep[wi] = 1; stack.push([a, wi], [wi, b]); }
  }
  return path.filter((_, i) => keep[i]);
}

// The outline of what was cut square, once its corners are given back to it: the grid it is read from had blunted them.
export function squared(ring, reach = 0.42) {
  const n = ring.length, out = ring.map((p) => p.slice()), gone = new Set(), long = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > reach, flat = (p, q) => long(p, q) && Math.abs(p[1] - q[1]) < 0.02, up = (p, q) => long(p, q) && Math.abs(p[0] - q[0]) < 0.02;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, p = ring[(i + n - 1) % n], a = ring[i], b = ring[j], q = ring[(i + 2) % n]; if (long(a, b)) continue;
    if (flat(p, a) && up(b, q)) out[i] = [b[0], a[1]]; else if (up(p, a) && flat(b, q)) out[i] = [a[0], b[1]]; else continue; gone.add(j);
  }
  return out.filter((_, i) => !gone.has(i));
}

// ---------------------------------------------------------------- shapes as signed distances (negative inside)
// Each one knows the box outside which it does not matter, so that only a few cells are touched.
const boxed = (cx, cz, r, fn) => { fn.box = [cx - r - 2.2, cz - r - 2.2, cx + r + 2.2, cz + r + 2.2]; return fn; };
export const disc = (cx, cz, r) => boxed(cx, cz, r, (x, z) => Math.sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz)) - r);
export const oval = (cx, cz, rx, rz, a = 0) => { const c = Math.cos(a), s = Math.sin(a), m = Math.min(rx, rz); return boxed(cx, cz, Math.max(rx, rz), (x, z) => { const u = ((x - cx) * c + (z - cz) * s) / rx, v = (-(x - cx) * s + (z - cz) * c) / rz; return (Math.sqrt(u * u + v * v) - 1) * m; }); };
export const slab = (cx, cz, hx, hz, a = 0, round = 0) => { const c = Math.cos(a), s = Math.sin(a); return boxed(cx, cz, Math.hypot(hx, hz), (x, z) => { const u = Math.abs((x - cx) * c + (z - cz) * s) - hx + round, v = Math.abs(-(x - cx) * s + (z - cz) * c) - hz + round, p = u > 0 ? u : 0, q = v > 0 ? v : 0; return Math.sqrt(p * p + q * q) + Math.min(Math.max(u, v), 0) - round; }); };

// Grid of signed distances: shapes are melted together, bitten, roughened, then the outline is read back as polygons.
export class Field {
  constructor(minX, minZ, maxX, maxZ, cell = 0.25) {
    this.x0 = minX; this.z0 = minZ; this.c = cell;
    this.nx = Math.ceil((maxX - minX) / cell) + 1; this.nz = Math.ceil((maxZ - minZ) / cell) + 1;
    this.d = new Float32Array(this.nx * this.nz).fill(6);
  }
  // Loops over the nodes inside a box and combines the distance with the shape.
  each(box, fn) {
    const { x0, z0, c, nx, nz, d } = this;
    const i0 = box ? Math.max(0, Math.floor((box[0] - x0) / c)) : 0, i1 = box ? Math.min(nx - 1, Math.ceil((box[2] - x0) / c)) : nx - 1;
    const j0 = box ? Math.max(0, Math.floor((box[1] - z0) / c)) : 0, j1 = box ? Math.min(nz - 1, Math.ceil((box[3] - z0) / c)) : nz - 1;
    for (let j = j0; j <= j1; j++) for (let i = i0, k = j * nx + i0; i <= i1; i++, k++) d[k] = fn(d[k], x0 + i * c, z0 + j * c);
  }
  // Union with a ribbon of varying half width: path of [x, z, w].
  ribbon(path) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], ax = a[0], az = a[1], dx = b[0] - ax, dz = b[1] - az, l2 = dx * dx + dz * dz || 1e-9, w = Math.max(a[2], b[2]) + 1.6;
      this.each([Math.min(ax, b[0]) - w, Math.min(az, b[1]) - w, Math.max(ax, b[0]) + w, Math.max(az, b[1]) + w], (d, x, z) => {
        const t = clamp(((x - ax) * dx + (z - az) * dz) / l2), ex = x - ax - dx * t, ez = z - az - dz * t, v = Math.sqrt(ex * ex + ez * ez) - (a[2] + (b[2] - a[2]) * t);
        return v < d ? v : d;
      });
    }
    return this;
  }
  // Distance to the axis of a path, right up to `reach` metres (use on a field filled with `reach`).
  axis(path, reach) {
    const { x0, z0, c, nx, nz, d } = this;
    for (let i = 2; i < path.length + 1; i += 2) {
      const a = path[i - 2], b = path[Math.min(i, path.length - 1)], ax = a[0], az = a[1], dx = b[0] - ax, dz = b[1] - az, l2 = dx * dx + dz * dz || 1e-9;
      const i0 = Math.max(0, Math.floor((Math.min(ax, b[0]) - reach - x0) / c)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, b[0]) + reach - x0) / c)), j0 = Math.max(0, Math.floor((Math.min(az, b[1]) - reach - z0) / c)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, b[1]) + reach - z0) / c));
      for (let j = j0; j <= j1; j++) for (let q = i0, k = j * nx + i0; q <= i1; q++, k++) { const x = x0 + q * c - ax, z = z0 + j * c - az; let t = (x * dx + z * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - dx * t, ez = z - dz * t, v = ex * ex + ez * ez; if (v < d[k] * d[k]) d[k] = Math.sqrt(v); }
    }
    return this;
  }
  add(shape, k = 0.8) { this.each(shape.box, (d, x, z) => { const v = shape(x, z), h = clamp(0.5 + (0.5 * (d - v)) / k); return d + (v - d) * h - k * h * (1 - h); }); return this; }
  cut(shape, k = 0.6) { this.each(shape.box, (d, x, z) => { const v = -shape(x, z), h = clamp(0.5 - (0.5 * (d - v)) / k); return d + (v - d) * h + k * h * (1 - h); }); return this; }
  rough(noise, amp, size, ch = 0) { this.each(null, (d, x, z) => (d > 3 ? d : d + noise(x, z, size, ch) * amp)); return this; }
  at(x, z) {
    const u = clamp((x - this.x0) / this.c, 0, this.nx - 1.001), v = clamp((z - this.z0) / this.c, 0, this.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.nx + i, d = this.d;
    return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + this.nx] * (1 - a) + d[k + this.nx + 1] * a) * b;
  }
  // Closed outlines (largest first), inside kept on the same side: positive area = land, negative = hole.
  outlines(minArea = 1) {
    const { nx, nz, d, c, x0, z0 } = this;
    for (let i = 0; i < nx; i++) { d[i] = Math.max(d[i], 0.05); d[(nz - 1) * nx + i] = Math.max(d[(nz - 1) * nx + i], 0.05); }
    for (let j = 0; j < nz; j++) { d[j * nx] = Math.max(d[j * nx], 0.05); d[j * nx + nx - 1] = Math.max(d[j * nx + nx - 1], 0.05); }
    // edge ids: 2k = from node k to its right neighbour, 2k + 1 = from node k to the one below
    const next = new Int32Array(2 * nx * nz).fill(-1), link = (a, b) => { next[a] = b; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const k = j * nx + i, a = d[k] < 0, b = d[k + 1] < 0, e = d[k + nx + 1] < 0, f = d[k + nx] < 0;
      const m = (a ? 1 : 0) | (b ? 2 : 0) | (e ? 4 : 0) | (f ? 8 : 0);
      if (m === 0 || m === 15) continue;
      const T = 2 * k, R = 2 * (k + 1) + 1, B = 2 * (k + nx), L = 2 * k + 1;
      switch (m) {
        case 1: link(T, L); break; case 2: link(R, T); break; case 4: link(B, R); break; case 8: link(L, B); break;
        case 3: link(R, L); break; case 6: link(B, T); break; case 12: link(L, R); break; case 9: link(T, B); break;
        case 7: link(B, L); break; case 11: link(R, B); break; case 13: link(T, R); break; case 14: link(L, T); break;
        default: {
          const mid = d[k] + d[k + 1] + d[k + nx] + d[k + nx + 1] < 0;
          if (m === 5) { if (mid) { link(T, R); link(B, L); } else { link(T, L); link(B, R); } } else if (mid) { link(L, T); link(R, B); } else { link(R, T); link(L, B); }
        }
      }
    }
    const loops = [];
    for (let e0 = 0; e0 < next.length; e0++) {
      if (next[e0] < 0) continue;
      const ring = []; let e = e0;
      while (e >= 0 && next[e] >= 0) {
        const k = e >> 1, q = e & 1 ? k + nx : k + 1, t = d[k] / (d[k] - d[q]), i = k % nx, j = (k / nx) | 0;
        ring.push(e & 1 ? [x0 + i * c, z0 + (j + t) * c] : [x0 + (i + t) * c, z0 + j * c]);
        const n = next[e]; next[e] = -1; e = n;
      }
      const s = area(ring);
      if (Math.abs(s) >= minArea) loops.push({ ring, area: s });
    }
    return loops.sort((a, b) => Math.abs(b.area) - Math.abs(a.area));
  }
}
