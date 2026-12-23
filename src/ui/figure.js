import { COOL32, ink, plain } from './fine.js';
import { SEG } from '../anim/skeleton.js';

// He stands in front of whoever looks at what he carries, in the clothes he has on, and he breathes. The picture is taken by the game (src/gfx/doll.js) and inked here like the engravings round him (src/ui/fine.js).
//
//   const f = new Figure(ui, doll, w, h)      css px. f.el goes where it is wanted. Without a doll nobody stands there
//   f.step(dt)                                every picture
//   f.wounds(list, { lit, asked })            what is open on him: { part, side, seg }. lit: the one that is being looked at. asked: he is choosing one of them
//   f.closes(wound)                           somebody has taken care of it
//   f.spot(wound) -> { x, y }                 where it is on him, in css px. f.part(seg): the same for any part of him
//   f.light(name)                             lights one part of him, and the rest goes darker: brow, throat, hand, belt, cape, top, legs, held, rest, or null
//   f.touched(x, y) -> name                   which one is there.   f.middle(name) -> [x, y]
//   f.yaw                                     a finger turns him. f.held = false: he comes back by himself
const curve = (gain, bend) => Uint8Array.from({ length: 256 }, (_, t) => (t ? Math.max(10, Math.min(255, 255 * Math.pow((t / 255) * gain, bend))) : 0)), CLOTH = curve(1.7, 0.85), SKIN = curve(1.28, 1.08);          // skin is pale: it takes less light
const EVERY = 0.07, POINTS = 420000, SHARP = 0.9;                                       // seconds between two pictures of him; how many points one of them has at most
// How each of them runs across him: turned by so much, so long, one beside the other. css px.
const CUTS = { head: [[-0.5, 17, 0]], chest: [[-0.62, 29, -7], [-0.55, 32, 0], [-0.5, 23, 7]], arm: [[0.5, 20, 0], [0.62, 13, 6]], leg: [[-0.35, 24, 0], [-0.45, 15, 7]] };

// What each place takes on him: lines between parts of him, and how far round them, in metres. The smallest are asked first.
const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const PARTS = {
  throat: (p) => { const m = mix(p(SEG.head), p(SEG.torso), 0.5); return [[m, m, 0.075]]; },
  hand: (p, by) => { const [u, f] = by(-1); return [[mix(u, f, 1.4), mix(u, f, 1.75), 0.085]]; },
  held: (p, by) => { const [u, f] = by(1); return [[mix(u, f, 1.4), mix(u, f, 1.75), 0.085], [mix(u, f, 1.6), { x: mix(u, f, 1.6).x + 0.12 * p.m, y: mix(u, f, 1.6).y + 0.6 * p.m }, 0.06]]; },
  belt: (p) => { const m = p(SEG.pelvis); return [[{ x: m.x - 0.13 * p.m, y: m.y - 0.02 * p.m }, { x: m.x + 0.13 * p.m, y: m.y - 0.02 * p.m }, 0.075]]; },
  brow: (p) => { const m = p(SEG.head); return [[{ x: m.x, y: m.y - 0.05 * p.m }, { x: m.x, y: m.y + 0.03 * p.m }, 0.13]]; },
  rest: (p, by) => { const [u] = by(-1); return [[{ x: u.x + 0.02 * p.m, y: u.y - 0.4 * p.m }, { x: u.x + 0.12 * p.m, y: u.y - 0.1 * p.m }, 0.08]]; },
  cape: (p, by) => { const a = by(-1)[0], b = by(1)[0]; return [[{ x: a.x, y: a.y - 0.1 * p.m }, { x: b.x, y: b.y - 0.1 * p.m }, 0.115], [{ x: b.x + 0.12 * p.m, y: b.y + 0.35 * p.m }, { x: b.x + 0.16 * p.m, y: b.y + 0.8 * p.m }, 0.08], [{ x: a.x - 0.12 * p.m, y: a.y + 0.35 * p.m }, { x: a.x - 0.16 * p.m, y: a.y + 0.8 * p.m }, 0.08]]; },
  legs: (p) => [[p(SEG.thighL), p(SEG.shinL), 0.13], [p(SEG.thighR), p(SEG.shinR), 0.13], [p(SEG.shinL), { x: p(SEG.shinL).x, y: p(SEG.shinL).y + 0.24 * p.m }, 0.12], [p(SEG.shinR), { x: p(SEG.shinR).x, y: p(SEG.shinR).y + 0.24 * p.m }, 0.12]],
  top: (p, by) => { const [a, f] = by(-1), [b, g] = by(1); return [[p(SEG.torso), p(SEG.pelvis), 0.2], [a, f, 0.09], [b, g, 0.09]]; },
};
const from = (x, y, [a, b]) => { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / l)) : 0; return Math.hypot(x - a.x - dx * t, y - a.y - dy * t); };
const BLOCK = 4;

export class Figure {
  constructor(ui, doll, w, h) {
    this.ui = ui; this.doll = doll; this.w = w; this.h = h; this.el = plain(w, h, Math.min(2, Math.sqrt(POINTS / (w * h)))); this.el.classList.add('at', 'him'); this.k = this.el.width / w; this.g = this.el.getContext('2d'); this.img = this.g.createImageData(this.el.width, this.el.height); this.px = new Uint32Array(this.img.data.buffer);
    doll?.size(this.el.width, this.el.height, { over: 1 }); this.yaw = 0; this.held = false; this.list = []; this.gone = []; this.lit = null; this.asked = false; this.t = 0; this.wait = 0; this.name = null; this.glow = 0; this.on = false; this.cols = Math.ceil(this.el.width / BLOCK); this.near = new Float32Array(this.cols * Math.ceil(this.el.height / BLOCK));
  }
  wounds(list, { lit = null, asked = false } = {}) { this.list = list; this.lit = lit; this.asked = asked; this.doll?.bleeds(list); }
  closes(o) { this.gone.push({ o, k: 1 }); }
  part(seg) { if (!this.doll) return { x: this.w / 2, y: this.h / 2 }; const s = this.doll.spot(seg); return { x: s.x / this.k, y: s.y / this.k }; }
  spot(o) { return this.part(o.seg); }
  lines(name) {
    const m = this.h / 2.05, p = (s) => this.part(s), by = (side) => { const l = [p(SEG.armL), p(SEG.foreL)], r = [p(SEG.armR), p(SEG.foreR)]; return l[0].x > r[0].x === side > 0 ? l : r; }; p.m = m; return PARTS[name](p, by).map(([a, b, r]) => [a, b, r * m]);
  }
  light(name) { this.on = !!name; if (name) this.name = name; this.wait = 0; }
  touched(x, y) { if (!this.doll) return null; for (const n in PARTS) if (this.lines(n).some((l) => from(x, y, l) < l[2])) return n; return null; }
  middle(name) { const [a, b] = this.lines(name)[0]; return [(a.x + b.x) / 2, (a.y + b.y) / 2]; }

  step(dt) {
    this.t += dt; for (const g of this.gone) g.k -= dt / 0.7; this.gone = this.gone.filter((g) => g.k > 0); if (!this.held && this.yaw) { this.yaw *= Math.exp(-dt * 3.2); if (Math.abs(this.yaw) < 0.01) this.yaw = 0; }
    if (!this.doll || (this.wait -= dt) > 0) return; this.doll.shoot(EVERY - Math.min(0, this.wait), this.yaw); this.wait = EVERY; this.glow += ((this.on ? 1 : 0) - this.glow) * 0.45; if (this.glow < 0.02 && !this.on) this.glow = 0; this.print();
  }

  print() {
    const { px } = this, TONE = this.doll.off ? SKIN : CLOTH, { width: w, height: h } = this.el, { tone, red, edge } = this.doll, bytes = this.img.data, { near, cols, glow } = this;
    if (glow && this.name) { const l = this.lines(this.name), B = BLOCK / this.k; for (let j = 0, q = 0; j * BLOCK < h; j++) for (let i = 0; i < cols; i++, q++) { let v = 0; for (const o of l) { const d = 1.25 - from((i + 0.5) * B, (j + 0.5) * B, o) / o[2]; if (d > v) v = d; } v = v > 0.5 ? 1 : v * 2; near[q] = 1 + glow * (v * 0.65 - 0.5); } }
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const a = edge[i]; if (!a) { px[i] = 0; continue; } const c = TONE[tone[i]]; let v = c;
      if (x && y && x < w - 1 && y < h - 1 && tone[i - 1] && tone[i + 1] && tone[i - w] && tone[i + w]) { v += (c - (TONE[tone[i - 1]] + TONE[tone[i + 1]] + TONE[tone[i - w]] + TONE[tone[i + w]]) * 0.25) * SHARP; v = v < 0 ? 0 : v > 255 ? 255 : v | 0; }
      if (glow) { v = v * near[((y / BLOCK) | 0) * cols + ((x / BLOCK) | 0)]; v = v > 255 ? 255 : v | 0; }
      if (red[i] > 100) ink(bytes, i, v, Math.min(255, (red[i] - 100) * 2.2), a);          // what is only brown stays cold
      else px[i] = ((COOL32[v] & 0xffffff) | (a << 24)) >>> 0;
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
