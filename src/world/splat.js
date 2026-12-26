// The painted floor: four weights per cell, brushed on by the places.
import { exact as Math } from '../core/exact.js';
export class Splat {
  constructor(b, res = 4) {
    this.b = b; this.res = res; this.w = Math.round((b.maxX - b.minX) * res); this.h = Math.round((b.maxZ - b.minZ) * res);
    this.a = new Float32Array(this.w * this.h * 4);
  }
  // fn(x, z, out) writes the four base weights.
  fill(fn) {
    const { w, h, res, b, a } = this, o = [0, 0, 0, 0];
    for (let j = 0, k = 0; j < h; j++) { const z = b.minZ + (j + 0.5) / res; for (let i = 0; i < w; i++, k += 4) { o[0] = o[1] = o[2] = o[3] = 0; fn(b.minX + (i + 0.5) / res, z, o); a[k] = o[0]; a[k + 1] = o[1]; a[k + 2] = o[2]; a[k + 3] = o[3]; } }
    return this;
  }
  // Soft irregular dab of one layer that covers the others.
  dab(x, z, r, layer, strength = 1, noise = null, stretch = 1, angle = 0) {
    const { w, h, res, b, a } = this, R = r * Math.max(1, stretch) * 1.35, c = Math.cos(angle), s = Math.sin(angle);
    const i0 = Math.max(0, Math.floor((x - R - b.minX) * res)), i1 = Math.min(w - 1, Math.ceil((x + R - b.minX) * res)), j0 = Math.max(0, Math.floor((z - R - b.minZ) * res)), j1 = Math.min(h - 1, Math.ceil((z + R - b.minZ) * res));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = b.minX + (i + 0.5) / res, pz = b.minZ + (j + 0.5) / res, dx = px - x, dz = pz - z, u = (dx * c + dz * s) / stretch, v = -dx * s + dz * c;
      let d = Math.sqrt(u * u + v * v) / r; if (noise) d += noise(px, pz, r * 0.9 + 0.5, 3) * 0.32;
      if (d >= 1) continue;
      const q = strength * Math.min(1, (1 - d) * 2.2), k = (j * w + i) * 4;
      for (let l = 0; l < 4; l++) a[k + l] *= 1 - q;
      a[k + layer] += q;
    }
    return this;
  }
  bake() {
    const n = this.w * this.h, a = this.a, data = new Uint8Array(n * 4);
    for (let k = 0; k < n * 4; k += 4) {
      const t = 255 / Math.max(1e-6, a[k] + a[k + 1] + a[k + 2] + a[k + 3]);
      data[k] = a[k] * t; data[k + 1] = a[k + 1] * t; data[k + 2] = a[k + 2] * t; data[k + 3] = a[k + 3] * t;
    }
    return { w: this.w, h: this.h, data };
  }
}
