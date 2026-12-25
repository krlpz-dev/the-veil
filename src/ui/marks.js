import { FEATS } from '../data/feats.js';
import { ink } from './fine.js';
import { COLD, Sheet, grid, image, print } from './press.js';

// The small pictures of the deeds and of the grimoire: each is a piece cut out of an engraving of the game (tools/ui_marks.py has the same names, in the same order).
//   new Mark(name, { size, frame })     .set(gain, off)     a canvas, `size` css px wide. frame: with its two thin lines round it. off: not done yet, a sketch on the page
//   new Sign24('profile')               the one of the title, which goes with its neighbours: drawn in dots, one dot thick
const PICTURES = `profile skull moon three cross anvil foot shield candle eye drop hammer point bone axe wound bandage sword dagger spear fist fork black broken rack helm crown needle paw hulk hand jaw knight mirror veil stairs arrow fan card grave road castle door pit boot glass sun bird shoe tree house column tower fire log chest spade purse face dog dame water ring coat dice coin scales page spark flame crack bag flask two help book cliff tomb cave boat teeth`.split(/\s+/), CELL = 112, ACROSS = 10;
export const MARKS = PICTURES;

let sheet = null; const sheetOf = (base) => (sheet ||= image(`${base}ui/marks.webp`).then((i) => { if (!i) sheet = null; return i; }));
export class Mark {
  constructor(name, { size = 62, frame = true, base = 'assets/' } = {}) {
    const c = (this.canvas = document.createElement('canvas')), n = (this.n = Math.round(size * Math.min(3, Math.max(2, grid.dpr)))); c.width = c.height = n; c.style.cssText = `display:block;width:${size}px;height:${size}px;pointer-events:none`; c.setAttribute('aria-hidden', 'true'); this.frame = frame; this.at = PICTURES.indexOf(name); this.base = base;
  }
  set(gain = 1, off = false) { const key = `${gain} ${off}`; if (key === this.key) return this; this.key = key; sheetOf(this.base).then((img) => { if (img && this.key === key) this.draws(img, gain, off); }); return this; }
  draws(img, gain, off) {
    const { n, canvas, frame, at } = this, g = canvas.getContext('2d', { willReadFrequently: true }), q = n / parseFloat(canvas.style.width), e = frame ? Math.round(4 * q) : 0, w = n - 2 * e; g.globalAlpha = 1; g.clearRect(0, 0, n, n); g.imageSmoothingQuality = 'high'; g.drawImage(img, (at % ACROSS) * CELL, ((at / ACROSS) | 0) * CELL, CELL, CELL, e, e, w, w);
    const o = g.getImageData(e, e, w, w), d = o.data; for (let i = 0; i < w * w; i++) { const v = d[i * 4]; if (off) { const x = i % w, y = (i / w) | 0, rim = Math.min(1, Math.min(x, y, w - 1 - x, w - 1 - y) / (w * 0.1)); d[i * 4] = 26; d[i * 4 + 1] = 30; d[i * 4 + 2] = 28; d[i * 4 + 3] = (v ** 0.9) * 0.74 * rim; } else ink(d, i, v * gain, 0, frame ? 255 : Math.min(255, v * 4)); } g.putImageData(o, e, e);
    if (!frame) return; const line = (at_, wide, colour) => { g.strokeStyle = colour; g.lineWidth = wide * q; const a = at_ * q; g.strokeRect(a, a, n - 2 * a, n - 2 * a); }; if (off) line(1.5, 1, 'rgba(26,30,28,.42)'); else { line(0.5, 1, '#11140f'); line(2, 2, '#a59e88'); line(3.5, 1, '#0b0e0e'); }
  }
}
export const markOf = (id) => FEATS[id]?.icon;

const round = (x, y, r, s = r) => `M${x - r} ${y}A${r} ${s} 0 1 1 ${x + r} ${y}A${r} ${s} 0 1 1 ${x - r} ${y}Z`, M = { profile: ['M3 22.5V20C3 16.5 6.5 14.5 9.5 14H14.5C17.5 14.5 21 16.5 21 20V22.5Z', round(12, 7.5, 5, 6)] };
const N = 24, K = 4, made = new Map(); let g = null;
const covers = (fn) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N * K, N * K); g.setTransform(K, 0, 0, K, 0, 0); fn(); const d = g.getImageData(0, 0, N * K, N * K).data, o = new Float32Array(N * N); for (let y = 0; y < N * K; y++) for (let x = 0; x < N * K; x++) o[((y / K) | 0) * N + ((x / K) | 0)] += d[(y * N * K + x) * 4 + 3] / (255 * K * K); return o; };
function mark(name) {
  if (made.has(name)) return made.get(name);
  if (!g) { const c = document.createElement('canvas'); c.width = c.height = N * K; g = c.getContext('2d', { willReadFrequently: true }); g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 1.35; }
  const t = new Uint8Array(N * N); for (const s of M[name] || []) {
    const how = /^[*-]/.test(s) ? s[0] : '', p = new Path2D(how ? s.slice(1) : s), line = covers(() => g.stroke(p)), full = s.endsWith('Z') ? covers(() => g.fill(p)) : null;
    if (full) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (full[i] < 0.5) continue; const deep = x < N - 3 && y < N - 3 && full[i + 3] >= 0.5 && full[i + 2 * N] >= 0.5 && full[i + 2 * N + 2] >= 0.5; t[i] = how === '*' ? 100 : how === '-' ? 0 : deep ? 0 : 34; }
    if (how === '-') { if (!full) for (let i = 0; i < t.length; i++) if (line[i] > 0.45) t[i] = 0; continue; } for (let i = 0; i < t.length; i++) if (line[i] > 0.5) t[i] = 100;
  }
  const m = { w: N, h: N, t }; made.set(name, m); return m;
}

export class Sign24 extends Sheet {
  constructor(name) { super(N + 4, N + 4); this.m = mark(name); this.tone = new Uint8Array(this.w * this.h); }
  set(gain = 1) { const { m, w, tone: t } = this; t.fill(0); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) t[(y + 2) * w + x + 2] = m.t[y * N + x] * 2.55; print(this.px, t, null, w, w, { gain, pal: COLD }); this.put(); return this; }
}
