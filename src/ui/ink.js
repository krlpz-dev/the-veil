import { Sheet, noise, hash, grid } from './press.js';

// Words that were crossed out. A stroke of a flat brush: thick, streaked, tired at its end, a little shorter than the letters are tall.
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const BLACK = 0xff0d0c0c, SHEEN = 0xff27292a;

export class Strokes {
  // w, h in css px. Lies over the text it hides.
  constructor(w, h) { this.sheet = new Sheet(Math.ceil(w / grid.dot), Math.ceil(h / grid.dot)); this.d = new Uint8Array(this.sheet.w * this.sheet.h); this.sheet.canvas.style.position = 'absolute'; this.sheet.canvas.style.left = this.sheet.canvas.style.top = '0'; }
  // Rectangle to cover, css px. Returns it in dots, for lift().
  add(x, y, w, h, seed = 1, dry = 1) {
    const k = 1 / grid.dot, W = this.sheet.w, H = this.sheet.h, x0 = x * k, x1 = (x + w) * k, yc = (y + h / 2) * k, th = h * k, n = x1 - x0;
    const box = { x0: Math.max(0, Math.floor(x0 - 5)), x1: Math.min(W, Math.ceil(x1 + 6)), y0: Math.max(0, Math.floor(yc - th * 0.75)), y1: Math.min(H, Math.ceil(yc + th * 0.75)) };
    for (let X = box.x0; X < box.x1; X++) {
      const u = (X - x0) / n, wob = (noise(X / 30, seed, 2) - 0.5) * th * 0.24, top = yc - th / 2 + wob + (noise(X / 8, seed, 3) - 0.5) * 2.4, bot = yc + th / 2 + wob * 0.6 + (noise(X / 7, seed, 4) - 0.5) * 2.8;
      const tired = (smooth(0.8, 1.06, u) * 0.75 + smooth(0.03, -0.05, u) * 0.8) * dry;
      for (let Y = box.y0; Y < box.y1; Y++) {
        const e = Math.min(Y - top, bot - Y); if (e < -1) continue;
        const hair = noise(X / 38, Y * 0.83, seed + 9), v = Math.min(1, e / 1.7 + 0.55) * (1 - Math.max(0, hair - (1 - tired)) * 5);
        const i = Y * W + X, q = v <= 0 ? 0 : v * 255; if (q > this.d[i]) this.d[i] = q;
      }
    }
    return box;
  }
  draw(b = null) {
    const { px, w, h } = this.sheet, d = this.d, x0 = b ? b.x0 : 0, x1 = b ? b.x1 : w, y0 = b ? b.y0 : 0, y1 = b ? b.y1 : h;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * w + x, v = d[i]; if (!v) { px[i] = 0; continue; }
      const t = (((x & 1) ^ (y & 1)) * 2 + ((x >> 1) & 1) + ((y >> 1) & 1) * 0.5) / 3.6; // coarse screen: ink, not smoke
      px[i] = v / 255 > 0.12 + t * 0.72 ? (y > 0 && d[i - w] < 90 && hash(x, y, 2) > 0.45 ? SHEEN : BLACK) : 0;
    }
    this.sheet.put(x0, y0, x1 - x0, y1 - y0);
  }
  // Takes ink away in a circle (dots). Returns how much was taken.
  rub(b, cx, cy, r, force) {
    const w = this.sheet.w, d = this.d; let taken = 0;
    for (let y = Math.max(b.y0, Math.floor(cy - r)); y < Math.min(b.y1, cy + r); y++) for (let x = Math.max(b.x0, Math.floor(cx - r)); x < Math.min(b.x1, cx + r); x++) {
      const q = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (r * r); if (q <= 0) continue;
      const i = y * w + x, was = d[i]; if (!was) continue;
      const v = was - force * q * (0.35 + 1.1 * noise(x / 5, y / 2.4, 5)) * 255; d[i] = v < 0 ? 0 : v; taken += was - d[i];
    }
    return taken;
  }
  // Total ink left in a box, 0..1 of what a full stroke holds.
  left(b) { let s = 0; const w = this.sheet.w; for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) s += this.d[y * w + x]; return s / 255; }
}

// The rectangles of the lines of an element, relative to a parent, css px.
export function lines(node, parent) { const p = parent.getBoundingClientRect(); return [...node.getClientRects()].filter((r) => r.width > 1).map((r) => ({ x: r.left - p.left, y: r.top - p.top, w: r.width, h: r.height })); }
