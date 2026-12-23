import { BLOOD, Sheet, image, level, tones } from './press.js';

// His bag, as it hangs by its strap from the top of the picture. It is made of the same leather as his purse. What falls into it makes it swing.
//   const bag = new Bag(ui)       bag.sheet goes where it is wanted, its first line at the top
//   bag.bump(k)                   something has just fallen into it
//   bag.step(dt, { gain, news, hurt })  news: there is something in it he has not looked at yet. hurt: something is open on him, and this is where he takes care of it
export const LEATHER = Uint32Array.of(0xff090b0e, 0xff1a2334, 0xff3a5678, 0xff8cb8d4), EDGE = 0xb0080a0b;                 // four tones, as ImageData wants them, and what is black right round it
const RATIO = 125 / 120;

// Black right round what is printed: it can be read on grass as on stone.
export function outline(px, w, h) {
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (!px[i] && ((x && px[i - 1] > EDGE) || (x < w - 1 && px[i + 1] > EDGE) || (y && px[i - w] > EDGE) || (y < h - 1 && px[i + w] > EDGE))) px[i] = EDGE;
}

export class Bag {
  constructor(ui, wide = 34) {
    this.w = wide; this.h = Math.round(wide * RATIO); this.sheet = new Sheet(wide + 14, this.h + 9); this.sway = this.sv = this.sink = this.kv = 0; this.last = ''; this.t = null;
    this.ready = image(ui.base + 'ui/satchel.webp').then((img) => { if (!img) return; const h = img.height / 2; this.t = tones(img, this.w, this.h, 0, 0, img.width, h, 0.35); this.m = tones(img, this.w, this.h, 0, h, img.width, h); this.last = ''; });
  }
  bump(k = 1) { this.kv += 62 * k; this.sv += (Math.random() < 0.5 ? -1 : 1) * (20 + 26 * Math.random()) * Math.abs(k); }
  step(dt, { gain = 1, news = false, hurt = false } = {}) {
    const d = Math.min(dt, 0.034); for (let n = 2; n--;) { this.kv += (-this.sink * 420 - this.kv * 17) * d * 0.5; this.sink += this.kv * d * 0.5; this.sv += (-this.sway * 90 - this.sv * 4.2) * d * 0.5; this.sway += this.sv * d * 0.5; }
    this.draw(gain, news, hurt);
  }
  draw(gain, news, hurt) {
    if (!this.t) return; const down = Math.max(-2, Math.min(6, Math.round(this.sink))), sway = Math.round(Math.max(-6, Math.min(6, this.sway)) * 2) / 2, key = `${down} ${sway} ${Math.round(gain * 16)} ${news} ${hurt}`; if (key === this.last) return; this.last = key;
    const { sheet, w, h, t, m } = this, { px, w: W, h: H } = sheet, ox = (W - w) >> 1; px.fill(0);
    for (let y = 0; y < H; y++) {
      const sy = Math.max(0, y - down); if (sy >= h) break; const at = ox + Math.round((sway * (y / H) ** 1.3) * 1.2);
      for (let x = 0; x < w; x++) { const i = sy * w + x; if (m[i] < 110) continue; const X = at + x; if (X >= 0 && X < W) px[y * W + X] = LEATHER[level(X, y, Math.min(255, t[i] * gain) | 0)]; }
    }
    if (news) { const cx = ox + w - 3 + Math.round(sway * 0.5), cy = Math.round(h * 0.36) + down; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.hypot(x, y), X = cx + x, Y = cy + y; if (d < 4.2 && X >= 0 && X < W && Y >= 0 && Y < H) px[Y * W + X] = d < 2.9 ? 0xffaec6cf : 0xff0d0c0c; } }
    if (hurt) { const cx = ox + 3 + Math.round(sway * 0.5), cy = Math.round(h * 0.4) + down; for (let y = -8; y <= 5; y++) for (let x = -5; x <= 5; x++) { const r = y > 0 ? 4 : 4 * (1 + y / 8.6) ** 0.8, d = y > 0 ? Math.hypot(x, y) : Math.abs(x), X = cx + x, Y = cy + y; if (d < r + 1.3 && X >= 0 && X < W && Y >= 0 && Y < H) px[Y * W + X] = d < r ? BLOOD[x + y * 0.4 < -1.4 ? 3 : 2] : 0xff0d0c0c; } }   // a drop
    outline(px, W, H); sheet.put();
  }
}
