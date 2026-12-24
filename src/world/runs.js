import { clamp } from '../core/mathx.js';
import { air, onFloor } from './collide.js';
import { DX, DZ } from './flow.js';

// The ways of the rats: from one place to another at the foot of the walls, and across the open only where nothing else leads on. One line for all of those who go together.
const HUG = 0.21, LEAST = 0.09, STEP = 0.3;           // metres they keep from the wall; what they must have on each side; from one point of the way to the next
const OPEN = 3.2;                                     // how much longer a metre seems to them for each metre that lies between them and the wall
const E = 0.06, OUT = 0.24;                           // how the side of the wall is felt for; how far out from the line the widest of them runs

const free = (x, z, w) => (onFloor(x, z, w) ? air(x, z, x, z, w, 0) : -1);

// The cell a body can stand in that is the nearest to there.
function seat(flow, x, z) {
  const { ok, px, pz, nx } = flow, c = flow.cell(x, z); if (c >= 0 && ok[c]) return c; let best = -1, bd = 1e9;
  const i0 = Math.floor((x - flow.x0) * 2), j0 = Math.floor((z - flow.z0) * 2);
  for (let j = j0 - 6; j <= j0 + 6; j++) for (let i = i0 - 6; i <= i0 + 6; i++) { if (i < 0 || j < 0 || i >= nx || j >= flow.nz) continue; const k = j * nx + i; if (!ok[k]) continue; const d = Math.hypot(px[k] - x, pz[k] - z); if (d < bd) { bd = d; best = k; } }
  return best;
}

// The cells from a to b that cost the least to somebody who is afraid of the middle of a room.
function cells(flow, a, b) {
  const { join, room, px, pz, nx } = flow, n = join.length, cost = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), heap = [[0, a]]; cost[a] = 0;
  while (heap.length) {
    const [c, k] = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let i = 0; ;) { let m = i; for (const q of [2 * i + 1, 2 * i + 2]) if (q < heap.length && heap[q][0] < heap[m][0]) m = q; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } }
    if (k === b) break; if (c > cost[k]) continue;
    for (let q = 0; q < 8; q++) {
      if (!(join[k] & (1 << q))) continue; const m = k + DX[q] + DZ[q] * nx, l = Math.hypot(px[m] - px[k], pz[m] - pz[k]), v = c + l * (1 + OPEN * clamp((room[k] + room[m]) / 2 - 0.4)); if (v >= cost[m]) continue;
      cost[m] = v; from[m] = k; let i = heap.push([v, m]) - 1; while (i > 0) { const u = (i - 1) >> 1; if (heap[u][0] <= heap[i][0]) break; [heap[u], heap[i]] = [heap[i], heap[u]]; i = u; }
    }
  }
  if (cost[b] === Infinity) return null; const l = []; for (let k = b; k >= 0; k = from[k]) l.push([px[k], pz[k]]); return l.reverse();
}

// flow: the map of the place (flow.js). ends: metres they still go on once they are out of the place, [before the first point, after the last], up the picture or down.
// Returns { pts: [{ x, z, ox, oz, wide }], step, long }: o the side they have the room on, away from the wall, and how much of it, in metres. null when nothing leads there.
export function run(flow, ax, az, bx, bz) {
  const w = flow.world, a = seat(flow, ax, az), b = seat(flow, bx, bz); if (a < 0 || b < 0 || flow.area[a] !== flow.area[b]) return null; const l = cells(flow, a, b); if (!l || l.length < 3) return null;
  // down to the foot of the wall
  const lean = (p) => { const [x, z] = p, r = free(x, z, w), gx = free(x + E, z, w) - free(x - E, z, w), gz = free(x, z + E, w) - free(x, z - E, w), g = Math.hypot(gx, gz); return r < 0.94 && g > 0.02 ? { r, x: gx / g, z: gz / g } : null; };
  const was = l.map((p) => [...p]), clear = (p, q) => air(p[0], p[1], q[0], q[1], w, 0) >= LEAST * 0.8;
  for (const [i, p] of l.entries()) { if (!i || i === l.length - 1) continue; const g = lean(p); if (!g) continue; for (let m = clamp(g.r - HUG, -0.2, 0.6); Math.abs(m) > 0.03; m *= 0.6) { const x = p[0] - g.x * m, z = p[1] - g.z * m; if (free(x, z, w) >= LEAST) { p[0] = x; p[1] = z; break; } } }
  for (let turn = 0, bad = true; bad && turn < 6; turn++) { bad = false; for (let i = 1; i < l.length; i++) if (!clear(l[i - 1], l[i])) for (const k of [i - 1, i]) if (l[k][0] !== was[k][0] || l[k][1] !== was[k][1]) { l[k] = [...was[k]]; bad = true; } }          // not through the corner of a wall
  // no corners: a rat does not walk along a grid
  for (let turn = 0; turn < 3; turn++) for (let i = 1; i < l.length - 1; i++) { const p = l[i], q = [p[0] * 0.4 + (l[i - 1][0] + l[i + 1][0]) * 0.3, p[1] * 0.4 + (l[i - 1][1] + l[i + 1][1]) * 0.3]; if (free(q[0], q[1], w) >= LEAST && clear(l[i - 1], q) && clear(q, l[i + 1])) l[i] = q; }
  const pts = []; let left = 0, long = 0;
  for (let i = 1; i < l.length; i++) { const [x0, z0] = l[i - 1], [x1, z1] = l[i], d = Math.hypot(x1 - x0, z1 - z0); let t = left; for (; t < d; t += STEP) pts.push({ x: x0 + ((x1 - x0) * t) / d, z: z0 + ((z1 - z0) * t) / d }); left = t - d; long += d; }
  if (pts.length < 4) return null;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)], d = Math.hypot(q.x - o.x, q.z - o.z) || 1, nx = (q.z - o.z) / d, nz = -(q.x - o.x) / d, s = free(p.x + nx * 0.2, p.z + nz * 0.2, w) >= free(p.x - nx * 0.2, p.z - nz * 0.2, w) ? 1 : -1;
    p.ox = nx * s; p.oz = nz * s; let r = OUT; while (r > 0.03 && free(p.x + p.ox * r, p.z + p.oz * r, w) < LEAST) r -= 0.05; p.wide = Math.max(0, r);
  }
  return { pts, step: STEP, long: (pts.length - 1) * STEP };
}
