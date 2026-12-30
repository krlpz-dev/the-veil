import { artOf } from '../data/leaves.js';
import { grid, image } from './press.js';
import { plate } from './closer.js';
import { Say } from './say.js';

// A leaf in the hand of Malthaus (src/data/leaves.js): what he has drawn, and under it what he has written, in his own letters.
//   await reads(ui, id)              the leaf comes up out of the dark, he reads it, it is folded again
//   await drawing(ui, id, w)         a canvas `w` css px wide: the ink alone, without its paper. The grimoire draws it on its own page
const SHAPE = 400 / 440, PAGE = { x: 0.1, y: 0.13, w: 0.7, h: 0.72 }, TINT = [196, 187, 166], BURN = [58, 50, 40];         // height of a drawing for one of width; a bare part of the page of the grimoire; the same paper, never bound; its edges
const make = (tag, cls = '', css = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; }, clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), ease = (t) => t * t * (3 - 2 * t);
let hand = null; export const letters = (ui) => (hand ||= (async () => { if (typeof FontFace === 'undefined') return; const f = new FontFace('Malthaus', `url(${ui.base}fonts/malthaus.woff2)`); document.fonts.add(f); await f.load().catch(() => null); })());

// His name, under what he has written: the only place where anybody reads it. Whoever speaks of him calls him something else (BOOK.people).
export const signs = (T, p) => { const s = make('span', 'sign6'); s.textContent = T.sign; p.append(s); return s; };

export async function drawing(ui, id, w) {
  const q = Math.min(3, Math.max(2, grid.dpr)), c = make('canvas', '', `display:block;width:${w}px;height:${w * SHAPE}px`), g = c.getContext('2d', { willReadFrequently: true }); c.width = Math.round(w * q); c.height = Math.round(w * SHAPE * q); c.setAttribute('aria-hidden', 'true'); const img = await image(`${ui.base}ui/book/${artOf(id)}.webp`); if (!img) return c;
  g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); const o = g.getImageData(0, 0, c.width, c.height), d = o.data; for (let i = 0; i < d.length; i += 4) { const v = 255 - d[i]; d[i] = 26; d[i + 1] = 23; d[i + 2] = 22; d[i + 3] = v * 0.94; } g.putImageData(o, 0, 0); return c;
}

// The paper: torn on the left where it was in the book, worn on the other sides, folded twice.
async function paper(ui, w, h, seed) {
  const q = Math.min(2, grid.dpr), c = make('canvas', '', `position:absolute;inset:0;width:${w}px;height:${h}px`), g = c.getContext('2d', { willReadFrequently: true }), img = await image(`${ui.base}ui/book/open.webp`), W = (c.width = Math.round(w * q)), H = (c.height = Math.round(h * q));
  if (img) g.drawImage(img, img.width * PAGE.x, img.height * PAGE.y, img.width * PAGE.w, img.height * PAGE.h, 0, 0, W, H); else { g.fillStyle = `rgb(${TINT})`; g.fillRect(0, 0, W, H); }
  const o = g.getImageData(0, 0, W, H), d = o.data; let mean = 0; for (let i = 0; i < d.length; i += 404) mean += d[i + 1]; mean /= Math.ceil(d.length / 404);
  const wave = (t, k) => Math.sin(t * 0.021 / q + seed + k) * 1.6 + Math.sin(t * 0.067 / q + seed * 2 + k * 3) * 1.1 + Math.sin(t * 0.23 / q + seed * 5 + k) * 0.7 + Math.sin(t * 0.61 / q + k) * 0.45, L = [], R = [], T = [], B = []; for (let y = 0; y < H; y++) { L.push((7 + wave(y, 1) * 2.1) * q); R.push((4 + wave(y, 2) * 0.8) * q); } for (let x = 0; x < W; x++) { T.push((4 + wave(x, 3) * 0.8) * q); B.push((4 + wave(x, 4) * 0.9) * q); }
  const folds = [H * 0.36, H * 0.69];
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const e = Math.min(x - L[y], W - 1 - x - R[y], y - T[x], H - 1 - y - B[x]) / q; if (e < 0) { d[i + 3] = 0; continue; } const k = (d[i + 1] / mean) ** 0.8, rim = Math.exp(-e / 5) * 0.55 + Math.exp(-e / 38) * 0.3; let f = 1; for (const a of folds) { const s = (y - a) / q; if (s > -12 && s < 12) f *= s < 0 ? 1 - 0.13 * Math.exp(s / 3) : 1 + 0.07 * Math.exp(-s / 3); }
    for (let n = 0; n < 3; n++) d[i + n] = (TINT[n] * k * f) * (1 - rim) + BURN[n] * rim; d[i + 3] = Math.min(1, e + 0.2) * 255;
  }
  g.putImageData(o, 0, 0); return c;
}

export async function reads(ui, id) {
  const { clock, texts: { LEAVES: T }, audio } = ui, el = ui.open('leaf', 'black'); let over = false, answer, can = false, shown = 0; const done = new Promise((ok) => { answer = ok; }); el.onclose = () => { over = true; answer(); };
  let sheet = null, says = null, sign = null; const writes = () => { says?.set(shown); if (sign) sign.style.opacity = clamp(shown * 6 - 5); }; const lays = async () => {
    const { flat, safe } = ui, tight = ui.vh < 700, foot = safe.b + (flat ? 66 : tight ? 74 : 96), room = ui.vh - safe.t - foot - (flat ? 12 : 26), w = flat ? Math.min(ui.vw - safe.l - safe.r - 40, room * 2.1, 760) : Math.min(ui.vw - 30, 430, room / 1.36), h = flat ? room : Math.min(room, w * 1.52), box = make('div', 'leaf6', `left:${(ui.vw - w) / 2}px;top:${safe.t + (flat ? 10 : 18) + (room - h) / 2}px;width:${w}px;height:${h}px;transform:rotate(${flat ? -0.4 : -0.9}deg)`), dw = flat ? Math.min(w * 0.42, (h - 50) / SHAPE) : Math.min(w * 0.76, (h * 0.52) / SHAPE);
    const [skin, ink] = await Promise.all([paper(ui, w, h, +id.slice(1)), drawing(ui, id, dw), letters(ui)]); if (over) return; const text = make('div', 'hand6', flat ? `left:${dw + 52}px;right:34px;top:0;bottom:0;font-size:${w > 640 ? 27 : 23}px` : `left:${w * 0.1}px;right:${w * 0.08}px;top:${h * 0.075 + dw * SHAPE}px;bottom:${h * 0.05}px;font-size:${tight ? 23 : w > 380 ? 29 : 26}px`);
    ink.style.cssText += `;position:absolute;left:${flat ? 30 : (w - dw) / 2 + 3}px;top:${flat ? (h - dw * SHAPE) / 2 : h * 0.055}px`; says = new Say(T[id]); sign = signs(T, says.el); writes(); text.append(says.el); box.append(skin, ink, text); if (sheet) { box.style.opacity = sheet.style.opacity; box.style.translate = sheet.style.translate; sheet.remove(); } sheet = box; el.prepend(box);
    for (let s = parseFloat(text.style.fontSize); s > 17 && says.el.offsetHeight > text.clientHeight; s--) text.style.fontSize = `${s}px`;
  };
  await lays(); if (over) return done; el.setAttribute('aria-label', `${T[id]} ${T.sign}`);
  const low = make('div', 'ways3', `bottom:${ui.safe.b + (ui.flat ? 9 : 22)}px`), shuts = () => { if (!can || over) return; can = false; el.style.pointerEvents = 'none'; ui.sound('page_touch', { gain: 0.35, rate: 0.85 }); clock.run(ui.still ? 0.03 : 0.45, (k) => { el.style.opacity = 1 - ease(k); }).then(() => ui.close(el)); };
  low.append(plate(ui, T.shut, shuts, { how: 'shut', wide: 190 })); low.style.opacity = 0; el.append(low); el.keys = { ok: shuts, no: shuts }; el.refit = () => { low.style.bottom = `${ui.safe.b + (ui.flat ? 9 : 22)}px`; lays(); };
  audio?.play?.('whisper', { gain: 0.16, rate: 0.55 }); clock.run(ui.still ? 0.03 : 0.9, (k) => { if (sheet) { sheet.style.opacity = ease(k); sheet.style.translate = `0 ${(18 * (1 - ease(k))).toFixed(1)}px`; } });
  clock.run(ui.still ? 0.03 : 2.6, (k) => { shown = clamp(k); writes(); }, { delay: 0.7 }); clock.run(0.5, (k) => { low.style.opacity = k; }, { delay: ui.still ? 0 : 2.2 }).then(() => { can = true; }); return done;
}
