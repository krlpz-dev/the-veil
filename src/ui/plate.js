import { Sheet, image, tones, print, inkOrder, wear, grid, sharpen, noise } from './press.js';

// A framed plate: the object, the carved frame, one pool of light, on its own black paper: nothing of the night shows through.
// Printed again at each size, always with the same dots.
const FRAME = { w: 320, h: 400, in: 41 }, ART = { x: 25, y: 31, w: 270, h: 338 }, PAPER = 0xff0d0c0c;
export const RATIO = FRAME.h / FRAME.w;

export class Plate {
  constructor(base, id) { this.base = base; this.id = id; this.el = document.createElement('div'); this.el.className = 'plate'; this.sheet = new Sheet(1, 1); this.el.append(this.sheet.canvas); this.sizes = new Map(); this.ink = 0; this.gain = 1; this.lx = 0.32; this.ly = 0.24; this.pool = 0.35; }
  async load() { [this.art, this.wood] = await Promise.all([image(`${this.base}plate_${this.id}.webp`), image(this.base + 'frame.webp')]); return this; }

  // Everything that depends on the size, kept: css = outer width in css px.
  make(css) {
    const w = Math.round(css / grid.dot), key = w + '|' + grid.k, have = this.sizes.get(key); if (have) return have;
    const h = Math.round(w * RATIO), k = w / FRAME.w, T = new Uint8Array(w * h), B = new Uint8Array(w * h), edge = FRAME.in * k;
    if (this.wood) { const f = tones(this.wood, w, h, 0, 0, this.wood.width, this.wood.height, 0.5); for (let i = 0; i < f.length; i++) T[i] = f[i] * 0.86; wear(T, w, h, 31, 0.8); }
    if (this.art) {
      const aw = Math.round(ART.w * k), ah = Math.round(ART.h * k), ax = Math.round(ART.x * k), ay = Math.round(ART.y * k), iw = this.art.width, ih = this.art.height / 2;
      const a = wear(tones(this.art, aw, ah, 0, 0, iw, ih, 0.7), aw, ah, this.id.length * 7 + this.id.charCodeAt(1), 0.42), r = tones(this.art, aw, ah, 0, ih, iw, ih);
      for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) {
        const X = ax + x, Y = ay + y; if (X < edge || Y < edge || X >= w - edge || Y >= h - edge) continue;
        const s = Math.min(1, (X - edge) / (9 * k) * 0.5 + 0.45) * Math.min(1, (Y - edge) / (9 * k) * 0.5 + 0.45); // the frame is thick: it keeps the light off the edge
        T[Y * w + X] = a[y * aw + x] * s; const q = r[y * aw + x] * 1.15; B[Y * w + X] = q > 255 ? 255 : q;
      }
    }
    const P = new Uint8Array(w * h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const n = 0.6 + noise(x / 7, y / 7, 5) * 2.2; P[i] = x >= n && y >= n && x < w - n && y < h - n ? 1 : 0; }
    const m = { w, h, T, B, P, order: inkOrder(w, h, this.id.length * 13 + 5, 2), css: w * grid.dot }; this.sizes.set(key, m); return m;
  }
  fit(css) {
    const m = this.make(css); if (this.m === m) return this;
    this.m = m; this.w = m.w; this.h = m.h; this.T = m.T; this.B = m.B; this.P = m.P; this.order = m.order; this.css = m.css; this.sheet.resize(m.w, m.h); this.key = ''; this.still = null; this.draw();
    return this;
  }
  set(ink = this.ink, gain = this.gain) { this.ink = ink; this.gain = gain; this.draw(); return this; }
  // The light goes where the finger is (0..1 in the plate).
  light(x, y, pool = this.pool) { this.lx = x; this.ly = y; this.pool = pool; this.draw(); return this; }
  draw() {
    if (!this.T) return;
    const { w, h } = this, px = this.sheet.px, key = [this.ink * 50, this.gain * 40, this.lx * 60, this.ly * 60, this.pool * 30].map(Math.round).join(), same = key === this.key; if (same && !this.over) return; this.key = key;
    if (same && this.still) { px.set(this.still); this.over(this); this.sheet.put(); return; }
    print(px, this.T, this.B, w, h, { ink: this.ink, order: this.order, gain: this.gain, cx: this.lx * w, cy: this.ly * h, r: w * 0.75, pool: this.pool * this.gain });
    const { P, order } = this, front = this.ink * 345; for (let i = 0; i < px.length; i++) if (!px[i] && P[i] && front > order[i]) px[i] = PAPER;
    if (this.over) { (this.still || (this.still = new Uint32Array(px.length))).set(px); this.over(this); }
    this.sheet.put();
  }
  place(x, y, s = 1) { this.x = x; this.y = y; this.s = s; this.el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)` + (s === 1 ? '' : ` scale(${s.toFixed(4)})`); return this; }
}
export { sharpen };
