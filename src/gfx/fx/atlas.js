import { DataTexture, RGBAFormat, UnsignedByteType, LinearFilter, ClampToEdgeWrapping } from 'three';
import { makeRng } from '../../core/rng.js';

// Every small shape of the effects, drawn by code once at start: 8 x 8 cells of 64 px.
// RG = normal in the plane of the sprite, B = value (0.5 neutral), A = a field whose 0.5 level is the outline:
// the shader cuts it with a hard threshold, so shapes stay crisp at any size and can be eaten away instead of faded.
export const CELL = {
  drop: 0, tear: 1, rope: 2, glob: 3, meatA: 4, meatB: 5, meatC: 6, dot: 7,
  boneA: 8, boneB: 9, boneC: 10, shard: 11, splinter: 12, woodB: 13, stoneA: 14, stoneB: 15,
  spark: 16, ember: 17, needle: 18, diamond: 19, mote: 20, thread: 21, flakeA: 22, flakeB: 23,
  leafA: 24, leafB: 25, leafC: 26, ash: 27, ring: 28, halo: 29, scrapA: 30, scrapB: 31,
  dustA: 32, dustB: 33, dustC: 34, dustD: 35, smearA: 36, smearB: 37, fur: 38, square: 39,
  brushA: 40, brushB: 41, brushC: 42,
};
const N = 8, S = 64, SIZE = N * S;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const hyp = Math.hypot;

// Lobed radius: r(angle) made of a few seeded harmonics.
function lobes(rng, n, amp, from = 2) {
  const h = []; for (let i = 0; i < n; i++) h.push([from + i, rng.range(-1, 1), rng.range(0, 6.283)]);
  return (a) => { let r = 0; for (const [k, m, p] of h) r += (Math.sin(a * k + p) * m) / Math.sqrt(k - from + 1); return r * amp; };
}
function noise2(rng, n) {
  const g = new Float32Array((n + 1) * (n + 1)); for (let i = 0; i < g.length; i++) g[i] = rng.next();
  const s = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = clamp(u * 0.5 + 0.5, 0, 0.9999) * n, y = clamp(v * 0.5 + 0.5, 0, 0.9999) * n, X = x | 0, Y = y | 0, fx = s(x - X), fy = s(y - Y), W = n + 1;
    return (g[Y * W + X] * (1 - fx) + g[Y * W + X + 1] * fx) * (1 - fy) + (g[(Y + 1) * W + X] * (1 - fx) + g[(Y + 1) * W + X + 1] * fx) * fy;
  };
}
// Convex polygon distance (positive inside), for chips of bone, wood and stone.
function poly(pts) {
  return (x, y) => {
    let d = 9;
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], ex = bx - ax, ey = by - ay, l = hyp(ex, ey) || 1;
      d = Math.min(d, ((x - ax) * -ey + (y - ay) * ex) / l);
    }
    return d;
  };
}
const ngon = (rng, n, rx, ry, jit) => Array.from({ length: n }, (_, i) => { const a = ((i + rng.range(-jit, jit)) / n) * Math.PI * 2, k = rng.range(0.78, 1); return [Math.cos(a) * rx * k, Math.sin(a) * ry * k]; });

// Each painter returns [field, height, value] at (x, y) in -1..1; the normal comes from the height.
function painters() {
  const r = makeRng(1207), P = {};
  const body = (d, k = 6) => clamp(0.5 + d * k);
  P.drop = (x, y) => { const d = 0.86 - hyp(x, y); return [body(d, 3), Math.sqrt(clamp(d * 1.4)), 0.5]; };
  P.tear = (x, y) => { const t = (y + 1) / 2, w = t < 0.2 ? Math.sqrt(clamp(1 - Math.pow((0.2 - t) / 0.2, 2))) : Math.pow(clamp(1 - (t - 0.2) / 0.8), 0.7); const d = w * 0.9 - Math.abs(x); return [body(d, 2.5) * (w > 0 ? 1 : 0), Math.sqrt(clamp(d)), 0.5]; };
  { const n = lobes(r, 5, 0.12, 1), m = lobes(r, 5, 0.12, 1); P.rope = (x, y) => { const a = y * Math.PI, d = Math.min(0.78 + n(a) - x, 0.78 + m(a) + x); return [body(d, 2.5), Math.sqrt(clamp(d)), 0.5]; }; }
  { const l = lobes(r, 6, 0.13); P.glob = (x, y) => { const d = 0.72 + l(Math.atan2(y, x)) - hyp(x, y); return [body(d, 3), Math.sqrt(clamp(d * 1.5)), 0.5]; }; }
  for (const k of ['meatA', 'meatB', 'meatC']) {
    const l = lobes(r, 7, 0.17), n = noise2(r, 7), f = r.range(0, 6.28), e = r.range(0.55, 0.8), bx = r.range(-0.3, 0.3), by = r.range(-0.3, 0.3);
    P[k] = (x, y) => {
      const X = x, Y = y / e, d = 0.72 + l(Math.atan2(Y, X)) - hyp(X, Y), fib = Math.sin((x * Math.cos(f) + y * Math.sin(f)) * 17 + n(x, y) * 5);
      const fat = hyp(x - bx, y - by) < 0.26 + 0.1 * n(y, x) ? 1 : 0;
      return [body(d, 4), Math.sqrt(clamp(d * 1.6)) + fib * 0.06, clamp(0.4 + fib * 0.12 + fat * 0.45 + (n(x, y) - 0.5) * 0.3)];
    };
  }
  P.dot = () => [1, 0.5, 0.5];
  const chip = (n, rx, ry, jit, tone, grain) => { const p = poly(ngon(r, n, rx, ry, jit)), a = r.range(-1, 1), b = r.range(-1, 1), g = noise2(r, 9); return (x, y) => { const d = p(x, y); return [body(d, 6), clamp(d * 2.4) * 0.8 + (x * a + y * b) * 0.35, clamp(tone + (g(x, y) - 0.5) * grain - (d < 0.12 ? 0.12 : 0))]; }; };
  P.boneA = (x, y) => { const k = 0.3 + 0.32 * Math.pow(Math.abs(y), 3), d = Math.min(k - Math.abs(x), 0.95 - Math.abs(y)); return [body(d, 6), Math.sqrt(clamp(d * 2)), 0.6]; };
  P.boneB = chip(5, 0.85, 0.5, 0.25, 0.58, 0.3); P.boneC = chip(6, 0.7, 0.7, 0.3, 0.55, 0.35); P.shard = chip(4, 0.28, 0.98, 0.2, 0.62, 0.2);
  P.splinter = chip(4, 0.2, 1.0, 0.2, 0.45, 0.5); P.woodB = chip(5, 0.4, 0.8, 0.2, 0.42, 0.6);
  P.stoneA = chip(6, 0.8, 0.65, 0.25, 0.5, 0.4); P.stoneB = chip(5, 0.75, 0.75, 0.3, 0.48, 0.4);
  P.spark = (x, y) => { const t = (y + 1) / 2, w = t < 0.12 ? t / 0.12 : Math.pow(clamp(1 - (t - 0.12) / 0.88), 1.2); return [body(w * 0.8 - Math.abs(x), 2), 0.5, clamp(1 - t * 0.9)]; };
  P.ember = (x, y) => [body(0.8 - Math.abs(x) - Math.abs(y), 3), 0.5, clamp(1 - hyp(x, y))];
  P.needle = (x, y) => { const w = Math.pow(clamp(1 - Math.abs(y)), 1.6); return [body(w * 0.95 - Math.abs(x) + 0.02, 1.6) * (Math.abs(y) < 0.98 ? 1 : 0), 0.5, clamp(1.1 - Math.abs(y))]; };
  P.diamond = (x, y) => { const d = 0.85 - Math.pow(Math.abs(x), 0.62) - Math.pow(Math.abs(y), 0.62); return [body(d, 2), 0.5, clamp(d * 1.6)]; };
  { const l = lobes(r, 4, 0.07); P.mote = (x, y) => { const h = hyp(x, y * (y > 0 ? 0.72 : 1.15)), d = 0.72 + l(Math.atan2(y, x)) - h; return [body(d, 1.3), 0.5, clamp(d * 1.7)]; }; }
  P.thread = (x, y) => { const t = (y + 1) / 2, c = Math.sin(t * 5.2) * 0.35 * t, w = 0.55 * Math.pow(1 - t, 0.8) + 0.05; return [body(w - Math.abs(x - c), 2), 0.5, clamp(1 - t)]; };
  P.flakeA = chip(5, 0.8, 0.45, 0.3, 0.5, 0.6); P.flakeB = chip(4, 0.6, 0.7, 0.3, 0.5, 0.6);
  const leaf = (w, bend, teeth) => (x, y) => { const c = bend * (y * y - 0.4), X = x - c, k = w * Math.pow(clamp(1 - y * y), 0.75) * (1 + teeth * Math.abs(Math.sin(y * 9))), d = k - Math.abs(X), vein = Math.abs(X) < 0.05 ? 0.2 : Math.abs(Math.sin((y * 6 + Math.abs(X) * 5))) < 0.12 ? 0.1 : 0; return [body(y < -0.86 ? 0.05 - Math.abs(X) : d, 5), clamp(d) * 0.4 + X * 0.8, clamp(0.5 - vein + (X > 0 ? 0.08 : -0.06))]; };
  P.leafA = leaf(0.62, 0.15, 0.16); P.leafB = leaf(0.4, 0.4, 0.05); P.leafC = leaf(0.18, 0.3, 0);
  { const l = lobes(r, 7, 0.2); P.ash = (x, y) => { const d = 0.6 + l(Math.atan2(y, x)) - hyp(x, y * 1.5); return [body(d, 5), 0.5, 0.5]; }; }
  P.ring = (x, y) => { const h = hyp(x, y); return [clamp(1 - Math.abs(h - 0.82) * 6), 0.5, 0.5]; };
  P.halo = (x, y) => { const h = hyp(x, y); return [clamp(1 - h), 0.5, 0.5]; };
  P.scrapA = chip(6, 0.9, 0.6, 0.35, 0.45, 0.5); P.scrapB = chip(7, 0.6, 0.9, 0.35, 0.45, 0.5);
  for (const k of ['dustA', 'dustB', 'dustC', 'dustD']) {
    const n1 = noise2(r, 4), n2 = noise2(r, 9), n3 = noise2(r, 19), l = lobes(r, 5, 0.09);
    P[k] = (x, y) => { const h = hyp(x, y) - l(Math.atan2(y, x)), n = n1(x, y) * 0.5 + n2(x, y) * 0.32 + n3(x, y) * 0.18, f = clamp(1.08 - h * 1.05); return [clamp(f * (0.35 + n * 1.0) * (h < 0.98 ? 1 : 0)), clamp(f) * 0.6 + n * 0.5, clamp(0.35 + n * 0.5)]; };
  }
  for (const k of ['smearA', 'smearB']) { const n = noise2(r, 14), q = noise2(r, 5); P[k] = (x, y) => { const d = 0.85 - Math.abs(x) - 0.25 * q(x, y); return [clamp((0.5 + d * 2) * (0.55 + 0.6 * n(x, y * 0.15)) * clamp((1 - Math.abs(y)) * 5)), 0.5, 0.5]; }; }
  P.fur = (x, y) => [body(Math.sin(x * 14 + y * 2) * 0.3 + 0.55 - Math.abs(y), 3), 0.5, 0.5];
  P.square = (x, y) => [Math.max(Math.abs(x), Math.abs(y)) < 0.9 ? 1 : 0, 0.5, 0.5];
  // A dry brush pulled downwards (y = -1, the head of a streak: thick and pale): the higher the cut, the fewer hairs are left, the tail first.
  for (const k of ['brushA', 'brushB', 'brushC']) {
    const n = noise2(r, 21), m = noise2(r, 11), q = noise2(r, 6), l = noise2(r, 13);
    P[k] = (x, Y) => {
      const y = -Y, t = (y + 1) / 2, hair = clamp((n(x, y * 0.06) * 0.6 + m(x, y * 0.10) * 0.4 - 0.5) * 2.1 + 0.5), from = l(x, 0.3) * 0.72 - 0.20, top = 0.9 - q(x, -0.5) * 0.42 - l(x, -0.8) * 0.16;
      const f = (0.24 + 0.86 * hair) * clamp((0.72 + 0.25 * q(y, 0.4) - Math.abs(x)) * 6) * clamp((top - y) * 7) * clamp((t - from) * 1.8) * (0.5 + 0.55 * t);
      return [clamp(f), 0.5, clamp(0.27 + 0.30 * t + (hair - 0.5) * 0.22)];
    };
  }
  return P;
}

let shared = null;
export function atlasTexture() {
  if (shared) return shared;
  const data = new Uint8Array(SIZE * SIZE * 4), P = painters(), h = new Float32Array(S * S), f = new Float32Array(S * S), v = new Float32Array(S * S);
  for (const name in P) {
    const c = CELL[name], ox = (c % N) * S, oy = ((c / N) | 0) * S, paint = P[name];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = y * S + x, o = paint(((x + 0.5) / S) * 2 - 1, ((y + 0.5) / S) * 2 - 1);
      const edge = name === 'dot' || (x > 0 && y > 0 && x < S - 1 && y < S - 1) ? 1 : 0; // no bleeding into the next cell
      f[k] = o[0] * edge; h[k] = o[1]; v[k] = o[2];
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = y * S + x, i = ((oy + y) * SIZE + ox + x) * 4;
      const nx = (h[y * S + Math.max(0, x - 1)] - h[y * S + Math.min(S - 1, x + 1)]) * 5, ny = (h[Math.max(0, y - 1) * S + x] - h[Math.min(S - 1, y + 1) * S + x]) * 5, l = Math.sqrt(nx * nx + ny * ny + 1);
      data[i] = 127.5 + (nx / l) * 127; data[i + 1] = 127.5 + (ny / l) * 127; data[i + 2] = clamp(v[k]) * 255; data[i + 3] = clamp(f[k]) * 255;
    }
  }
  const t = new DataTexture(data, SIZE, SIZE, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = ClampToEdgeWrapping; t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true;
  return (shared = t);
}
