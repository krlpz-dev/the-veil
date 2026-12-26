import { exact as Math } from '../core/exact.js';
import { makeRng } from '../core/rng.js';
import { clamp, lerp } from '../core/mathx.js';

// A breach in the ground, all of it, made once from a number: the same number gives the same one on every phone. Nothing is drawn here (gfx/fx/rift.js) and nothing is decided here (game/rift.js).
// First the earth splits, from one point outwards, along broken lines that divide. Then something fills them, and what is between them.
//   far    metres to the nearest crack
//   walk   metres a crack has run from the middle when it passes here: what is near the middle opens first
//   wide   how wide the crack is here, 0..1: it ends in a hair
//   level  how high the black has to come before it is here. 0 the middle of a crack in the middle, 1 the shore once it has stopped, over 2 never
export const N = 144, REACH = 0.6, RUN = 6, TOP = 2;                          // points on a side; metres of `far` and of `walk`, and levels, that a byte can hold
const SIDE = 1.72, COARSE = 6, LONG = 0.34;                                               // half a side, in radii of what the black will cover; one question about the ground for so many points; it is longer than it is wide

// Broken lines, not curves: earth does not bend. L: { ax, az, bx, bz, t (metres walked at a), l, w0, w1 }
function split(rng, r, way) {
  const L = [], mains = [];
  const go = (x, z, a, len, w, t, deep) => {
    const pts = [[x, z, t]]; let left = len, lean = a;
    while (left > 0.04) {
      const s = Math.min(left, rng.range(0.13, 0.36)), b = lean + rng.range(-0.72, 0.72), nx = x + Math.sin(b) * s, nz = z + Math.cos(b) * s, k0 = left / len, k1 = (left - s) / len; lean += rng.range(-0.1, 0.1);
      L.push({ ax: x, az: z, bx: nx, bz: nz, t, l: s, w0: w * Math.pow(k0, 0.7), w1: w * Math.pow(k1, 0.7) }); x = nx; z = nz; t += s; left -= s; pts.push([x, z, t]);
      if (deep < 2 && left > 0.3 && rng.chance(0.24 - 0.07 * deep)) go(x, z, lean + rng.sign() * rng.range(0.6, 1.15), left * rng.range(0.35, 0.75), w * Math.pow(k1, 0.7) * 0.62, t, deep + 1);
    }
    return pts;
  };
  const n = rng.int(5, 7);
  for (let i = 0; i < n; i++) { const a = way + (i / n) * Math.PI * 2 + (i ? rng.range(-0.28, 0.28) : 0); mains.push(go(rng.range(-0.05, 0.05), rng.range(-0.05, 0.05), a, r * rng.range(0.95, 1.2) * (1 + LONG * Math.cos((a - way) * 2)), 1, 0, 0)); }
  // from one to the next: the earth between two of them breaks into plates
  for (let i = 0; i < n; i++) for (const k of [rng.range(0.3, 0.45), rng.range(0.68, 0.92)]) {
    if (rng.chance(0.25)) continue; const at = (p) => p.find((q) => Math.hypot(q[0], q[1]) > r * k) || p.at(-1), a = at(mains[i]), b = at(mains[(i + 1) % n]), d = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(2, Math.round(d / 0.3)); if (d > r * 1.3) continue;
    let [x, z, t] = a; for (let j = 1; j <= m; j++) { const u = j / m, e = j < m ? 0.11 : 0, nx = lerp(a[0], b[0], u) * (1 + 0.05 * Math.sin(Math.PI * u)) + rng.range(-e, e), nz = lerp(a[1], b[1], u) * (1 + 0.05 * Math.sin(Math.PI * u)) + rng.range(-e, e), l = Math.hypot(nx - x, nz - z); L.push({ ax: x, az: z, bx: nx, bz: nz, t, l, w0: 0.34, w1: 0.34 }); x = nx; z = nz; t += l; }
  }
  return L;
}

// How it will be, before it has a place. It takes some twenty thousandths of a second: ask for it while nobody is looking.
export function crack(seed, r) {
  const rng = makeRng(seed), way = rng.range(0, Math.PI * 2), L = split(rng, r, way), half = r * SIDE, step = (half * 2) / (N - 1), S = N * N, who = new Int16Array(S).fill(-1), far = new Float32Array(S).fill(9), part = new Float32Array(S);
  const ask = (o, i, px, pz) => { const s = L[i], ux = s.bx - s.ax, uz = s.bz - s.az, u = clamp(((px - s.ax) * ux + (pz - s.az) * uz) / (ux * ux + uz * uz || 1)), dx = px - s.ax - ux * u, dz = pz - s.az - uz * u, d = Math.sqrt(dx * dx + dz * dz); if (d < far[o]) { far[o] = d; who[o] = i; part[o] = u; } };
  // each line writes itself where it passes, then every point asks its neighbours, down and up
  L.forEach((s, i) => { const m = Math.max(1, Math.ceil(s.l / (step * 0.6))); for (let j = 0; j <= m; j++) { const u = j / m, gx = Math.round((lerp(s.ax, s.bx, u) + half) / step), gz = Math.round((lerp(s.az, s.bz, u) + half) / step); if (gx < 0 || gz < 0 || gx >= N || gz >= N) continue; ask(gz * N + gx, i, gx * step - half, gz * step - half); } });
  for (let pass = 0; pass < 2; pass++) for (let q = 0; q < S; q++) {
    const o = pass ? S - 1 - q : q, gx = o % N, gz = (o - gx) / N, px = gx * step - half, pz = gz * step - half;
    for (let v = -1; v < 2; v++) { if (gz + v < 0 || gz + v >= N) continue; for (let u = -1; u < 2; u++) { if (gx + u < 0 || gx + u >= N) continue; const i = who[o + v * N + u]; if (i >= 0 && i !== who[o]) ask(o, i, px, pz); } }
  }
  // bays and tongues: it goes further along the lines, and no two sides of it are alike
  const waves = [2, 3, 4, 5, 7].map((k, i) => [k, [0.11, 0.09, 0.07, 0.05, 0.035][i], rng.range(0, 6.283)]), G = 11, blot = Float32Array.from({ length: G * G }, () => rng.next() - 0.5);
  const lump = (gx, gz) => { const u = (gx / N) * (G - 1.01), v = (gz / N) * (G - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), o = j * G + i; return lerp(lerp(blot[o], blot[o + 1], s), lerp(blot[o + G], blot[o + G + 1], s), t); };
  const level = new Float32Array(S), wide = new Float32Array(S), data = new Uint8Array(S * 4);
  for (let o = 0; o < S; o++) {
    const gx = o % N, gz = (o - gx) / N, px = gx * step - half, pz = gz * step - half, a = Math.atan2(px, pz), s = L[who[o]]; let k = 1 + LONG * 0.8 * Math.cos((a - way) * 2); for (const [f, w, p] of waves) k += w * Math.cos(a * f + p);
    wide[o] = lerp(s.w0, s.w1, part[o]); level[o] = Math.sqrt(px * px + pz * pz) / (r * k) * 0.86 + 0.30 * Math.min(1, far[o] / 0.42) + 0.20 * lump(gx, gz) - 0.09;
    data[o * 4] = 255 * clamp(far[o] / REACH); data[o * 4 + 1] = 255 * clamp((s.t + s.l * part[o]) / RUN);
  }
  return new Crack({ seed, r, half, step, lines: L, far, wide, level, data });
}

class Crack {
  constructor(o) { Object.assign(this, o); this.x = this.z = 0; this.dry = this.level; }
  // It opens there. open(x, z): is there ground to break; where there is none, or where somebody has built, the black does not come.
  lay(x, z, open = () => true) {
    this.x = x; this.z = z; const { half, step, data, wide, dry } = this, S = N * N, M = Math.ceil(N / COARSE) + 2, soil = new Float32Array(M * M), level = (this.level = new Float32Array(S));
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) soil[j * M + i] = open(x + i * COARSE * step - half, z + j * COARSE * step - half) ? 1 : 0;
    for (let o = 0; o < S; o++) {
      const gx = o % N, gz = (o - gx) / N, u = gx / COARSE, v = gz / COARSE, i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * M + i, m = lerp(lerp(soil[q], soil[q + 1], a), lerp(soil[q + M], soil[q + M + 1], a), b);
      level[o] = dry[o] + (1 - m) * 3; data[o * 4 + 2] = 255 * clamp(level[o] / TOP); data[o * 4 + 3] = 255 * wide[o] * clamp(m * 2 - 0.6);
    }
    return this;
  }
  at(f, wx, wz) { const u = (wx - this.x + this.half) / this.step, v = (wz - this.z + this.half) / this.step; if (!(u >= 0 && v >= 0 && u < N - 1 && v < N - 1)) return 9; const i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * N + i; return lerp(lerp(f[o], f[o + 1], a), lerp(f[o + N], f[o + N + 1], a), b); }
  // How deep one stands in it, in metres from its shore, once it has come up to l. 0 or less: dry.
  depth(x, z, l) { return (l - this.at(this.level, x, z)) * this.r; }
  // Its shore, seen from the middle, in the direction a: metres.
  shore(a, l) { const s = Math.sin(a), c = Math.cos(a); let d = this.half * 0.98; for (; d > 0; d -= 0.06) if (this.at(this.level, this.x + s * d, this.z + c * d) < l) break; return Math.max(0, d); }
}
