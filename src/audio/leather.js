// A blade and its leather, made on the spot: small sounds, for somebody who is alone.
//   in     the point finds the mouth and goes down: wool and leather, a little steel in it
//   home   the guard stops against the iron of the mouth
//   out    the other way, faster, and the steel goes on for a while once it is free
//   hang   a haft falls into its loop: wood, no iron
const STEEL = [[2870, 0.5, 0.16], [4310, 0.4, 0.22], [6140, 0.28, 0.13], [7620, 0.16, 0.09]];        // note, share, how long it rings (s)
const IRON = [[410, 0.8, 0.018], [1240, 0.6, 0.02], [2960, 0.35, 0.03], [5200, 0.14, 0.02]], WOOD = [[128, 1, 0.03], [305, 0.7, 0.018], [720, 0.35, 0.009]];

function ring(x, sr, out, modes, gain) {
  for (const [f, a, len] of modes) {
    const r = Math.exp(-1 / (len * sr)), w = (2 * Math.PI * f) / sr, b1 = 2 * r * Math.cos(w), b2 = -r * r, g = a * gain * Math.sin(w); let y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const y = x[i] + b1 * y1 + b2 * y2; y2 = y1; y1 = y; out[i] += y * g; }
  }
}
// Noise between two notes that move while the blade slides.
function rub(d, n, sr, from, to, level, rnd) {
  let lo = 0, hi = 0, grain = 1;
  for (let i = 0; i < n; i++) {
    const k = i / n, f = from + (to - from) * k, a = 1 - Math.exp((-2 * Math.PI * f) / sr), b = 1 - Math.exp((-2 * Math.PI * f * 0.35) / sr); if (i % 90 === 0) grain = 0.6 + rnd() * 0.8;      // the grain of the leather
    const x = (rnd() * 2 - 1) * grain; hi += (x - hi) * a; lo += (hi - lo) * b; d[i] += (hi - lo) * level(k);
  }
}

export function leather(kind, dur, sr, rnd = Math.random) {
  const slide = kind === 'in' || kind === 'out', n = Math.round((kind === 'out' ? dur + 0.5 : slide ? dur + 0.03 : 0.22) * sr), d = new Float32Array(n), x = new Float32Array(n), m = Math.round(dur * sr);
  if (kind === 'in') { rub(d, m, sr, 3600, 1500, (k) => Math.sin(Math.min(1, k * 1.2 + 0.06) * Math.PI) ** 0.7, rnd); for (let i = 0; i < m; i++) x[i] = d[i] * 0.05; ring(x, sr, d, STEEL, 0.5); }
  else if (kind === 'out') {
    rub(d, m, sr, 1900, 5200, (k) => k ** 0.8, rnd); for (let i = 0; i < m; i++) x[i] = d[i] * 0.09 * (i / m); x[m - 1] += 1.1; ring(x, sr, d, STEEL, 0.62);
  } else { for (let i = 0; i < sr * 0.004; i++) x[i] = (rnd() * 2 - 1) * (1 - i / (sr * 0.004)); ring(x, sr, d, kind === 'home' ? IRON : WOOD, 1); }
  let top = 1e-6; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i]));
  const end = Math.round(sr * 0.02); for (let i = 0; i < n; i++) d[i] *= (0.8 / top) * Math.min(1, (n - 1 - i) / end);
  return d;
}
