import { Sheet, COLD, BLOOD, image, tones, wear, level, hash, grid } from './press.js';
import { Word, breaks } from './word.js';
import { flows } from './cut.js';
import { CARDS, STEPS } from '../data/cards.js';

// One card: a carved frame lying on its side, a picture, and beside it what the card does. Used where one chooses (cards.js) and where one looks at what one has (character.js).
// Its picture alone, small, is also the mark of a shortcut (powers.js).
const FRAME = 41, PAPER = 0xff0d0c0c, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const ROMAN = ['', 'I', 'II', 'III'];
export const artOf = (ui, id) => image(`${ui.base}ui/cards/${CARDS[id].art}.webp`);

// Grey tones and red ones of the picture, cut to w x h dots, whatever their proportions. top: which part is kept, 0 the top, 1 the bottom.
export function inks(img, w, h, seed = 1, top = 0.4) {
  const iw = img.width, ih = img.height / 2, k = Math.min(iw / w, ih / h), sw = w * k, sh = h * k, sx = (iw - sw) / 2, sy = (ih - sh) * top;
  return [wear(tones(img, w, h, sx, sy, sw, sh, 0.7), w, h, seed, 0.35), tones(img, w, h, sx, ih + sy, sw, sh)];
}

// The frame lies on its side, its wood keeps its thickness and its corners, and only its length changes.
let wood = null;
function framed(img, T, w, h, thick) {
  if (!wood) { const W = img.width, H = img.height, t = tones(img, W, H, 0, 0, W, H); wood = { w: H, h: W, t: new Uint8Array(W * H) }; for (let y = 0; y < W; y++) for (let x = 0; x < H; x++) wood.t[y * H + x] = t[(H - 1 - x) * W + y]; }
  const f = FRAME / thick, side = (v, n, N) => { const c = thick * 1.6; return v < c ? v * f : v >= n - c ? N - (n - v) * f : c * f + ((v - c) / (n - 2 * c)) * (N - 2 * c * f); };
  const xs = Array.from({ length: w }, (_, x) => side(x + 0.5, w, wood.w)), ys = Array.from({ length: h }, (_, y) => side(y + 0.5, h, wood.h));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x >= thick && y >= thick && x < w - thick && y < h - thick) continue; let s = 0, n = 0;
    for (const a of [-0.3, 0.3]) for (const b of [-0.3, 0.3]) { const X = clamp(Math.floor(xs[x] + a * f), 0, wood.w - 1), Y = clamp(Math.floor(ys[y] + b * f), 0, wood.h - 1); s += wood.t[Y * wood.w + X]; n++; }
    T[y * w + x] = Math.min(255, (s / n) * 1.05);
  }
}

// How many cards of its skill he has: a mark for each, and the ones that change something are larger.
export function pips(n, more = 0) {
  const last = STEPS[STEPS.length - 1], s = new Sheet(last * 8 + 4, 9); let x = 0;
  for (let i = 1; i <= last; i++) {
    const big = STEPS.includes(i), r = big ? 4 : 2, on = i <= n, fresh = on && i > n - more, c = x + r; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const d = Math.abs(a) + Math.abs(b); if (d > r || (!on && d < r)) continue; s.px[(4 + b) * s.w + c + a] = on ? (fresh ? COLD[3] : COLD[2]) : COLD[big ? 2 : 1]; } x = c + r + 3;
  }
  s.put(); return s;
}

export class Card {
  // tier: which version. n: how many cards of its skill he has with this one. more: how many of them are this one, just now
  // stands: the picture is above the words
  constructor(ui, { id, tier = 1, n = 1, more = 1 }, { w, h, live = true, stands = false }) {
    const { texts } = ui, c = CARDS[id], t = texts.CARDS[id], L = texts.LEVEL, el = (this.el = document.createElement(live ? 'button' : 'div')); this.ui = ui; this.id = id; this.rare = c.rare === 2; this.gain = 1;
    const effect = t.effects[tier - 1], step = STEPS.indexOf(n), set = step >= 0 && more ? flows(texts.fill(L.set, { n, skill: texts.PATHS[c.of].name }), texts.SETS[c.of][step]) : '', cool = c.cool ? texts.fill(L.every, { n: c.cool[tier - 1] }) : '';
    if (live) { el.type = 'button'; } el.className = 'card' + (this.rare ? ' rare' : ''); el.setAttribute('aria-label', [t.name + (tier > 1 ? ' ' + ROMAN[tier] : ''), effect, cool, set].filter(Boolean).join('. '));
    const s = (this.sheet = new Sheet(w / grid.dot, h / grid.dot)), d = s.dot; this.w = s.w * d; this.h = s.h * d; el.style.width = this.w + 'px'; el.style.height = this.h + 'px';
    const thick = (this.thick = Math.round(clamp(s.h * 0.082, 9, 15))), ah = stands ? Math.round((s.h - thick * 2) * (h < 275 ? 0.38 : 0.46)) : s.h - thick * 2, aw = stands ? s.w - thick * 2 : Math.round(Math.min(ah * 0.8, (s.w - thick * 2) * 0.47)); this.stands = stands; this.art = { x: thick, y: thick, w: aw, h: ah };
    if (this.rare) { const a = document.createElement('i'), b = document.createElement('i'); a.className = 'aura'; b.className = 'aura far'; el.append(a, b); this.aura = [a, b]; } el.append(s.canvas);
    const box = (this.box = document.createElement('div')); box.className = 'words'; const left = (stands ? thick : thick + aw) * d + 9; box.style.cssText = `left:${left}px;right:${thick * d + 5}px;top:${(stands ? thick + ah : thick) * d + (stands ? 2 : 5)}px;bottom:${thick * d + 4}px`;
    const title = t.name + (tier > 1 ? ' ' + ROMAN[tier] : ''), wide = this.w - left - thick * d - 4, long = (stands || h < 250) && breaks(title, wide / (27 / 21) - 6, 'small').lines.length > 1;          // a long name takes the smaller letters: what the card does needs the room
    const name = new Word(title, { face: 'small', left: true, size: h < 170 || long ? 21 : 27, width: wide, seed: id.length + 3, worn: 0.3 }); name.set(1, 1.15); this.name = name;
    const of = document.createElement('div'); of.className = 'of'; const p = document.createElement('span'); p.textContent = texts.PATHS[c.of].name; of.append(p, pips(n, more).canvas);
    const does = document.createElement('p'); does.className = 'does'; does.textContent = effect; box.append(name.el, of, does);
    if (cool) { const q = document.createElement('p'); q.className = 'cool'; q.textContent = cool; box.append(q); } if (set) { const q = document.createElement('p'); q.className = 'also'; q.textContent = set; box.append(q); }
    el.append(box); this.fit(h < 170 ? 16 : 18); this.draw();
    this.ready = Promise.all([artOf(ui, id), image(ui.base + 'ui/frame.webp')]).then(([art, frame]) => { this.make(art, frame); this.draw(); });
  }
  // The words are as large as they can be.
  fit(most) { const { box } = this; requestAnimationFrame(() => { for (let z = most; z >= 11; z -= 0.5) { box.style.fontSize = z + 'px'; if (box.scrollHeight <= box.clientHeight + 1) break; } }); }
  make(art, frame) {
    const { w, h } = this.sheet, T = (this.T = new Uint8Array(w * h)), B = (this.B = new Uint8Array(w * h)), { thick, art: a } = this, seed = this.id.length * 7 + this.id.charCodeAt(1);
    if (frame) framed(frame, T, w, h, thick); wear(T, w, h, 31, 0.6);
    if (art) { const [t, r] = inks(art, a.w, a.h, seed, this.stands ? 0.15 : 0.4); for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (a.y + y) * w + a.x + x, k = clamp(this.stands ? Math.min((a.h - y) / 14, (a.w - x) / 8 + 0.4) : (a.w - x) / 14) * Math.min(1, x / 8 + 0.4) * Math.min(1, y / 8 + 0.4); T[i] = t[y * a.w + x] * k; B[i] = Math.min(255, r[y * a.w + x] * 1.15 * k); } }
  }
  draw() {
    const { sheet: s, T, B, gain } = this, { px, w, h } = s; if (!T) { px.fill(PAPER); s.put(); return; }
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = level(x, y, Math.min(255, T[i] * gain) | 0), b = B[i]; px[i] = b > 40 + hash(x & 3, y & 3, 5) * 190 ? BLOOD[v] || PAPER : COLD[v] || PAPER; } s.put();
  }
  light(gain) { gain = Math.round(gain * 14) / 14; if (gain !== this.gain) { this.gain = gain; this.draw(); } }
  // A rare one breathes, slowly. k: how much of the glow there is
  glow(t, k = 1) { if (!this.aura) return; this.aura[0].style.opacity = (k * (0.72 + 0.2 * Math.sin(t * 1.5))).toFixed(3); this.aura[1].style.opacity = (k * (0.6 + 0.28 * Math.sin(t * 0.9 + 1.7))).toFixed(3); }
}
