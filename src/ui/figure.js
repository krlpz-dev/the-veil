import { BLOOD, COLD, Sheet, grid, level } from './press.js';

// He stands in front of whoever looks at what he carries, in the clothes he has on, and he breathes. The picture is taken by the game (src/gfx/doll.js) and printed here like everything else.
//
//   const f = new Figure(ui, doll, w, h)      dots. f.sheet goes where it is wanted. Without a doll nobody stands there
//   f.step(dt)                                every picture
//   f.wounds(list, { lit, asked })            what is open on him: { part, side, seg }. lit: the one that is being looked at. asked: he is choosing one of them
//   f.closes(wound)                           somebody has taken care of it
//   f.spot(wound) -> { x, y }                 where it is on him, in dots
//   f.yaw                                     a finger turns him. f.held = false: he comes back by himself
const INK = Uint8Array.from({ length: 256 }, (_, t) => (t ? Math.max(8, Math.min(255, 255 * Math.pow((t / 255) * 1.6, 0.8))) : 0));
const EVERY = 0.07, SHARP = 0.7, DARK = 0xff0d0c0c;                                       // seconds between two pictures of him
// How each of them runs across him: turned by so much, so long, one beside the other. Dots.
const CUTS = { head: [[-0.5, 13, 0]], chest: [[-0.62, 22, -5], [-0.55, 24, 0], [-0.5, 17, 5]], arm: [[0.5, 15, 0], [0.62, 10, 4]], leg: [[-0.35, 18, 0], [-0.45, 11, 5]] };

export class Figure {
  constructor(ui, doll, w, h) {
    this.ui = ui; this.doll = doll; this.sheet = new Sheet(w, h); this.w = this.sheet.w; this.h = this.sheet.h; doll?.size(this.w, this.h); this.yaw = 0; this.held = false; this.list = []; this.gone = []; this.lit = null; this.asked = false; this.t = 0; this.wait = 0; this.tone = new Uint8Array(this.w * this.h);
  }
  wounds(list, { lit = null, asked = false } = {}) { this.list = list; this.lit = lit; this.asked = asked; this.doll?.bleeds(list); }
  closes(o) { this.gone.push({ o, k: 1 }); }
  spot(o) { return this.doll ? this.doll.spot(o.seg) : { x: this.w / 2, y: this.h / 2 }; }

  step(dt) {
    this.t += dt; for (const g of this.gone) g.k -= dt / 0.7; this.gone = this.gone.filter((g) => g.k > 0); if (!this.held && this.yaw) { this.yaw *= Math.exp(-dt * 3.2); if (Math.abs(this.yaw) < 0.01) this.yaw = 0; }
    if (!this.doll || (this.wait -= dt) > 0) return; this.doll.shoot(EVERY - Math.min(0, this.wait), this.yaw); this.wait = EVERY; this.print();
  }

  print() {
    const { w, h, tone: o } = this, { px } = this.sheet, { tone, red } = this.doll;
    for (let i = 0; i < o.length; i++) o[i] = INK[tone[i]];
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const c = o[i]; if (!c) { px[i] = 0; continue; } let v = c + (c - ((x ? o[i - 1] : c) + (x < w - 1 ? o[i + 1] : c) + (y ? o[i - w] : c) + (y < h - 1 ? o[i + w] : c)) * 0.25) * SHARP; v = v < 6 ? 6 : v > 255 ? 255 : v | 0;
      const q = level(x, y, v); px[i] = red[i] > 140 + 30 * ((x ^ y) & 1) ? BLOOD[Math.max(1, q)] : COLD[q] || DARK;
    }
    for (const a of this.list) this.cut(a, 1); for (const g of this.gone) this.cut(g.o, g.k); this.sheet.put();
  }

  // Red, with black right round it, so that it can be read on linen as on leather. A ring says that a finger can go there.
  cut(o, k) {
    const { x: cx, y: cy } = this.spot(o), { w, h } = this, { px } = this.sheet, on = o === this.lit, put = (X, Y, v) => { if (X >= 0 && Y >= 0 && X < w && Y < h) px[Y * w + X] = v; }, f = Math.min(1.25, Math.max(0.8, h / 260)), side = o.side < 0 ? -1 : 1;
    for (const wide of [1, 0]) for (const [a, long, off] of CUTS[o.part] || CUTS.chest) {
      const l = long * f * 0.5 * k, ca = Math.cos(a) * side, sa = Math.sin(a), n = Math.ceil(l * 2.4);
      for (let i = -n; i <= n; i++) { const u = i / n, r = (0.5 + 1.7 * Math.sqrt(1 - u * u)) * f * (0.4 + 0.6 * k) + wide * 1.1; for (let q = -r; q <= r; q += 0.5) put(Math.round(cx + ca * l * u - sa * (off * f + q) * side), Math.round(cy + sa * l * u + Math.abs(ca) * (off * f + q)), wide ? DARK : BLOOD[Math.abs(q) < r * 0.4 ? 1 : on ? 3 : 2]); }
    }
    if (k < 1) return; const r = (15 + (this.asked ? 1.4 * Math.sin(this.t * 2.6) : 0)) * f, n = 44, all = on || this.asked;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, X = Math.round(cx + Math.cos(a) * r), Y = Math.round(cy + Math.sin(a) * r); if (!all && i & 1) continue; put(X, Y + 1, DARK); put(X, Y, BLOOD[all ? 3 : 2]); if (on) put(X + 1, Y, BLOOD[3]); }
  }
  dispose() { this.doll?.dispose(); this.doll = null; }
}
export const dots = (css) => Math.round(css / grid.dot);
