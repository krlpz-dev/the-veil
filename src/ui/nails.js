import { Sheet, grid } from './press.js';
import { rankOf } from '../data/rank.js';

// How rare a thing is, under its name: one nail, or two, or three, or four, driven into the picture, and one word. Iron, copper, silver, gold, and five of red-hot iron for what only the forge makes: all of them are of the metal of the last one.
// The first time he sees the thing they are driven in one after the other, and he hears it. Afterwards they are simply there.
//
//   const n = nails(ui, t, { word, big })     word: false when there is no room for one      n.el   n.w, n.h: css px   n.rank
//                                             a thing without a rarity (rank 0) has an empty one, which takes no room
//     n.set(k)       0..1: how much of it is there, without a sound
//     n.drive()      now, one by one
//   small(px, w, x, y, rank)   the same in a sheet that is already there: heads of three dots, for a corner of a square
const METAL = [null, [0xff2a2624, 0xff4d4744, 0xff8a827d, 0xffc9c2bd], [0xff141c33, 0xff26406f, 0xff4577b8, 0xff8fc0ee], [0xff302c29, 0xff7a736d, 0xffc6c0ba, 0xffffffff], [0xff0c2638, 0xff1d5f8c, 0xff3fa6dc, 0xffb4ecff], [0xff0a0a3c, 0xff1420a0, 0xff2c50f0, 0xffa0d2ff]];     // abgr: its shadow, itself, what is lit, and one point of light
export const INKS = [null, '#8d8781', '#b07a4c', '#c9c4bd', '#dca63f', '#e8573a'];                                                                        // the word, in the same metal
const HEAD = ['..222..', '.23221.', '2332211', '2222111', '2221110', '.21110.', '..100..'], N = 7, GAP = 4, EACH = 0.13, WAIT = 0.12, FALL = 0.09;
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const none = () => { const o = { el: document.createElement('div'), rank: 0, w: 0, h: 0, set: () => o, drive: () => Promise.resolve(), gone: () => o.el.remove() }; return o; };

export function nails(ui, t, { word = true } = {}) {
  const rank = rankOf(t); if (!rank) return none();
  const M = METAL[rank], el = document.createElement('div'), s = new Sheet(rank * (N + GAP) - GAP + 4, N + 6), says = word ? document.createElement('span') : null, { px, w, h } = s; el.className = 'nails'; el.dataset.rank = rank; el.append(s.canvas);
  if (says) { says.textContent = ui.texts.RARITY[rank - 1]; says.style.color = INKS[rank]; el.append(says); }
  // One head: how far it still is from the wood, 1 to 0, and how much light runs over it.
  const head = (i, off, gleam) => {
    const x0 = 2 + i * (N + GAP), y0 = 3 - Math.round(off * 3), hit = off <= 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = HEAD[y][x]; if (c === '.') continue; const q = Math.abs(x + y - gleam * 16) < 1.6 ? 3 : +c, at = (y0 + y) * w + x0 + x; if (y0 + y >= 0) px[at] = M[q]; if (hit && y === N - 1 && y0 + y + 1 < h) px[at + w] = 0xb0000000; }
    if (hit && y0 + N < h) for (let x = 2; x < 5; x++) px[(y0 + N) * w + x0 + x] = 0xa0000000;
  };
  const draw = (at) => { px.fill(0); for (let i = 0; i < rank; i++) { const [off, gleam] = at(i); if (off < 1) head(i, off, gleam); } s.put(); };
  let alive = true; const all = () => draw(() => [0, -1]);
  const o = {
    el, rank, w: w * grid.dot, h: h * grid.dot,
    set(k) { all(); el.style.opacity = clamp(k); return o; },
    drive() {
      el.style.opacity = 1; if (says) says.style.opacity = 0; draw(() => [1, -1]); let n = 0; const end = WAIT + EACH * rank, long = end + (rank > 2 ? 0.55 : 0.12);
      const beat = () => { const last = n === rank - 1; ui.audio?.stuff?.('iron', { dur: 0.2, gain: 0.14 + 0.04 * n, rate: 1.7 - 0.14 * n }); ui.audio?.stuff?.('knock', { dur: 0.09, gain: 0.3, rate: 1.7 - 0.12 * n }); ui.buzz(last ? 10 + rank * 4 : 7); if (last && rank >= 4) ui.sound('bell_far', { gain: 0.42, rate: 1.5 }); n++; };
      return ui.clock.run(long, (k) => {
        if (!alive) return; const t_ = k * long; while (n < rank && t_ >= WAIT + EACH * n) beat();
        draw((i) => { const a = t_ - (WAIT + EACH * i); return [a >= 0 ? 0 : clamp(-a / FALL), rank > 2 && t_ > end ? ((t_ - end) / 0.55) * 1.7 - i * 0.2 : -1]; }); if (says) says.style.opacity = clamp((t_ - end + 0.05) / 0.17); if (k >= 1) all();
      }, { by: (k) => k });
    },
    gone() { alive = false; el.remove(); },
  }; all(); return o;
}

export const NAIL = 3;
export function small(px, w, x, y, rank) { const M = METAL[rank]; for (let i = 0; i < rank; i++) for (let b = -1; b <= NAIL; b++) for (let a = -1; a <= NAIL; a++) { const rim = a < 0 || b < 0 || a === NAIL || b === NAIL, at = (y + b) * w + x + i * (NAIL + 2) + a; if (at < 0 || at >= px.length) continue; if (rim) { if (!px[at] || (a + b) % 2) px[at] = 0xff0b0a0a; } else px[at] = M[a + b < 2 ? 3 : a + b < 3 ? 2 : 1]; } }
