// Solid things, the edge of the floor, what the eye can reach. No three.js, no allocation while playing.
import { clamp } from '../core/mathx.js';
import { inPoly } from './geom.js';

const CELL = 1, REACH = 1.0; // broad phase: anything closer than REACH to a cell is listed in it
const EYE = 1.35;            // what is lower does not hide a standing human

// floor.whole: the same land with a bridge that is not part of it (src/game/bridge.js).
// world.solids is a copy of build.solids; set solid.off = true to remove one (a barrel broken by a charge).
export function makeWorld(build) {
  const b = build.bounds, polys = build.floor.whole || build.floor.polys, abyss = !!build.floor.abyss;
  const x0 = Math.floor(b.minX) - 2, z0 = Math.floor(b.minZ) - 2, nx = Math.ceil(b.maxX) + 2 - x0, nz = Math.ceil(b.maxZ) + 2 - z0;
  const solids = build.solids.map((s) => ({ ...s, off: !!s.off }));
  const edges = [];
  for (const p of polys) for (let i = 0, j = p.length - 1; i < p.length; j = i++) edges.push([p[j][0], p[j][1], p[i][0], p[i][1]]);
  const E = new Float32Array(edges.length * 4); edges.forEach((e, i) => E.set(e, i * 4));
  const S = new Float32Array(solids.length * 6); // x1 z1 x2 z2 r h
  solids.forEach((s, i) => S.set(s.type === 'seg' ? [s.x1, s.z1, s.x2, s.z2, s.r, s.h] : [s.x, s.z, s.x, s.z, s.r, s.h], i * 6));
  const near = (A, stride, n, pad) => {
    const lists = Array.from({ length: nx * nz }, () => []);
    for (let i = 0; i < n; i++) {
      const ax = A[i * stride], az = A[i * stride + 1], bx = A[i * stride + 2], bz = A[i * stride + 3], r = pad(i) + REACH + CELL * 0.71;
      const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - r - x0)), i1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx) + r - x0));
      const j0 = Math.max(0, Math.floor(Math.min(az, bz) - r - z0)), j1 = Math.min(nz - 1, Math.floor(Math.max(az, bz) + r - z0));
      for (let j = j0; j <= j1; j++) for (let c = i0; c <= i1; c++) if (segDist(x0 + c + 0.5, z0 + j + 0.5, ax, az, bx, bz) < r) lists[j * nx + c].push(i);
    }
    const start = new Int32Array(nx * nz + 1); let t = 0;
    lists.forEach((l, k) => { start[k] = t; t += l.length; }); start[nx * nz] = t;
    return { start, list: Int16Array.from(lists.flat()) };
  };
  const world = { build, bounds: b, abyss, polys, solids, S, E, x0, z0, nx, nz, sg: near(S, 6, solids.length, (i) => S[i * 6 + 4]), eg: near(E, 4, edges.length, () => 0) };
  // Fine grid for floorAt: 0 outside, 1 inside, 2 ask the polygon.
  const f = 0.25, fx = nx * 4, fz = nz * 4, G = new Uint8Array(fx * fz);
  for (let j = 0; j < fz; j++) for (let i = 0; i < fx; i++) G[j * fx + i] = 3;
  for (const e of edges) {
    const n = Math.ceil(Math.hypot(e[2] - e[0], e[3] - e[1]) / 0.12) + 1;
    for (let k = 0; k <= n; k++) {
      const u = (e[0] + ((e[2] - e[0]) * k) / n - x0) / f, v = (e[1] + ((e[3] - e[1]) * k) / n - z0) / f;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const i = Math.floor(u + p * 0.6), j = Math.floor(v + q * 0.6); if (i >= 0 && j >= 0 && i < fx && j < fz) G[j * fx + i] = 2; }
    }
  }
  for (let j = 0; j < fz; j++) for (let i = 0, last = -1; i < fx; i++) {
    const k = j * fx + i;
    if (G[k] === 2) { last = -1; continue; }
    if (last < 0) last = within(x0 + (i + 0.5) * f, z0 + (j + 0.5) * f, world) ? 1 : 0;
    G[k] = last;
  }
  world.G = G; world.fx = fx; world.fz = fz;
  world.floorAt = (x, z) => floorAt(x, z, world); // handy for phys.setWorld
  world.tall = solids.map((s, i) => i).filter((i) => S[i * 6 + 5] > EYE);
  return world;
}

// Pieces of land, which may lie over one another. With a bridge it is one piece, and what comes after it are the holes in it.
const within = (x, z, { polys, build }) => (build.floor.whole ? inPoly(x, z, polys[0]) && !polys.some((p, i) => i && inPoly(x, z, p)) : polys.some((p) => inPoly(x, z, p)));
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l < 1e-9 ? 0 : clamp(((px - ax) * dx + (pz - az) * dz) / l);
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

// Air along a straight way of at most 1.3 m (or round a point, a = b): metres to the nearest solid thing, 1 at most.
// The outline of the floor counts too, as if it stood `off` metres further away.
export function air(ax, az, bx, bz, w, off) {
  const i = Math.floor(ax - w.x0), j = Math.floor(az - w.z0), p = Math.floor(bx - w.x0), q = Math.floor(bz - w.z0); if (i < 0 || j < 0 || p < 0 || q < 0 || i >= w.nx || j >= w.nz || p >= w.nx || q >= w.nz) return -1;
  const k = j * w.nx + i, m = q * w.nx + p; let best = 1; best = airIn(k, ax, az, bx, bz, w, off, best); return m === k || best < 0 ? best : airIn(m, ax, az, bx, bz, w, off, best);
}
function airIn(k, ax, az, bx, bz, w, off, best) {
  const { S, E, solids } = w, mx = (ax + bx) / 2, mz = (az + bz) / 2, half = Math.hypot(bx - ax, bz - az) / 2;
  for (let a = w.sg.start[k], z = w.sg.start[k + 1]; a < z; a++) {
    const n = w.sg.list[a], s = n * 6; if (solids[n].off || segDist(mx, mz, S[s], S[s + 1], S[s + 2], S[s + 3]) - half - S[s + 4] >= best) continue;
    best = Math.min(best, segSeg(ax, az, bx, bz, S[s], S[s + 1], S[s + 2], S[s + 3]) - S[s + 4]);
  }
  for (let a = w.eg.start[k], z = w.eg.start[k + 1]; a < z; a++) {
    const s = w.eg.list[a] * 4; if (segDist(mx, mz, E[s], E[s + 1], E[s + 2], E[s + 3]) - half + off >= best) continue;
    const e = segSeg(ax, az, bx, bz, E[s], E[s + 1], E[s + 2], E[s + 3]); if (e < 1e-9) return -1; best = Math.min(best, e + off); // it leaves the floor
  }
  return best;
}
function segSeg(ax, az, bx, bz, cx, cz, ex, ez) {
  const dx = bx - ax, dz = bz - az, fx = ex - cx, fz = ez - cz, den = dx * fz - dz * fx, wx = cx - ax, wz = cz - az;
  if (Math.abs(den) > 1e-9) { const t = (wx * fz - wz * fx) / den, u = (wx * dz - wz * dx) / den; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0; }
  return Math.min(segDist(ax, az, cx, cz, ex, ez), segDist(bx, bz, cx, cz, ex, ez), segDist(cx, cz, ax, az, bx, bz), segDist(ex, ez, ax, az, bx, bz));
}

// True where somebody can stand.
export function onFloor(x, z, world) {
  const i = Math.floor((x - world.x0) * 4), j = Math.floor((z - world.z0) * 4);
  if (i < 0 || j < 0 || i >= world.fx || j >= world.fz) return false;
  const g = world.G[j * world.fx + i];
  if (g < 2) return g === 1;
  return within(x, z, world);
}
// Height of the ground: the forest goes on in the dark, the ruins do not.
// What stands at this point and is at least that high there, or null.
export function solidAt(x, z, high, w) {
  const { S, sg } = w, i = Math.floor(x) - w.x0, j = Math.floor(z) - w.z0; if (i < 0 || j < 0 || i >= w.nx || j >= w.nz) return null; const c = j * w.nx + i;
  for (let q = sg.start[c]; q < sg.start[c + 1]; q++) { const n = sg.list[q], o = n * 6; if (S[o + 5] >= high && !w.solids[n].off && segDist(x, z, S[o], S[o + 1], S[o + 2], S[o + 3]) < S[o + 4]) return w.solids[n]; }
  return null;
}
export function floorAt(x, z, world) { return !world.abyss || onFloor(x, z, world) ? 0 : -Infinity; }

// Nearest point of the outline of the floor. out: { x, z, d, inside }
const _e = { x: 0, z: 0, d: 0, inside: true };
export function nearestEdge(x, z, world, out = _e) {
  const E = world.E; let best = 1e9;
  for (let i = 0; i < E.length; i += 4) best = edgeTo(x, z, E, i, best, out);
  out.d = Math.sqrt(best); out.inside = onFloor(x, z, world);
  return out;
}
function edgeTo(x, z, E, i, best, out) {
  const ax = E[i], az = E[i + 1], dx = E[i + 2] - ax, dz = E[i + 3] - az, l = dx * dx + dz * dz;
  const t = l < 1e-9 ? 0 : clamp(((x - ax) * dx + (z - az) * dz) / l), px = ax + dx * t, pz = az + dz * t, d = (x - px) * (x - px) + (z - pz) * (z - pz);
  if (d >= best) return best;
  out.x = px; out.z = pz; out.nx = dz; out.nz = -dx;
  return d;
}
// Nearest place to stand, at least `margin` metres from the void.
export function nearestFloor(x, z, world, margin = 0.3, out = {}) {
  out.x = x; out.z = z;
  for (let k = 0; k < 4; k++) if (!keepOn(out, world, margin, false)) break;
  return out;
}

const RING = Array.from({ length: 64 }, () => ({ x: 0, z: 0, hit: 0, nx: 0, nz: 0, solid: null, over: false }));
let ring = 0;
const NO = {};

// Moves a circle and lets it slide. Returns a reused object (kept valid for the next 63 calls, or pass opts.out):
//   hit: 0 free, 1 stopped by something solid (`solid`), 2 by the edge of the floor; nx, nz: away from what stopped it; over: hangs above the abyss.
// opts.pushed: the edge of an abyss does not hold it any more. opts.edge: distance kept from the edge (0.2 above an abyss, 0 in the forest).
export function moveCircle(x, z, r, dx, dz, world, opts = NO) {
  const out = opts.out || RING[ring++ & 63], edge = opts.edge ?? (world.abyss ? 0.2 : 0), free = opts.pushed && world.abyss;
  out.x = x; out.z = z; out.hit = 0; out.nx = 0; out.nz = 0; out.solid = null; out.over = false;
  const n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dz * dz) / Math.max(0.05, Math.min(0.15, r * 0.6)))), sx = dx / n, sz = dz / n;
  for (let k = 0; k < n; k++) {
    out.x += sx; out.z += sz;
    for (let it = 0; it < 4; it++) {
      let moved = pushOut(out, r, world);
      if (!free) moved = keepOn(out, world, edge, true) || moved;
      if (!moved) break;
    }
  }
  if (free) out.over = !onFloor(out.x, out.z, world);
  return out;
}

function pushOut(o, r, w) {
  const i = Math.floor(o.x - w.x0), j = Math.floor(o.z - w.z0);
  if (i < 0 || j < 0 || i >= w.nx || j >= w.nz) return false;
  const k = j * w.nx + i, S = w.S, { start, list } = w.sg; let any = false;
  for (let q = start[k]; q < start[k + 1]; q++) {
    const s = list[q] * 6; if (w.solids[list[q]].off) continue;
    const ax = S[s], az = S[s + 1], dx = S[s + 2] - ax, dz = S[s + 3] - az, l = dx * dx + dz * dz;
    const t = l < 1e-9 ? 0 : clamp(((o.x - ax) * dx + (o.z - az) * dz) / l);
    let ex = o.x - ax - dx * t, ez = o.z - az - dz * t; const m = r + S[s + 4], d2 = ex * ex + ez * ez;
    if (d2 >= m * m) continue;
    let d = Math.sqrt(d2);
    if (d < 1e-4) { if (l > 1e-9) { const c = 1 / Math.sqrt(l); ex = -dz * c; ez = dx * c; } else { ex = 0; ez = 1; } d = 1; o.x += ex * m; o.z += ez * m; }
    else { const c = (m - d) / d; o.x += ex * c; o.z += ez * c; }
    o.hit = 1; o.solid = w.solids[list[q]]; o.nx = ex / d; o.nz = ez / d; any = true;
  }
  return any;
}

const _k = { x: 0, z: 0, nx: 0, nz: 0 };
function keepOn(o, w, margin, local) {
  const E = w.E, i = Math.floor(o.x - w.x0), j = Math.floor(o.z - w.z0); let best = 1e9;
  const inside = onFloor(o.x, o.z, w);
  if (local && i >= 0 && j >= 0 && i < w.nx && j < w.nz) {
    const k = j * w.nx + i, { start, list } = w.eg;
    if (inside && start[k] === start[k + 1]) return false;
    for (let q = start[k]; q < start[k + 1]; q++) best = edgeTo(o.x, o.z, E, list[q] * 4, best, _k);
  }
  if (best > 1e8) { if (inside && local) return false; for (let e = 0; e < E.length; e += 4) best = edgeTo(o.x, o.z, E, e, best, _k); }
  const d = Math.sqrt(best);
  if (inside && d >= margin - 1e-5) return false;
  let ux = o.x - _k.x, uz = o.z - _k.z;
  if (d > 1e-4) { const c = (inside ? 1 : -1) / d; ux *= c; uz *= c; }
  else { const c = 1 / Math.hypot(_k.nx, _k.nz); ux = _k.nx * c; uz = _k.nz * c; if (!onFloor(_k.x + ux * 0.02, _k.z + uz * 0.02, w)) { ux = -ux; uz = -uz; } }
  o.x = _k.x + ux * (margin + 0.001); o.z = _k.z + uz * (margin + 0.001);
  if (o.hit !== undefined) { if (!o.hit) o.hit = 2; o.nx = ux; o.nz = uz; }
  return true;
}

// Can a standing human at A see one at B? Low walls do not hide, tall ones and the depth of the forest do. h: height of the line.
export function lineOfSight(ax, az, bx, bz, world, h = EYE) {
  const S = world.S, dx = bx - ax, dz = bz - az;
  for (let i = 0; i < world.solids.length; i++) {
    const s = i * 6; if (S[s + 5] <= h || world.solids[i].off) continue;
    if (crosses(ax, az, dx, dz, S[s], S[s + 1], S[s + 2], S[s + 3], S[s + 4] * 0.9)) return false;
  }
  if (!world.abyss) { // the undergrowth closes the view
    const d = Math.sqrt(dx * dx + dz * dz), n = Math.ceil(d / 0.4); let out = 0;
    for (let k = 1; k < n; k++) if (!onFloor(ax + (dx * k) / n, az + (dz * k) / n, world)) { if (++out > 2) return false; }
  }
  return true;
}
function crosses(ax, az, dx, dz, cx, cz, ex, ez, r) { return segSeg(ax, az, ax + dx, az + dz, cx, cz, ex, ez) < r; } // the way A + d passes closer than r
