import { image, level, COLD } from './press.js';

// The one in white, in dots. Three engravings on one sheet (tools/ui_lady.py): she stands there and looks, she comes, and her hand.
// Each of them: its rectangle on the sheet, then where her weight is, in parts of its width.
export const STAND = [122, 1180, 140, 260, 0.65], COMES = [0, 0, 384, 700, 0.684], PALM = [0, 700, 384, 480, 0.5];
export const sheet = (base) => image(`${base}ui/lady.webp`);

const BLACK = 0xff0d0c0c, SCREEN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bit = typeof document === 'undefined' ? null : document.createElement('canvas'), pen = bit?.getContext('2d', { willReadFrequently: true });

// One of them, h dots tall. d: four numbers a dot. The second says how bright it is, the fourth if it hides what is behind.
export function figure(from, [sx, sy, sw, sh, axis], h) {
  const w = Math.max(2, Math.round((sw / sh) * h)); h = Math.max(2, Math.round(h)); if (bit.width < w || bit.height < h) { bit.width = Math.max(bit.width, w); bit.height = Math.max(bit.height, h); }
  pen.clearRect(0, 0, w, h); pen.imageSmoothingQuality = 'high'; pen.drawImage(from, sx, sy, sw, sh, 0, 0, w, h); return { d: pen.getImageData(0, 0, w, h).data, w, h, axis: axis * w };
}

// What the air does to her clothes: how far to one side the row g of a figure h dots tall is, at that second.
export const sway = (g, h, t) => Math.round(Math.sin(g / (h * 0.09 + 4) - t * 2.1) * h * 0.012 * (g / h) ** 2);

// Puts her on a print of W x H dots, her feet at (x, y), with a line of black all round: the stone is as pale as she is. gain: how bright.  solid 0..1: how much of her is there.
export function stand(px, W, H, f, x, y, { t = 0, gain = 1, solid = 1 } = {}) {
  const x0 = Math.round(x - f.axis), y0 = Math.round(y - f.h), { d, w, h } = f, n = w * 4;
  for (let g = Math.max(0, -y0); g < h && y0 + g < H; g++) {
    const Y = y0 + g, X0 = x0 - sway(g, h, t), row = (Y & 3) << 2;
    for (let u = Math.max(0, -X0); u < w && X0 + u < W; u++) {
      const i = g * n + u * 4 + 3, X = X0 + u; if (SCREEN[row | (X & 3)] > solid) continue;
      if (d[i] < 128) { if ((u && d[i - 4] > 127) || (u < w - 1 && d[i + 4] > 127) || (g && d[i - n] > 127) || (g < h - 1 && d[i + n] > 127)) px[Y * W + X] = BLACK; continue; }
      const v = d[i - 2] * gain; px[Y * W + X] = COLD[level(X, Y, v > 255 ? 255 : v | 0)] || BLACK;
    }
  }
}
