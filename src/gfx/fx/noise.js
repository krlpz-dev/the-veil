import { DataTexture, RGBAFormat, UnsignedByteType, RepeatWrapping, LinearFilter } from 'three';
import { makeRng } from '../../core/rng.js';

// One small tiling noise shared by the flames, the mist, the wisp and the Eye.
// R soft clouds, G finer clouds, B thin ridges, A white grain.
const SIZE = 128;
let shared = null;

function layer(rng, period) {
  const g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = rng.next();
  const s = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * period, y = v * period, x0 = Math.floor(x), y0 = Math.floor(y), fx = s(x - x0), fy = s(y - y0);
    const X0 = x0 % period, Y0 = y0 % period, X1 = (X0 + 1) % period, Y1 = (Y0 + 1) % period;
    const a = g[Y0 * period + X0], b = g[Y0 * period + X1], c = g[Y1 * period + X0], d = g[Y1 * period + X1];
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
}

export function noiseTexture() {
  if (shared) return shared;
  const rng = makeRng(71), data = new Uint8Array(SIZE * SIZE * 4);
  const set = (periods) => periods.map((p) => layer(rng, p));
  const A = set([4, 8, 16, 32]), B = set([8, 16, 32, 64]), C = set([6, 12, 24]);
  const fbm = (ls, u, v) => { let s = 0, w = 0, k = 1; for (const l of ls) { s += l(u, v) * k; w += k; k *= 0.5; } return s / w; };
  const wide = (x) => Math.max(0, Math.min(1, (x - 0.5) * 1.9 + 0.5));
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = x / SIZE, v = y / SIZE, i = (y * SIZE + x) * 4;
    let r = 0, k = 1, w = 0;
    for (const l of C) { r += (1 - Math.abs(l(u, v) * 2 - 1)) * k; w += k; k *= 0.55; }
    data[i] = 255 * wide(fbm(A, u, v));
    data[i + 1] = 255 * wide(fbm(B, u, v));
    data[i + 2] = 255 * Math.pow(r / w, 2.2);
    data[i + 3] = 255 * rng.next();
  }
  const t = new DataTexture(data, SIZE, SIZE, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true;
  return (shared = t);
}

// Breath of a fire: 0.8..1.15. Same formula for the painted flame and for the light it gives.
export function flicker(i, t) {
  const p = i * 17.31;
  const slow = Math.sin(t * 2.3 + p) * 0.5 + Math.sin(t * 3.7 + p * 1.7) * 0.5;
  const fast = Math.sin(t * 11.3 + p * 2.1) * 0.6 + Math.sin(t * 17.9 + p * 0.7) * 0.4;
  const dip = Math.pow(Math.max(0, Math.sin(t * 0.71 + p) * Math.sin(t * 1.13 + p * 0.37)), 6);
  return 0.98 + slow * 0.07 + fast * 0.06 - dip * 0.22;
}
