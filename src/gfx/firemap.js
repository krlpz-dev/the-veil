import { Vector4 } from 'three';
import { dataTexture } from './assets.js';
import { clamp, smoothstep } from '../core/mathx.js';

// What each fire of a place lights on the ground, computed once: walls, trunks and stones do not move.
// Four fires that could meet never share a channel (as long as there are channels left), so one read tells the shadow of all of them.
const PER_M = 7, TAPS = 5;

export function makeFireMap(rect, fires, polar) {
  const [x0, z0, ix, iz] = rect, W = 1 / ix, H = 1 / iz, w = Math.min(448, Math.ceil(W * PER_M)), h = Math.min(896, Math.ceil(H * PER_M)), data = new Uint8Array(w * h * 4).fill(255);
  const done = [], n = polar.n, k = n / (Math.PI * 2);
  for (const f of fires) {
    let best = 0, room = -1e9;
    for (let c = 0; c < 4; c++) {
      let free = 1e9;
      for (const o of done) if (o.c === c) free = Math.min(free, Math.hypot(o.f.pos.x - f.pos.x, o.f.pos.z - f.pos.z) - o.f.radius - f.radius);
      if (free > room) { room = free; best = c; }
    }
    done.push({ f, c: best });
    f.channel = new Vector4(best === 0 ? 1 : 0, best === 1 ? 1 : 0, best === 2 ? 1 : 0, best === 3 ? 1 : 0);
    const r = f.radius, ly = f.light, base = f.row * n * 4, D = polar.data;
    const i0 = Math.max(0, Math.floor(((f.pos.x - r - x0) / W) * w)), i1 = Math.min(w - 1, Math.ceil(((f.pos.x + r - x0) / W) * w));
    const j0 = Math.max(0, Math.floor(((f.pos.z - r - z0) / H) * h)), j1 = Math.min(h - 1, Math.ceil(((f.pos.z + r - z0) / H) * h));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = x0 + ((i + 0.5) / w) * W - f.pos.x, dz = z0 + ((j + 0.5) / h) * H - f.pos.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d > r) continue;
      const u = (Math.atan2(dz, dx) + Math.PI) * k; let s = 0;
      for (let t = 0; t < TAPS; t++) {
        const a = base + (Math.floor(u + (t - (TAPS - 1) / 2) * n * 0.004 + n) % n) * 4;
        let v = 0;
        for (let q = 0; q < 4; q += 2) { const near = D[a + q]; if (d > near) v = Math.max(v, smoothstep(near, near + 0.12, d) * smoothstep(-0.12, 0.2, ly * (1 - d * D[a + q + 1]))); }
        s += v;
      }
      const o = (j * w + i) * 4 + best;
      data[o] = Math.min(data[o], clamp(1 - s / TAPS) * 255);
    }
  }
  return dataTexture(data, w, h);
}
