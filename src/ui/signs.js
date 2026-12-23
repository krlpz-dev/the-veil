import { BLOOD, COLD, Sheet, level, tones } from './press.js';

// Simple drawings, for what one has to understand at a glance: the pages of what he carries, his bag, a level, the six skills. Each is one thing one knows, with a thick line round it and a little shade, printed in the same dots as everything else.
//
//   const s = new Sign('bag', 32)      so many dots high and wide. s.canvas goes where it is wanted
//   s.set(gain, { hurt })              how lit it is. Printed again only when that changes
//   draws(name, n) -> { t, m, r }      its tones, its shape and its red, n x n, 0..255
//
// They are drawn in a square of 32, light from the upper left.
const LINE = 255, S = 8, make = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; }, grey = (v) => `rgb(${v},${v},${v})`;
const pen = (g) => {
  const shape = (d, light = 120, dark = 34, wide = 1.9) => { const p = new Path2D(d), q = g.createLinearGradient(6, 4, 26, 28); q.addColorStop(0, grey(light)); q.addColorStop(1, grey(dark)); g.fillStyle = q; g.fill(p); if (wide) line(d, wide); };
  const line = (d, wide = 1.9, tone = LINE) => { g.strokeStyle = grey(tone); g.lineWidth = wide; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
  const dark = (d, tone = 12) => { g.fillStyle = grey(tone); g.fill(new Path2D(d)); };
  return { g, shape, line, dark, turned(a, x, y, fn) { g.save(); g.translate(x, y); g.rotate(a); g.translate(-x, -y); fn(); g.restore(); } };
};

const SIGNS = {
  // a tunic with its belt
  equipment({ shape, line, dark }) { shape('M11.4 3 L5.4 6 L2 19 L6.8 20.4 L9.6 12.6 L9.2 18 L6.4 30 H25.6 L22.8 18 L22.4 12.6 L25.2 20.4 L30 19 L26.6 6 L20.6 3 L16 9.4Z'); dark('M9.4 16.4h13.2v3.2h-13.2z'); line('M9.4 16.4H22.6M9 19.6H23', 1.2); shape('M13.8 15.4h4.4v5.2h-4.4z', 255, 210, 0.6); },
  // somebody with nothing on
  flesh({ shape }) { shape('M12.6 9.6 Q16 11 19.4 9.6 Q23.8 10 24.8 14 L26.6 21 L24 21.6 L21 15.4 L20.4 18.6 L21.8 30.4 L18 30.4 L16 21.4 L14 30.4 L10.2 30.4 L11.6 18.6 L11 15.4 L8 21.6 L5.4 21 L7.2 14 Q8.2 10 12.6 9.6Z', 190, 90, 1.5); shape('M16 1.4a3.5 3.7 0 1 0 .01 0Z', 200, 110, 1.5); },
  // the bag he carries on his shoulder
  bag({ shape, line }) { line('M7 14 Q7 2.5 16 2.5 Q25 2.5 25 14', 2.2); shape('M4 13 H28 V26 Q28 29.5 24.5 29.5 H7.5 Q4 29.5 4 26Z', 90, 30); shape('M4 12 H28 V17 Q27.4 22 22 22 H10 Q4.6 22 4 17Z', 165, 80); shape('M13.8 19 h4.4 v6 h-4.4z', 238, 190, 0.8); },
  // an arm that shows how strong it is
  arm({ shape, line }) { shape('M9.5 3.5 Q14.5 2 16.6 4.6 Q17.6 7 15.6 9.4 L13.4 10.6 L13 15.6 Q18.6 10.6 24.4 13.4 Q30 16.6 29 23.4 Q28 28.6 20 28.6 Q10 29.4 5 25.6 Q2.6 23 4 17.6 L7.4 8.4 Q7 5 9.5 3.5Z', 190, 60); line('M13 15.6 Q12.4 18 13.4 19.6 M10.4 5.6 L14.8 5.8 M10 8 L14.4 8.2', 1.2); line('M15.4 23.6 Q20 25 23.6 22', 1.2); },
  // his cards, held open
  skills({ shape, turned }) { turned(-0.42, 16, 34, () => shape('M9.6 7h12.8v19h-12.8z', 80, 30)); turned(0.42, 16, 34, () => shape('M9.6 7h12.8v19h-12.8z', 80, 30)); shape('M9.4 4.5h13.2v20h-13.2z', 130, 44); shape('M16 9 L19.4 14.5 L16 20 L12.6 14.5Z', 238, 200, 0.6); },
  // a hand, open
  hand({ shape }) { shape('M9.4 29.5 Q7.8 25.6 4.6 21.4 L2.6 18 Q2.6 15.6 5 16 L9 19.4 L8 8.4 Q8.4 5.8 10.6 6.8 L12.6 14.6 L12.8 4.4 Q14.2 2 16 4.2 L16.8 14.2 L19 5 Q20.8 3.2 22 5.6 L21 15.4 L24.4 9.4 Q26.6 8.4 27 10.8 L25 20 Q24.6 25.6 22.6 29.5Z', 180, 70, 1.7); },
  // the wind
  wind({ line }) { line('M2.5 12.5 H18 Q23.4 12.4 23.2 8 Q22.6 4.2 18.8 4.6 Q16 5.2 16.6 8', 2.4); line('M2.5 18 H25 Q30 18 29.4 13.8 Q28.6 11 26 11.8', 2.4); line('M6 23.5 H17.4 Q21.6 23.8 21 27 Q19.8 30 16.8 28.4', 2.4, 190); },
  // a shield of planks
  shield({ shape, line }) { shape('M16 2.5 Q22 5.6 28 5.6 Q29 21 16 29.8 Q3 21 4 5.6 Q10 5.6 16 2.5Z', 150, 34, 2.1); line('M16 4 V28 M5 14 H27', 1.3, 170); shape('M16 10.6a3.4 3.4 0 1 0 .01 0Z', 238, 150, 0.8); },
  // a hood, and nobody to be seen in it
  hood({ shape, dark, line }) { shape('M17.4 1.8 Q7.4 5 7 15.4 Q7 19.4 8.6 21.4 Q3.4 23.4 2.4 30 H29.6 Q28.6 23.4 23.4 21.4 Q25 19.4 25 15.4 Q24.6 6 17.4 1.8Z', 170, 50, 2); dark('M16.2 7 Q10.6 9.6 10.6 15.4 Q11 20.6 16 23.4 Q21 20.6 21.4 15.4 Q21.4 9.6 16.2 7Z'); line('M16.2 7 Q10.6 9.6 10.6 15.4 Q11 20.6 16 23.4 Q21 20.6 21.4 15.4 Q21.4 9.6 16.2 7Z', 1.3); },
  // what turns, and is black in the middle
  swirl({ line, g }) { for (const a of [0, 2.094, 4.189]) { g.save(); g.translate(16, 16); g.rotate(a); line('M0 -5 Q7 -6.4 9.6 0.6 Q10.8 8.6 2.4 13.4', 2.6); g.restore(); } },
  // an iron weight with its ring
  weight({ shape, line }) { line('M16 3 a4.6 4.6 0 1 0 .01 0', 2.4); shape('M9.6 12.5 H22.4 L28.6 28.6 H3.4Z', 150, 40, 2.1); },
  // two cards, and what goes up
  level({ shape, line }) { shape('M3 8h15v21.5h-15z', 70, 24); shape('M9 2.5h19v23.5h-19z', 90, 26, 2); line('M13 14.4 L18.5 8.6 L24 14.4 M13 20.6 L18.5 14.8 L24 20.6', 2.5); },
};

const kept = new Map();
export function draws(name, n) {
  const key = `${name} ${n}`; if (kept.has(key)) return kept.get(key); const N = n * S, c = make(N), g = c.getContext('2d'), k = N / 32; g.scale(k, k); SIGNS[name](pen(g)); const f = make(N), h = f.getContext('2d'); h.drawImage(c, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = '#fff'; h.fillRect(0, 0, N, N);
  const o = { t: tones(c, n, n), m: tones(f, n, n), n }; kept.set(key, o); return o;
}

// Prints one into any paper, black right round it, so that it can be read on grass as on stone. at(y): how far each of its lines is pushed aside.
export function stampSign(px, W, H, { t, m, n }, x0, y0, gain = 1, at = null, pal = COLD) {
  for (const edge of [1, 0]) for (let y = 0; y < n; y++) for (let x = 0, s = x0 + (at ? at(y) : 0), Y = y0 + y; x < n; x++) {
    const i = y * n + x; if (m[i] < 110) continue; const X = s + x;
    if (edge) { for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (X + a >= 0 && X + a < W && Y + b >= 0 && Y + b < H) px[(Y + b) * W + X + a] = 0xff0d0c0c; } else if (X >= 0 && X < W && Y >= 0 && Y < H) px[Y * W + X] = pal[level(X, Y, Math.min(255, t[i] * gain) | 0)] || 0xff0d0c0c;
  }
}

export class Sign extends Sheet {
  constructor(name, n) { super(n + 2, n + 2); this.name = name; this.n = n; this.last = ''; }
  // hurt: a drop of blood at its corner. news: a white dot there.
  set(gain = 1, { hurt = false, news = false } = {}) {
    const key = `${Math.round(gain * 16)} ${hurt} ${news}`; if (key === this.last) return this; this.last = key; const { px, w, h, n } = this; px.fill(0); stampSign(px, w, h, draws(this.name, n), 1, 1, gain); if (hurt) drop(px, w, h, w - 6, 9); else if (news) spot(px, w, h, w - 6, 5); this.put(); return this;
  }
}
const put = (px, w, h, cx, cy, far, fn) => { for (let y = -far; y <= far; y++) for (let x = -far; x <= far; x++) { const X = cx + x, Y = cy + y, v = X >= 0 && X < w && Y >= 0 && Y < h ? fn(x, y) : 0; if (v) px[Y * w + X] = v; } };
export const spot = (px, w, h, cx, cy) => put(px, w, h, cx, cy, 5, (x, y) => { const d = Math.hypot(x, y); return d < 3.2 ? COLD[3] : d < 4.6 ? 0xff0d0c0c : 0; });
export const drop = (px, w, h, cx, cy) => put(px, w, h, cx, cy, 8, (x, y) => { const r = y > 0 ? 4 : 4 * Math.max(0, 1 + y / 8.6) ** 0.8, d = y > 0 ? Math.hypot(x, y) : Math.abs(x); return y > 5 || d >= r + 1.3 ? 0 : d < r ? BLOOD[x + y * 0.4 < -1.4 ? 3 : 2] : 0xff0d0c0c; });
