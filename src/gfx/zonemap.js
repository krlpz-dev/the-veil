import { dataTexture } from './assets.js';
import { PROPS } from '../data/props.js';
import { clamp, closestOnSeg2, smoothstep } from '../core/mathx.js';
import { stands } from '../world/relief.js';

// One small map of the whole place, computed once on the CPU, read once per ground pixel.
// R: contact shadow of what stands there. G: distance to the edge of the floor (0.5 = edge, +-2 m). B: wide gloom under trees and along walls.
// A: how far inside the painted land (1 = walkable .. 0 = 7 m outside).
const PER_M = 8, MARGIN = 3;

// Square of the distance from a point to a segment. Asked for some hundred thousand times in one place: nothing is made here that has to be thrown away.
function away(ax, az, bx, bz, x, z) { const t = closestOnSeg2(ax, az, bx, bz, x, z), dx = ax + (bx - ax) * t - x, dz = az + (bz - az) * t - z; return dx * dx + dz * dz; }

export function floorDistance(polys, x, z) {
  let best = 1e9, inside = false;
  for (const p of polys) {
    let odd = false;
    for (let i = 0, n = p.length, last = p[n - 1], bx = last[0], bz = last[1]; i < n; i++) {
      const q = p[i], ax = q[0], az = q[1];
      if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd;
      const d = away(ax, az, bx, bz, x, z);
      if (d < best) best = d;
      bx = ax; bz = az;
    }
    if (odd) inside = true;
  }
  return (inside ? 1 : -1) * Math.sqrt(best);
}

export function makeZoneMap(zone, propInfo) {
  const b = zone.bounds, x0 = b.minX - MARGIN, z0 = b.minZ - MARGIN, W = b.maxX - b.minX + MARGIN * 2, H = b.maxZ - b.minZ + MARGIN * 2;
  const w = Math.min(512, Math.ceil(W * PER_M)), h = Math.min(1024, Math.ceil(H * PER_M)), sx = w / W, sz = h / H;
  const n = w * h, ao = new Float32Array(n).fill(1), gloom = new Float32Array(n).fill(1), data = new Uint8Array(n * 4);
  const polys = (zone.floor && zone.floor.polys) || [];

  // wide distance on a coarse grid, exact distance near the edges
  const step = 0.5, cw = Math.ceil(W / step) + 1, ch = Math.ceil(H / step) + 1, coarse = new Float32Array(cw * ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) coarse[j * cw + i] = polys.length ? floorDistance(polys, x0 + i * step, z0 + j * step) : 9;
  // near an edge: only the edges of the neighbourhood, and one list of crossings per row to know the inside from the outside
  const BIN = 2, REACH = 1.6, bw = Math.ceil(W / BIN) + 1, bh = Math.ceil(H / BIN) + 1, bins = new Map(), edges = [];
  for (const p of polys) for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, az] = p[i], [bx, bz] = p[j], e = edges.push([ax, az, bx, bz]) - 1;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - REACH - x0) / BIN)), i1 = Math.min(bw - 1, Math.floor((Math.max(ax, bx) + REACH - x0) / BIN));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - REACH - z0) / BIN)), j1 = Math.min(bh - 1, Math.floor((Math.max(az, bz) + REACH - z0) / BIN));
    for (let v = j0; v <= j1; v++) for (let u = i0; u <= i1; u++) { const k = v * bw + u; if (!bins.has(k)) bins.set(k, []); bins.get(k).push(e); }
  }
  const near = (x, z, cuts) => {
    const list = bins.get(Math.floor((z - z0) / BIN) * bw + Math.floor((x - x0) / BIN)); if (!list) return floorDistance(polys, x, z);
    let best = 1e9, odd = false;
    for (let i = 0; i < list.length; i++) { const s = edges[list[i]], d = away(s[0], s[1], s[2], s[3], x, z); if (d < best) best = d; }
    for (let i = 0; i < cuts.length; i++) if (x < cuts[i]) odd = !odd;
    return (odd ? 1 : -1) * Math.sqrt(best);
  };
  // Where the land goes up beside the way, the floor does not end: only the edges over the void count.
  const q = zone.relief, open = q && edges.map(([ax, az, bx, bz]) => { const l = Math.hypot(bx - ax, bz - az) || 1, x = (ax + bx) / 2, z = (az + bz) / 2, u = ((bz - az) / l) * 0.8, v = (-(bx - ax) / l) * 0.8; return !stands(q, x + u, z + v) && !stands(q, x - u, z - v); });
  const over = (x, z, d) => {
    const list = bins.get(Math.floor((z - z0) / BIN) * bw + Math.floor((x - x0) / BIN)); let best = 4;
    if (list) for (const e of list) if (open[e]) { const s = edges[e], v = away(s[0], s[1], s[2], s[3], x, z); if (v < best) best = v; }
    return Math.sqrt(best) * (d > 0 || stands(q, x, z) ? 1 : -1);
  };
  for (let j = 0; j < h; j++) {
    const z = z0 + (j + 0.5) / sz, cuts = []; for (const [ax, az, bx, bz] of edges) if ((az > z) !== (bz > z)) cuts.push(((bx - ax) * (z - az)) / (bz - az) + ax);
    const gj = (z - z0) / step, jj = Math.min(ch - 2, Math.floor(gj)), fj = gj - jj;
    for (let i = 0; i < w; i++) {
      const x = x0 + (i + 0.5) / sx, gi = (x - x0) / step, ii = Math.min(cw - 2, Math.floor(gi)), fi = gi - ii, o = jj * cw + ii;
      const d0 = coarse[o] + (coarse[o + 1] - coarse[o]) * fi, d1 = coarse[o + cw] + (coarse[o + cw + 1] - coarse[o + cw]) * fi;
      let d = d0 + (d1 - d0) * fj;
      if (Math.abs(d) < 0.9) d = near(x, z, cuts);
      const k = (j * w + i) * 4;
      data[k + 1] = clamp(0.5 + (q && Math.abs(d) < 1.7 ? over(x, z, d) : d) / 4) * 255;
      data[k + 3] = clamp(1 + d / 7) * 255;
    }
  }
  const blob = (map, x, z, r, dark, core = 0.35) => {
    const i0 = Math.max(0, Math.floor((x - r - x0) * sx)), i1 = Math.min(w - 1, Math.ceil((x + r - x0) * sx));
    const j0 = Math.max(0, Math.floor((z - r - z0) * sz)), j1 = Math.min(h - 1, Math.ceil((z + r - z0) * sz));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = x0 + (i + 0.5) / sx - x, dz = z0 + (j + 0.5) / sz - z, d = Math.sqrt(dx * dx + dz * dz) / r;
      if (d < 1) map[j * w + i] *= 1 - dark * (1 - smoothstep(core, 1, d));
    }
  };
  const strip = (map, ax, az, bx, bz, r, dark, core) => {
    const far = r * r * 1.0001;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - x0) * sx)), i1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + r - x0) * sx));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - z0) * sz)), j1 = Math.min(h - 1, Math.ceil((Math.max(az, bz) + r - z0) * sz));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + (i + 0.5) / sx, pz = z0 + (j + 0.5) / sz, t = closestOnSeg2(ax, az, bx, bz, px, pz), dx = ax + (bx - ax) * t - px, dz = az + (bz - az) * t - pz;
      if (dx * dx + dz * dz > far) continue;                                  // most of a long slanted wall's square is out of its reach
      const d = Math.hypot(dx, dz) / r;
      if (d < 1) { const k = j * w + i, v = 1 - dark * (1 - smoothstep(core, 1, d)); if (v < map[k]) map[k] = v; }
    }
  };
  // a whole house stands on four sides: its shadow lies along them, like that of a wall
  const sides = new Map(); for (const s of zone.solids || []) if (s.type === 'seg' && s.prop !== undefined) { if (!sides.has(s.prop)) sides.set(s.prop, []); sides.get(s.prop).push(s); }
  const house = (i) => sides.get(i)?.length > 3;
  for (const [i, p] of (zone.props || []).entries()) {
    if (house(i)) continue;
    const info = propInfo(p.id), d = PROPS[p.id] || PROPS[p.id.replace(/_\d+$/, '')] || {};
    if ((p.y || 0) > 0.3 || !info) continue;
    const s = p.s || 1, solid = (info.solid ?? d.solid ?? 0) * s, tall = (info.h3 ?? d.h ?? 1) * s, half = info.half * s;
    if (tall > 3.4 && solid > 0) { blob(gloom, p.x, p.z - 0.6, Math.min(half * 1.0, 4.2), 0.5, 0.1); blob(ao, p.x, p.z + 0.1, solid * 2.6, 0.62, 0.2); }
    else if (solid > 0) blob(ao, p.x, p.z, solid * 1.55 + 0.12, 0.66, 0.45);
    else blob(ao, p.x, p.z, Math.min(half, 0.9) + 0.05, info.flat ? 0.2 : 0.42, 0.1);
  }
  const wallAo = new Float32Array(n).fill(1), wallGloom = new Float32Array(n).fill(1);
  for (const wall of zone.walls || []) {
    const p = wall.path, m = wall.closed ? p.length : p.length - 1, t = wall.t / 2;
    for (let i = 0; i < m; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length];
      strip(wallAo, ax, az, bx, bz, t + 0.55, 0.72, t / (t + 0.55));
      if (wall.h > 1.2) strip(wallGloom, ax, az, bx, bz, t + 2.2, 0.38, t / (t + 2.2));
    }
  }
  for (const [i, list] of sides) if (house(i)) for (const s of list) { strip(wallAo, s.x1, s.z1, s.x2, s.z2, s.r + 0.6, 0.76, 0.2); strip(wallGloom, s.x1, s.z1, s.x2, s.z2, s.r + 2.1, 0.42, 0.08); }
  for (const s of zone.solids || []) if (s.rests) strip(wallAo, s.x1, s.z1, s.x2, s.z2, 0.42, 0.74, 0.25);                                  // what the game draws by itself, on the ground (pen.js)
  for (const s of zone.solids || []) if (s.rock && s.r > 0.11) { strip(wallAo, s.x1, s.z1, s.x2, s.z2, 0.75, clamp(s.h * 0.24) * 0.8, 0.12); strip(wallGloom, s.x1, s.z1, s.x2, s.z2, 2.1, clamp(s.h * 0.12) * 0.8, 0.05); }       // and at the foot of what goes up
  for (let i = 0; i < n; i++) { data[i * 4] = ao[i] * wallAo[i] * 255; data[i * 4 + 2] = gloom[i] * wallGloom[i] * 255; }
  return { texture: dataTexture(data, w, h), rect: [x0, z0, 1 / W, 1 / H], dispose() { this.texture.dispose(); } };
}
