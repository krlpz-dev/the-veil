import { COOL32, ink, plain } from './fine.js';

// He stands in front of whoever looks at what he carries, in the clothes he has on, and he breathes. The picture is taken by the game (src/gfx/doll.js) and inked here like the engravings round him (src/ui/fine.js).
//
//   const f = new Figure(ui, doll, w, h)      css px. f.el goes where it is wanted. Without a doll nobody stands there
//   f.step(dt)                                every picture
//   f.wounds(list, { lit, asked })            what is open on him: { part, side, seg }. lit: the one that is being looked at. asked: he is choosing one of them
//   f.closes(wound)                           somebody has taken care of it
//   f.spot(wound) -> { x, y }                 where it is on him, in css px. f.part(seg): the same for any part of him
//   f.yaw                                     a finger turns him. f.held = false: he comes back by himself
const TONE = Uint8Array.from({ length: 256 }, (_, t) => (t ? Math.max(10, Math.min(255, 255 * Math.pow((t / 255) * 1.7, 0.85))) : 0));
const EVERY = 0.07, POINTS = 420000, SHARP = 0.9;                                       // seconds between two pictures of him; how many points one of them has at most
// How each of them runs across him: turned by so much, so long, one beside the other. css px.
const CUTS = { head: [[-0.5, 17, 0]], chest: [[-0.62, 29, -7], [-0.55, 32, 0], [-0.5, 23, 7]], arm: [[0.5, 20, 0], [0.62, 13, 6]], leg: [[-0.35, 24, 0], [-0.45, 15, 7]] };

export class Figure {
  constructor(ui, doll, w, h) {
    this.ui = ui; this.doll = doll; this.w = w; this.h = h; this.el = plain(w, h, Math.min(2, Math.sqrt(POINTS / (w * h)))); this.el.classList.add('at', 'him'); this.k = this.el.width / w; this.g = this.el.getContext('2d'); this.img = this.g.createImageData(this.el.width, this.el.height); this.px = new Uint32Array(this.img.data.buffer);
    doll?.size(this.el.width, this.el.height, { over: 1 }); this.yaw = 0; this.held = false; this.list = []; this.gone = []; this.lit = null; this.asked = false; this.t = 0; this.wait = 0;
  }
  wounds(list, { lit = null, asked = false } = {}) { this.list = list; this.lit = lit; this.asked = asked; this.doll?.bleeds(list); }
  closes(o) { this.gone.push({ o, k: 1 }); }
  part(seg) { if (!this.doll) return { x: this.w / 2, y: this.h / 2 }; const s = this.doll.spot(seg); return { x: s.x / this.k, y: s.y / this.k }; }
  spot(o) { return this.part(o.seg); }

  step(dt) {
    this.t += dt; for (const g of this.gone) g.k -= dt / 0.7; this.gone = this.gone.filter((g) => g.k > 0); if (!this.held && this.yaw) { this.yaw *= Math.exp(-dt * 3.2); if (Math.abs(this.yaw) < 0.01) this.yaw = 0; }
    if (!this.doll || (this.wait -= dt) > 0) return; this.doll.shoot(EVERY - Math.min(0, this.wait), this.yaw); this.wait = EVERY; this.print();
  }

  print() {
    const { px } = this, { width: w, height: h } = this.el, { tone, red, edge } = this.doll, bytes = this.img.data;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const a = edge[i]; if (!a) { px[i] = 0; continue; } const c = TONE[tone[i]]; let v = c;
      if (x && y && x < w - 1 && y < h - 1 && tone[i - 1] && tone[i + 1] && tone[i - w] && tone[i + w]) { v += (c - (TONE[tone[i - 1]] + TONE[tone[i + 1]] + TONE[tone[i - w]] + TONE[tone[i + w]]) * 0.25) * SHARP; v = v < 0 ? 0 : v > 255 ? 255 : v | 0; }
      if (red[i] > 20) ink(bytes, i, v, red[i], a); else px[i] = ((COOL32[v] & 0xffffff) | (a << 24)) >>> 0;
    }
    this.g.putImageData(this.img, 0, 0); for (const a of this.list) this.cut(a, 1); for (const g of this.gone) this.cut(g.o, g.k);
  }

  // Red, with black right round it, so that it can be read on linen as on leather. A ring says that a finger can go there.
  cut(o, k) {
    const { g } = this, { x, y } = this.spot(o), on = o === this.lit, f = Math.min(1.2, Math.max(0.75, this.h / 500)); g.save(); g.scale(this.k, this.k); g.translate(x, y); g.scale(o.side < 0 ? -f : f, f);
    for (const wide of [1, 0]) for (const [a, long, off] of CUTS[o.part] || CUTS.chest) {
      const l = (long / 2) * k, r = (2.6 * (0.4 + 0.6 * k)) + wide * 1.7; g.save(); g.rotate(a); g.translate(0, off); g.beginPath(); g.moveTo(-l - wide * 2, 0); g.quadraticCurveTo(0, -r * 2, l + wide * 2, 0); g.quadraticCurveTo(0, r * 2, -l - wide * 2, 0); g.fillStyle = wide ? '#0a0c0c' : on ? '#d2694c' : '#a83522'; g.fill(); if (!wide) { g.beginPath(); g.moveTo(-l * 0.8, 0); g.lineTo(l * 0.8, 0); g.strokeStyle = '#4a120d'; g.lineWidth = 1; g.stroke(); } g.restore();
    }
    if (k >= 1) { const all = on || this.asked; g.beginPath(); g.arc(0, 0, 23 + (this.asked ? 1.6 * Math.sin(this.t * 2.6) : 0), 0, Math.PI * 2); g.strokeStyle = '#0a0c0c'; g.lineWidth = 4; g.stroke(); g.strokeStyle = all ? '#d2694c' : '#a83522'; g.lineWidth = all ? 2 : 1.3; g.stroke(); }
    g.restore();
  }
  dispose() { this.doll?.dispose(); this.doll = null; }
}
