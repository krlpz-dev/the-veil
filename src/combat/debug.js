import { BufferAttribute, BufferGeometry, LineBasicMaterial, LineSegments } from 'three';

// Draws what the rules see: capsules, blades, the path of the edge and the points of contact.
const MAX = 24000, UP = [[1, 0, 0], [0, 0, 1], [0, 1, 0]];
export class DebugView {
  constructor(scene) {
    this.geo = new BufferGeometry(); this.p = new Float32Array(MAX * 3); this.c = new Float32Array(MAX * 3); this.n = 0; this.on = false; this.path = false; this.keep = 0; this.marks = [];
    this.geo.setAttribute('position', new BufferAttribute(this.p, 3)); this.geo.setAttribute('color', new BufferAttribute(this.c, 3));
    this.mesh = new LineSegments(this.geo, new LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 99; this.trail = []; scene.add(this.mesh);
  }
  line(ax, ay, az, bx, by, bz, r, g, b) { const i = this.n * 3; if (this.n + 2 > MAX) return; this.p.set([ax, ay, az, bx, by, bz], i); this.c.set([r, g, b, r, g, b], i); this.n += 2; }
  capsule(k, r, g, b) {
    this.line(k.ax, k.ay, k.az, k.bx, k.by, k.bz, r, g, b); const dx = k.bx - k.ax, dy = k.by - k.ay, dz = k.bz - k.az, l = Math.hypot(dx, dy, dz) || 1;
    for (const u of UP) { // three circles at both ends, good enough to read the volume
      const e = [u[1] * dz - u[2] * dy, u[2] * dx - u[0] * dz, u[0] * dy - u[1] * dx], m = Math.hypot(...e) || 1, a = e.map((v) => v / m), f = [(dy * a[2] - dz * a[1]) / l, (dz * a[0] - dx * a[2]) / l, (dx * a[1] - dy * a[0]) / l];
      if (u !== UP[0]) continue;
      for (let i = 0; i < 12; i++) { const s = (i / 12) * 6.283, t = ((i + 1) / 12) * 6.283, p = (v, o) => [0, 1, 2].map((x) => o[x] + k.r * (a[x] * Math.cos(v) + f[x] * Math.sin(v))); for (const o of [[k.ax, k.ay, k.az], [k.bx, k.by, k.bz]]) this.line(...p(s, o), ...p(t, o), r, g, b); if (i % 3 === 0) this.line(...p(s, [k.ax, k.ay, k.az]), ...p(s, [k.bx, k.by, k.bz]), r, g, b); }
    }
  }
  contact(c) { this.marks.push({ x: c.point.x, y: c.point.y, z: c.point.z, vx: c.vel.x * 0.012, vy: c.vel.y * 0.012, vz: c.vel.z * 0.012, life: 0.25 }); }
  // Remember where the edges went since the last picture.
  step(fighters, dt) {
    if (this.path) for (const f of fighters) for (const e of f.body.weapon ? [f.body.blade] : f.strike ? [f.body.fists.R, f.body.fists.L] : []) { const h = f.phase === 'hit' ? 1 : 0; this.trail.push([e.ax, e.ay, e.az, e.bx, e.by, e.bz, e.qx, e.qy, e.qz, h]); }
    for (const m of this.marks) m.life -= dt; this.marks = this.marks.filter((m) => m.life > 0); this.build(fighters);
  }
  build(fighters) {
    this.n = 0;
    if (this.on) for (const f of fighters) { for (const c of f.body.capsules) if (c.on) { const h = f.phase === 'hit' ? 1 : 0.35; this.capsule(c, 0.2, 0.75, h * 0.4); } if (f.body.weapon) this.capsule(f.body.blade, 1, 0.8, 0.2); }
    for (const t of this.trail) { this.line(t[3], t[4], t[5], t[6], t[7], t[8], t[9] ? 1 : 0.55, t[9] ? 0.35 : 0.6, t[9] ? 0.15 : 0.7); if (t[9]) this.line(t[0] + (t[3] - t[0]) * 0.6, t[1] + (t[4] - t[1]) * 0.6, t[2] + (t[5] - t[2]) * 0.6, t[3], t[4], t[5], 0.5, 0.25, 0.12); }
    for (const m of this.marks) { const s = 0.09; this.line(m.x - s, m.y, m.z, m.x + s, m.y, m.z, 1, 1, 0); this.line(m.x, m.y - s, m.z, m.x, m.y + s, m.z, 1, 1, 0); this.line(m.x, m.y, m.z, m.x + m.vx, m.y + m.vy, m.z + m.vz, 0, 1, 1); }
    this.geo.setDrawRange(0, this.n); this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
  flush() { this.trail.length = 0; }
  clear() { this.trail.length = 0; this.marks.length = 0; this.n = 0; }
}
