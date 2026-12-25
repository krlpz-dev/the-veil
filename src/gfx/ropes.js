import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh } from 'three';

// Hemp under a load, all of it in one mesh. Each rope goes through a few points one gives it, and hangs between the first two. material: what small things are painted with (small.js).
export const RINGS = 16, SIDES = 5; const THICK = 0.021, HEMP = [0.25, 0.185, 0.11];                                   // rings along each of them; metres
const VERTS = RINGS * (SIDES + 1);
export class Ropes {
  constructor(scene, material, count, low = THICK, tint = HEMP) {                                                     // low: no point of it is any lower: the ground
    this.low = low;
    const g = (this.g = new BufferGeometry()), n = count * VERTS, index = []; this.count = count; this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); const col = new Float32Array(n * 3);
    for (let r = 0; r < count; r++) for (let i = 0; i < RINGS; i++) for (let k = 0; k <= SIDES; k++) {
      const v = r * VERTS + i * (SIDES + 1) + k, dark = 0.72 + 0.4 * ((i * 2 + k * 3) % 5) / 4; for (let j = 0; j < 3; j++) col[v * 3 + j] = tint[j] * dark;              // it is twisted: some of it is always in the shade
      if (i && k < SIDES) { const a = v - SIDES - 1; index.push(a, a + 1, v, v, a + 1, v + 1); }
    }
    for (const [name, a] of [['position', this.pos], ['normal', this.nor]]) g.setAttribute(name, new BufferAttribute(a, 3).setUsage(DynamicDrawUsage)); g.setAttribute('color', new BufferAttribute(col, 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex(index);
    this.mesh = new Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; scene.add(this.mesh); this.scene = scene;
  }
  // The rope r through p: [[x, y, z], ...]. sag: metres it hangs between the first two of them.
  lay(r, p, sag) {
    const { pos, nor } = this, n = p.length - 1, L = []; let all = 0; for (let i = 0; i < n; i++) all += L[i] = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1], p[i + 1][2] - p[i][2]) || 1e-4;
    const at = (u) => { let s = u * all, i = 0; while (i < n - 1 && s > L[i]) s -= L[i++]; const k = s / L[i], q = [0, 1, 2].map((j) => p[i][j] + (p[i + 1][j] - p[i][j]) * k); if (!i) q[1] -= 4 * sag * k * (1 - k); q[1] = Math.max(q[1], this.low); return q; };
    for (let i = 0; i < RINGS; i++) {
      const u = i / (RINGS - 1), q = at(u), a = at(Math.max(0, u - 0.03)), b = at(Math.min(1, u + 0.03)), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, x = d[0] / l, y = d[1] / l, z = d[2] / l, h = Math.hypot(x, z) || 1, sx = z / h, sz = -x / h;      // s: across it, level; t: the other way across
      const tx = y * sz, ty = z * sx - x * sz, tz = -y * sx;
      for (let k = 0; k <= SIDES; k++) { const w = (k / SIDES) * 6.2832 + u * 9, c = Math.cos(w), e = Math.sin(w), v = (r * VERTS + i * (SIDES + 1) + k) * 3, nx = sx * c + tx * e, ny = ty * e, nz = sz * c + tz * e; nor[v] = nx; nor[v + 1] = ny; nor[v + 2] = nz; pos[v] = q[0] + nx * THICK; pos[v + 1] = q[1] + ny * THICK; pos[v + 2] = q[2] + nz * THICK; }
    }
  }
  sent() { this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true; }
  remove() { this.scene.remove(this.mesh); this.g.dispose(); }
}
