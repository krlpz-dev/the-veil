// The press. Everything the interface shows is printed the same way: black paper, four tones of ink, a 4x4 screen of dots.
// A dot is a whole number of screen pixels, about 1.3 css px, so the print is crisp on every phone.

import { glass } from '../core/glass.js';

const rgb = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; // little endian, as ImageData wants it
export const COLD = Uint32Array.of(0, rgb(31, 52, 51), rgb(97, 124, 113), rgb(207, 198, 174)); // paper, deep teal, oxidised teal, bone
export const BLOOD = Uint32Array.of(0, rgb(74, 19, 15), rgb(142, 42, 29), rgb(196, 104, 78));
export const ASH = Uint32Array.of(0, rgb(27, 30, 30), rgb(54, 59, 58), rgb(82, 87, 84)); // what cannot be taken any more
export const SHEET = Uint32Array.of(rgb(12, 12, 13), rgb(62, 60, 50), rgb(134, 127, 107), rgb(207, 198, 174)); // the pale page
// Dark ink on a pale page: the page is what is behind, whatever it is.
export const INKED = Uint32Array.of(0, 0x5c161a18, 0xad161a18, 0xf2161a18);
export const BONE = 'rgb(207,198,174)';

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// LEVEL[threshold << 8 | tone] -> 0..3
const LEVEL = new Uint8Array(16 * 256);
for (let i = 0; i < 16; i++) for (let t = 0; t < 256; t++) { const v = (t / 255) * 3, f = Math.min(2, Math.floor(v)); LEVEL[(i << 8) | t] = v - f > (i + 0.5) / 16 ? f + 1 : f; }

// dpr: pixels of the screen in one px of the interface, which is larger than a css px on a large screen (core/glass.js).
export const grid = { k: 1, dot: 1, dpr: 1 };
export function setGrid() {
  const dpr = Math.min(4, ((typeof window !== 'undefined' && window.devicePixelRatio) || 1) * glass.zoom);
  grid.dpr = dpr; grid.k = Math.max(1, Math.round(1.33 * dpr)); grid.dot = grid.k / dpr;
  return grid;
}

// A small canvas whose pixels are dots. k: screen pixels per dot (the grid's by default).
export class Sheet {
  constructor(w, h, k = grid.k) {
    this.canvas = document.createElement('canvas'); this.canvas.className = 'dots'; this.canvas.setAttribute('aria-hidden', 'true');
    this.resize(w, h, k);
  }
  resize(w, h, k = grid.k) {
    this.w = this.canvas.width = Math.max(1, Math.round(w)); this.h = this.canvas.height = Math.max(1, Math.round(h)); this.dot = k / grid.dpr;
    this.canvas.style.width = this.w * this.dot + 'px'; this.canvas.style.height = this.h * this.dot + 'px';
    this.g = this.canvas.getContext('2d'); this.img = this.g.createImageData(this.w, this.h); this.px = new Uint32Array(this.img.data.buffer);
  }
  put(x = 0, y = 0, w = this.w, h = this.h) { if (w > 0 && h > 0) this.g.putImageData(this.img, 0, 0, x, y, w, h); }
  clear() { this.px.fill(0); }
}

// ---- noise: where the paper took less ink, and in which order the ink comes

const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Smooth noise 0..1 from one table of random numbers: it is asked millions of times when a page is made.
const RND = new Float32Array(65536); for (let i = 0; i < 65536; i++) RND[i] = hash(i & 255, i >> 8, 77);
export function noise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), o = xi + yi * 257 + s * 40503;
  const a = RND[o & 65535], b = RND[(o + 1) & 65535], c = RND[(o + 257) & 65535], d = RND[(o + 258) & 65535];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export { hash };

// Order of arrival of the ink, 0..255: blotches first, then grain. dir pushes it from left to right (1) or from the middle (2).
export function inkOrder(w, h, seed = 1, dir = 0) {
  const o = new Uint8Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    let v = noise(x / 19, y / 19, seed) * 0.62 + noise(x / 6, y / 6, seed + 7) * 0.26 + hash(x, y, seed) * 0.12;
    if (dir === 1) v = v * 0.42 + (x / w) * 0.58; else if (dir === 2) v = v * 0.5 + Math.min(1, Math.hypot((x / w - 0.5) * 1.5, (y / h - 0.5) * 1.7)) * 0.5;
    o[i] = v * 255;
  }
  return o;
}

// Takes ink away where a hand-pulled print would miss some. amount 0..1.
export function wear(tone, w, h, seed = 1, amount = 0.5) {
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (!tone[i]) continue;
    const n = noise(x / 11, y / 11, seed) * 0.6 + noise(x / 3.2, y / 3.2, seed + 3) * 0.4;
    let k = 1 - Math.max(0, n - 0.5) * 1.5 * amount;
    if (hash(x, y, seed + 11) < 0.018 * amount) k *= 0.25;
    tone[i] *= k;
  }
  return tone;
}

// What has been in the black of a breach (game/rift.js): the light has gone out of its folds, only their highest lines and its outline are left. s: { w, h, t, m }, tones and shape; the shape stays what it is.
export const spent = (v) => 150 * Math.pow(v / 255, 2.5);
export function blackened(s, rim = 118) {
  const { w, h, t, m } = s, out = new Uint8Array(t.length), in_ = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] > 110;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = spent(t[i]); out[i] = in_(x, y) && !(in_(x - 1, y) && in_(x + 1, y) && in_(x, y - 1) && in_(x, y + 1)) ? Math.max(rim, v) : v; }
  return { ...s, t: out };
}

// ---- printing

// Prints tones (and the third ink) into px. ink: 0..1, how much has come through, in the order given by `order`.
// gain: light on the picture. cx, cy, r: a pool of light, in dots (r = 0: none).
export function print(px, tone, red, w, h, { ink = 1, order = null, gain = 1, cx = 0, cy = 0, r = 0, pool = 0.6, pal = COLD, y0 = 0, y1 = h } = {}) {
  const soft = 90, front = ink * (255 + soft), full = ink >= 1 || !order, r2 = r ? 1 / (r * r) : 0;
  for (let y = y0; y < y1; y++) {
    let i = y * w; const row = (y & 3) << 2, row2 = ((y + 2) & 3) << 2, dy = y - cy;
    for (let x = 0; x < w; x++, i++) {
      let t = tone[i], b = red ? red[i] : 0;
      if (!t && !b) { px[i] = pal[0]; continue; }
      let k = gain;
      if (r) { const dx = x - cx, d = 1 - (dx * dx + dy * dy) * r2; if (d > 0) k += pool * d * d; }
      if (!full) { const a = (front - order[i]) / soft; if (a <= 0) { px[i] = pal[0]; continue; } if (a < 1) { t -= (1 - a) * 90; k *= a; } }
      t = t * k; t = t < 0 ? 0 : t > 255 ? 255 : t | 0;
      const q = LEVEL[(B4[row | (x & 3)] << 8) | t];
      if (b && b * (0.4 + 0.6 * Math.min(1, k)) > (B4[row2 | ((x + 1) & 3)] + 0.5) * 16) px[i] = BLOOD[q];
      else px[i] = pal[q];
    }
  }
}

// A band of light that leans, over what is printed there (there: only what is, else also what is yet to come): `at` is its middle, `wide` how far it reaches, in dots. Its edges are dots like the rest.
const LIT = rgb(250, 246, 234);
export function glint(px, tone, w, h, at, wide, there = false) {
  for (let y = 0; y < h; y++) {
    const row = (y & 3) << 2, mid = at + (h / 2 - y) * 0.5, x1 = Math.min(w, Math.ceil(mid + wide));
    for (let x = Math.max(0, Math.floor(mid - wide)), i = y * w + x; x < x1; x++, i++) { if (!tone[i] || (there && !px[i])) continue; const d = (x - mid) / wide, k = 1 - d * d; if (k * 1.35 > (B4[row | (x & 3)] + 0.5) / 16) px[i] = LIT; }
  }
}

// One dot at a time, for those who compute their own tones.
export const level = (x, y, t) => LEVEL[(B4[((y & 3) << 2) | (x & 3)] << 8) | t];

// ---- pictures

// A picture, fetched once, or null. A phone loses its network now and then: a few tries, further and further apart.
// A line that has died says nothing, and neither does a phone that is too busy to prepare a picture: nobody waits for them without end. no-store: else the second one would queue behind the first.
const cache = new Map(), TRIES = 3, SILENT = 12000, LATE = 2000;
const again = async (url) => { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(url); const at = URL.createObjectURL(await r.blob()), i = new Image(); try { await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = at; }); } finally { URL.revokeObjectURL(at); } return i; };
export function image(url) {
  if (!cache.has(url)) cache.set(url, new Promise((yes) => {
    let here = false; const ok = (i) => { here = true; yes(i); };
    const go = (n) => { const i = new Image(); i.decoding = 'async'; i.onload = () => { if (!i.decode) { ok(i); return; } i.decode().then(() => ok(i), () => ok(i)); setTimeout(ok, LATE, i); }; i.onerror = () => { if (n < TRIES) setTimeout(go, 500 * n * n, n + 1); else { cache.delete(url); ok(null); } }; i.src = url; };
    go(1); setTimeout(() => { if (cache.has(url) && !here) again(url).then(ok, () => {}); }, SILENT);
  }));
  return cache.get(url);
}

// Grey tones of a picture (or of a part of it), resampled to w x h dots.
export function tones(img, w, h, sx = 0, sy = 0, sw = img.width, sh = img.height, sharp = 0) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  // Halve until close: no browser averages well over more than two pixels.
  let src = img, x = sx, y = sy, cw = sw, ch = sh;
  while (cw > w * 2.2) {
    const n = document.createElement('canvas'); n.width = Math.ceil(cw / 2); n.height = Math.ceil(ch / 2);
    const m = n.getContext('2d'); m.imageSmoothingQuality = 'high'; m.drawImage(src, x, y, cw, ch, 0, 0, n.width, n.height); src = n; x = y = 0; cw = n.width; ch = n.height;
  }
  g.drawImage(src, x, y, cw, ch, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, t = new Uint8Array(w * h);
  for (let i = 0; i < t.length; i++) t[i] = d[i * 4 + 1];
  return sharp ? sharpen(t, w, h, sharp) : t;
}

export function sharpen(t, w, h, amount) {
  const o = new Uint8Array(t.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i, u = y ? i - w : i, d = y < h - 1 ? i + w : i;
    const v = t[i] + (t[i] - (t[l] + t[r] + t[u] + t[d]) * 0.25) * amount;
    o[i] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  return o;
}

// ---- the same dots, as a mask, so that ordinary text can appear like ink

let masks = null;
export function inkMasks() {
  if (masks && masks.k === grid.k && masks.dpr === grid.dpr) return masks;
  const k = Math.max(1, Math.round(grid.k * 0.75)), c = document.createElement('canvas'); c.width = c.height = 4 * k; const g = c.getContext('2d');
  masks = Array.from({ length: 17 }, (_, n) => { g.clearRect(0, 0, 4 * k, 4 * k); g.fillStyle = '#000'; for (let i = 0; i < 16; i++) if (B4[i] < n) g.fillRect((i & 3) * k, (i >> 2) * k, k, k); return n === 16 ? 'none' : `url(${c.toDataURL()})`; });
  masks.k = grid.k; masks.dpr = grid.dpr; masks.size = (4 * k) / grid.dpr + 'px';
  return masks;
}
export function maskInk(el, v) {
  const m = inkMasks(), n = v >= 1 ? 16 : v <= 0 ? 0 : Math.round(v * 16);
  if (el._ink === n) return; el._ink = n;
  el.style.visibility = n ? '' : 'hidden';
  if (n && n < 16) { el.style.webkitMaskImage = el.style.maskImage = m[n]; el.style.webkitMaskSize = el.style.maskSize = m.size; } else el.style.webkitMaskImage = el.style.maskImage = '';
}

// The picture behind, put out: darker where one reads.
export function dimmer(ui, el, low = 0.5) {
  const s = new Sheet(1, 1), INK = [0, 0x780c0b0b, 0xc40c0b0b, 0xee0c0b0b]; s.canvas.classList.add('sheet'); el.append(s.canvas); let f, was = 0;
  const fits = () => { s.resize(Math.ceil(ui.vw / grid.dot), Math.ceil(ui.vh / grid.dot)); f = new Uint8Array(s.w * s.h); for (let y = 0, i = 0; y < s.h; y++) { const d = 150 + 70 * Math.min(1, Math.max(0, (y / s.h - low + 0.15) / 0.4)); for (let x = 0; x < s.w; x++, i++) { const e = Math.abs(x / s.w - 0.5) * 2, t = d + e * e * 46 + (noise(x / 40, y / 40, 6) - 0.5) * 34; f[i] = t > 255 ? 255 : t; } } }; fits();
  const draws = (k) => { was = k; const { w, h, px } = s; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) px[i] = INK[level(x, y, (f[i] * k) | 0)]; s.put(); }; draws.refit = () => { fits(); draws(was); }; return draws;          // refit: the phone has been turned
}
