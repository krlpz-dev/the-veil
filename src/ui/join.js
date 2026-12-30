import { xOf, yOf } from '../core/glass.js';
import { Sheet, COLD, grid, hash, level, noise } from './press.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { Prints } from './prints.js';
import { outline } from './bag.js';
import { plate } from './closer.js';
import { handled, wordsOf } from './stuff.js';
import { Print, his, night } from './take.js';

// He has everything it takes. The pieces come out of his bag and wait round one place: each one he touches goes there. With the last of them it takes, and what they make together is his already: it only has to be put where he will find it.
//   await ui.joins({ of, whole, place })     of: [{ kind, id }] the pieces, in any order. whole: what they make. place: where it is on him
//   asks      nothing has been taken from him yet: what they would make is written under them, and he brews it or leaves them. Without it they go together by themselves
//   makes()   then they become one thing, and this gives back its place on him, or null: he does not have them any more
const RISE = 0.5, GOES = 0.26, ALONE = 2.6, NEXT = 0.42, STRIKES = [0.10, 0.36], TAKES = 0.52, FLASH = 0.5, GO = 0.36, LIVE = 1 / 14;        // seconds: until they are there; to the middle; until they go there by themselves, one after the other; the flint, twice; it burns; how often the flames are drawn
const FIRE = { log: { at: [0, 0.86], heap: [0, 20] }, kindling: { at: [-0.98, -0.42], heap: [3, -8] }, flint: { at: [0.98, -0.42], heap: [-4, -30] } };             // round the middle; in the middle, css px
const HERBS = [[-1.08, -0.22], [0, -0.62], [1.08, -0.22]], INTO = 0.3, STAYS = 1.5;             // three of the same round their vial; how small they are once they are in it; seconds one sees what they have made
const spotOf = (t, n) => (t.id === 'herbs' ? { at: HERBS[n % 3], heap: [20, 4], small: INTO } : t.id === 'vial' ? { at: [0, 0.42], heap: [0, 0], small: 1 } : { small: 0.82, ...FIRE[t.id] });
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), out = (t) => 1 - (1 - t) ** 3, SPARKS = 30, SPAN = 168;

// An engraving whose upper part burns: every row of it wavers, and the more so the higher it is.
class Burns extends Print {
  draw(gain, t) {
    const { s, sheet } = this, { px, w: W, h: H } = sheet; px.fill(0);
    for (let y = 0; y < s.h; y++) {
      const up = clamp(1 - y / (s.h * 0.66)), dx = Math.round((noise(y / 15 + t * 5.2, t * 0.9, 3) - 0.5) * 15 * up ** 1.15), g = gain * (1 + 0.16 * (noise(t * 3.1, y / 40, 8) - 0.5));
      for (let x = 0; x < s.w; x++) { const q = x + dx; if (q < 0 || q >= s.w) continue; const i = y * s.w + q; if (s.m[i] > 90) px[(y + 2) * W + x + 2] = COLD[level(x, y, Math.min(255, s.t[i] * g) | 0)] || 0xff0d0c0c; }
    }
    outline(px, W, H); sheet.put();
  }
}
// What jumps off a flint, for half a second: short strokes that fall.
const LASTS = 0.5;
class Sparks {
  constructor() { this.sheet = new Sheet(SPAN, SPAN); this.el = this.sheet.canvas; this.el.classList.add('at', 'print'); this.t = 9; this.n = 0; this.size = SPAN * grid.dot; }
  go() { this.t = 0; this.n++; }
  step(dt) {
    if (this.t > LASTS) return; this.t += dt; const { px, w } = this.sheet, t = this.t; px.fill(0);
    if (t < LASTS) for (let i = 0; i < SPARKS; i++) {
      const a = -Math.PI * (0.04 + 0.92 * hash(i, this.n, 3)), v = 110 + 250 * hash(i, this.n, 5) ** 1.6, life = 0.2 + 0.3 * hash(i, this.n, 7), thick = hash(i, this.n, 9) > 0.55; if (t > life) continue;
      for (let j = 0; j < 7; j++) { const u = Math.max(0, t - j * 0.006), x = Math.round(w / 2 + Math.cos(a) * v * u), y = Math.round(w * 0.6 + Math.sin(a) * v * u + 330 * u * u), c = COLD[j > 4 || t > life * 0.75 ? 2 : 3]; for (const [p, q] of thick ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]) if (x + p >= 0 && x + p < w && y + q >= 0 && y + q < w) px[(y + q) * w + x + p] = c; }
    }
    this.sheet.put();
  }
}

export async function joins(ui, { of, whole, place = 'bag', asks = false, makes = null, turned = false }) {
  const { clock, texts, bag } = ui, el = ui.open('join'), { flat } = ui, tight = ui.vh < 700, dark = night(ui, el, flat ? 1.2 : 0.62), prints = new Prints(ui.base + 'ui/'); el.quiet = () => true; ui.hangs(true);
  let over = false, answer; const done = new Promise((ok) => { answer = ok; }); el.onclose = () => { over = true; ui.hangs(false); answer(null); };
  if (turned) dark(1); else { dark(0); clock.run(0.3, dark, { by: ui.ease.out }); } await Promise.all([prints.load(), ui.fonts]); if (over) return done;

  const { dot } = grid, W = flat ? ui.vw * 0.5 : ui.vw, top = ui.safe.t + (flat ? 16 : tight ? 56 : 84), low = flat ? ui.vh - ui.safe.b - 16 : ui.vh * (tight ? 0.6 : 0.58), mid = flat ? ui.safe.l + (ui.vw - ui.safe.l) * 0.26 : W / 2, x0 = flat ? ui.vw * 0.5 : 0, R = Math.min(W * 0.27, 116, (low - top) * 0.3), brews = !!makes, cy = top + (low - top) * (flat ? 0.5 : brews ? (tight ? 0.4 : 0.34) : 0.47), size = Math.round(Math.min(W * 0.33, 138, R * (brews ? 1.02 : 1.24)) / dot);
  const all = of.map((t, i) => { const how = spotOf(t, i), [x, y] = how.at || [0, 0], view = new Print(prints.icon(t, size)), o = { t, view, how, x: mid + x * R, y: cy + y * R, age: turned ? RISE : -0.1 * i, state: 'in', beat: i * 2.1, gain: 1.1 }; view.el.style.opacity = 0; el.append(view.el); return o; });
  const big = new (brews ? Print : Burns)(prints.icon(whole, Math.round(Math.min(W * 0.56, 250, low - top - (flat ? 20 : tight ? 66 : 84)) / dot))), sparks = new Sparks(), name = new Word(wordsOf(texts, whole).name, { face: 'small', size: tight ? 28 : 32, seed: 7, width: W - 36 }), says = new Say(wordsOf(texts, whole).effect, 'effect'), words = document.createElement('div'), box = document.createElement('div');
  const by = flat ? cy : Math.min(cy, top + big.h / 2 + 4), under = flat ? ui.vh * 0.27 : by + big.h / 2 + 4; big.el.style.opacity = 0; el.append(big.el, sparks.el); sparks.el.style.transform = `translate(${mid - sparks.size / 2}px,${cy - 14 - sparks.size * 0.6}px)`; name.el.classList.add('at'); name.el.style.cssText = `left:${flat ? x0 + W / 2 : mid}px;top:${under}px;transform:translateX(-50%)`; name.set(0); el.append(name.el); words.className = 'at told'; box.className = 'said'; box.append(says.el); words.append(box); if (flat) words.style.left = `${x0}px`; words.style.top = `${under + name.sheet.h * name.sheet.dot + 2}px`; el.append(words); says.set(0);
  const keep = plate(ui, texts.UI.keep, () => goes(), { how: 'keep', main: true, wide: 176 }), ask = asks && [plate(ui, texts.UI.brew, () => together(), { how: 'brew', main: true, wide: 156 }), plate(ui, texts.UI.leave, () => ends(), { how: 'leave', wide: 156 })], foot = document.createElement('div'), c = { ink: 0, show(k) { this.ink = k; foot.style.opacity = k; foot.style.pointerEvents = k > 0.5 ? '' : 'none'; } }; foot.className = 'ways3'; foot.style.cssText = `left:${x0}px;bottom:auto;top:${Math.round(ui.vh * (flat ? 0.68 : tight ? 0.8 : 0.76))}px`; if (ask) foot.append(...ask); else if (!brews) foot.append(keep); c.show(0); el.append(foot);

  // ---- time
  let t = 0, idle = 0, sure = !asks, joined = -1, struck = 0, state = 'waits', since = 0, drawn = -1; const at = (v, x, y, k, a, turn = 0) => { v.el.style.opacity = clamp(a).toFixed(2); v.el.style.transform = `translate(${(x - v.w / 2).toFixed(1)}px,${(y - v.h / 2).toFixed(1)}px) scale(${k.toFixed(3)}) rotate(${turn.toFixed(1)}deg)`; };
  // This one goes to the others.
  function sends(o) { if (o.state !== 'here') return; o.state = 'go'; o.t0 = 0; o.x0 = o.px; o.y0 = o.py; idle = 0; ui.buzz(8); handled(ui, o.t, 0.5); if (!sure) together(); }
  const together = () => { if (state !== 'waits' || sure) return; sure = true; idle = ALONE; c.show(0); };
  const strikes = () => { struck++; if (brews) { ui.sound('ui_tick', { gain: 0.5, rate: struck > 1 ? 1.5 : 1.8 }); ui.buzz(6); return; } sparks.go(); ui.audio?.stuff?.('strike', { dur: 0.3, gain: 0.5, rate: struck > 1 ? 1.06 : 0.94 }); ui.buzz(6); };
  function takes() {
    if (brews) { const p = makes(); if (!p) { ends(); return; } place = p; state = 'burns'; since = 0; ui.sound('light_in', { gain: 0.4 }); ui.buzz([10, 30, 18]); if (!asks) { clock.run(0.4, (k) => name.set(k)); clock.run(0.4, (k) => says.set(k)); } return; }
    state = 'burns'; since = 0; ui.sound('fire_ignite', { gain: 0.55, rate: 0.95 }); ui.buzz([10, 30, 18]); clock.run(0.4, (k) => name.set(k), { delay: 0.3 }); clock.run(0.4, (k) => says.set(k), { delay: 0.45 }); clock.run(0.4, (k) => c.show(k), { delay: 0.9 }); }
  // To where he will find it.
  function goes() { if (state !== 'burns' || since < 0.5) return; state = 'goes'; since = 0; ui.buzz(10); handled(ui, whole, 0.6); const ink = c.ink; clock.run(0.16, (k) => { name.set(1 - k); box.style.opacity = 1 - k; c.show(ink * (1 - k)); }); }
  clock.add((dt) => {
    if (!el.isConnected || over) return false; t += dt; since += dt; sparks.step(dt);
    for (const o of all) {
      o.age += dt; if (o.age < 0 || o.state === 'gone') continue;
      if (o.state === 'in') { const k = clamp(o.age / RISE), s = out(k); if (!o.seen) { o.seen = true; if (!turned) ui.sound('page_touch', { gain: 0.22, rate: 1.2 + o.beat * 0.05 }); } o.px = bag.x + (o.x - bag.x) * s; o.py = bag.y + (o.y - bag.y) * s; at(o.view, o.px, o.py, 0.18 + 0.82 * s, k * 3); o.view.light(1.3 - 0.2 * k); if (k >= 1) o.state = 'here'; continue; }
      if (o.state === 'here') { o.px = o.x; o.py = o.y + Math.sin(t * 1.9 - o.beat) * 2; at(o.view, o.px, o.py, 1, 1); o.view.light(1.1 + 0.1 * Math.sin(t * 1.9 - o.beat)); continue; }
      const [hx, hy] = o.how.heap || [0, 0], { small } = o.how, kick = o.t.id === 'flint' && sparks.t < 0.14 ? 9 * (1 - sparks.t / 0.14) : 0; if (o.state === 'go') { o.t0 += dt; const k = clamp(o.t0 / GOES), s = k * k * (3 - 2 * k); o.px = o.x0 + (mid + hx - o.x0) * s; o.py = o.y0 + (cy + hy - o.y0) * s; at(o.view, o.px, o.py, 1 - (1 - small) * s, small < 0.5 ? Math.min(1, (1 - s) * 4) : 1); if (k >= 1) { o.state = 'there'; ui.buzz(12); handled(ui, o.t, 0.9); } } else if (joined >= TAKES) { o.state = 'gone'; o.view.el.remove(); } else { at(o.view, o.px, o.py + kick, small, small < 0.5 ? 0 : 1); o.view.light(1.05 + (sparks.t < 0.1 ? 0.7 : 0)); }
    }
    if (state === 'waits') { if (all.every((o) => o.state !== 'in') && sure && (idle += dt) > ALONE) { const o = all.find((q) => q.state === 'here'); if (o) { sends(o); idle = ALONE - NEXT; } } if (all.every((o) => o.state === 'there')) { state = 'joins'; joined = 0; } }
    else if (state === 'joins') { joined += dt; if (struck < STRIKES.length && joined > STRIKES[struck]) strikes(); if (joined >= TAKES) takes(); } else if (joined >= 0) joined += dt;
    if (state === 'burns') { const k = clamp(since / FLASH); if (brews) { big.light(1.1 + 1.3 * (1 - k) ** 2); if (since > STAYS) goes(); } else if (t - drawn > LIVE) { drawn = t; big.draw(1.12 + 1.3 * (1 - k) ** 2, t); } at(big, mid, by + (cy - by) * (1 - out(k)), 0.72 + 0.28 * (1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2), 1); }
    else if (state === 'goes') { const k = clamp(since / GO), s = k * k * (1.6 - 0.6 * k), b = his(ui, place, () => bag); at(big, mid + (b.x - mid) * s, by + (b.y - by) * s - Math.sin(Math.PI * k) * 24, 1 + (30 / big.w - 1) * s, k > 0.86 ? 1 - (k - 0.86) / 0.2 : 1); if (k >= 1) { if (place.startsWith('bag')) bag.bump(1); ui.buzz(14); ends(); } }
  });
  const near = (e) => { let best = null, bd = R * 0.95; for (const o of all) { const d = Math.hypot(xOf(e) - o.px, yOf(e) - o.py); if (o.state === 'here' && d < bd) { bd = d; best = o; } } return best; };
  el.addEventListener('pointerdown', (e) => { if (over || e.isPrimary === false) return; ui.audio?.unlock?.(); if (state === 'burns') { goes(); return; } const o = near(e); if (o) sends(o); });
  if (asks) { const late = (v) => ({ delay: turned ? 0 : v }), long = turned ? 0.02 : 0.4; clock.run(long, (k) => name.set(k), late(0.35)); clock.run(long, (k) => says.set(k), late(0.45)); clock.run(long, (k) => { if (!sure) c.show(k); }, late(0.55)); }
  el.keys = { ok: () => { const o = all.find((q) => q.state === 'here'); if (o) sends(o); else goes(); }, no: () => (asks && state === 'waits' ? !sure && ends() : goes()) }; el.refit = () => turns(); el.state = { all, get now() { return state; }, spot: (id) => { const o = all.find((q) => q.t.id === id); return o ? [o.px, o.py] : [mid, by]; } };

  // The phone is turned: as long as they are apart, they are laid out again. Once they are one thing it is his already.
  function turns() { if (over) return; if (state === 'burns' || state === 'goes') { ends(); return; } over = true; el.onclose = null; ui.hangs(false); ui.close(el); answer(joins(ui, { of, whole, place, asks: asks && !sure, makes, turned: true })); }
  async function ends() { if (over) return; el.style.pointerEvents = 'none'; await clock.run(0.24, (k) => dark(1 - k)); if (over) return; over = true; el.onclose = null; ui.hangs(false); ui.close(el); answer(null); }
  return done;
}
