import { known } from '../data/avatars.js';
import { COLD, Sheet, grid, image, inkOrder, noise, print, tones } from './press.js';

// Somebody's round picture, printed like the rest, inside a fine engraved line.
//   const a = new Avatar(ui, css, { fine })      css: how wide the picture is, without its line. fine: the line is only a line (a small one)      a.el, a.wide (with its line)
//   Under SMALL css px its dots are twice as fine: one has to know what it is.
//   crisp: twice as fine whatever its size
//   page: it lies on pale paper, so its darks are laid down: elsewhere they are only what is behind
//   a.takes(tones)   another picture than those of avatars.js: n x n tones, a.n
//   a.shows(id)   null: nothing but the dark.   a.set(ink, gain)
const PAD = 13, THIN = 3, SMALL = 74, BONE = [207, 198, 174], TEAL = [97, 124, 113], TAU = Math.PI * 2;

// Two lines, one inside the other, a notch for every hour and its quarters between them, and a small blade at each of the four winds. The ink is thinner here and there.
function line(css, fine, dim) {
  const c = document.createElement('canvas'), k = grid.dpr, w = Math.round((css + (fine ? THIN : PAD) * 2) * k), g = c.getContext('2d'), m = w / 2, r = (css / 2) * k; c.width = c.height = w; c.style.cssText = `position:absolute;left:0;top:0;width:${w / k}px;height:${w / k}px;pointer-events:none`; c.setAttribute('aria-hidden', 'true');
  const ink = ([a, b, d], v) => `rgba(${a},${b},${d},${(v * dim).toFixed(3)})`, round = (R, wide, tone, v, seed) => { const n = Math.ceil(R / k); g.lineWidth = wide * k; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.strokeStyle = ink(tone, v * (0.62 + 0.38 * Math.min(1, noise(Math.cos(a) * 4 + 9, Math.sin(a) * 4 + 9, seed) * 1.6))); g.beginPath(); g.arc(m, m, R, a, a + TAU / n + 0.012); g.stroke(); } };
  if (fine) { round(r + 1.6 * k, 1, TEAL, 0.95, 3); return c; }
  round(r + 2.2 * k, 0.8, TEAL, 0.95, 3); round(r + 7.4 * k, 1.15, BONE, 0.95, 8);
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, long = i % 4 === 0; if (i % 12 === 0) continue; g.strokeStyle = ink(long ? BONE : TEAL, long ? 0.8 : 0.75); g.lineWidth = (long ? 1 : 0.8) * k; const from = r + (long ? 3.6 : 4.6) * k, to = r + 7.2 * k; g.beginPath(); g.moveTo(m + Math.cos(a) * from, m + Math.sin(a) * from); g.lineTo(m + Math.cos(a) * to, m + Math.sin(a) * to); g.stroke(); }
  for (let i = 0; i < 4; i++) { g.save(); g.translate(m, m); g.rotate((i / 4) * TAU); g.translate(0, -(r + 7 * k)); g.fillStyle = '#0c0c0d'; g.fillRect(-5.5 * k, -4 * k, 11 * k, 8 * k); g.fillStyle = ink(BONE, 0.95); g.beginPath(); g.moveTo(0, -5.6 * k); g.lineTo(2.7 * k, 0); g.lineTo(0, 5.6 * k); g.lineTo(-2.7 * k, 0); g.fill(); g.fillStyle = '#0c0c0d'; g.beginPath(); g.arc(0, 0, 0.8 * k, 0, TAU); g.fill(); for (const s of [-1, 1]) { g.fillStyle = ink(BONE, 0.8); g.beginPath(); g.arc(s * 5.4 * k, 0.4 * k, 0.9 * k, 0, TAU); g.fill(); } g.restore(); }
  return c;
}

export class Avatar {
  constructor(ui, css, { fine = false, dim = 1, crisp = false, page = false } = {}) {
    this.ui = ui; const k = css < SMALL || crisp ? Math.max(1, Math.round(grid.k / 2)) : grid.k, dot = k / grid.dpr, n = Math.max(8, Math.round(css / dot)), pad = fine ? THIN : PAD; this.n = n; this.wide = css + pad * 2; this.ink = 1; this.gain = 1; this.id = undefined; this.el = document.createElement('div'); this.el.className = 'avatar'; this.el.style.cssText = `position:relative;flex:none;width:${this.wide}px;height:${this.wide}px`;
    this.sheet = new Sheet(n, n, k); this.sheet.canvas.style.cssText += `;position:absolute;left:${pad + (css - n * dot) / 2}px;top:${pad + (css - n * dot) / 2}px;border-radius:50%${page ? ';background:#0c0c0d' : ''}`; this.order = inkOrder(n, n, 7, 2); this.el.append(this.sheet.canvas, line(css, fine, dim)); this.draw();
  }
  // A picture that is still on its way does not take the place of one that was asked for later.
  async shows(id) {
    id = known(id); if (id === this.id) return this; this.id = id; const img = id && (await image(`${this.ui.base}ui/avatar/${id}.webp`)); if (this.id !== id) return this; const { n } = this;
    return this.takes(img ? tones(img, n, n, 0, 0, img.width, img.height, 0.7) : null);
  }
  takes(t) {
    const { n } = this; this.T = t && t.slice(); if (this.T) for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2); this.T[i] = d > 1 ? 0 : Math.max(this.T[i], 1) * (d > 0.9 ? 1 - (d - 0.9) * 3 : 1); } this.draw(); return this;
  }
  set(ink = this.ink, gain = this.gain) { if (ink === this.ink && gain === this.gain) return this; this.ink = ink; this.gain = gain; this.draw(); return this; }
  draw() { const { n, sheet: s } = this; if (this.T) print(s.px, this.T, null, n, n, { ink: this.ink, order: this.order, gain: this.gain, pal: COLD }); else s.px.fill(0); s.put(); }
}
