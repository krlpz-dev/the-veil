import { BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage, Mesh, RGBAFormat, Sphere, SRGBColorSpace, Vector3 } from 'three';
import { makeRng } from '../core/rng.js';
import { J } from './skeleton.js';
import { qirot, qrot } from './flat.js';
import { twin } from './flesh.js';

// Black hair, longer than a man, from the brow down to the small of the back. There is always some wind in it, and it always goes the same way: behind her, like the smoke of something that burns.
// Each lock is a chain of points in the world, and a ribbon that shows its flat side to the eye above. Used by a body as if it were a cape (wool.js): step, refresh, straps, sheer.
const LOCKS = 176, N = 11, RATE = 1 / 60, FALL = 5, AIR = 2.6, WIND = 6, EYE = [0, 0.669, 0.743], STIFF = 0.22;           // locks, points of each; seconds between two steps; m/s2; how much the air holds it, 1/s; m/s; where one looks at her from (gfx/camera.js)
// Where they come from: which bone, how many of them, how long (metres for somebody of one size), and where on it: across, up, behind.
const FROM = [['Head', 70, [0.85, 1.45], (r) => { const a = r.range(-1.9, 1.9), h = r.range(0.1, 1); return [Math.sin(a) * 0.082 * Math.sqrt(1 - h * h * 0.8), 0.085 + 0.14 * h, -0.02 - Math.cos(a) * 0.09 * Math.sqrt(1 - h * h * 0.8)]; }],
  ['neck', 24, [0.8, 1.3], (r) => [r.range(-0.07, 0.07), r.range(0, 0.1), -0.06]], ['Spine', 44, [0.75, 1.3], (r) => [r.range(-0.17, 0.17), r.range(-0.02, 0.16), -0.13]], ['Spine01', 24, [0.6, 1.1], (r) => [r.range(-0.12, 0.12), r.range(0, 0.12), -0.13]], ['Spine02', 14, [0.5, 0.9], (r) => [r.range(-0.1, 0.1), r.range(0, 0.1), -0.12]]];
const TRUNK = [['Hips', 'Spine01', 0.155], ['Spine01', 'neck', 0.165], ['neck', 'Head', 0.085], ['LeftArm', 'RightArm', 0.09]], V = new Float32Array(6);

class Mane {
  constructor(body, size) {
    const rng = makeRng(41), S = (this.size = size), skel = body.asset.skel, n = LOCKS * N; this.body = body; this.sheer = 0; this.straps = [{}, {}]; this.lazy = false; this.t = 0; this.owed = 0; this.born = false; this.lift = 0;
    this.x = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.root = []; this.len = new Float32Array(LOCKS); this.wide = new Float32Array(LOCKS); this.luck = new Float32Array(LOCKS);
    for (const [bone, many, [a, b], at] of FROM) for (let k = 0; k < many; k++) { const j = J[bone], i = this.root.length, p = at(rng).map((v) => v * S), l = new Float32Array(3); qirot(l, 0, skel.bindQuat, j * 4, ...p); this.root.push({ j, l }); this.len[i] = (rng.range(a, b) * S) / (N - 1); this.wide[i] = (0.007 + 0.024 * rng.next() ** 2) * S; this.luck[i] = rng.range(0, 6.28); }
    const g = (this.geometry = new BufferGeometry()), p = (this.p = new BufferAttribute(new Float32Array(n * 2 * 3), 3)), q = (this.q = new BufferAttribute(new Float32Array(n * 2 * 3), 3)), uv = new Float32Array(n * 4), idx = []; p.setUsage(DynamicDrawUsage); q.setUsage(DynamicDrawUsage);
    for (let i = 0; i < LOCKS; i++) for (let k = 0; k < N; k++) { const v = (i * N + k) * 2; for (let e = 0; e < 2; e++) { uv[(v + e) * 2] = (i + 0.5) / LOCKS; uv[(v + e) * 2 + 1] = k / (N - 1); } if (k + 1 < N) idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3, v, v + 2, v + 1, v + 2, v + 3, v + 1); }
    g.setAttribute('position', p); g.setAttribute('normal', q); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new Sphere(new Vector3(), 3 * S); this.cap = TRUNK.map(([a, b, r]) => [J[a] * 3, J[b] * 3, r * S * 0.92]);
  }
  catches() {}
  roots(pos, quat) { const { x } = this; for (let i = 0; i < LOCKS; i++) { const { j, l } = this.root[i], a = i * N * 3; qrot(V, 0, quat, j * 4, l[0], l[1], l[2]); for (let c = 0; c < 3; c++) x[a + c] = V[c] + pos[j * 3 + c]; } }
  step(dt, pos, quat) {
    this.roots(pos, quat); const h = J.Hips * 3, s = J.Spine * 3; let bx = pos[h] - pos[s], bz = pos[h + 2] - pos[s + 2]; const l = Math.hypot(bx, bz) || 1; bx /= l; bz /= l; const { x, o } = this;
    if (!this.born || Math.hypot(x[0] - this.lx, x[2] - this.lz) > 1.5) { this.born = true; for (let i = 0; i < LOCKS; i++) for (let k = 1; k < N; k++) { const a = (i * N + k) * 3, b = a - 3, d = this.len[i]; x[a] = x[b] + bx * d * 0.9; x[a + 1] = Math.max(0.03, x[b + 1] - d * 0.4); x[a + 2] = x[b + 2] + bz * d * 0.9; } o.set(x); }
    this.lx = x[0]; this.lz = x[2]; this.owed = Math.min(this.owed + dt, RATE * 3); this.dirty = true; while (this.owed >= RATE - 1e-6) { this.owed -= RATE; this.moves(pos, bx, bz, this.body.y); }
  }
  moves(pos, bx, bz, floor) {
    const { x, o, len, luck } = this, h = RATE, t = (this.t += h), rub = Math.exp(-AIR * h), blow = 1 - rub, up = (this.lift || 0), w = WIND * (1 + 0.25 * Math.sin(t * 0.7));
    for (let i = 0; i < LOCKS; i++) {
      const d = len[i], u = luck[i]; o.set(x.subarray(i * N * 3, i * N * 3 + 3), i * N * 3);
      for (let k = 1; k < N; k++) {
        const a = (i * N + k) * 3, b = a - 3, f = k / N, g = Math.sin(t * 1.3 + u * 0.35 - k * 0.22) * 0.75 + (u - 3.14) * 0.16, e = Math.sin(t * 0.9 + u * 0.4 - k * 0.2) * 0.6 + 1.5 * f, wx = bx * w + bz * g, wz = bz * w - bx * g, wy = e + 4.5 * up;
        const vx = x[a] - o[a], vy = x[a + 1] - o[a + 1], vz = x[a + 2] - o[a + 2]; o[a] = x[a]; o[a + 1] = x[a + 1]; o[a + 2] = x[a + 2];
        x[a] += vx * rub + wx * h * blow; x[a + 1] += vy * rub + wy * h * blow - FALL * (1 - 0.8 * up) * h * h; x[a + 2] += vz * rub + wz * h * blow;
        if (k > 1) { const c = b - 3; for (let i = 0; i < 3; i++) x[a + i] += (2 * x[b + i] - x[c + i] - x[a + i]) * STIFF; }                       // it bends, it does not fold
        let dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], m = d / (Math.hypot(dx, dy, dz) || 1); x[a] = x[b] + dx * m; x[a + 1] = x[b + 1] + dy * m; x[a + 2] = x[b + 2] + dz * m;                       // from the root to the end: it never gets longer
        if (k < 6) for (const [p, q, r] of this.cap) { const ax = pos[p], ay = pos[p + 1], az = pos[p + 2], ux = pos[q] - ax, uy = pos[q + 1] - ay, uz = pos[q + 2] - az, s = Math.min(1, Math.max(0, ((x[a] - ax) * ux + (x[a + 1] - ay) * uy + (x[a + 2] - az) * uz) / (ux * ux + uy * uy + uz * uz || 1))); dx = x[a] - ax - ux * s; dy = x[a + 1] - ay - uy * s; dz = x[a + 2] - az - uz * s; const c = dx * dx + dy * dy + dz * dz; if (c < r * r) { m = r / (Math.sqrt(c) || 1) - 1; x[a] += dx * m; x[a + 1] += dy * m; x[a + 2] += dz * m; } }
        if (x[a + 1] < floor + 0.03) x[a + 1] = floor + 0.03;
      }
    }
  }
  // Drawn: each ribbon is turned towards the eye.
  refresh() {
    if (!this.dirty) return; this.dirty = false; const { x, wide } = this, P = this.p.array, M = this.q.array, [, ey, ez] = EYE;
    for (let i = 0; i < LOCKS; i++) for (let k = 0; k < N; k++) {
      const c = (i * N + k) * 3, a = k ? c - 3 : c, b = k < N - 1 ? c + 3 : c, tx = x[b] - x[a], ty = x[b + 1] - x[a + 1], tz = x[b + 2] - x[a + 2]; let sx = ty * ez - tz * ey, sy = -tx * ez, sz = tx * ey; const l = Math.hypot(sx, sy, sz) || 1, f = k / (N - 1), w = (wide[i] * (f < 0.25 ? 0.7 + 1.2 * f : 1) * (1 - f) ** 1.1 + 0.003) / l; sx *= w; sy *= w; sz *= w;
      const v = c * 2; for (let e = 0; e < 2; e++) { const s = e ? -1 : 1, j = v + e * 3; P[j] = x[c] + sx * s; P[j + 1] = x[c + 1] + sy * s; P[j + 2] = x[c + 2] + sz * s; M[j] = sx * s * 9; M[j + 1] = ey; M[j + 2] = ez; }
    }
    const s = this.geometry.boundingSphere.center; s.set(x[0], x[1], x[2]); this.p.needsUpdate = this.q.needsUpdate = true;
  }
  dispose() { this.geometry.dispose(); }
}

let ink = null, plain = null;
// Black, and not all of it the same black.
function dye() { if (ink) return ink; const d = new Uint8Array(64 * 4), r = makeRng(9); for (let i = 0; i < 64; i++) { const v = 9 + 15 * r.next() ** 2; d.set([v, v, v * 1.12, 255], i * 4); } ink = new DataTexture(d, 64, 1, RGBAFormat); ink.colorSpace = SRGBColorSpace; ink.needsUpdate = true; plain = [[128, 128, 255], [255, 215, 0]].map((c) => Object.assign(new DataTexture(new Uint8Array([...c, 255]), 1, 1, RGBAFormat), { needsUpdate: true })); return ink; }
export function hangMane(body, model) {
  const cape = new Mane(body, body.scale), m = twin(model), t = dye(), u = m.uniforms; if (u?.map) { u.map = { value: t }; if (u.normalMap) u.normalMap = { value: plain[0] }; if (u.ormMap) u.ormMap = { value: plain[1] }; if (u.uShine) u.uShine = { value: 0.1 }; } else m.map = t;
  const mesh = new Mesh(cape.geometry, m); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.name = 'cape'; return { cape, mesh };
}
