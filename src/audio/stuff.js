// What he has in his hands and on his back, made on the spot.
//   cloth   wool drawn over wool, in a few strokes            lid     a hinge that has not turned for years, then the boards
//   coins   a few of them falling into a palm                 gulp    somebody drinks
//   chew    dry leaves between the teeth                       tear    a strip of linen
const BOARD = [[104, 1, 0.035], [212, 0.8, 0.026], [388, 0.55, 0.018], [760, 0.3, 0.011]], HINGE = [[430, 0.5, 0.02], [905, 0.8, 0.016], [1510, 0.7, 0.012], [2480, 0.45, 0.008]], COIN = [[1, 1, 0.09], [1.52, 0.7, 0.065], [2.31, 0.5, 0.045], [3.07, 0.28, 0.03]], THROAT = [[290, 1, 0.022], [640, 0.5, 0.014], [1180, 0.2, 0.01]];

function ring(x, sr, out, modes, gain = 1, at = 0) {
  for (const [f, a, len] of modes) {
    const r = Math.exp(-1 / (len * sr)), w = (2 * Math.PI * f) / sr, b1 = 2 * r * Math.cos(w), b2 = -r * r, g = a * gain * Math.sin(w), last = Math.min(out.length, at + x.length + Math.round(len * 7 * sr)); let y1 = 0, y2 = 0;
    for (let i = at; i < last; i++) { const y = (x[i - at] || 0) + b1 * y1 + b2 * y2; y2 = y1; y1 = y; out[i] += y * g; }
  }
}
// Noise between two notes. level(k), k 0..1 along the stroke; the threads catch, so it is never even.
function rub(d, at, n, sr, lo, hi, grain, level, rnd) {
  let a = 0, b = 0, g = 1; const ka = 1 - Math.exp((-2 * Math.PI * hi) / sr), kb = 1 - Math.exp((-2 * Math.PI * lo) / sr);
  for (let i = 0; i < n && at + i < d.length; i++) { if (i % grain === 0) g = 0.35 + rnd() * 0.9; a += ((rnd() * 2 - 1) * g - a) * ka; b += (a - b) * kb; d[at + i] += (a - b) * level(i / n); }
}
const hump = (p) => (k) => Math.sin(Math.PI * k) ** p, tick = (n, rnd) => Float32Array.from({ length: n }, (_, i) => (rnd() * 2 - 1) * (1 - i / n));

const MAKE = {
  cloth(d, dur, sr, rnd) { let t = 0; const n = 2 + (rnd() < 0.5 ? 1 : 0); for (let k = 0; k < n; k++) { const len = (dur / n) * (0.75 + rnd() * 0.5); rub(d, Math.round(t * sr), Math.round(len * sr), sr, 420 + rnd() * 260, 1900 + rnd() * 1500, 130, (u) => hump(0.8)(u) * (1 - k * 0.22), rnd); t += len * (0.7 + rnd() * 0.25); } },
  lid(d, dur, sr, rnd) {
    const go = dur * 0.72; let t = 0.02, rate = 26 + rnd() * 10;                               // it catches and lets go, quicker and quicker
    while (t < go) { const k = t / go; ring(tick(24, rnd), sr, d, HINGE.map(([f, a, l]) => [f * (0.9 + k * 0.25), a, l]), (0.9 + rnd() * 1.1) * Math.sin(Math.PI * Math.min(1, k * 1.1 + 0.05)) ** 0.7, Math.round(t * sr)); rate += (rnd() - 0.42) * 9; t += (0.7 + rnd() * 0.6) / Math.max(16, rate); }
    ring(tick(90, rnd), sr, d, BOARD, 2.6, Math.round((dur * 0.8 + 0.03) * sr)); ring(tick(60, rnd), sr, d, BOARD, 1.1, Math.round((dur * 0.8 + 0.13) * sr));
  },
  coins(d, dur, sr, rnd) { const n = 3 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { const f = 2700 + rnd() * 1900; ring(tick(10, rnd), sr, d, COIN.map(([m, a, l]) => [f * m, a, l * (0.7 + rnd() * 0.6)]), 0.4 + rnd() * 0.6, Math.round(dur * (k / n) ** 0.8 * (0.85 + rnd() * 0.3) * sr)); } },
  gulp(d, dur, sr, rnd) { const n = Math.max(2, Math.round(dur / 0.42)); for (let k = 0; k < n; k++) { const at = Math.round((k / n) * dur * sr), len = Math.round(0.075 * sr); for (let i = 0; i < len; i++) { const u = i / len; d[at + i] += Math.sin(2 * Math.PI * (170 * (i / sr) + 1500 * (i / sr) ** 2)) * Math.sin(Math.PI * u) ** 1.5 * 0.9; } ring(tick(60, rnd), sr, d, THROAT, 0.8, at + Math.round(0.05 * sr)); rub(d, at + len, Math.round(0.12 * sr), sr, 300, 1400, 90, (u) => 0.35 * (1 - u), rnd); } },
  chew(d, dur, sr, rnd) { for (let t = 0; t < dur; t += 0.24 + rnd() * 0.06) for (let k = 0; k < 13; k++) { const at = Math.round((t + (rnd() ** 1.4) * 0.12) * sr); rub(d, at, Math.round((0.003 + rnd() * 0.01) * sr), sr, 1500, 5200, 9, (u) => (1 - u) * (0.3 + rnd() * 0.9), rnd); } },
  tear(d, dur, sr, rnd) { const n = Math.round(dur * sr); rub(d, 0, n, sr, 900, 4800, 46, (k) => (0.4 + 0.6 * k) * hump(0.4)(Math.min(1, k * 1.02)), rnd); for (let k = 0; k < dur * 90; k++) ring(tick(8, rnd), sr, d, [[1900 + rnd() * 1800, 1, 0.003]], 0.5, Math.round(rnd() * n)); },
};

export function stuff(kind, dur, sr, rnd = Math.random) {
  const d = new Float32Array(Math.round((dur + 0.45) * sr)); MAKE[kind](d, dur, sr, rnd);
  let top = 1e-6, end = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > top) top = v; } for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > top * 0.004) end = i;
  const out = d.slice(0, Math.min(d.length, end + Math.round(sr * 0.02))), m = Math.round(sr * 0.015); for (let i = 0; i < out.length; i++) out[i] *= (0.8 / top) * Math.min(1, (out.length - 1 - i) / m, (i + 1) / 24); return out;
}
