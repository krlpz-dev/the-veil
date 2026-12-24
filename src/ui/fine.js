import { RELICS } from '../data/relics.js';
import { grid, image, spent } from './press.js';

// The same engravings in fine tones, for the pages one takes the time to look at: nothing is reduced to dots, the lines stay as thin as they were drawn, in the same inks.
//
//   await picture(ui, t)       a canvas with a thing alone, cut to what it is. A weapon lies on its side, its point to the left. Kept: use copy()
//   await engraving(ui, id)    the same for the picture of a card
//   await carved(ui)           the carved wood that goes round what is shown large
//   ink(px, i, tone, red)      one point of a picture, tone and red 0..255
const STOPS = [[0, 10, 12, 12], [0.3, 38, 62, 60], [0.62, 112, 140, 127], [1, 226, 217, 192]], WOUND = [[0, 40, 8, 6], [0.6, 150, 44, 30], [1, 205, 110, 84]];
const table = (stops) => { const o = new Uint8Array(256 * 3); for (let t = 0; t < 256; t++) { const v = t / 255; let i = 0; while (i < stops.length - 2 && v > stops[i + 1][0]) i++; const a = stops[i], b = stops[i + 1], k = (v - a[0]) / (b[0] - a[0]); for (let c = 0; c < 3; c++) o[t * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * k; } return o; };
const COOL = table(STOPS), WARM = table(WOUND), kept = new Map(), CLEAR = 3.2, ONPLATE = new Set(Object.keys(RELICS));

export function ink(px, i, t, red = 0, alpha = 255) {
  const o = i * 4, k = red / 255; t = (t < 0 ? 0 : t > 255 ? 255 : t | 0) * 3; for (let c = 0; c < 3; c++) px[o + c] = COOL[t + c] + (WARM[t + c] - COOL[t + c]) * k; px[o + 3] = alpha;
}
// The cold ink alone, ready for a Uint32Array.
export const COOL32 = Uint32Array.from({ length: 256 }, (_, t) => ((255 << 24) | (COOL[t * 3 + 2] << 16) | (COOL[t * 3 + 1] << 8) | COOL[t * 3]) >>> 0);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const read = (img, x, y, w, h) => { const g = canvas(w, h).getContext('2d', { willReadFrequently: true }); g.drawImage(img, x, y, w, h, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
const keep = (key, fn) => { if (!kept.has(key)) kept.set(key, fn().catch(() => { kept.delete(key); return canvas(1, 1); })); return kept.get(key); };

// Tones above, red ink or silhouette under them. solid: the lower half is the silhouette. cut: nothing is kept round it.
// black: what is left of it once it has been in a breach.
async function tinted(url, { x = 0, y = 0, w = 0, h = 0, under = 0, solid = false, cut = true, gain = 1, black = false } = {}) {
  const img = await image(url); if (!img) throw new Error(url); w ||= img.width; h ||= img.height >> 1; under ||= h;
  const a = read(img, x, y, w, h), b = read(img, x, y + under, w, h), c = canvas(w, h), g = c.getContext('2d'), out = g.createImageData(w, h); let l = w, r = 0, t = h, d = 0;
  for (let Y = 0, i = 0; Y < h; Y++) for (let X = 0; X < w; X++, i++) { const v = a[i * 4 + 1], u = b[i * 4 + 1], k = solid ? u : Math.min(255, v * CLEAR); ink(out.data, i, black ? spent(v) : v * gain, solid ? 0 : u, k); if (k > 90) { if (X < l) l = X; if (X > r) r = X; if (Y < t) t = Y; if (Y > d) d = Y; } }
  g.putImageData(out, 0, 0); if (!cut || r <= l) return c; const o = canvas(r - l + 1, d - t + 1); o.getContext('2d').drawImage(c, -l, -t); return o;
}

let sheet = null;
export const picture = (ui, t) => keep(`${t.kind === 'weapon' ? 'arm' : 'thing'} ${t.id}${t.black ? ' black' : ''}`, async () => {
  const base = ui.base + 'ui/'; if (t.kind !== 'weapon') return tinted(`${base}${ONPLATE.has(t.id) ? 'plate_' : 'large/'}${t.id}.webp`, { black: !!t.black });
  sheet ||= await fetch(base + 'things.json').then((r) => r.json()); const a = sheet.arms[t.id], up = await tinted(base + 'arms.webp', { x: a.x, w: a.w, h: a.h, under: sheet.tall, solid: true, gain: 1.1 }), c = canvas(up.height, up.width), g = c.getContext('2d');
  g.setTransform(0, 1, -1, 0, c.width, 0); g.drawImage(up, 0, 0); return c;
});
// A page of the grimoire (tools/book.py).
export const engraved = (ui, art) => keep('book ' + art, () => tinted(`${ui.base}ui/book/${art}.webp`, { h: 400, cut: false, gain: 0.96 }));
export const engraving = (ui, art) => keep('card ' + art, () => tinted(`${ui.base}ui/cards/${art}.webp`, { cut: false }));

export const carved = (ui) => keep('wood', async () => { const img = await image(ui.base + 'ui/frame.webp'), w = img.width, h = img.height, a = read(img, 0, 0, w, h), c = canvas(w, h), g = c.getContext('2d'), o = g.createImageData(w, h), E = Math.round(w * 0.128); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (Math.min(x, y, w - 1 - x, h - 1 - y) < E) ink(o.data, i, a[i * 4 + 1]); g.putImageData(o, 0, 0); return c; });

// One more of the same, for another place on the page. w, h: css px it has to stay in.
export function copy(c, w, h, cls = '') {
  const o = canvas(c.width, c.height), k = Math.min(w / c.width, h / c.height); o.getContext('2d').drawImage(c, 0, 0); o.className = cls; o.setAttribute('aria-hidden', 'true'); o.style.width = `${c.width * k}px`; o.style.height = `${c.height * k}px`; return o;
}
// A canvas as large as the screen can show, up to `most` points for one css px.
export function plain(w, h, most = 2) { const k = Math.min(most, grid.dpr), c = canvas(Math.round(w * k), Math.round(h * k)); c.style.width = `${w}px`; c.style.height = `${h}px`; c.setAttribute('aria-hidden', 'true'); return c; }
