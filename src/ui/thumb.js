import { Sheet, print, noise, hash, grid, inkOrder } from './press.js';

// The print a thumb leaves. It answers every touch, and it shows a beginner what to do with his.
const W = 38, H = 52;
let ridges = null;
function pattern() {
  if (ridges) return ridges;
  const t = new Uint8Array(W * H), cx = W * 0.5, cy = H * 0.44;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ex = (x - W / 2 + 0.5) / (W / 2 - 1), ey = (y - H / 2 + 0.5) / (H / 2 - 1), e = ex * ex + ey * ey;
    if (e > 1) continue;
    const dx = x - cx + (noise(x / 9, y / 9, 3) - 0.5) * 6, dy = (y - cy) * (y < cy ? 0.92 : 0.62) + (noise(x / 9, y / 9, 8) - 0.5) * 6;
    const d = Math.hypot(dx, dy) + (y > cy ? Math.abs(dx) * 0.22 : 0), r = Math.sin(d * 1.62 + 0.6);
    if (r > -0.12) t[y * W + x] = 235 * Math.min(1, (1 - e) * 3) * (0.62 + 0.38 * noise(x / 7, y / 7, 21)) * (hash(x, y, 5) < 0.05 ? 0.3 : 1);
  }
  return (ridges = { t, order: inkOrder(W, H, 9, 2) });
}

export class Thumb {
  constructor() { this.sheet = new Sheet(W, H); this.el = document.createElement('div'); this.el.className = 'thumb'; this.el.append(this.sheet.canvas); this.x = this.y = 0; this.last = ''; this.set(0); }
  at(x, y, s = 1) { this.x = x; this.y = y; const d = grid.dot; this.el.style.transform = `translate(${(x - (W * d) / 2).toFixed(1)}px,${(y - (H * d) / 2).toFixed(1)}px) scale(${s})`; return this; }
  set(ink, gain = 1, pal) { const k = `${Math.round(ink * 40)}|${Math.round(gain * 20)}`; if (k === this.last) return this; this.last = k; const p = pattern(), s = this.sheet; print(s.px, p.t, null, W, H, { ink, order: p.order, gain, pal }); s.put(); return this; }
}
export const THUMB = { W, H, tones: () => pattern().t };
