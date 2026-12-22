// What does not move: the ground (y = 0 where floorAt says 0), its broken edges, trunks and walls with a height.
import { hitWorld } from './rig.js';

const C = 0.25, REACH = 2; // edge cells, broad phase cells
const key = (i, k) => (i + 4096) * 8192 + (k + 4096);

export class Ground {
  constructor({ solids = [], floorAt = null, abyss } = {}) {
    this.solids = solids; this.floorAt = floorAt;
    this.flat = !floorAt || abyss === false; // no hole anywhere
    this.cells = new Map(); this.corners = new Map(); this.big = new Map();
    // solids: x1 z1 x2 z2 r h, listed in coarse cells
    const n = solids.length, S = (this.S = new Float64Array(n * 6)), grid = (this.grid = new Map());
    this.stamp = new Int32Array(n); this.mark = 0;
    for (let i = 0; i < n; i++) {
      const s = solids[i], seg = s.type === 'seg', a = i * 6;
      S[a] = seg ? s.x1 : s.x; S[a + 1] = seg ? s.z1 : s.z; S[a + 2] = seg ? s.x2 : s.x; S[a + 3] = seg ? s.z2 : s.z; S[a + 4] = s.r; S[a + 5] = s.h ?? 3;
      const r = s.r + 0.05;
      const i0 = Math.floor((Math.min(S[a], S[a + 2]) - r) / REACH), i1 = Math.floor((Math.max(S[a], S[a + 2]) + r) / REACH);
      const k0 = Math.floor((Math.min(S[a + 1], S[a + 3]) - r) / REACH), k1 = Math.floor((Math.max(S[a + 1], S[a + 3]) + r) / REACH);
      for (let c = i0; c <= i1; c++) for (let d = k0; d <= k1; d++) { const q = key(c, d); let l = grid.get(q); if (!l) grid.set(q, (l = [])); l.push(i); }
    }
  }

  // Once per step: which solids can this rig touch, is there an edge around.
  look(r) {
    const R = r.br + 0.15, x0 = r.cx - R, x1 = r.cx + R, z0 = r.cz - R, z1 = r.cz + R;
    r.nNear = 0;
    if (this.solids.length) {
      const m = ++this.mark, S = this.S;
      for (let i = Math.floor(x0 / REACH), i1 = Math.floor(x1 / REACH); i <= i1; i++) for (let k = Math.floor(z0 / REACH), k1 = Math.floor(z1 / REACH); k <= k1; k++) {
        const l = this.grid.get(key(i, k)); if (!l) continue;
        for (let q = 0; q < l.length; q++) {
          const s = l[q], a = s * 6; if (this.stamp[s] === m || this.solids[s].off) continue;
          this.stamp[s] = m;
          if (r.low > S[a + 5]) continue;
          const dx = S[a + 2] - S[a], dz = S[a + 3] - S[a + 1], L = dx * dx + dz * dz;
          let t = L < 1e-9 ? 0 : ((r.cx - S[a]) * dx + (r.cz - S[a + 1]) * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const ex = r.cx - S[a] - dx * t, ez = r.cz - S[a + 1] - dz * t, m2 = R + S[a + 4];
          if (ex * ex + ez * ez < m2 * m2 && r.nNear < r.near.length) r.near[r.nNear++] = s;
        }
      }
    }
    r.edge = false;
    if (!this.flat && r.low < 0.1) {
      for (let i = Math.floor(x0), i1 = Math.floor(x1); i <= i1 && !r.edge; i++) for (let k = Math.floor(z0), k1 = Math.floor(z1); k <= k1; k++) if (!this.full(i, k)) { r.edge = true; break; }
    }
  }
  full(i, k) { // a whole square metre of floor
    const q = key(i, k); let v = this.big.get(q);
    if (v === undefined) {
      v = true;
      for (let a = 0; a <= 4 && v; a++) for (let b = 0; b <= 4; b++) if (!this.corner(i * 4 + a, k * 4 + b)) { v = false; break; }
      this.big.set(q, v);
    }
    return v;
  }
  corner(i, k) {
    const q = key(i, k); let v = this.corners.get(q);
    if (v === undefined) { v = this.floorAt(i * C, k * C) > -1; this.corners.set(q, v); }
    return v;
  }
  // Marching squares: null when everything is the same, else segments [x1,z1,x2,z2,...] and the state of the corners.
  cell(i, k) {
    const q = key(i, k); let c = this.cells.get(q);
    if (c !== undefined) return c;
    const a = this.corner(i, k), b = this.corner(i + 1, k), d = this.corner(i + 1, k + 1), e = this.corner(i, k + 1), n = a + b + d + e;
    if (n === 0 || n === 4) c = n === 4 ? FULL : VOID;
    else {
      const cut = (x0, z0, in0, x1, z1) => { let lo = 0, hi = 1; for (let s = 0; s < 6; s++) { const m = (lo + hi) / 2; if ((this.floorAt(x0 + (x1 - x0) * m, z0 + (z1 - z0) * m) > -1) === in0) lo = m; else hi = m; } const m = (lo + hi) / 2; return [x0 + (x1 - x0) * m, z0 + (z1 - z0) * m]; };
      const x = i * C, z = k * C, P = [];
      if (a !== b) P.push(cut(x, z, a, x + C, z));
      if (b !== d) P.push(cut(x + C, z, b, x + C, z + C));
      if (d !== e) P.push(cut(x + C, z + C, d, x, z + C));
      if (e !== a) P.push(cut(x, z + C, e, x, z));
      const segs = []; for (let s = 0; s + 1 < P.length; s += 2) segs.push(...P[s], ...P[s + 1]);
      c = { state: 2, segs: Float64Array.from(segs) };
    }
    this.cells.set(q, c);
    return c;
  }
  over(x, z) {
    const c = this.cell(Math.floor(x / C), Math.floor(z / C));
    return c.state === 2 ? this.floorAt(x, z) > -1 : c.state === 1;
  }
  // Nearest point of the rim within half a metre.
  rim(x, z, out) {
    const ci = Math.floor(x / C), ck = Math.floor(z / C); let best = 0.25;
    for (let i = ci - 2; i <= ci + 2; i++) for (let k = ck - 2; k <= ck + 2; k++) {
      const c = this.cell(i, k); if (c.state !== 2) continue;
      const g = c.segs;
      for (let s = 0; s < g.length; s += 4) {
        const dx = g[s + 2] - g[s], dz = g[s + 3] - g[s + 1], L = dx * dx + dz * dz;
        let t = L < 1e-12 ? 0 : ((x - g[s]) * dx + (z - g[s + 1]) * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = g[s] + dx * t, pz = g[s + 1] + dz * t, d = (x - px) * (x - px) + (z - pz) * (z - pz);
        if (d < best) { best = d; out.x = px; out.z = pz; }
      }
    }
    out.d = Math.sqrt(best);
    return best < 0.25;
  }

  solve(r, h) {
    const { ns, sB, so, sr, on, p, q, near, nNear } = r, S = this.S;
    if (!nNear && r.low > 0.05) return;
    for (let s = 0; s < ns; s++) {
      const b = sB[s]; if (!on[b]) continue;
      const i = b * 3, k = b * 4, o = s * 3, R = sr[s];
      const a = so[o], c = so[o + 1], d = so[o + 2], qx = q[k], qy = q[k + 1], qz = q[k + 2], qw = q[k + 3];
      const tx = 2 * (qy * d - qz * c), ty = 2 * (qz * a - qx * d), tz = 2 * (qx * c - qy * a);
      const ox = a + qw * tx + qy * tz - qz * ty, oy = c + qw * ty + qz * tx - qx * tz, oz = d + qw * tz + qx * ty - qy * tx;
      const y = p[i + 1] + oy;
      if (y < R) {
        if (!r.edge) hitWorld(r, s, b, ox, oy - R, oz, 0, 1, 0, R - y, h);
        else {
          const x = p[i] + ox, z = p[i + 2] + oz;
          if (this.over(x, z)) {
            if (y > -0.2) hitWorld(r, s, b, ox, oy - R, oz, 0, 1, 0, R - y, h);
            else if (y > -3 && this.rim(x, z, rimP) && rimP.d > 1e-5) { // inside the cliff: out by the side
              const nx = (rimP.x - x) / rimP.d, nz = (rimP.z - z) / rimP.d;
              hitWorld(r, s, b, ox - nx * R, oy, oz - nz * R, nx, 0, nz, rimP.d + R, h);
            }
          } else if (this.rim(x, z, rimP)) {
            const dx = x - rimP.x, dz = z - rimP.z, dy = y > 0 ? y : 0, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (l < R && l > 1e-6) { const nx = dx / l, ny = dy / l, nz = dz / l; hitWorld(r, s, b, ox - nx * R, oy - ny * R, oz - nz * R, nx, ny, nz, R - l, h); }
          }
        }
      }
      for (let n = 0; n < nNear; n++) {
        const w = near[n] * 6, dy = p[i + 1] + oy - S[w + 5]; if (dy >= R) continue;
        const x = p[i] + ox, z = p[i + 2] + oz, ex = S[w + 2] - S[w], ez = S[w + 3] - S[w + 1], L = ex * ex + ez * ez;
        let t = L < 1e-9 ? 0 : ((x - S[w]) * ex + (z - S[w + 1]) * ez) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
        let nx = x - S[w] - ex * t, nz = z - S[w + 1] - ez * t; const l = Math.sqrt(nx * nx + nz * nz), e = l - S[w + 4];
        if (e >= R) continue;
        if (l > 1e-5) { nx /= l; nz /= l; } else { nx = 1; nz = 0; }
        if (e > 0 && dy > 0) { const g = Math.sqrt(e * e + dy * dy); if (g < R) hitWorld(r, s, b, ox - (nx * e * R) / g, oy - (dy * R) / g, oz - (nz * e * R) / g, (nx * e) / g, dy / g, (nz * e) / g, R - g, h); }
        else if (e > dy) hitWorld(r, s, b, ox - nx * R, oy, oz - nz * R, nx, 0, nz, R - e, h);
        else hitWorld(r, s, b, ox, oy - R, oz, 0, 1, 0, R - dy, h);
      }
    }
  }
}
const FULL = { state: 1 }, VOID = { state: 0 }, rimP = { x: 0, z: 0, d: 0 };
