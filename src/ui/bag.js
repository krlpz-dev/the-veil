import { COLD, Sheet } from './press.js';
import { draws, drop, spot, stampSign } from './signs.js';

// His bag, as it hangs by its strap from the top of the picture. It is the same engraving as on the page where he looks into it (signs.js). What falls into it makes it swing.
//   const bag = new Bag(ui)       bag.sheet goes where it is wanted, its first line at the top
//   bag.bump(k)                   something has just fallen into it
//   bag.step(dt, { gain, news, hurt })  news: there is something in it he has not looked at yet. hurt: something is open on him, and this is where he takes care of it
export const LEATHER = Uint32Array.of(0xff0d0c0c, ...COLD.slice(1)), EDGE = 0xb0080a0b;                 // the four tones of his purse, and what is black right round it

// Black right round what is printed: it can be read on grass as on stone.
export function outline(px, w, h) {
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (!px[i] && ((x && px[i - 1] > EDGE) || (x < w - 1 && px[i + 1] > EDGE) || (y && px[i - w] > EDGE) || (y < h - 1 && px[i + w] > EDGE))) px[i] = EDGE;
}

export class Bag {
  constructor(ui, wide = 40) { this.w = this.h = wide; this.sheet = new Sheet(wide + 14, wide + 10); this.sway = this.sv = this.sink = this.kv = 0; this.last = ''; }
  // The dots of the screen are not the same any more.
  refit() { const { sheet } = this; sheet.resize(sheet.w, sheet.h); this.last = ''; }
  bump(k = 1) { this.kv += 62 * k; this.sv += (Math.random() < 0.5 ? -1 : 1) * (20 + 26 * Math.random()) * Math.abs(k); }
  step(dt, { gain = 1, news = false, hurt = false } = {}) {
    const d = Math.min(dt, 0.034); for (let n = 2; n--;) { this.kv += (-this.sink * 420 - this.kv * 17) * d * 0.5; this.sink += this.kv * d * 0.5; this.sv += (-this.sway * 90 - this.sv * 4.2) * d * 0.5; this.sway += this.sv * d * 0.5; }
    this.draw(gain, news, hurt);
  }
  draw(gain, news, hurt) {
    const art = draws('bag', this.w); if (!art) return;
    const down = Math.max(-2, Math.min(6, Math.round(this.sink))), sway = Math.round(Math.max(-6, Math.min(6, this.sway)) * 2) / 2, key = `${down} ${sway} ${Math.round(gain * 16)} ${news} ${hurt}`; if (key === this.last) return; this.last = key;
    const { sheet, w } = this, { px, w: W, h: H } = sheet, ox = (W - w) >> 1, aside = Math.round(sway * 0.5); px.fill(0); stampSign(px, W, H, art, ox, down + 3, gain * 1.1, (y) => Math.round(sway * ((y + down) / H) ** 1.3 * 1.2));
    if (news) spot(px, W, H, ox + w - 2 + aside, 8 + down); if (hurt) drop(px, W, H, ox + 1 + aside, 12 + down);   // a drop
    sheet.put();
  }
}
