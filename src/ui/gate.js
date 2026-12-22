import { grid, Sheet } from './press.js';
import { Stone, smooth } from './stone.js';

// The stone as large as the screen. What one is looking at is in its eye: it shuts on it, and it opens again.
// The two halves of the block come together, then the lid falls, one piece after the other.
// There is one, between the picture and the pages: from one place to the next, in the pause, on a death, on the life that comes after.
//
//   ui.gate.ready                 it has been cut to the size of this screen (load())
//   ui.gate.place(y)              where its eye is, in parts of the height: it opens on somebody
//   ui.gate.pose(k)               0 open, nothing on the screen; 1 shut. It can stop anywhere, and come back
//   await ui.gate.shut({slit, dur}), .part({dur, to})
//   slit    0..1, how much of the lid stays up when it is shut.   gain: light on it.   force: how hard it lands, 0: without a sound

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), fall = (t) => t ** 2.6;
// When the halves meet, then when each piece of the lid starts to fall and when it lands, in parts of the whole.
const MEET = 0.46, PIECES = [[0.3, 0.72], [0.46, 1], [0.36, 0.86]];
const LAND = [[MEET, 2, 26, 'rim'], [0.72, 1, 8, 'edge'], [0.86, 1.2, 8, 'edge'], [1, 2.2, 20, 'edge']]; // when, how hard, how much crumbles, from where

export class Gate {
  constructor(ui) { this.ui = ui; this.k = this.shake = this.bump = this.slit = 0; this.light = this.force = 1; this.ready = false; this.sheet = null; this.busy = null; this.y = 0.41; }
  // Cuts it. Costs a tenth of a blink: ahead, while nobody is looking.
  async load() {
    const { ui } = this, s = this.stone || new Stone(ui.base + 'ui/'); await s.load(); this.stone = s; s.hollow = true;
    const W = Math.ceil(ui.vw / grid.dot), H = Math.ceil(ui.vh / grid.dot), key = [W, H, grid.k].join(); if (key === this.key) return this; this.key = key;
    s.fit(Math.min((W * 0.86 * s.d.size[0]) / (s.d.x[1] - s.d.x[0]), (H * 0.94) / s.ratio)); this.W = W; this.H = H; this.ox = W / 2 - (s.x0 + s.x1) / 2; this.all = H * 1.45;
    s.light = { x: s.bx - 40 * s.f, y: s.by - 60 * s.f, r: s.w * 0.62, k: 1.05, low: 0.1 };
    if (this.sheet) this.sheet.resize(W, H); else { this.sheet = new Sheet(W, H); this.sheet.canvas.classList.add('sheet'); this.sheet.canvas.style.display = 'none'; ui.root.prepend(this.sheet.canvas); }
    this.ready = true; if (this.k > 0) this.touch(); return this;
  }
  place(y = 0.41) { if (Math.abs(y - this.y) < 0.004) return this; this.y = y; if (this.k > 0) this.touch(); return this; }
  get gain() { return this.light; }
  set gain(v) { if (v !== this.light) { this.light = v; if (this.k > 0) this.touch(); } }

  pose(k) {
    k = clamp(k, 0, 1); const was = this.k; if (k === was) return this; this.k = k; if (!this.ready) return this;
    if (k <= 0) { this.sheet.canvas.style.display = 'none'; this.stone.bits.length = 0; this.shake = this.bump = 0; return this; }
    if (was <= 0) this.sheet.canvas.style.display = '';
    if (k > was && this.force > 0) for (const [t, hard, n, at] of LAND) if (was < t && k >= t) this.land(hard * this.force, Math.round(n * this.force), at);
    this.touch(); return this;
  }
  land(hard, n, at) {
    const { ui } = this; ui.audio?.stone?.('thud', { dur: 0.05, gain: 0.12 + 0.3 * hard }); if (hard > 0.8) ui.buzz(4 + 7 * hard); if (ui.still) return;
    this.shake = Math.max(this.shake, hard); this.bump = Math.max(this.bump, hard * 0.4); this.stone.crumble(n, { at, wide: 0.9 });
  }
  // One print in a picture, at most, and none when nothing has moved.
  touch() { this.dirty = true; if (!this.busy) this.busy = this.ui.clock.add((dt) => this.tick(dt)); }
  tick(dt) {
    const { stone } = this; if (this.k <= 0 || !(this.dirty || stone.bits.length || this.shake || this.bump)) { this.busy = null; return false; }
    this.shake = Math.max(0, this.shake - dt * 11); this.bump = Math.max(0, this.bump - dt * 7); stone.fall(dt); this.print();
  }
  print() {
    const { stone: s, k, slit } = this, q = clamp(k / MEET, 0, 1), j = this.shake, r = () => Math.random() - 0.5; this.dirty = false;
    PIECES.forEach(([a, b], i) => { s.lift[i] = 1 - (1 - slit * [1, 0.86, 1.12][i]) * fall(clamp((k - a) / (b - a), 0, 1)); });
    s.sink = Math.max(slit > 0 ? 0.85 : 0, 1 - smooth(0.9, 1, k)); s.tilt[2] = 0.05 * Math.sin(Math.PI * clamp((k - 0.5) / 0.5, 0, 1));
    s.sx = j > 0.05 ? Math.round(r() * 2.2 * j) : 0; s.sy = Math.round(this.bump * 3 + (j > 0.05 ? r() * 1.6 * j : 0));
    s.compose(0); s.gate(this.sheet.px, this.W, this.H, this.ox, this.H * this.y - s.by, { apart: this.all * (1 - fall(q)), gain: this.light }); this.sheet.put();
  }

  async shut({ slit = 0, dur = 0.42 } = {}) {
    this.slit = slit; const from = this.k, { ui } = this; if (from >= 1) { this.touch(); return; }
    if (!ui.still) ui.audio?.stone?.('grind', { dur: dur * 0.8, gain: 0.34 * this.force }); await ui.clock.run(ui.still ? 0.05 : dur * (1 - from), (q) => this.pose(from + (1 - from) * q));
  }
  async part({ dur = 0.32, to = 0 } = {}) {
    const from = this.k, { ui } = this; if (from <= to) return;
    if (!ui.still) ui.audio?.stone?.('grind', { dur: dur * 0.9, gain: 0.26 * this.force, rate: 1.15 }); await ui.clock.run(ui.still ? 0.05 : dur * from, (q) => this.pose(from + (to - from) * q ** 1.5));
  }
}
