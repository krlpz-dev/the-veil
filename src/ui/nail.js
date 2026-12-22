import { hash } from './press.js';

// Strokes of a nail in the stone, in bundles of five: how one counts when there is nobody to count for.
export const PITCH = 4, BUNDLE = PITCH * 4 + 8, ROW = 17;

// put(x, y, tone) receives each grain. part: how much of the next stroke is there, 0..1. only: draws nothing but the stroke of that number.
// When there are more than fit, the oldest bundles are left out. size: 2 for strokes twice as big.
export function tally(put, x, y, n, { part = 0, room = 100, rows = 2, seed = 1, bright = 1, only = -1, size = 1 } = {}) {
  const per = fits(room, size), most = per * rows * 5, from = Math.ceil(Math.max(0, n + (part ? 1 : 0) - most) / 5) * 5, P = PITCH * size; let end = null;
  const thick = size > 1 ? (X, Y, v) => { for (let i = 0; i < size; i++) put(X + i, Y, v * (1 - 0.25 * i)); } : put;
  for (let i = from; i < n + (part > 0.04 ? 1 : 0); i++) {
    if (only >= 0 && i !== only) continue;
    const q = i - from, g = Math.floor(q / 5), k = q % 5, gx = x + (g % per) * BUNDLE * size, gy = y + Math.floor(g / per) * ROW * size, u = i < n ? 1 : part, j = (a) => (hash(i, a, seed) - 0.5) * size, v = (i < n ? 255 - 40 * hash(i, 9, seed) : 150) * bright;
    end = k < 4 ? scratch(thick, gx + k * P + j(1) * 1.4, gy + j(2) * 2, 1.62 + (j(3) / size) * 0.2, (11 * size + j(4) * 3) * u, v, seed + i) : scratch(thick, gx - 3 * size, gy + 9 * size + j(1) * 2, -0.42 + (j(2) / size) * 0.14, (P * 4 + 5 * size) * u, v, seed + i);
  }
  return end;
}
const fits = (room, size) => Math.max(1, Math.floor((room + 8 * size) / (BUNDLE * size)));
// How wide n of them are, in dots.
export function wide(n, room = 100, size = 1) {
  const all = Math.ceil(n / 5), g = Math.min(fits(room, size), all), rest = n - (all - 1) * 5; return Math.max(2, ((g - 1) * BUNDLE + (rest > 4 || g < all ? PITCH * 4 + 2 : (rest - 1) * PITCH + 1)) * size);
}

export function scratch(put, x, y, a, len, v, seed) {
  for (let k = 0; k < len; k++) { x += Math.cos(a); y += Math.sin(a); a += (hash(k, len | 0, seed) - 0.5) * 0.05; put(Math.round(x), Math.round(y), v * (1 - 0.35 * (k / len))); }
  return { x, y };
}
