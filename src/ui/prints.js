import { COLD, Sheet, blackened, grid, image, level, tones } from './press.js';

// The small engravings of all that can be carried: one sheet of things, one of weapons (tools/ui_things.py). They are cut to the size that is asked for, and kept.
//
//   const p = new Prints(base); await p.load()
//   p.icon(t, n)          in a square of n dots. A weapon lies across it, its point up on the right. A cape that has been in a breach is black
//   p.lying(t, w, h)      a weapon on its side, its point to the right, as large as w x h dots allow. A small one is drawn a little larger than it is
//   p.laid(t, k)          the same, k times as large as on its sheet, with nothing round it
//   -> { w, h, t, m }     tones and shape, 0..255
export const DARK = 0xff0d0c0c;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

let kept = null;
// Loaded once, whoever asks first.
export const load = (base) => kept || (kept = (async () => {
  const [d, things, arms] = await Promise.all([fetch(base + 'things.json').then((r) => r.json()), image(base + 'things.webp'), image(base + 'arms.webp')]);
  if (!things || !arms) throw new Error('no picture of what he carries'); return (kit = { d, things, arms });
})().catch((e) => { kept = null; throw e; }));

// The first line that is drawn from a sheet unfolds all of it, and that holds the picture up. Asked for while everything is black, it is done by the time a chest opens.
let kit = null;
export function unfolds() {
  if (kit) for (const sheet of [kit.things, kit.arms]) { const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); g.drawImage(sheet, 0, 0, 1, 1, 0, 0, 1, 1); g.getImageData(0, 0, 1, 1); }
}

export class Prints {
  constructor(base) { this.base = base; this.made = new Map(); }
  async load() { Object.assign(this, await load(this.base)); return this; }
  keep(key, fn) { let s = this.made.get(key); if (!s) this.made.set(key, (s = fn())); return s; }

  // One weapon turned by `turn` in a picture of w x h dots, k times its size. It is drawn twice as large first: a line of the engraving is thinner than a dot.
  turned(t, w, h, turn, k) {
    const a = this.d.arms[t.id], S = 2, part = (y) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w * S; c.height = h * S; g.imageSmoothingQuality = 'high'; g.translate(c.width / 2, c.height / 2); g.rotate(turn); g.scale(k * S, k * S); g.drawImage(this.arms, a.x, y, a.w, a.h, -a.w / 2, -a.h / 2, a.w, a.h); return tones(c, w, h, 0, 0, c.width, c.height, y ? 0 : 0.6); };
    return { w, h, t: part(0), m: part(this.d.tall) };
  }
  icon(t, n) {
    if (t.black) return this.keep(`icon ${t.id} ${n} black`, () => blackened(this.icon({ kind: t.kind, id: t.id }, n)));
    return this.keep(`icon ${t.id} ${n}`, () => {
      if (t.kind === 'weapon') { const a = this.d.arms[t.id]; return this.turned(t, n, n, -2.356, ((n * 1.414) / (a.h + a.w * 0.8)) * Math.pow(a.h / this.d.tall, 0.3)); }
      const { cell: C, cols, things } = this.d, i = things.indexOf(t.id), at = (y) => tones(this.things, n, n, (i % cols) * C, ((i / cols) | 0) * C + y, C, C, y ? 0 : 0.6); return { w: n, h: n, t: at(0), m: at(C * Math.ceil(things.length / cols)) };
    });
  }
  lying(t, w, h) { return this.keep(`lying ${t.id} ${w} ${h}`, () => { const a = this.d.arms[t.id]; return this.turned(t, w, h, -Math.PI / 2, Math.min(((w * 0.97) / a.h) * Math.pow(a.h / this.d.tall, 0.4), (h * 0.96) / a.w)); }); }
  tall(t, k) { return Math.max(3, Math.round(this.d.arms[t.id].w * k)); }      // how high laid() will be
  laid(t, k) { return this.keep(`laid ${t.id} ${k}`, () => { const a = this.d.arms[t.id]; return this.turned(t, Math.round(a.h * k), Math.max(3, Math.round(a.w * k)), -Math.PI / 2, k); }); }
}

// A thing in the air: under the finger, or on its way to a place. It has a weight, and it knows it. x, y: its middle, in dots. up: how high it hangs.
//   new Loose(el, { s, x, y })      s: its print. x, y: its left top corner when it leaves
const PAD = 12;
export class Loose {
  constructor(el, { s, x, y }) {
    this.s = s; this.sheet = new Sheet(s.w + PAD * 2, s.h + PAD * 2); this.sheet.canvas.className = 'dots at loose'; el.append(this.sheet.canvas);
    this.x = x + s.w / 2; this.y = y + s.h / 2; this.vx = this.vy = 0; this.up = 0; this.sway = 0; this.size = 1; this.last = '';
  }
  // Pulled towards (tx, ty) by a string that is slacker the heavier it is.
  pull(dt, tx, ty, weight) {
    const k = 620 / (1 + weight * 0.55), c = 2 * Math.sqrt(k) * 0.82; this.vx += ((tx - this.x) * k - this.vx * c) * dt; this.vy += ((ty - this.y) * k - this.vy * c) * dt; this.x += this.vx * dt; this.y += this.vy * dt;
    this.sway += (clamp(-this.vx * 0.012 * (1 + weight * 0.2), -5, 5) - this.sway) * Math.min(1, dt * 9);
  }
  // Prints it, and puts it where it is. lit: 0..1, how much of it the light has come back into, from below.
  draw(gain = 1.2, lit = 1) {
    const { s, sheet } = this, d = grid.dot, up = Math.round(this.up), sw = Math.round(this.sway * 2) / 2, z = Math.round(this.size * 20) / 20, from = Math.round(s.h * (1 - lit)), key = [up, sw, z, gain.toFixed(1), from].join(); sheet.canvas.style.transform = `translate(${((this.x - sheet.w / 2) * d).toFixed(1)}px,${((this.y - sheet.h / 2) * d).toFixed(1)}px)`;
    if (key === this.last) return; this.last = key; const { px, w: W, h: H } = sheet; px.fill(0);
    const shift = (y) => Math.round(sw * (y / s.h - 0.3) * 1.6), at = (x, y) => { const X = Math.round((x - s.w / 2) / z + s.w / 2), Y = Math.round((y - s.h / 2) / z + s.h / 2); return X < 0 || Y < 0 || X >= s.w || Y >= s.h ? -1 : Y * s.w + X; };
    if (up > 0) for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = at(x, y); if (i < 0 || s.m[i] < 110) continue; const X = PAD + x + shift(y) + Math.round(up * 0.5), Y = PAD + y + up; if (X >= 0 && X < W && Y < H && level(X, Y, 150)) px[Y * W + X] = level(X, Y, 150) > 1 || (X + Y) & 1 ? DARK : 0; }
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = at(x, y); if (i < 0 || s.m[i] < 90) continue; const X = PAD + x + shift(y), Y = PAD + y; if (X >= 0 && X < W) px[Y * W + X] = COLD[level(X, Y, Math.min(255, s.t[i] * (y < from ? 0.42 : gain)) | 0)] || DARK; }
    sheet.put();
  }
  remove() { this.sheet.canvas.remove(); }
}
