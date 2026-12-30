import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, Vector3, CustomBlending, OneFactor, OneMinusSrcAlphaFactor } from 'three';
import { lightUniforms, LIGHT_GLSL, SPRAYED } from './light.js';
import { makeRng, hash } from '../core/rng.js';
import { clamp } from '../core/mathx.js';
import { BIOMES } from '../data/biomes.js';
import { stands } from '../world/relief.js';
import { steps } from './layers.js';

// Walls, arches and the sides of the floating ground: one mesh, one draw call, built once per place.
const WALL = 0, TOP = 1, CLIFF = 2;
const COURSE = 0.25;                                   // height of a row of stones

class Builder {
  constructor() { this.p = []; this.n = []; this.t = []; this.uv = []; this.k = []; this.s = []; this.i = []; this.c = 0; }
  // Four corners (a b / d c counter-clockwise seen from outside), one normal, tangent = direction of growing u.
  // edge: metres to the worn edge above, at each corner. stone: [length, depth] when the quad is one single cut stone. n2: normal at c and d (round towers).
  quad(a, b, c, d, n, t, uv, layer, tone, edge, stone, n2 = n) {
    // never seen: the camera does not turn
    if (n[2] < -0.22 && n2[2] < -0.22 && n[1] < 0.3) return;
    for (const v of [a, b, c, d]) this.p.push(v[0], v[1], v[2]);
    for (let j = 0; j < 4; j++) { const m = j < 2 ? n : n2; this.n.push(m[0], m[1], m[2]); this.t.push(t[0], t[1], t[2]); this.uv.push(uv[j][0], uv[j][1]); this.k.push(layer, edge[j], tone); }
    const [sl, sd] = stone || [18, 18], o9 = stone ? 0 : 9;
    if (stone) this.s.push(0, 0, sl, sd, 0, sd, sl, sd, sl, sd, sl, sd, sl, 0, sl, sd); else for (let j = 0; j < 4; j++) this.s.push(o9, o9, sl, sd);
    const o = this.c; this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); this.c += 4;
  }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('aTan', new BufferAttribute(new Float32Array(this.t), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aKind', new BufferAttribute(new Float32Array(this.k), 3));
    g.setAttribute('aStone', new BufferAttribute(new Float32Array(this.s), 4));
    g.setIndex(this.i);
    return g;
  }
}

const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

// Cuts a path in steps of about one stone; every step knows both edges of the wall there, on which side of the path it is, and how far along it.
function resample(path, closed, size) {
  const pts = [], n = path.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const [ax, az] = path[i], [bx, bz] = path[(i + 1) % n], l = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(l / size));
    for (let j = 0; j < k; j++) pts.push([ax + ((bx - ax) * j) / k, az + ((bz - az) * j) / k, i, (j + 0.5) / k]);
  }
  if (!closed) pts.push(path[n - 1].slice());
  const out = [], c = pts.length;
  let s = 0;
  for (let i = 0; i < c; i++) {
    const p = pts[i], a = closed ? pts[(i - 1 + c) % c] : pts[Math.max(0, i - 1)], b = closed ? pts[(i + 1) % c] : pts[Math.min(c - 1, i + 1)];
    let ux = p[0] - a[0], uz = p[1] - a[1], vx = b[0] - p[0], vz = b[1] - p[1];
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    if (lu < 1e-6) { ux = vx / lv; uz = vz / lv; } else { ux /= lu; uz /= lu; }
    if (lv < 1e-6) { vx = ux; vz = uz; } else { vx /= lv; vz /= lv; }
    let nx = -(uz + vz), nz = ux + vx; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const mitre = clamp(1 / Math.max(nx * -uz + nz * ux, 0.45), 1, 1.8);
    if (i) s += lu;
    out.push({ x: p[0], z: p[1], nx: nx * mitre, nz: nz * mitre, s, side: p[2], k: p[3] });
  }
  if (closed) { const f = out[0], l = pts[c - 1]; out.push({ ...f, s: s + Math.hypot(f.x - l[0], f.z - l[1]) }); }
  return out;
}

// A wall is a row of columns of stone, `rows` deep, each with its own height. Every face that shows is a quad.
function buildWall(B, w, scale) {
  const rng = makeRng(hash(w.seed || 1, 77)), pts = resample(w.path, w.closed, 0.44), n = pts.length - 1, t = w.t;
  if (n < 1) return;
  const leaf = scale.leaf && !w.built, crest = scale.leaf && w.built ? CLIFF : TOP, plain = scale.leaf && w.built;                 // leaf: a hedge, cut level, all of one piece. built: a real wall in a country of hedges (data/biomes.js)
  const ruin = clamp(w.ruin || 0), rows = t > 0.42 ? 2 : 1, H = [];
  const waves = [rng.range(0, 6), rng.range(0, 6), rng.range(0, 6)], { cut, faces = [] } = w;     // cut: how high each side of the path is drawn, from its beginning to its end; the stones go down by steps
  for (let i = 0; i < n; i++) {
    const s = pts[i].s, col = []; if (cut) { const { side, k } = pts[i], [a, b] = cut[side], h = a + (b - a) * k; for (let r = 0; r < rows; r++) col.push(Math.max(COURSE, Math.round((h - (rng.chance(ruin) ? COURSE : 0)) / COURSE) * COURSE) + rng.range(-0.018, 0.018)); H.push(col); continue; }
    const fall = 0.5 + 0.5 * Math.sin(s * 0.55 + waves[0]) * 0.6 + 0.4 * Math.sin(s * 1.37 + waves[1]) * 0.5 + 0.2 * Math.sin(s * 3.1 + waves[2]);
    for (let r = 0; r < rows; r++) {
      let h = w.h;
      if (ruin > 0) {
        h -= w.h * ruin * clamp(fall) * 0.85 + (rng.chance(0.35 * ruin + 0.1) ? COURSE * rng.int(1, 2) : 0) + (r && rng.chance(0.4) ? COURSE : 0);
        h = Math.max(COURSE * (rng.chance(0.5) ? 1 : 2), Math.round(h / COURSE) * COURSE);
      }
      col.push(leaf ? h : h + rng.range(-0.018, 0.018));
    }
    H.push(col);
  }
  const base = w.base ?? -0.02, u0 = rng.range(0, 4);
  const at = (i, r) => { const p = pts[i], o = t / 2 - (t * r) / rows; return [p.x + p.nx * o, p.z + p.nz * o]; };
  // metres along each side of the wall: a bend stretches one side and squeezes the other, never the stones
  const along = [];
  for (let r = 0; r <= rows; r++) { const l = new Float32Array(n + 1); for (let i = 1; i <= n; i++) { const a = at(i - 1, r), b = at(i, r); l[i] = l[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]); } along.push(l); }
  const hAt = (i, r) => (r < 0 || r >= rows ? base : i < 0 || i >= n ? (w.closed ? H[(i + n) % n][r] : base) : H[i][r]);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1], dir = norm(b.x - a.x, 0, b.z - a.z), side = [-dir[2], 0, dir[0]], face1 = faces[a.side];     // face1: { u, v, plain }: the painting begins there, or it is the other one
    for (let r = 0; r < rows; r++) {
      const h = H[i][r], A = at(i, r), Bp = at(i + 1, r), D = at(i, r + 1), C = at(i + 1, r + 1), tone = leaf ? 1.5 : rng.range(0.82, 1.16);
      // top, slightly tilted like a stone that has moved
      const tx = rng.range(-0.05, 0.05) + rng.range(-0.05, 0.05) * ruin, tz = rng.range(-0.05, 0.05), nt = leaf ? [0, 1, 0] : norm(tx, 1, tz), v0 = r * (t / rows);
      B.quad([A[0], h, A[1]], [D[0], h, D[1]], [C[0], h, C[1]], [Bp[0], h, Bp[1]], nt, dir,
        [[a.s + u0, v0], [a.s + u0, v0 + t / rows], [b.s + u0, v0 + t / rows], [b.s + u0, v0]].map(([p, q]) => [p / scale.top, q / scale.top]), crest, tone, leaf ? (r ? [0.2, 0.02, 0.02, 0.2] : [0.02, 0.2, 0.2, 0.02]) : [9, 9, 9, 9], leaf ? null : [Math.hypot(C[0] - D[0], C[1] - D[1]), t / rows]);
      // the two long sides (r-1 is the +side neighbour)
      const face = (P, Q, nn, low, flip, line) => {
        if (low >= h - 0.02) return;
        const x0 = P[0], z0 = P[1], x1 = Q[0], z1 = Q[1];
        const size = face1?.plain || plain ? scale.cliff : scale.wall, sg = flip ? -1 : 1, up = face1?.v || 0, [e0, e1] = face1?.u === undefined ? [along[line][i] + u0, along[line][i + 1] + u0] : [sg * (x0 - face1.u), sg * (x1 - face1.u)], coat = face1?.plain || plain ? CLIFF : WALL;
        const s0 = e0 / size, s1 = e1 / size, v1 = -(h + up) / size, v2 = -(low + up) / size, tan = flip ? [-dir[0], 0, -dir[2]] : dir;
        const q = flip ? [[-s0, v1], [-s0, v2], [-s1, v2], [-s1, v1]] : [[s0, v1], [s0, v2], [s1, v2], [s1, v1]];
        if (!flip) B.quad([x0, h, z0], [x0, low, z0], [x1, low, z1], [x1, h, z1], nn, tan, q, coat, 1, [0, h - low, h - low, 0]);
        else B.quad([x1, h, z1], [x1, low, z1], [x0, low, z0], [x0, h, z0], nn, tan, [q[3], q[2], q[1], q[0]], coat, 1, [0, h - low, h - low, 0]);
      };
      face(A, Bp, side, hAt(i, r - 1), dir[0] < 0, r);
      face(D, C, [-side[0], 0, -side[2]], hAt(i, r + 1), dir[0] < 0, r + 1);
      // the two ends
      const end = (P, Q, nn, low, u) => {
        if (low >= h - 0.02) return;
        const l = t / rows / scale.wall, v1 = -h / scale.wall, v2 = -low / scale.wall, uu = (r * t) / rows / scale.wall + u;
        const tan = nn[2] === 0 && nn[0] === 0 ? [1, 0, 0] : [nn[2], 0, -nn[0]];
        B.quad([P[0], h, P[1]], [P[0], low, P[1]], [Q[0], low, Q[1]], [Q[0], h, Q[1]], nn, tan, [[uu, v1], [uu, v2], [uu + l, v2], [uu + l, v1]], plain ? CLIFF : WALL, 1, [0, h - low, h - low, 0]);
      };
      end(D, A, [-dir[0], 0, -dir[2]], hAt(i - 1, r), 0.13);
      end(Bp, C, dir, hAt(i + 1, r), 0.57);
    }
  }
  if (w.crenel) crenels(B, pts, w, rng, scale);
}

// Merlons: blocks standing on the wall, a stone and a half wide.
function crenels(B, pts, w, rng, scale) {
  const total = pts[pts.length - 1].s, pitch = 1.02, wide = 0.56, high = 0.52, count = Math.max(1, Math.floor(total / pitch)), start = (total - count * pitch) / 2 + (pitch - wide) / 2;
  const where = (s) => {
    let i = 0;
    while (i < pts.length - 2 && pts[i + 1].s < s) i++;
    const a = pts[i], b = pts[i + 1], k = clamp((s - a.s) / Math.max(b.s - a.s, 1e-6)), l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l };
  };
  for (let i = 0; i < count; i++) {
    if (rng.chance((w.ruin || 0) * 0.5)) continue;
    const c = where(start + i * pitch + wide / 2), h = w.h + high * rng.range(0.92, 1.06) - (rng.chance((w.ruin || 0) * 0.6) ? 0.2 : 0);
    merlon(B, c.x, c.z, c.dx, c.dz, wide * rng.range(0.94, 1.04), w.t, w.h - 0.01, h, rng, scale);
  }
}

// Towers and gate posts: closed, and too small to be hollow. Plain faces all around, a floor on top, merlons on its edge, or one large stone for a hat.
function buildTower(B, w, scale) {
  const rng = makeRng(hash(w.seed || 1, 41)), p = w.path, n = p.length, h = w.h, round = n > 6, c = [0, 0];
  for (const q of p) { c[0] += q[0] / n; c[1] += q[1] / n; }
  const out = [], sum = (a, b) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), turn = sum(p[0], p[1]) < 0 ? 1 : -1;      // the way round that is seen from left to right
  const ring = turn > 0 ? p : p.slice().reverse();
  for (let i = 0; i < n; i++) {                                                              // corners pushed out by half the thickness
    const a = ring[(i + n - 1) % n], b = ring[i], d = ring[(i + 1) % n], u = norm(b[0] - a[0], 0, b[1] - a[1]), v = norm(d[0] - b[0], 0, d[1] - b[1]);
    const m = norm(-(u[2] + v[2]), 0, u[0] + v[0]), k = w.t / 2 / Math.max(0.5, m[0] * -u[2] + m[2] * u[0]);
    out.push([b[0] + m[0] * k, b[1] + m[2] * k, m]);
  }
  let u = rng.range(0, 3);
  for (let i = 0; i < n; i++) {
    const a = out[i], b = out[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / len, 0, (b[1] - a[1]) / len], f = [-t[2], 0, t[0]];
    const u0 = u / scale.wall, u1 = (u + len) / scale.wall, v = -h / scale.wall;
    B.quad([a[0], h, a[1]], [a[0], -0.02, a[1]], [b[0], -0.02, b[1]], [b[0], h, b[1]], round ? a[2] : f, t, [[u0, v], [u0, 0], [u1, 0], [u1, v]], WALL, 1, [0, h, h, 0], null, round ? b[2] : f);
    u += len;
    if (!w.crenel) continue;
    const put = (s, long, deep) => merlon(B, a[0] + t[0] * s - f[0] * (deep / 2 - 0.03), a[1] + t[2] * s - f[2] * (deep / 2 - 0.03), t[0], t[2], long, deep, h - 0.01, h + 0.5 * rng.range(0.94, 1.05), rng, scale);
    if (round) { if (i % 2) put(len / 2, len * 0.94, 0.42); } else { put(0.24, 0.52, 0.52); if (len > 1.8) put(len / 2, Math.min(0.5, (len - 1.04) * 0.42), 0.46); }
  }
  if (!w.crenel) {
    const a = out[0], b = out[1], d = out[2], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(d[0] - b[0], d[1] - b[1]);
    const ux = (b[0] - a[0]) / l1, uz = (b[1] - a[1]) / l1, L1 = l1 + 0.12, L2 = l2 + 0.12, s = rng.range(0.42, 0.58);       // four dressed stones, never quite level
    for (let i = 0; i < 2; i++) {
      const w1 = L1 * (i ? 1 - s : s), o1 = (i ? L1 - w1 : w1 - L1) / 2, r = rng.range(0.4, 0.6);
      for (let j = 0; j < 2; j++) { const w2 = L2 * (j ? 1 - r : r), o2 = (j ? L2 - w2 : w2 - L2) / 2; block(B, c[0] + ux * o1 - uz * o2, c[1] + uz * o1 + ux * o2, ux, uz, w1 - 0.008, w2 - 0.008, h - 0.2, h + rng.range(-0.02, 0.015), rng, scale, 0.72); }
    }
    B.quad([out[0][0], h - 0.03, out[0][1]], [out[1][0], h - 0.03, out[1][1]], [out[2][0], h - 0.03, out[2][1]], [out[3][0], h - 0.03, out[3][1]], [0, 1, 0], [1, 0, 0], [[0, 0], [0, 0.1], [0.1, 0.1], [0.1, 0]], TOP, 0.12, [9, 9, 9, 9]);
    return;
  }
  const at = (q) => [q[0], h, q[1]], uv = (q) => [q[0] / scale.top, q[1] / scale.top];
  for (let i = 1; i < n - 1; i += 2) { const q = [out[0], out[i], out[i + 1], out[Math.min(i + 2, n - 1)]]; B.quad(at(q[0]), at(q[1]), at(q[2]), at(q[3]), [0, 1, 0], [1, 0, 0], q.map(uv), TOP, 0.62, [9, 9, 9, 9]); }
}

// One merlon: the courses of the wall go up, a slab a little wider covers them.
function merlon(B, x, z, dx, dz, len, deep, y0, y1, rng, scale) {
  const l = len / 2, d = deep / 2, sx = -dz, sz = dx, cap = y1 - 0.11, u = rng.range(0, 6), v = -y0 / scale.wall, w = -cap / scale.wall, tone = rng.range(0.92, 1.12);
  const P = (a, b, y) => [x + dx * l * a + sx * d * b, y, z + dz * l * a + sz * d * b], e = [cap - y1 + 0.2, 0.5, 0.5, cap - y1 + 0.2];
  const side = (p, q, m, t, w2) => B.quad([p[0], cap, p[2]], [p[0], y0, p[2]], [q[0], y0, q[2]], [q[0], cap, q[2]], m, t, [[u, w], [u, v], [u + w2 / scale.wall, v], [u + w2 / scale.wall, w]], WALL, tone, e);
  side(P(-1, 1, 0), P(1, 1, 0), [sx, 0, sz], [dx, 0, dz], len); side(P(1, -1, 0), P(-1, -1, 0), [-sx, 0, -sz], [-dx, 0, -dz], len);
  side(P(1, 1, 0), P(1, -1, 0), [dx, 0, dz], [-sx, 0, -sz], deep); side(P(-1, -1, 0), P(-1, 1, 0), [-dx, 0, -dz], [sx, 0, sz], deep);
  block(B, x, z, dx, dz, len + 0.07, deep + 0.07, cap, y1, rng, scale);
}

// One box of cut stone. dx, dz: direction of its length.
export function block(B, x, z, dx, dz, len, deep, y0, y1, rng, scale, shade = 1) {
  const l = len / 2, d = deep / 2, sx = -dz, sz = dx, tone = rng.range(0.86, 1.2) * shade, u = rng.range(0, 3);
  const P = (a, b, y) => [x + dx * l * a + sx * d * b, y, z + dz * l * a + sz * d * b];
  const top = norm(rng.range(-0.05, 0.05), 1, rng.range(-0.05, 0.05));
  const uv = (a, b, s) => [[u, 0], [u, b / s], [u + a / s, b / s], [u + a / s, 0]];
  // clockwise order is chosen so that every quad is seen from outside
  B.quad(P(-1, -1, y1), P(-1, 1, y1), P(1, 1, y1), P(1, -1, y1), top, [dx, 0, dz], uv(len, deep, scale.top), TOP, tone * 1.1, [9, 9, 9, 9], [len, deep]);
  B.quad(P(-1, 1, y1), P(-1, 1, y0), P(1, 1, y0), P(1, 1, y1), [sx, 0, sz], [dx, 0, dz], uv(len, y1 - y0, scale.top), TOP, tone * 0.9, [0, 0.4, 0.4, 0], [len, y1 - y0]);
  B.quad(P(1, -1, y1), P(1, -1, y0), P(-1, -1, y0), P(-1, -1, y1), [-sx, 0, -sz], [-dx, 0, -dz], uv(len, y1 - y0, scale.top), TOP, tone * 0.9, [0, 0.4, 0.4, 0], [len, y1 - y0]);
  B.quad(P(1, 1, y1), P(1, 1, y0), P(1, -1, y0), P(1, -1, y1), [dx, 0, dz], [-sx, 0, -sz], uv(deep, y1 - y0, scale.top), TOP, tone * 0.85, [0, 0.4, 0.4, 0], [deep, y1 - y0]);
  B.quad(P(-1, -1, y1), P(-1, -1, y0), P(-1, 1, y0), P(-1, 1, y1), [-dx, 0, -dz], [sx, 0, sz], uv(deep, y1 - y0, scale.top), TOP, tone * 0.85, [0, 0.4, 0.4, 0], [deep, y1 - y0]);
}

function buildArch(B, a, scale) {
  const rng = makeRng(hash(Math.round(a.x * 100), Math.round(a.z * 100), 5));
  const rot = a.rot || 0, wx = Math.sin(rot), wz = Math.cos(rot), ax = wz, az = -wx;       // way through, and across
  const half = a.w / 2, t = a.t / 2, top = a.h, crown = Math.min(top - 0.35, a.crown || Math.max(2.3, half + 1.5)), spring = Math.max(0.9, crown - half * 0.95), rise = crown - spring;
  const P = (s, y, d) => [a.x + ax * s + wx * d, y, a.z + az * s + wz * d];
  const N = 12, arc = [];
  for (let i = 0; i <= N; i++) { const th = Math.PI * (i / N); arc.push([-Math.cos(th) * half, spring + Math.sin(th) * rise]); }
  for (const side of [1, -1]) {
    const nn = [wx * side, 0, wz * side], tan = [ax * side, 0, az * side], d = t * side;
    for (let i = 0; i < N; i++) {
      const [s0, y0] = side > 0 ? arc[i] : arc[N - i], [s1, y1] = side > 0 ? arc[i + 1] : arc[N - i - 1], u0 = (s0 * side) / scale.wall, u1 = (s1 * side) / scale.wall;
      B.quad(P(s0, top, d), P(s0, y0, d), P(s1, y1, d), P(s1, top, d), nn, tan, [[u0, -top / scale.wall], [u0, -y0 / scale.wall], [u1, -y1 / scale.wall], [u1, -top / scale.wall]], WALL, 0.96, [0, top - y0, top - y1, 0]);
    }
    // the ring of dressed stones stands out
    const d2 = (t + 0.05) * side, out = 0.34, stones = 11;
    for (let i = 0; i < stones; i++) {
      const g = 0.012, t0 = Math.PI * ((i + g * 4) / stones), t1 = Math.PI * ((i + 1 - g * 4) / stones), tone = rng.range(1.0, 1.4), u = rng.range(0, 3);
      const q = (th, r) => P(-Math.cos(th) * (half + r) * 1, spring + Math.sin(th) * (rise + r), d2);
      const A = q(t0, out), Bq = q(t0, -0.02), C = q(t1, -0.02), D = q(t1, out);
      const uv = [[u, 0], [u, out / scale.top], [u + 0.4 / scale.top, out / scale.top], [u + 0.4 / scale.top, 0]];
      const st = [Math.hypot(D[0] - A[0], D[1] - A[1], D[2] - A[2]), out];
      if (side > 0) B.quad(A, Bq, C, D, nn, tan, uv, TOP, tone, [9, 9, 9, 9], st); else B.quad(D, C, Bq, A, nn, tan, uv, TOP, tone, [9, 9, 9, 9], st);
    }
    // its two feet
    for (const e of [-1, 1]) for (let y = 0; y < spring; y += 0.42) {
      const y1 = Math.min(spring, y + 0.4), s0 = e * half - (e < 0 ? out : 0.02), s1 = e * half + (e < 0 ? 0.02 : out), tone = rng.range(0.95, 1.35), u = rng.range(0, 3), v = rng.range(0, 3);
      const L = side > 0 ? s0 : s1, R = side > 0 ? s1 : s0;
      B.quad(P(L, y1, d2), P(L, y, d2), P(R, y, d2), P(R, y1, d2), nn, tan, [[u, v], [u, v + 0.4 / scale.top], [u + 0.36 / scale.top, v + 0.4 / scale.top], [u + 0.36 / scale.top, v]], TOP, tone, [9, 9, 9, 9], [0.36, y1 - y]);
    }
  }
  // inside of the passage
  for (const e of [-1, 1]) {
    const nn = [-ax * e, 0, -az * e], tan = e < 0 ? [-wx, 0, -wz] : [wx, 0, wz], L = e < 0 ? t : -t, l = a.t / scale.wall;
    B.quad(P(e * half, spring, L), P(e * half, 0, L), P(e * half, 0, -L), P(e * half, spring, -L), nn, tan, [[0, -spring / scale.wall], [0, 0], [l, 0], [l, -spring / scale.wall]], WALL, 0.7, [1, 1, 1, 1]);
  }
  // top of the wall over it
  const len = a.w + 0.04, u0 = rng.range(0, 3);
  B.quad(P(-len / 2, top, -t), P(-len / 2, top, t), P(len / 2, top, t), P(len / 2, top, -t), [0, 1, 0], [ax, 0, az], [[u0, 0], [u0, a.t / scale.top], [u0 + len / scale.top, a.t / scale.top], [u0 + len / scale.top, 0]], TOP, 1, [9, 9, 9, 9]);
  if (a.crenel !== false && top > 2.4) crenels(B, [{ x: a.x - ax * len / 2, z: a.z - az * len / 2, s: 0 }, { x: a.x + ax * len / 2, z: a.z + az * len / 2, s: len }], { h: top, t: a.t, ruin: a.ruin || 0 }, rng, scale);
}

// Rock and old foundations under the edge of the floor, going down into the mist.
// raised: the height of what goes up beside the place. There it does not fall; and nobody has built anything under the rest.
// spans: the bridges of stone (ruines.js), { x, z, a: which way they go, w: half their width, crown: how thick they are where they are the thinnest, arches: [[metres from the middle, half its width], ...] }.
const arched = (spans) => (x, z) => {
  for (const s of spans) {
    const dx = x - s.x, dz = z - s.z, t = dx * s.a[0] + dz * s.a[1]; if (Math.abs(dz * s.a[0] - dx * s.a[1]) > s.w) continue;
    for (const [c, r] of s.arches) if (Math.abs(t - c) < r) return Math.sqrt(r * r - (t - c) * (t - c)) - r - s.crown;
  }
  return -99;
};
function buildCliffs(B, polys, scale, raised, spans) {
  const rng = makeRng(991), low = spans && arched(spans);
  for (const poly of polys) {
    let area = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += (poly[j][0] - poly[i][0]) * (poly[j][1] + poly[i][1]);
    const ring = area > 0 ? poly : poly.slice().reverse();
    const pts = resample(ring, true, 0.7), n = pts.length - 1, levels = [0, -0.5, -1.05, -1.7, -2.4, -3.2, -4.1, -5.3, -7.5], off = [];
    // sideways bulges, the same at both ends of the loop
    for (let i = 0; i < n; i++) off.push(levels.map((y, k) => (k === 0 ? 0.03 : k === 1 ? 0.02 : (rng.next() - 0.6) * (0.22 + 0.075 * -y) + 0.11 * y)));      // the land hangs over its own foot
    off.push(off[0]);
    let nx, nz;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      nx = -dz / l; nz = dx / l;
      const sign = area !== 0 ? -1 : 1;
      nx *= sign; nz *= sign;
      if (nz < -0.2 || (raised && [0.9, -0.9].some((o) => stands(raised, (a.x + b.x) / 2 + nx * o, (a.z + b.z) / 2 + nz * o)))) continue;
      if (low && [a, b].some((q) => low(q.x, q.z) > -99)) { arch(B, a, b, low, [nx, 0, nz], [-dx / l, 0, -dz / l], scale.wall); continue; }
      for (let k = 0; k < levels.length - 1; k++) {
        const p = (q, o, y) => [q.x + sign * q.nx * o, y, q.z + sign * q.nz * o];
        const o00 = off[i][k], o01 = off[i][k + 1], o10 = off[i + 1][k], o11 = off[i + 1][k + 1], y0 = levels[k], y1 = levels[k + 1];
        const lean = ((o00 + o10) - (o01 + o11)) / 2 / (y0 - y1), nn = norm(nx, lean, nz), built = !raised && (k < 2 || (k < 4 && Math.sin(a.s * 0.9) + Math.sin(a.s * 2.3 + 1) > (k - 2) * 0.9 - 0.5)), sc = built ? scale.wall : scale.cliff, s0 = a.s / sc, s1 = b.s / sc;
        const v0 = -y0 / sc, v1 = -y1 / sc;
        // seen from outside, u grows to the right
        B.quad(p(b, o10, y0), p(b, o11, y1), p(a, o01, y1), p(a, o00, y0), nn, [-dx / l, 0, -dz / l], [[-s1, v0], [-s1, v1], [-s0, v1], [-s0, v0]], built ? WALL : CLIFF, k === 0 ? 1.15 : 1, [k === 0 ? 0 : 9, 9, 9, k === 0 ? 0 : 9]);
      }
    }
  }
}

// The side of a bridge, from a to b: straight down, as far as there is stone under it.
function arch(B, a, b, low, n, t, scale) {
  const N = 5, at = (j) => { const k = j / N, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; return { x, z, s: a.s + (b.s - a.s) * k, y: Math.max(low(x, z), -7.5) }; };
  for (let j = 0; j < N; j++) for (let p = at(j), q = at(j + 1), y0 = 0; y0 > Math.min(p.y, q.y); y0 -= 0.5) {
    const y1 = y0 - 0.5, [pa, pb, qa, qb] = [[p, y0], [p, y1], [q, y0], [q, y1]].map(([o, y]) => ({ o, y: Math.max(y, o.y) })), P = ({ o, y }) => [o.x, y, o.z], uv = ({ o, y }) => [-o.s / scale, -y / scale];
    B.quad(P(qa), P(qb), P(pb), P(pa), n, t, [uv(qa), uv(qb), uv(pb), uv(pa)], WALL, y0 === 0 ? 1.15 : 1, [y0 ? 9 : 0, 9, 9, y0 ? 9 : 0]);
  }
}

const VERT = /* glsl */`
attribute vec3 aTan; attribute vec3 aKind; attribute vec4 aStone;
varying vec3 vPos, vNor, vTan, vKind; varying vec2 vUv1; varying vec4 vStone;
void main() { vPos = position; vStone = aStone; vNor = normal; vTan = aTan; vUv1 = uv; vKind = aKind; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const FRAG = (blood, hide) => /* glsl */`
${LIGHT_GLSL}
varying vec3 vPos, vNor, vTan, vKind; varying vec2 vUv1; varying vec4 vStone;
uniform sampler2DArray uStoneC, uStoneN; uniform sampler2D uNoise; uniform vec3 uStoneGain, uStoneLayer;
${blood || ''}
${hide}
${SPRAYED}
void main() {
  hideHero(vPos.z, vPos.y);
  int kind = int(vKind.x + 0.5); float layer = uStoneLayer[kind], gain = uStoneGain[kind];
  vec4 nh = texture(uStoneN, vec3(vUv1, layer), -0.6);
  vec3 alb = texture(uStoneC, vec3(vUv1, layer), -0.6).rgb * gain;
  vec2 t = nh.rg * 2.0 - 1.0;
  float y = vPos.y;
  vec4 big = texture(uNoise, vec2(vPos.x + vPos.z * 0.7, vPos.y * 1.3 - vPos.z * 0.4) * 0.09);
  float d = min(min(vStone.x, vStone.z - vStone.x), min(vStone.y, vStone.w - vStone.y)) + (big.a - 0.5) * 0.035;
  if (d < 1.0) {                                                          // one cut stone: its own joint, its own worn lip
    alb = mix(alb, textureLod(uStoneC, vec3(vUv1, layer), 5.0).rgb * gain, mix(0.5, 0.85, smoothstep(0.6, 1.1, vStone.z)));
    t *= 0.4;
    alb *= mix(0.22, 1.0, smoothstep(0.002, 0.026, d)) * (1.0 + 0.75 * smoothstep(0.012, 0.034, d) * (1.0 - smoothstep(0.045, 0.1, d)));
    alb *= 1.0 - 0.5 * smoothstep(0.8, 0.9, min(vStone.z, vStone.w)) * smoothstep(0.022, 0.008, abs(d - 0.145));   // a groove round the large slabs
  }
  vec3 N = normalize(vNor), T = normalize(vTan - N * dot(vTan, N)), B = cross(N, T);   // B: up in the painting
  vec3 n = normalize(T * t.x + B * t.y + N * 0.9);
  float worn = 1.0 - smoothstep(0.015, 0.075, vKind.y + (big.a - 0.5) * 0.05);        // edges polished by the weather
  float top = step(0.5, N.y); alb *= mix(0.82, uEnds.z > 0.0 ? 0.2 : 1.35, top);                       // under the ground there is only earth up there: it is the cut that one sees
  alb *= vKind.z * mix(0.66, 1.25, big.r) * (1.0 + worn * mix(0.75, 0.5, top));
  float foot = smoothstep(-0.05, 1.3, y + (big.g - 0.5) * 0.5);
  float ao = mix(0.6, 1.0, smoothstep(0.1, 0.7, nh.b)) * mix(mix(0.3, 0.8, foot), 1.0, top);
  float rough = nh.a, spec = 0.0;
  if (uPale > 0.0) { float g = dot(alb, vec3(0.3, 0.59, 0.11)); alb = mix(alb, mix(vec3(g), vec3(0.44, 0.42, 0.38) * smoothstep(0.0, 0.11, g), 0.72), uPale); }
  if (uSnow > 0.0) {                                                                    // the stone of the scholars is pale, and the snow lies on what looks at the sky
    float g = dot(alb, vec3(0.3, 0.59, 0.11)); alb = mix(alb, mix(vec3(g), vec3(0.46, 0.47, 0.48) * smoothstep(0.0, 0.11, g), 0.72) * vec3(1.0, 1.0, 1.02), uSnow);
    alb = mix(alb, SNOW, uSnow * top * smoothstep(0.25, 0.5, big.g + 0.25));
  }
${blood ? '  if (y < 0.6 && y > -0.05) { vec3 nn = n; vec3 stained = alb; bloodOn(vPos.xz + N.xz * 0.1, stained, nn, rough, spec); alb = mix(stained, alb, smoothstep(0.1, 0.6, y + (big.b - 0.5) * 0.4)); }' : ''}
  gBias = 0.16;
  vec3 c = shade(alb, n, vPos, clamp(rough - spec, 0.1, 1.0), 0.0, ao, 0.0);
#ifdef CLIFF
  c *= exp(min(y, 0.0) * 0.22);
  float a = uShaft.w > 0.0 ? sprayed(vPos) : smoothstep(-5.8, -0.9, y + (big.b - 0.5) * 2.4);                  // melts in the clouds below, or in the spray
  gl_FragColor = vec4(finish(c, vec3(vPos.x, 0.0, vPos.z), gl_FragCoord.xy) * a, a);
#else
  gl_FragColor = vec4(finish(c, vPos, gl_FragCoord.xy), 1.0);
#endif
}`;

// A closed wall whose inside is nearly filled by its own stones.
function solid(w) {
  if (!w.closed) return false;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of w.path) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return w.t > 0.33 * Math.min(x1 - x0, z1 - z0);
}

export class Masonry {
  constructor(stage) {
    const { blood, hide, shared } = stage.chunks;
    this.uniforms = Object.assign({ ...lightUniforms, ...stage.hideUniforms, uStoneC: { value: null }, uStoneN: { value: null }, uNoise: { value: null }, uStoneGain: { value: new Vector3(1, 1, 1) }, uStoneLayer: { value: new Vector3(0, 1, 2) } }, shared);
    const make = (extra) => new ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG(blood, hide), side: 2, ...extra });
    this.mesh = new Mesh(new BufferGeometry(), make({}));
    this.mesh.renderOrder = 10; this.mesh.name = 'masonry';
    this.cliffs = new Mesh(new BufferGeometry(), make({ defines: { CLIFF: '' }, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    this.cliffs.renderOrder = -5; this.cliffs.name = 'cliffs';
    for (const m of [this.mesh, this.cliffs]) { m.frustumCulled = false; m.visible = false; }
  }
  build(zone, kit) {
    const walls = new Builder(), rock = new Builder(), scale = { ...kit.stoneScale(zone.biome), leaf: BIOMES[zone.biome]?.stones?.[0] === 'hedge' }; this.land = zone.biome;
    if (zone.floor && zone.floor.abyss) buildCliffs(rock, zone.floor.polys, scale, zone.relief, zone.floor.spans);
    const list = (zone.walls || []).filter((w) => w.path && w.path.length > 1), over = scale.leaf ? steps(list) : null;
    list.forEach((w, i) => { if (solid(w)) buildTower(walls, w, scale); else buildWall(walls, over?.[i] ? { ...w, h: w.h + over[i] * 0.001 } : w, scale); });
    for (const a of zone.arches || []) buildArch(walls, a, scale);
    for (const [m, b] of [[this.mesh, walls], [this.cliffs, rock]]) { m.geometry.dispose(); m.full = b.c > 0; m.geometry = b.geometry(); }
    this.dress(kit);
  }
  dress(kit) {
    const u = this.uniforms, here = kit.walled(this.land);
    u.uStoneC.value = kit.stoneC.texture; u.uStoneN.value = kit.stoneN.texture; u.uNoise.value = kit.noise; kit.stoneOf(this.land, u);
    this.mesh.visible = !!this.mesh.full && here; this.cliffs.visible = !!this.cliffs.full && here;
  }
}
