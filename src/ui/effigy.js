import { SURVIVORS } from '../data/survivors.js';
import { GEAR } from '../data/wear.js';
import { ink } from './fine.js';
import { COLD, Sheet, grid, level, noise } from './press.js';
import { Slab } from './slab.js';

// A man as he was carved on the lid of the tomb (slab.js), alone: his eyes are shut, he has on what he really has, and he holds his weapon. The niches and the lines that lead to them are left out, and the stone goes back into the dark around him.
//
//   const [tones, w, h] = await carves(ui, at, w, h)      at: { who, held, top, legs, cape }: whose face, and things. w, h: dots. As much of him as there is room for, from the head down
//                                                        stands: on the block of stone that is under his feet on the lid, however little there is of his legs above it
//   new Effigy(tones, w, h, { side })                     .light(k)   how much light falls on him, 0..2. side: where the words are, the dark comes from there
//   await engravedMan(ui, at)                             the same in fine tones, for the grimoire: a canvas
const AXIS = 281, TOP = 0, WIDE = 292, LONG = 690;                                   // dots of the engraving: the middle of him, where one begins to look, how much of his width has to be seen, and all there is of him
const BLOCK = [149, 411, 650, 690];                                                       // what he stands on: from, to, its top and its foot
const LINES = [[[104, 62], [226, 58]], [[104, 190], [156, 190], [262, 138]], [[104, 318], [152, 318], [252, 238]], [[104, 445], [156, 445], [222, 298]]], THICK = 8, CHIN = 158;          // what leads from him to the niches: that part of the stone is taken from the other side. And how high a long weapon may reach: his face is seen
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
let slab = null, busy = Promise.resolve();

const near = (x, y) => { for (const l of LINES) for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < THICK) return true; } return false; };

// One after the other: they all lie on the same stone.
export function carves(ui, at, w, h, o = {}) { const next = busy.then(() => cut(ui, at, w, h, o)); busy = next.catch(() => {}); return next; }
// The stone itself, ahead of time: whoever begins a life finds the survivors there already.
export async function stones(ui) { slab ||= new Slab(ui.base + 'ui/'); if (!slab.d) { await slab.load(); slab.d = { ...slab.d, grips: Object.fromEntries(Object.entries(slab.d.grips).map(([id, [x, y]]) => [id, [x, Math.max(y, CHIN)]])) }; } return slab; }
async function cut(ui, at, w, h, { stands = false }) {
  await stones(ui); const tall = Math.min(LONG - TOP, (WIDE * h) / w), f = h / tall, W = Math.round(slab.d.size[0] * f); if (slab.w !== W) slab.fit(W, W, false);
  slab.face = at.who; slab.lay({ held: at.held || null, top: at.top || null, legs: at.legs || null, cape: at.cape || null }); const { lid } = slab, man = ['top', 'legs', 'cape', 'held'].map((p) => slab.mask(p)), out = new Uint8Array(w * h), x0 = Math.round(AXIS * f - w / 2), y0 = Math.round(TOP * f), H = slab.h;
  const his = (i) => man.some((m) => m[i] > 60), hood = !!GEAR[at.cape?.id]?.hides;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x0 + x, Y = y0 + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const o = Y * W + X, u = X / f, v = Y / f, self = his(o); let t = lid[o];
    if (!self && u < AXIS && near(u, v)) { const m = Math.round((2 * AXIS - u) * f); if (m < W) t = lid[Y * W + m]; }
    // The stone keeps some light round him, and loses it a hand's breadth away.
    const head = Math.hypot((u - AXIS) / 50, (v - 82) / 70) < 1 && !hood; if (!self && !head) { const away = Math.max(0, Math.abs(u - AXIS) - 62) / 84 + Math.max(0, v - 560) / 160; t *= 0.62 * clamp(1.1 - away) ** 1.5; }
    out[y * w + x] = t;
  }
  // He goes into the dark towards his knees, and the block comes out of it again, right under him.
  if (stands) {
    const [a, b, up, down] = BLOCK, tall = Math.round((down - up) * f), from = h - tall, fades = Math.min(h * 0.3, 150 * f); for (let y = Math.floor(from - fades); y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, u = (x0 + x) / f, X = x0 + x; if (y < from) { out[i] *= 1 - 0.8 * clamp((y - from + fades) / fades); continue; } out[i] = u < a || u > b || X < 0 || X >= W ? 0 : lid[Math.min(H - 1, Math.round(up * f) + y - from) * W + X] * clamp((y - from) / (16 * f) + 0.1);
    }
  }
  return [out, w, h];
}

export class Effigy {
  constructor(t, w, h, { side = 0, foot = 0.86, seed = 3 } = {}) {
    const s = (this.sheet = new Sheet(w, h)); this.el = s.canvas; this.css = { w: w * grid.dot, h: h * grid.dot }; this.was = -1; const l = (this.t = new Float32Array(t.length));
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const n = (noise(x / 9, y / 9, seed) - 0.5) * 0.16, u = x / w + n, v = y / h + n; l[i] = t[i] * clamp(u / 0.12) * clamp((1 - u) / (side ? 0.3 : 0.12)) * clamp((v + 0.02) / 0.05) * (foot < 1 ? clamp((1 - v) / (1 - foot)) : 1); }
  }
  light(k) {
    k = Math.round(k * 24) / 24; if (k === this.was) return this; this.was = k; const { sheet: s, t } = this, { px, w, h } = s, cx = w * 0.46, cy = h * 0.3, r2 = 1 / (w * w * 0.95);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = t[i]; if (!v) { px[i] = 0; continue; } const dx = x - cx, dy = (y - cy) * 0.7, d = clamp(1 - (dx * dx + dy * dy) * r2), g = v * k * (0.42 + 0.8 * d); px[i] = COLD[level(x, y, g > 255 ? 255 : g | 0)] || 0; } s.put(); return this;
  }
}

// What he has on in the grimoire: his own things (src/data/survivors.js), or those of anybody.
const ANYBODY = ['hachette', 'gambeson', 'hose', 'cloak'], things = ([arm, top, legs, cape]) => ({ held: { kind: 'weapon', id: arm }, top: { kind: 'wear', id: top }, legs: { kind: 'wear', id: legs }, cape: { kind: 'wear', id: cape } });
export const wearing = (id) => { const { arm, wear } = SURVIVORS[id] || {}; return { who: id, ...things(arm ? [arm, ...wear] : ANYBODY) }; };
const kept = new Map();
export const engravedMan = (ui, key, at, w = 320, h = 400) => { if (!kept.has(key)) kept.set(key, carves(ui, at, w, h).then(([t]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h); for (let i = 0; i < t.length; i++) ink(d.data, i, t[i] * 0.98); g.putImageData(d, 0, 0); return c; }).catch((e) => { kept.delete(key); throw e; })); return kept.get(key); };
