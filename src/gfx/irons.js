import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh } from 'three';

// A chain between two wrists, link by link, and the iron round each of them. One mesh. It hangs, it lies on the ground, it is pulled: one gives it its two ends (or one, and the other falls).
const LINKS = 21, LONG = 0.078, WIDE = 0.038, THICK = 0.0125, ROUND = 10, SIDES = 3, CUFF = [0.047, 0.017, 0.013];        // metres: half a link, and how thick it is; the iron of a wrist: how wide, how high, how thick
const IRON = [0.42, 0.42, 0.43], WORN = [0.56, 0.52, 0.47], FALLS = 9.8, KEEPS = 0.985, TIMES = 10, FLOOR = 0.016;
const { cos, hypot, sin, PI } = Math;

// One closed ring in the plane xy, its long side along y. half: how long its straight part is.
function ring(rx, ry, tx, tz, out) {
  const from = out.pos.length / 3; for (let i = 0; i < ROUND; i++) for (let k = 0; k < SIDES; k++) {
    const a = (i / ROUND) * 2 * PI, b = (k / SIDES) * 2 * PI + 0.5, x = cos(a), y = sin(a); out.pos.push(x * (rx + tx * cos(b)), y * (ry + tx * cos(b)), tz * sin(b)); out.nor.push(x * cos(b), y * cos(b), sin(b));
    const p = from + i * SIDES + k, q = from + ((i + 1) % ROUND) * SIDES + k, r = from + i * SIDES + ((k + 1) % SIDES), s = from + ((i + 1) % ROUND) * SIDES + ((k + 1) % SIDES); out.index.push(p, q, r, r, q, s);
  }
}
export class Irons {
  constructor(scene, material, long) {
    const o = { pos: [], nor: [], index: [] }; for (let i = 0; i < LINKS; i++) ring(WIDE, LONG, THICK, THICK, o); for (let i = 0; i < 2; i++) ring(CUFF[0], CUFF[0], CUFF[2], CUFF[1], o);
    this.base = o; this.each = ROUND * SIDES; const n = o.pos.length, col = new Float32Array(n), g = (this.g = new BufferGeometry()); for (let v = 0; v < n / 3; v++) { const w = (v * 7) % 11 < 3 ? WORN : IRON, k = 0.8 + 0.3 * (((v / this.each) | 0) % 3) / 2; for (let j = 0; j < 3; j++) col[v * 3 + j] = w[j] * k; }
    this.pos = new Float32Array(n); this.nor = new Float32Array(n); for (const [name, a] of [['position', this.pos], ['normal', this.nor]]) g.setAttribute(name, new BufferAttribute(a, 3).setUsage(DynamicDrawUsage)); g.setAttribute('color', new BufferAttribute(col, 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array((n / 3) * 2), 2)); g.setIndex(o.index);
    this.mesh = new Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.name = 'irons'; scene.add(this.mesh); this.scene = scene;
    this.gap = long / LINKS; this.p = null;
  }
  // a, b: { p: [x, y, z], d: the way the forearm goes, unit }, or null when nothing holds that end any more.
  step(a, b, dt) {
    const n = LINKS + 1; if (!this.p) { const q = a || b, r = b || a; this.p = Array.from({ length: n }, (_, i) => [0, 1, 2].map((j) => q.p[j] + ((r.p[j] - q.p[j]) * i) / LINKS)); this.q = this.p.map((v) => [...v]); }
    const { p, q, gap } = this, h = Math.min(dt, 0.034), pin = () => { if (a) p[0] = [...a.p]; if (b) p[n - 1] = [...b.p]; };
    if (h > 0) for (let i = 0; i < n; i++) { const v = p[i], w = q[i]; for (let j = 0; j < 3; j++) { const m = Math.max(-0.4, Math.min(0.4, (v[j] - w[j]) * KEEPS)); w[j] = v[j]; v[j] += m - (j === 1 ? FALLS * h * h : 0); } if (v[1] <= FLOOR) { v[1] = FLOOR; v[0] -= (v[0] - w[0]) * 0.5; v[2] -= (v[2] - w[2]) * 0.5; } }
    for (let k = 0; k < TIMES; k++) { pin(); for (let i = 1; i < n; i++) { const u = p[i - 1], v = p[i], x = v[0] - u[0], y = v[1] - u[1], z = v[2] - u[2], l = hypot(x, y, z) || 1e-6, s = (l - gap) / l / 2; if (s <= 0) continue; u[0] += x * s; u[1] += y * s; u[2] += z * s; v[0] -= x * s; v[1] = Math.max(FLOOR, v[1] - y * s); v[2] -= z * s; } } pin();
    for (let i = 0; i < LINKS; i++) { const u = p[i], v = p[i + 1]; this.puts(i, [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2], [v[0] - u[0], v[1] - u[1], v[2] - u[2]], i % 2); }
    [a, b].forEach((e, i) => this.puts(LINKS + i, e ? e.p : [0, -50, 0], e ? e.d : [0, 1, 0], 2)); this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
  // The ring i, its middle at c, along d. how: 0, 1 a link, and the next one turned the other way; 2 round something that goes along d.
  puts(i, c, d, how) {
    const l = hypot(...d), f = l > 1e-5 ? d.map((v) => v / l) : [0, 1, 0], s = Math.abs(f[1]) > 0.94 ? [1, 0, 0] : [0, 1, 0], x = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]], m = hypot(...x) || 1; for (let j = 0; j < 3; j++) x[j] /= m; const z = [x[1] * f[2] - x[2] * f[1], x[2] * f[0] - x[0] * f[2], x[0] * f[1] - x[1] * f[0]];
    const [X, Y, Z] = how === 2 ? [x, z, f] : how ? [z, f, x] : [x, f, z], { base, each, pos, nor } = this; for (let v = i * each * 3, e = v + each * 3; v < e; v += 3) for (let j = 0; j < 3; j++) { pos[v + j] = c[j] + base.pos[v] * X[j] + base.pos[v + 1] * Y[j] + base.pos[v + 2] * Z[j]; nor[v + j] = base.nor[v] * X[j] + base.nor[v + 1] * Y[j] + base.nor[v + 2] * Z[j]; }
  }
  remove() { this.scene.remove(this.mesh); this.g.dispose(); }
}
