import { glass, shown } from '../core/glass.js';
import { COLD, Sheet, grid, hash, level, noise } from './press.js';

// Ink under the finger, and the breath that is left.
// The line is thick in the middle and dry at both ends, printed like the rest of the interface, and gone in a quarter of a second.
// The shorter the breath, the drier the ink. Nothing is drawn, cleared or shown when nobody draws.
const GONE = 0.26, KEEP = 5, MANY = 64;                                         // seconds, strokes, points in one of them
const THICK = [1.5, 3.1];                                                       // dots on each side of the line: a short one, a long one
const WIDE = 26, FEET = 15;                                                     // the breath: dots; css px under the feet

class Stroke {
  constructor() { this.x = new Float32Array(MANY); this.y = new Float32Array(MANY); this.n = 0; this.id = 0; this.age = 0; this.live = false; this.breath = 1; this.seen = 0; }
  add(x, y) {
    const n = this.n; if (n && Math.hypot(x - this.x[n - 1], y - this.y[n - 1]) < 1.5) return;
    if (n === MANY) { for (let i = 1; i < MANY / 2; i++) { this.x[i] = this.x[i * 2]; this.y[i] = this.y[i * 2]; } this.n = MANY / 2; }      // a line without end: one point in two is enough
    this.x[this.n] = x; this.y[this.n++] = y;
  }
}

export class Trace {
  constructor(ctx) {
    this.ctx = ctx; this.on = !!ctx.ui?.root && typeof document !== 'undefined'; if (!this.on) return;
    this.strokes = Array.from({ length: KEEP }, () => new Stroke()); this.next = 0; this.shown = false; this.box = { x0: 0, y0: 0, x1: -1, y1: -1 };
    this.line = null; this.sheet = null; this.left = -1; this.lit = 0; this.dim = false; this.tick = 0;
  }

  make() {
    const { ui } = this.ctx, w = Math.ceil(ui.vw / grid.dot), h = Math.ceil(ui.vh / grid.dot);
    if (!this.sheet) {
      this.sheet = new Sheet(w, h); this.sheet.canvas.style.cssText += ';position:absolute;left:0;top:0;display:none;pointer-events:none;opacity:.92'; ui.root.insertBefore(this.sheet.canvas, ui.turn || null);
      this.line = new Sheet(WIDE + 2, 4); this.line.canvas.style.cssText += ';position:absolute;left:0;top:0;opacity:0;pointer-events:none;will-change:transform,opacity'; ui.root.insertBefore(this.line.canvas, this.sheet.canvas);
    } else if (this.sheet.w !== w || this.sheet.h !== h || this.sheet.dot !== grid.dot) { this.sheet.resize(w, h); if (this.line.dot !== grid.dot) { this.line.resize(this.line.w, this.line.h); this.left = -1; } }
  }

  // Once per picture, in seconds of the clock.
  frame(real) {
    if (!this.on) return;
    const { input, hero, run } = this.ctx, play = run.playing && hero.alive; let busy = 0;
    for (const p of input.touches) if (p.drawing && play) this.follow(p, hero);
    for (const s of this.strokes) { if (!s.n) continue; if (s.live && s.seen !== this.tick) s.live = false; if (!s.live && (s.age += real) > GONE) s.n = 0; busy++; }
    this.tick++;
    if (busy) this.paint(); else if (this.shown) { this.shown = false; this.wipe(); this.sheet.canvas.style.display = 'none'; }
    this.breath(real, play);
  }

  follow(p, hero) {
    let s = null; for (const q of this.strokes) if (q.n && q.id === p.line) s = q;
    if (!s) {
      s = this.strokes[this.next++ % KEEP]; s.n = 0; s.id = p.line; s.age = 0; s.live = true; s.breath = hero.winded ? 0 : hero.breath; s.from = 0; s.add(p.ox / glass.zoom, p.oy / glass.zoom);
      const many = Math.min(p.n, p.trail.length / 3); let k = 1; while (k < many) { const i = ((p.n - 1 - k) % (p.trail.length / 3)) * 3; if (Math.hypot(p.trail[i] - p.ox, p.trail[i + 1] - p.oy) < 3) break; k++; }
      s.from = p.n - k;
    }
    const size = p.trail.length / 3; for (let i = Math.max(s.from, p.n - size); i < p.n; i++) { const j = (i % size) * 3; s.add(p.trail[j] / glass.zoom, p.trail[j + 1] / glass.zoom); }
    s.from = p.n; s.seen = this.tick; s.live = true;
  }

  wipe() { const b = this.box, s = this.sheet; if (b.x1 < b.x0) return; for (let y = b.y0; y <= b.y1; y++) s.px.fill(0, y * s.w + b.x0, y * s.w + b.x1 + 1); s.put(b.x0, b.y0, b.x1 - b.x0 + 1, b.y1 - b.y0 + 1); b.x1 = -1; b.x0 = 0; }

  paint() {
    this.make(); const { sheet } = this, b = this.box; this.wipe(); b.x0 = sheet.w; b.y0 = sheet.h; b.x1 = b.y1 = -1;
    for (const s of this.strokes) if (s.n > 1) this.ink(s);
    b.x0 = Math.max(0, b.x0); b.y0 = Math.max(0, b.y0); b.x1 = Math.min(sheet.w - 1, b.x1); b.y1 = Math.min(sheet.h - 1, b.y1);
    sheet.put(b.x0, b.y0, b.x1 - b.x0 + 1, b.y1 - b.y0 + 1);
    if (!this.shown) { this.shown = true; sheet.canvas.style.display = ''; }
  }

  // One line of ink: a brush of a few dots that walks along it, its hairs parting where the ink is short.
  ink(s) {
    const { px, w, h } = this.sheet, d = grid.dot, b = this.box, unit = (this.ctx.input.unit || 1) / glass.zoom; let whole = 0;
    for (let i = 1; i < s.n; i++) whole += Math.hypot(s.x[i] - s.x[i - 1], s.y[i] - s.y[i - 1]);
    const k = s.live ? 0 : s.age / GONE, long = Math.min(1, Math.max(0, (whole / unit - 30) / 160)), hw = THICK[0] + (THICK[1] - THICK[0]) * long, thirst = (1 - s.breath) * (1 - s.breath) * 0.62 + (s.breath <= 0.004 ? 0.2 : 0); let at = 0;
    for (let i = 1; i < s.n; i++) {
      const ax = s.x[i - 1] / d, ay = s.y[i - 1] / d, dx = s.x[i] / d - ax, dy = s.y[i] / d - ay, l = Math.hypot(dx, dy) || 1e-6, ux = dx / l, uy = dy / l;
      for (let t = 0; t < l; t += 0.7) {
        const u = Math.min(1, (at + t * d) / whole), body = Math.pow(Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, u))), 0.55), half = hw * body, x = ax + ux * t, y = ay + uy * t, dry = 0.1 + (1 - body) * 0.45 + thirst + k * 0.75;
        for (let v = -half; v <= half; v += 0.7) {
          const X = Math.round(x - uy * v), Y = Math.round(y + ux * v); if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          if (noise((at / d + t) * 0.09, v * 1.35 + 40, s.id) * 0.8 + hash(X, Y, 5) * 0.2 < dry) continue;                   // hairs without ink
          const c = level(X, Y, 255 * (1.12 - 0.5 * (v / (half + 0.5)) ** 2) * (1 - k * 0.55)); if (!c) continue;
          px[Y * w + X] = COLD[c]; if (X < b.x0) b.x0 = X; if (X > b.x1) b.x1 = X; if (Y < b.y0) b.y0 = Y; if (Y > b.y1) b.y1 = Y;
        }
      }
      at += l * d;
    }
  }

  // A thread under his feet, only while his breath is short. It closes on its middle; when nothing is left it is grey until he can move again.
  breath(real, play) {
    const { hero, stage } = this.ctx, on = play && hero.breath < 0.995;
    this.lit = Math.max(0, Math.min(1, this.lit + (on ? real * 14 : -real * 5)));
    if (!this.lit) { if (this.line && this.left !== -1) { this.left = -1; this.line.canvas.style.opacity = 0; } return; }
    this.make(); const l = this.line, n = Math.round(hero.breath * WIDE), dim = hero.winded;
    if (n !== this.left || dim !== this.dim) {
      this.left = n; this.dim = dim; l.px.fill(0); const a = (WIDE - n) >> 1;
      for (let i = 0; i < WIDE; i++) { const full = i >= a && i < a + n, o = l.w + 1 + i; if (full) { l.px[o] = COLD[dim ? 2 : 3]; l.px[o + l.w] = COLD[dim ? 1 : 2]; } else if (i % 3 === 0) l.px[o] = COLD[1]; }
      l.put();
    }
    SPOT.x = hero.x; SPOT.y = 0; SPOT.z = hero.z; const p = shown(stage.toScreen(SPOT)), x = Math.round(p.x - l.w * l.dot / 2), y = Math.round(p.y + FEET);
    l.canvas.style.transform = `translate(${x}px,${y}px)`; l.canvas.style.opacity = (0.9 * this.lit).toFixed(2);
  }
  dispose() { this.sheet?.canvas.remove(); this.line?.canvas.remove(); }
}
const SPOT = { x: 0, y: 0, z: 0 };
