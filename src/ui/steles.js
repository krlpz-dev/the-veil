import { Effigy, carves, wearing } from './effigy.js';
import { COLD, Sheet, grid, level, noise } from './press.js';

// The statues of the survivors, each on its block of stone, in the dark behind their marks (stigmata.js). To go from one to the next, the one who is there is pushed out of the picture and the next one comes in behind it, all of it stone that rubs on the ground: it hardly starts, it catches, it takes a long time to stop, and it raises dust.
//
//   const s = new Steles(ui, host, { cx, top, foot, wide })     css px: the middle of the one who is there, how high he goes, where the ground is, how wide he may be
//   await s.stands(id)       he is there, without anything moving        s.ready(id)   his stone is cut in advance
//   await s.slides(id, dir, near)     dir 1: they go to the right, -1: to the left. near() is called once, a little before he stops
export const SLIDES = 1.7, NEARLY = 0.74, REST = 0.28, SEEN = 0.66;          // seconds from one to the next; when the marks may come back, 0..1; how much light he has behind his marks, and when he is alone
const FREE = 0.2, BRAKES = 0.36, CATCHES = [[0.1, 0.03, 0.5], [0.63, 0.025, 0.45], [0.8, 0.03, 0.6]], STEPS = 400, HIGH = 150;          // when the stone has come loose, when it begins to slow down, where it catches on the ground: when, how long, how much
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t);

// How fast it goes, and how far it is, 0..1, all along the way. Both statues go at the same speed.
export const speed = (u) => { let v = soft(clamp(u / FREE)) * (u < BRAKES ? 1 : (1 - (u - BRAKES) / (1 - BRAKES)) ** 1.7); for (const [at, long, k] of CATCHES) v *= 1 - k * Math.exp(-(((u - at) / long) ** 2)); return Math.max(0, v); };
const WAY = new Float32Array(STEPS + 1); for (let i = 1; i <= STEPS; i++) WAY[i] = WAY[i - 1] + speed((i - 0.5) / STEPS); for (let i = 0; i <= STEPS; i++) WAY[i] /= WAY[STEPS];
export const way = (u) => { const x = clamp(u) * STEPS, i = Math.min(STEPS - 1, Math.floor(x)); return WAY[i] + (WAY[i + 1] - WAY[i]) * (x - i); };

// What the stone raises where it rubs: small clouds that swell, thin out and fall apart, in the same dots as the rest.
class Dust {
  constructor(w, h) { this.sheet = new Sheet(w, h); this.t = new Float32Array(w * h); this.l = []; this.ground = h - 6; this.empty = true; }
  puff(x, dir, k) { if (this.l.length < 80) this.l.push({ x, y: this.ground - Math.random() * 2, vx: dir * (8 + Math.random() * 26) * k, vy: -(6 + Math.random() ** 1.6 * 110) * (0.3 + k), r: 2.5 + Math.random() * 3, to: 10 + Math.random() * 18 * (0.4 + k), age: 0, dur: 0.7 + Math.random() * 0.9, k: (0.5 + Math.random() * 0.55) * Math.min(1, 0.45 + k), seed: (Math.random() * 90) | 0 }); }
  step(dt) {
    const { sheet: s, t, l } = this, { w, h, px } = s; if (!l.length && this.empty) return; t.fill(0); this.empty = !l.length;
    for (const p of l) {
      p.age += dt; const u = p.age / p.dur; if (u >= 1) continue; const drag = Math.exp(-dt * 2.6); p.vx *= drag; p.vy *= drag; p.x += p.vx * dt; p.y += p.vy * dt;
      const r = p.r + (p.to - p.r) * (1 - (1 - u) ** 2), a = p.k * (1 - u) ** 1.4, y1 = Math.min(h - 1, Math.ceil(p.y + r * 0.7)), x1 = Math.min(w - 1, Math.ceil(p.x + r));
      for (let y = Math.max(0, Math.floor(p.y - r * 0.7)); y <= y1; y++) for (let x = Math.max(0, Math.floor(p.x - r)); x <= x1; x++) { const q = Math.hypot((x - p.x) / r, (y - p.y) / (r * 0.7)); if (q < 1) t[y * w + x] += a * (1 - q) * Math.max(0, 2.6 * noise(x / 5.2 + p.seed, y / 4.2 + p.age * 4, 11) - 0.45 - u * 0.7); }
    }
    this.l = l.filter((p) => p.age < p.dur); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) px[i] = t[i] > 0.02 ? COLD[Math.min(2, level(x, y, (172 * (1 - Math.exp(-1.7 * t[i]))) | 0))] : 0; s.put();
  }
}

export class Steles {
  constructor(ui, host, { cx, top, foot, wide }) {
    const d = grid.dot; this.ui = ui; this.cx = cx; this.w = Math.round(wide / d); this.h = Math.round((foot - top) / d); this.top = foot - this.h * d; this.cut = new Map(); this.now = null; this.el = document.createElement('div'); this.el.className = 'steles8';
    this.dust = new Dust(Math.round(ui.vw / d), Math.round(HIGH / d)); const { style } = this.dust.sheet.canvas; this.dust.sheet.canvas.classList.add('at'); style.left = '0'; style.top = `${foot + 6 * d - this.dust.sheet.h * d}px`; this.el.append(this.dust.sheet.canvas); host.append(this.el);
  }
  ready(id) { if (!this.cut.has(id)) this.cut.set(id, carves(this.ui, wearing(id), this.w, this.h, { stands: true }).catch((e) => { this.cut.delete(id); throw e; })); return this.cut.get(id); }
  async make(id) { const man = new Effigy(...(await this.ready(id)), { seed: 5, foot: 1 }); man.el.classList.add('at'); man.el.style.cssText += `;left:${this.cx - man.css.w / 2}px;top:${this.top}px;transform-origin:50% 100%;will-change:transform`; return man; }
  async stands(id, k = REST) { const man = await this.make(id); this.now?.el.remove(); this.now = man.light(k); this.el.prepend(man.el); return man; }
  lit(k) { this.now?.light(k); }
  async slides(id, dir, near = null) {
    const { ui, now, dust } = this, { clock } = ui, next = await this.make(id), half = next.css.w / 2, far = Math.max(this.cx, ui.vw - this.cx) + half, d = grid.dot; if (!this.el.isConnected) return; next.light(0); this.el.prepend(next.el); this.now = next; let told = false, sent = 0, was = 0; const tells = () => { if (!told) { told = true; near?.(); } };
    if (ui.still) { next.light(REST); now?.el.remove(); tells(); return; }
    const at = (man, x, v, t, seed) => { const y = Math.round((noise(t * 21, seed, 3) * 2.4 * v) / d + 0.2) * d * 0.5; man.el.style.transform = `translate(${x.toFixed(1)}px,${(-y).toFixed(1)}px) rotate(${((noise(t * 13, seed + 9, 5) - 0.5) * 0.9 * v - dir * 0.35 * v).toFixed(3)}deg)`; };
    ui.audio?.stuff?.('drag', { dur: SLIDES, gain: 0.55, rate: 0.96 + Math.random() * 0.08 }); ui.buzz([12, 34, 16, 26, 20, 22, 22, 24, 20, 30, 18, 38, 16, 50, 14, 66, 12, 90, 10, 130, 10, 190, 26]); at(next, -dir * far, 0, 0, 40);
    await clock.run(SLIDES, (u) => {
      if (!this.el.isConnected) return; const t = u * SLIDES, x = way(u) * far * dir, v = speed(u); if (now) { at(now, x, v, t, 10); now.light(REST + (SEEN - REST) * soft(clamp(u / 0.16))); } at(next, x - dir * far, v, t, 40); next.light(SEEN + (REST - SEEN) * soft(clamp((u - 0.7) / 0.3)));
      // The whole picture trembles a little with it, and the dust is thrown behind the block.
      this.el.style.transform = `translate(${((noise(t * 24, 2, 7) - 0.5) * 2.6 * v).toFixed(1)}px,${((noise(t * 27, 6, 8) - 0.5) * 2.6 * v).toFixed(1)}px)`; const dt = Math.max(0, t - was); was = t;
      for (sent += dt * (14 + 62 * v); sent >= 1; sent--) for (const c of [this.cx + x, this.cx + x - dir * far]) { const s = c + (Math.random() ** 0.6 * -dir * 0.94 + dir * 0.12) * half * 0.86; if (s > -20 && s < ui.vw + 20) dust.puff(s / d, -dir, 0.3 + v * 0.7); }
      if (u > NEARLY) tells();
    });
    now?.el.remove(); this.el.style.transform = next.el.style.transform = ''; tells(); for (let i = 0; i < 14; i++) dust.puff((this.cx + (Math.random() - 0.5) * 1.8 * half * 0.86) / d, Math.random() < 0.5 ? -1 : 1, 0.35);
  }
  // Its own time: the dust goes on after everything has stopped.
  step(dt) { this.dust.step(dt); }
}
