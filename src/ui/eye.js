import { noise, hash, level, COLD } from './press.js';

// The mark. The words say eye; there is none: a veil, and its threads pushed aside by nothing. The hole is a little wider than the threads know:
// those that pass too near run into it and end.
// Closed, only parallel lines: a sheet, a horizon. Open, they part round a disc of black and close again behind it,
// like water round a stone (psi = (r - R²/r) sin a). As in old engravings, the thickness of each line carries the light.
// Nothing is loaded: every thread is a curve, solved once per column of dots.
//
//   open    0 closed, 1 open: radius of the hole, in rest radii. Between the two it hesitates, then the cloth gives way.
//   press   0..1, something leans on the closed veil from behind. It makes no hole.
//   gx, gy  -1..1, where it is. Never quite in the middle: that is its direction.
//   pupil   size of the hole, 1 as drawn.   rho: radius forced, in dots (the fall).
//   drawn   0..1, the threads that are there: the first one is the horizon, the others come one by one above and under it.
const FLOW = 0.8, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);        // FLOW: the hole the threads believe in, over the real one (less when it is small: few threads round it would draw a lid)
export const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Light on hanging cloth: a few wide folds, soft on one side and short on the other.
const N = 4096, FOLD = new Float32Array(N);
{ const g = Array.from({ length: N + 9 }, (_, i) => noise((i % N) / 74, 1, 3) * 0.7 + noise((i % N) / 33, 9, 4) * 0.24 + noise((i % N) / 15, 2, 6) * 0.06); for (let i = 0; i < N; i++) FOLD[i] = clamp(0.4 + (g[i + 9] - g[i]) * 5 + (g[i] - 0.5) * 0.6, 0, 1); }

export class Eye {
  constructor() {
    this.open = this.press = this.gx = this.gy = this.shiver = 0; this.pupil = this.gain = this.drawn = 1; this.rho = -1; this.hole = 0; this.M = new Uint8Array(1); this.J = 0;
    this.d = { x: [0, 1], size: [1, 1] };                                       // for those who ask how wide it is
  }
  async load() { return this; }

  // w, h: dots. pitch: from one thread to the next. r: radius of the open hole. mid: height of the horizon. y0, y1: where the light begins and ends (fractions of h).
  // side: how much is lost at both ends. fold: how strong the folds are. base: what light there is in the shade.
  fit(w, h = 0, { pitch = 6.6, r = 0, mid = 0.47, y0 = 0.12, y1 = 0.84, side = 0.55, fold = 0.46, base = 0.09, soft = 0.24, seed = 0, rough = 1, slide = 900, reach = 0 } = {}) {
    if (!h) { const tall = typeof innerHeight === 'number' && innerHeight > innerWidth; h = Math.round(w * (tall ? (innerHeight / innerWidth) * 1.24 : 0.9)); }
    const key = [w, h, pitch, r, mid, y0, y1, side, fold, base, seed, reach].join(); if (key === this.key) return this; this.key = key;
    Object.assign(this, { w, h, f: w / 293, r: r || Math.min(w * 0.192, h * 0.21), fold, base, slide, pitch }); this.px = w * 0.47; this.py = h * mid - 4; this.x0 = 0; this.x1 = w - 1; this.reach = reach || Math.min(w, h * 0.7);
    const L = []; for (const s of [-1, 1]) for (let i = 0; ; i++) { const y = h * mid + s * (i + 0.5) * pitch; if (y < -pitch * 3 || y > h + pitch * 3) break; L.push({ y, rank: i * 2 + (s > 0 ? 1 : 0) }); }
    const n = (this.n = L.length), Y = (this.Y = new Float32Array(n)), O = (this.order = new Float32Array(n)), J = (this.bend = new Float32Array(n * w)), K = (this.ink = new Float32Array(n * w)), e = new Float32Array(w), c = w * 0.46;
    for (let x = 0; x < w; x++) { const u = Math.abs(x - c) / (this.reach / 2); e[x] = (1 - side * Math.min(1, u) ** 2) * (1 - step(1.05, 2.3, u)); }
    L.forEach((l, i) => {                                                       // no two threads were spun alike
      const id = i + seed * 97; Y[i] = l.y + (hash(id, 1, 9) - 0.5) * pitch * 0.14; O[i] = l.rank; const k = 0.8 + 0.4 * hash(id, 5, 2);
      for (let x = 0; x < w; x++) {
        J[i * w + x] = ((noise(x / 46, id * 3.7, 5) - 0.5) * 1.9 + (noise(x / 9, id * 5.1, 6) - 0.5) * 0.5) * rough;
        K[i * w + x] = k * e[x] * (0.76 + 0.48 * noise(x / 19, id * 7.7, 12)) * (0.25 + 0.75 * step(0.05, 0.13, noise(x / 11, id * 9.1, 13)));   // here and there the ink missed
      }
    });
    const V = (this.V = new Float32Array(h + 1)); for (let y = 0; y <= h; y++) V[y] = step(y0, y0 + soft, y / h) * (1 - step(y1 - soft, y1, y / h));
    const Q = (this.lean = new Float32Array(h + 1)); for (let y = 0; y <= h; y++) Q[y] = (y - h * 0.47) * 0.12 + (noise(y / 120, 3, 2 + seed) - 0.5) * 26;
    this.S = new Float32Array(w * 2 + 2); this.C = new Float32Array(w * 2 + 2); this.out = new Uint8Array(w * h); this.e = new Float32Array(w); this.low = new Float32Array(w);
    return this;
  }

  // Where the hole is now, in dots.
  get cx() { return this.px + clamp(this.gx, -1.3, 1.3) * this.r * 0.95; }
  get cy() { return this.py + clamp(this.gy, -1.3, 1.3) * this.r * 0.85; }

  // Tones of the whole picture for the present state, in this.out (w x h).
  compose(time = 0) {
    const { w, h, n, Y, order, bend, ink, V, lean, out, r: R0, pitch, fold, base, gain, S, C } = this, o = Math.max(0, this.open), cx = this.cx, cy = this.cy, free = this.rho >= 0;
    // The cloth stretches over what leans on it (a); as soon as it gives way there is only the hole, and the threads hug it.
    const give = step(0, 0.1, o), A = free ? 0 : R0 * 1.07 * Math.max(this.press, step(0, 0.05, o)) * (1 - give), want = free ? this.rho : R0 * this.pupil * o ** 0.8, a2 = A * A, know = 1 - (1 - FLOW + 0.22 * (1 - step(3, 9, want / pitch))) * give, R2 = want * want * know * know + a2 * (0.56 + 0.44 * give);
    const rho = (this.hole = Math.sqrt(Math.max(0, want * want + a2 * (0.56 + 0.44 * give) - a2))), rho2 = rho * rho, in2 = rho2 * know * know, pit = step(0, R0 * 0.5, rho), lump = (A / (R0 * 1.07)) * (1 - pit), wide = 1 / Math.max(1, Math.min(rho, R0 * 3) * 1.15), ls = 1 / Math.max(1, R0 * 0.84), ls2 = ls * ls;
    const far = time * 1.3 + this.slide, count = this.drawn * (n + 7), shake = this.shiver * (noise(time * 15, 1.5) - 0.5) * 2.4, most = pitch * 1.35, ride = fold * pitch * 1.9; // threads ride over the folds
    out.fill(0); for (let x = 0; x <= w; x++) { S[x] = Math.sin(x * 0.021 - time * 0.7); C[x] = Math.cos(x * 0.021 - time * 0.7); S[w + 1 + x] = Math.sin(x * 0.047 + time * 0.43); C[w + 1 + x] = Math.cos(x * 0.047 + time * 0.43); }
    for (let i = 0; i < n; i++) {
      const wy = Y[i], come = (count - order[i]) / 7; if (come <= 0 || wy < 0 || wy >= h || V[wy | 0] <= 0) continue;   // what is in the dark is only pushed further into it
      const c0 = wy - cy, s = c0 < 0 ? -1 : 1, slip = rho > 0 ? step(0.2, 0.5, Math.abs(c0) / pitch) : 1, row = i * w, from = come >= 1 || order[i] & 1 ? 0 : Math.floor(w * (1 - come)), to = come >= 1 || !(order[i] & 1) ? w : Math.ceil(w * come);   // seven at a time on the loom, each from the other side
      const sa = Math.sin(wy * 0.013) * 0.8, ca = Math.cos(wy * 0.013) * 0.8, sb = Math.sin(wy * 0.021) * 0.5, cb = Math.cos(wy * 0.021) * 0.5, c02 = c0 * c0, dip = (lean[wy | 0] + far) | 0; let y = Math.abs(c0) + 1, P0 = 0, t0 = 0, l0 = 0;
      for (let x = 0; x < w + 1; x += 2) {                                       // one column in two is solved, the other lies between
        const X = x - cx, x2 = X * X, u = x < w ? x : w - 1;
        let c = (c0 + S[u] * ca + C[u] * sa + S[w + 1 + u] * cb - C[w + 1 + u] * sb + bend[row + u] - ride * (FOLD[(u + dip + 14) & 4095] - 0.4) + (shake ? shake / (1 + (x2 + c02) / (R0 * R0 * 2)) : 0)) * s; if (c < 0.15) c = 0.15;
        let f1 = 1;
        if (R2 > 0) {                                                             // which height has this value of the stream? three steps of Newton, from the dot before
          const lo = x2 < in2 ? Math.sqrt(in2 - x2) + 0.02 : 0, up = (c + Math.sqrt(c * c + 4 * R2)) / 2; if (y < lo) y = lo; if (y > up) y = up;
          for (let k = 0; k < 3; k++) { const d = x2 + y * y + a2, q = R2 / d; f1 = 1 - (q * (x2 + a2 - y * y)) / d; if (f1 < 0.12) f1 = 0.12; y -= (y - q * y - c) / f1; if (y < lo) y = lo; else if (y > up) y = up; }
        } else y = c;
        if (slip < 1) f1 = 1 + (f1 - 1) * slip;                                   // the one on the axis is not pushed at all
        const at = slip < 1 ? c + (y - c) * slip : y; if (x2 + at * at < rho2) { P0 = cy + s * at; t0 = l0 = 0; continue; }   // it runs into the hole and ends there
        const P = cy + s * at; let l = 0, th = 0;
        if (P >= 0 && P < h && x + 2 > from && x < to) {
          const v = V[P | 0]; if (v > 0) {
            l = base + fold * FOLD[(x + lean[P | 0] + far) & 4095]; const D = P - cy, r2 = x2 + D * D;
            if (lump > 0.01) { const z = r2 * ls2, q = lump / (1 + z * (0.5 + z * 0.22)); l += (0.12 - l * 0.25 - (X * 0.55 + D * 0.83) * ls * 0.42) * q; }   // a back against the cloth, lit from the upper left
            if (pit > 0) { const r = Math.sqrt(r2), d = r > rho ? (r - rho) * wide : 0, q = pit / (1 + d + d * d * 0.7), g = (X * 0.42 + D * 0.9) / (r + 0.01); l += (0.2 + 0.33 * g + 0.1 * g * g - l * 0.45) * q; }   // the cloth sinks into the hole
            l *= ink[row + u] * v * gain; if (l < 0.006) l = 0; else if (l > 0.72) l = 0.72; th = Math.min(most, pitch / f1) * l;
          }
        }
        if (x > 0 && (l0 > 0 || l > 0)) { if (x - 1 >= from && x - 1 < to) dot(out, w, h, x - 1, (P0 + P) / 2, (t0 + th) / 2, (l0 + l) / 2); } if (l > 0 && x < w && x >= from && x < to) dot(out, w, h, x, P, th, l);
        P0 = P; t0 = th; l0 = l;
      }
    }
    const { e, low } = this; for (let x = 0; x < w; x++) { const X = x - cx, b = rho2 - X * X; if (b > 0) { const q = Math.sqrt(b); e[x] = cy - q; low[x] = cy + q; } else e[x] = low[x] = cy; }
    return out;
  }

  // Prints it on a paper of the same size (base: its bare dots). hole: what is seen through it, black by default, 0 for whatever is behind.
  print(px, base, time = 0, hole = 0xff000000) {
    const { w, h } = this, T = this.compose(time), cx = this.cx, cy = this.cy, r = this.hole;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = T[i]; px[i] = v ? COLD[level(x, y, v)] || base[i] : base[i]; }
    if (r > 0.6) for (let y = Math.max(0, Math.ceil(cy - r - 0.5)), e = Math.min(h - 1, cy + r - 0.5); y <= e; y++) { const d = y + 0.5 - cy, k = Math.sqrt(Math.max(0, r * r - d * d)), a = Math.max(0, Math.round(cx - k)), b = Math.min(w, Math.round(cx + k)); if (b > a) px.fill(hole, y * w + a, y * w + b); }
  }
  // How large the hole must be for nothing else to be left.
  get all() { const { w, h, cx, cy } = this; return Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + 3; }
}

// One dot of a thread: th thick, at height P. Thin lines take less ink.
function dot(out, w, h, x, P, th, l) {
  const H = th * 0.5 + 0.5, tone = (110 + 300 * l) * Math.min(1, th * 1.15), a = Math.ceil(P - H - 0.5), b = Math.floor(P + H - 0.5), e = b < h ? b : h - 1;
  for (let j = a < 0 ? 0 : a; j <= e; j++) { const m = H - Math.abs(j + 0.5 - P), q = m >= 1 ? tone : m * tone, k = j * w + x; if (q > out[k]) out[k] = q > 255 ? 255 : q; }
}
