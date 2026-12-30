import { xOf, yOf } from '../core/glass.js';
import { Sheet, COLD, grid, level, noise } from './press.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { Prints } from './prints.js';
import { Plate, RATIO } from './plate.js';
import { outline } from './bag.js';
import { brief as short_, tells } from './gauges.js';
import { nails } from './nails.js';
import { rankOf } from '../data/rank.js';
import { plate as iron } from './closer.js';
import { swaps as chooses } from './swap.js';
import { handled, wordsOf } from './stuff.js';
import { RELICS } from '../data/relics.js';
import { POOR, WEAPONS } from '../data/weapons.js';

// What he has found comes up, large, in the middle of the picture, and waits for him. Two plates of iron under it say what he can do: keep it, or not. A touch on the thing keeps it too, and a stroke upwards throws it away.
//
//   await ui.take({ items, from, to, finds, keep, leave })
//     items          [{ kind, id }]    one thing, or all that was in a chest
//     from(), to()   where they come from and where the man is on the screen, in css px: the picture behind still moves
//     finds(t)       { place, out }: where it would go, and the weapon he would let go of for it. null: he has no room left
//     beside(t)      what he has now of the same kind, to compare it with, when it takes the place of nothing
//     swaps(t)       [{ t, place }]: what he can let go of for it when he has no room left. He is asked which one (swap.js)
//     keep(t, give)  it is his, in the place of give if he has chosen one. Called when it has reached him. False: there was no room after all
//     leave(t)       he does not want it
//   Turned on its side: a thing alone is on the left, its words and the two plates on the right. More: all in one row. When the phone is turned, what is still there is shown again, in its place (turned).
//   -> 'bag' when he wants to look into his bag first. Else nothing: all of it is settled, or he has had enough
const INK = [0, 0x7a0c0b0b, 0xc80c0b0b, 0xf00c0b0b], RISE = 0.52, LATE = 0.12, FLASH = 0.09, GO = 0.32, UP = 0.3, TAP = 10, FAR = 74, FLICK = 0.55, WAIT = 0.3, PLATE = 58, NAILS = 14;          // seconds; css px: a finger that has only touched, one that has thrown; px/ms
const PLATED = (t) => (t.kind === 'relic' && t.id in RELICS) || (t.kind === 'weapon' && t.id in WEAPONS && !POOR.includes(t.id));                                                 // somebody has engraved them on a plate of their own
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t), out = (t) => 1 - (1 - t) ** 3;

// Black above, where one reads, and at the very bottom, where the hands are. Between them, the man.
export function night(ui, el, low) {
  const s = new Sheet(Math.ceil(ui.vw / grid.dot), Math.ceil(ui.vh / grid.dot)), f = new Uint8Array(s.w * s.h); s.canvas.classList.add('sheet'); el.append(s.canvas);
  for (let y = 0, i = 0; y < s.h; y++) for (let x = 0; x < s.w; x++, i++) { const e = Math.abs(x / s.w - 0.5) * 2, n = (noise(x / 34, y / 22, 6) - 0.5) * 0.12, v = y / s.h - e * e * 0.05 + n; f[i] = 250 * Math.max(soft(clamp((low + 0.07 - v) / 0.2)), 0.94 * soft(clamp((y / s.h + n * 0.5 - 0.83) / 0.09))); }
  return (k) => { const { w, h, px } = s; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) px[i] = INK[level(x, y, (f[i] * k) | 0)]; s.put(); };
}

// Where on the screen what he keeps goes: his bag, the corner of what he uses fast, or himself.
export const his = (ui, p, to) => (p.startsWith('bag') ? { x: ui.bag.x, y: ui.bag.y } : p.startsWith('quick') ? { x: ui.hand(ui.vw - ui.far - 30), y: ui.safe.t + 42 } : to());

// The engraving of a thing, alone.
export class Print {
  constructor(s) { this.s = s; this.sheet = new Sheet(s.w + 4, s.h + 4); this.el = this.sheet.canvas; this.el.classList.add('at', 'print'); this.w = this.sheet.w * grid.dot; this.h = this.sheet.h * grid.dot; this.was = -1; }
  light(gain) {
    const g = Math.round(gain * 12) / 12; if (g === this.was) return; this.was = g; const { s, sheet } = this, { px, w: W, h: H } = sheet; px.fill(0);
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = y * s.w + x; if (s.m[i] > 90) px[(y + 2) * W + x + 2] = COLD[level(x, y, Math.min(255, s.t[i] * g) | 0)] || 0xff0d0c0c; } outline(px, W, H); sheet.put();
  }
}
// The same thing on its framed plate.
class Framed {
  constructor(plate) { this.plate = plate; this.el = plate.el; this.el.classList.add('print'); this.w = plate.css; this.h = plate.h * grid.dot; plate.set(1, 1); }
  light(gain) { this.plate.set(1, gain); }
}

export async function take(ui, { items, from, to, finds, keep, leave, beside = null, swaps = () => [], turned = false, asks = null }) {
  if (!items.length) return null;
  const { clock, texts, bag } = ui, T = texts.UI, el = ui.open('take'), one = items.length === 1, { flat } = ui, tight = ui.vh < 700, plated = one && PLATED(items[0]), dark = night(ui, el, flat ? 1.2 : 0.6), prints = new Prints(ui.base + 'ui/'), plate = plated ? new Plate(ui.base + 'ui/', items[0].id) : null; el.quiet = () => true; ui.hangs(true);
  let over = false, answer; const done = new Promise((ok) => { answer = ok; }); el.onclose = () => { over = true; ui.hangs(false); answer(null); };
  if (turned) dark(1); else { dark(0); clock.run(0.3, dark, { by: ui.ease.out }); } await Promise.all([prints.load(), ui.fonts, plate?.load()]); if (over) return done;

  // ---- where they wait. One: as large as it can be, its words under it. More: each weapon on its side on its own line, the rest two by two
  const { dot } = grid, W = ui.vw, top = ui.safe.t + (tight ? 66 : 78), low = ui.vh * (tight ? 0.63 : 0.6), mid = W / 2, all = [], wide = Math.min(W - 16, 420) / 2, word = (t, w, size) => new Word(wordsOf(texts, t).name, { face: 'small', size, seed: t.id.length + 2, width: w });
  const make = (t, view, x, y, name, under, half, tell = null) => { const o = { t, view, tell, x, y, name, half, px: x, py: y, vx: 0, vy: 0, nail: !one && name ? nails(ui, t, { word: false }) : null, size: 0.16, turn: 0, alpha: 0, gain: 1, state: 'in', age: turned ? RISE : -LATE - all.length * 0.1, beat: all.length * 0.9 }; if (name) { name.el.classList.add('at'); name.el.style.cssText = `left:${x}px;top:${under}px;transform:translateX(-50%)`; el.append(name.el); if (o.nail) { o.nail.set(0); o.nail.el.classList.add('at'); o.nail.el.style.cssText = `left:${x}px;top:${under + name.sheet.h * name.sheet.dot - 1}px;transform:translateX(-50%);opacity:0`; el.append(o.nail.el); } if (tell) tell.style.cssText += `;left:${x}px;top:${under + name.sheet.h * name.sheet.dot + (o.nail?.rank ? NAILS : 0) + 1}px`; } view.el.style.opacity = 0; el.append(view.el); all.push(o); return o; };
  const words = document.createElement('div'); words.className = 'at told'; el.append(words);
  // Its words, all of them. One thing alone: they come first, and the picture has what is left above his hands. On a small screen what it looks like is not said when that would leave nothing to see of it.
  const under = ui.vh - ui.safe.b - PLATE - (tight ? 34 : 60), box = (t, short) => {
    const w = wordsOf(texts, t), f = finds(t), o = document.createElement('div'), says = [], add = (text, cls) => { if (!text) return; const s = new Say(text, cls); o.append(s.el); says.push(s); }; o.className = 'said'; const nail = one && nails(ui, t), more = one ? tells(ui, t, f?.out || beside?.(t), !f?.out) : null; if (nail) o.append(nail.el); if (!short || (!w.effect && !flat)) add(w.line, ''); if (!more || more.says) add(w.effect, 'effect'); if (f?.out && one && !swaps(t).length) add(texts.fill(T.swap, { name: wordsOf(texts, f.out).name }), 'swap');
    const g = more?.el; if (g) o.append(g); return { el: o, says, g, nail };
  };
  let brief = false; const ends_ = (y) => clamp(y, ui.vh * 0.6, ui.vh - ui.safe.b - PLATE - (tight ? 20 : 48)), high_ = (t, short) => { const b = box(t, short); for (const s of b.says) s.set(1); words.append(b.el); const h = b.el.offsetHeight; b.el.remove(); return h; };
  if (one && flat) {
    const [t] = items, x = ui.safe.l + (W - ui.safe.l - ui.safe.r) * 0.27, x0 = W * 0.47, wide_ = W - ui.safe.r - 10 - x0, room = ui.vh - ui.safe.t - ui.safe.b - 28, arm = t.kind === 'weapon', view = plated ? new Framed(plate.fit(Math.min(W * 0.36, 300, room / RATIO))) : new Print(prints.icon(t, Math.round(Math.min(W * 0.36, arm ? 300 : 230, room) / dot)));
    words.style.left = `${x0}px`; words.style.right = 'auto'; words.style.width = `${wide_}px`; const name = word(t, wide_ - 10, 30), high = name.sheet.h * name.sheet.dot, from_ = ui.safe.t + 58, left = ui.vh - ui.safe.b - 16 - PLATE - 16 - from_ - high; brief = high_(t, false) > left;
    const y0 = from_ + Math.max(0, (left - high_(t, brief)) * 0.4); make(t, view, x, ui.safe.t + 14 + room / 2, name, y0, Math.max(view.w / 2, 70)); name.el.style.left = `${x0 + wide_ / 2}px`; words.style.top = `${y0 + high + 2}px`;
  } else if (one) {
    const [t] = items, arm = t.kind === 'weapon', left = (h) => under - top - h - (tight ? 46 : 58), all_ = left(high_(t, false)); brief = all_ < 170; const room = Math.max(90, Math.min(low - top - (tight ? 84 : 118), brief ? left(high_(t, true)) : all_)), css = plated ? Math.min(W * 0.58, 262, room / RATIO) : Math.min(arm ? W * 0.66 : W * 0.46, arm ? 300 : 206, room), view = plated ? new Framed(plate.fit(css)) : new Print(prints.icon(t, Math.round(css / dot)));
    const name = word(t, W - 36, tight ? 28 : 32), high = view.h + name.sheet.h * name.sheet.dot + (tight ? 62 : 84), y0 = top + Math.max(0, Math.min((low - top - high) * 0.55, (brief ? left(high_(t, true)) : all_) - room)); make(t, view, mid, y0 + view.h / 2, name, y0 + view.h + (plated ? 10 : 4), Math.max(view.w / 2, 70)); words.style.top = `${y0 + view.h + name.sheet.h * name.sheet.dot + (plated ? 10 : 4) + 2}px`;
  } else {
    const arms = items.filter((t) => t.kind === 'weapon'), small = items.filter((t) => t.kind !== 'weapon'), rows = flat ? [items] : arms.map((t) => [t]); while (!flat && small.length) rows.push(small.splice(0, 2)); const each = flat ? Math.min((W - ui.safe.l - ui.safe.r - 24) / items.length, 210) : wide, room = (flat ? ui.vh - ui.safe.b - PLATE - 70 : low) - top - (flat ? 0 : tight ? 40 : 54), gap = tight ? 4 : 10;
    const known = new Map(), told_ = (t, w) => { if (!known.has(t)) { const e = short_(ui, t, finds(t)?.out || beside?.(t)); e.classList.add('at'); e.style.cssText = `width:${w}px;transform:translateX(-50%);opacity:0`; el.append(e); known.set(t, { el: e, h: e.offsetHeight }); } return known.get(t); };
    const plan = (k, real) => {
      let y = top; const n = Math.round((Math.min(each * 0.72, flat ? 190 : 136) * k) / dot);
      for (const row of rows) {
        const arm = !flat && row[0].kind === 'weapon', a = arm && prints.d.arms[row[0].id], s = row.map((t) => (arm ? prints.laid(t, (clamp(a.h * 0.72, W * 0.5, Math.min(W * 0.86, 400)) * (0.35 + 0.65 * k)) / dot / a.h) : prints.icon(t, n))), high = Math.max(...s.map((q) => q.h)) * dot, names = row.map((t) => word(t, arm ? W * 0.9 : each - 6, tight ? 24 : 27)), says = row.map((t) => told_(t, arm ? W * 0.9 : each - 10)), under = Math.max(...names.map((w, i) => w.sheet.h * w.sheet.dot + says[i].h + (rankOf(row[i]) ? NAILS : 0))) + 2;
        if (real) row.forEach((t, i) => { const x = mid + (i - (row.length - 1) / 2) * each; make(t, new Print(s[i]), x, y + high / 2, names[i], y + high + 1, arm ? W / 2 : each / 2, says[i].el); }); y += high + under + gap;
      }
      return y;
    };
    let k = 1, end = plan(1); for (let n = 0; n < 4 && end - top > room; n++) { k = Math.max(0.42, k * ((room / (end - top)) * 0.985)); end = plan(k); } const down = Math.max(0, (room - (end - top)) * 0.45); plan(k, true); for (const o of all) { o.y += down; o.py = o.y; for (const e of [o.name.el, o.nail.el, o.tell]) e.style.top = `${parseFloat(e.style.top) + down}px`; } words.style.top = `${end + down - gap + 6}px`;
  }

  // ---- what one can do: two plates of iron, right under what is said of the thing. The gestures do the same.
  const foot = document.createElement('div'), beside_ = one && flat, wideAs = Math.min(176, ((beside_ ? W * 0.53 - ui.safe.r : W) - 42) / 2), c = [one ? iron(ui, T.keep, () => keeps(all[0]), { how: 'keep', main: true, wide: wideAs }) : iron(ui, T.all, () => keepsAll(), { how: 'keep', main: true, wide: wideAs }), one ? iron(ui, T.away, () => throws(all[0]), { how: 'away', wide: wideAs }) : iron(ui, T.leave, () => ends(), { how: 'leave', wide: wideAs })];
  foot.className = 'ways3'; foot.append(...c); foot.style.cssText = `${beside_ ? `left:47%;right:${ui.safe.r + 10}px;` : ''}bottom:auto;top:${beside_ ? Math.min(ui.vh - ui.safe.b - 14 - PLATE, parseFloat(words.style.top) + high_(items[0], brief) + 16) : ends_(one ? parseFloat(words.style.top) + high_(items[0], brief) + (tight ? 14 : 26) : 1e9)}px;opacity:0`; el.append(foot); let shown = 0; const show = (k) => { shown = k; foot.style.opacity = k; }; clock.run(0.3, show, { delay: turned ? 0 : one ? 0.35 : 0.6 });
  // The very first time, a thumbprint shows it, and a few words under the plates, or above them when there is no room.
  if (!turned) clock.wait(one ? 1.1 : 1.3 + items.length * 0.1).then(() => { const o = all.find((q) => q.state === 'here'); if (!over && o) ui.teaches('loot', () => (o.state === 'here' ? { x: o.x, y: o.y } : null), { host: el, foot, left: one && flat }); });
  // A finger has touched nothing: here is what it can do.
  const nudge = () => { c.forEach((b) => b.onlit(true)); clock.wait(0.22).then(() => c.forEach((b) => b.onlit(false))); };

  // ---- its words
  let told = null; const tell = (t, line = null) => {
    if (told?.t === t && !line) return; const old = told; told = null; if (old) clock.run(0.1, (k) => { old.el.style.opacity = 1 - k; }).then(() => old.el.remove()); if (!t) return;
    const b = line ? { el: Object.assign(document.createElement('div'), { className: 'said' }), says: [new Say(line, 'effect')] } : box(t, brief), { says: lines, g, nail } = b; if (nail) { if (turned) nail.set(1); else nail.drive(); } if (line) b.el.append(lines[0].el); if (g) { g.style.opacity = 0; clock.run(0.3, (k) => { g.style.opacity = k; }, { delay: 0.2 }); } words.append(b.el); told = { t: line ? null : t, el: b.el };
    lines.forEach((s, i) => clock.run(0.34, (k) => s.set(k), { delay: 0.04 + i * 0.1 }));
  };

  // ---- what becomes of them
  const left = () => all.filter((o) => o.state === 'here' || o.state === 'in' || o.state === 'held').length, hide = (o) => { const ink = o.name.ink; clock.run(0.14, (k) => { o.name.set(ink * (1 - k)); if (o.nail) o.nail.el.style.opacity = 1 - k; if (o.tell) o.tell.style.opacity = 1 - k; }); };
  let asking = null;
  async function asks_(o) {
    if (over || asking) return; asking = o; o.state = 'here'; finger = null; const l = swaps(o.t), arm = o.t.kind === 'weapon', give = await chooses(ui, el, { t: o.t, list: l.map((q) => q.t), title: arm ? T.arms : T.packed, first: arm ? l[0].t : null }); if (over) return; asking = null;
    if (give) { o.give = give; o.goes = l.find((q) => q.t === give).place; keeps(o); }
  }
  function keeps(o) {
    if (over || asking || !['here', 'held'].includes(o.state)) return; if (!o.give && swaps(o.t).length) return asks_(o); const f = o.give ? { place: o.t.kind === 'weapon' ? 'held' : o.goes } : finds(o.t); if (!f) { refuses(o); return; }
    o.state = 'go'; o.t0 = 0; o.place = f.all ? 'bag' : f.place; o.x0 = o.px; o.y0 = o.py; hide(o); ui.buzz(10); handled(ui, o.t, 0.6); if (one) tell(null);
  }
  // One after the other, as long as there is room.
  async function keepsAll() { for (const o of all) { if (over) return; if (o.state !== 'here') continue; await keeps(o); if (over || o.state === 'here') return; await clock.wait(FLASH + GO + 0.06); } }
  // No room. It stays where it is, and his bag shows that it is full.
  function refuses(o) { o.state = 'here'; o.no = 0.42; ui.buzz([6, 40, 6]); bag.bump(-0.5); ui.sound('ui_tick', { gain: 0.6, rate: 0.6 }); tell(o.t, ui.who?.sworn?.(o.t) || T.bag); }
  function throws(o, v = 0) {
    if (over || !['here', 'held'].includes(o.state)) return; o.state = 'up'; o.t0 = 0; o.x0 = o.px; o.y0 = o.py; o.v = Math.max(1050, -v * 1000); o.spin = (o.vx || (Math.random() - 0.5) * 60) > 0 ? 50 : -50; hide(o); ui.buzz(8); ui.audio?.stuff?.('cloth', { dur: 0.22, gain: 0.34, rate: 1.9 }); if (one) tell(null); leave(o.t);
  }
  const settled = () => { if (!over && !all.some((o) => o.state !== 'done')) ends(); };
  function lands(o) {
    if (keep(o.t, o.give) === false) { o.give = null; refuses(o); clock.run(0.2, (k) => { o.name.set(k); if (o.nail) o.nail.el.style.opacity = k; if (o.tell) o.tell.style.opacity = k; }); return; }
    o.state = 'done'; o.view.el.remove(); handled(ui, o.t); ui.buzz(14); if (o.place.startsWith('bag')) bag.bump(1); if (!one) { tell(o.t, wordsOf(texts, o.t).line); for (const q of all) if (q.tell && q.state === 'here') q.tell.replaceChildren(...short_(ui, q.t, finds(q.t)?.out || beside?.(q.t)).childNodes); } settled();
  }

  // ---- time
  let finger = null, t = 0; const pose = (o) => { o.view.light(o.gain); o.view.el.style.opacity = clamp(o.alpha).toFixed(2); o.view.el.style.transform = `translate(${(o.px - o.view.w / 2).toFixed(1)}px,${(o.py - o.view.h / 2).toFixed(1)}px)${o.size === 1 && !o.turn ? '' : ` scale(${o.size.toFixed(3)}) rotate(${o.turn.toFixed(1)}deg)`}`; };
  clock.add((dt) => {
    if (!el.isConnected) return false; t += dt; const a = from(), aim = finger?.o;
    for (const o of all) {
      o.age += dt; if (o.state === 'done' || o.age < 0) continue;
      if (o.state === 'in') {
        const k = clamp(o.age / RISE), s = out(k); if (!o.seen) { o.seen = true; if (!turned) ui.sound('page_touch', { gain: 0.24, rate: 1.2 + o.beat * 0.07 }); } o.px = a.x + (o.x - a.x) * s; o.py = a.y + (o.y - a.y) * s; o.size = 0.16 + 0.84 * (1 + 1.9 * (k - 1) ** 3 + 0.9 * (k - 1) ** 2); o.alpha = k * 4; o.gain = 1.3 - 0.2 * k; if (k >= 1) { o.state = 'here'; o.size = 1; o.vx = o.vy = 0; o.born = t; if (one) tell(o.t); else if (o.nail) { if (turned) o.nail.set(1); else o.nail.drive(); } } pose(o);
        if (o.name) o.name.set(clamp((o.age - RISE * 0.5) / (RISE * 0.5)), 1); if (o.tell) o.tell.style.opacity = clamp((o.age - RISE * 0.6) / 0.2); continue;
      }
      if (o.state === 'go') {
        o.t0 += dt; if (o.t0 < FLASH) { const k = o.t0 / FLASH; o.size = 1 + 0.12 * k; o.gain = 1.1 + 0.9 * k; pose(o); continue; }
        const k = clamp((o.t0 - FLASH) / GO), s = k * k * (1.6 - 0.6 * k), b = his(ui, o.place, to); o.px = o.x0 + (b.x - o.x0) * s; o.py = o.y0 + (b.y - o.y0) * s - Math.sin(Math.PI * k) * 26; o.size = 1.12 + (Math.min(0.24, 30 / o.view.w) - 1.12) * s; o.gain = 2 - 0.6 * k; o.alpha = k > 0.86 ? 1 - (k - 0.86) / 0.2 : 1; pose(o); if (k >= 1) lands(o); continue;
      }
      if (o.state === 'up') { o.t0 += dt; const k = clamp(o.t0 / UP); o.py = o.y0 - o.v * o.t0; o.px = o.x0 + o.vx * 0.2 * k; o.turn = o.spin * k; o.size = 1 - 0.35 * k; o.alpha = 1 - k * k; pose(o); if (k >= 1) { o.state = 'done'; o.view.el.remove(); ui.sound('step_grass', { gain: 0.32, rate: 0.7 }); settled(); } continue; }
      // It hangs from the finger, or in the air.
      const held = o.state === 'held', bob = held ? 0 : Math.sin(t * 1.9 - o.beat) * 1.8, gx = held ? finger.tx : o.x, gy = held ? finger.ty : o.y + bob, K = held ? 900 : 260, C = held ? 48 : 24, d = Math.min(dt, 0.034);
      o.vx += ((gx - o.px) * K - o.vx * C) * d; o.vy += ((gy - o.py) * K - o.vy * C) * d; o.px += o.vx * d; o.py += o.vy * d; if (o.no > 0) o.no = Math.max(0, o.no - dt); const up = held ? clamp(-(o.py - o.y) / FAR) : 0;
      o.size += ((held ? 1.06 - 0.12 * up : 1) - o.size) * Math.min(1, dt * 16); if (Math.abs(o.size - 1) < 0.004 && !held) o.size = 1; o.turn = held ? clamp(o.vx * 0.012, -9, 9) : Math.abs(o.turn) < 0.2 ? 0 : o.turn * (1 - Math.min(1, dt * 12)); o.gain = 1.1 + (held ? 0.35 * (1 - up) - 0.25 * up : 0.08 * Math.sin(t * 1.9 - o.beat)); o.alpha = 1; const x = o.px; if (o.no) o.px += Math.sin(o.no * 52) * 9 * (o.no / 0.42); pose(o); o.px = x;
    }
    if (finger && aim) { const up = clamp((finger.y - finger.ly) / FAR); if (up >= 1 !== !!finger.past) { finger.past = up >= 1; if (one) c[1].onlit(finger.past); ui.buzz(finger.past ? 9 : 4); } }
  });

  // ---- a finger on one of them
  const hit = (e) => { let best = null, bd = 1e9; for (const o of all) { if (o.state !== 'here') continue; const x = Math.abs(xOf(e) - o.x), y = yOf(e) - o.y, h = o.view.h / 2; if (x > o.half + 6 || y < -h - 14 || y > h + 34 + (o.tell?.offsetHeight || 0)) continue; const d = Math.hypot(x, y); if (d < bd) { bd = d; best = o; } } return best; };
  el.addEventListener('pointerdown', (e) => {
    if (over || finger || e.isPrimary === false) return; ui.audio?.unlock?.(); const o = hit(e); if (!o) { if (t > 0.8 && !e.target.closest?.('button')) nudge(); return; } if (t - (o.born ?? 0) < WAIT * (one ? 1 : 0.4)) return;
    o.state = 'held'; finger = { o, id: e.pointerId, x: xOf(e), y: yOf(e), lx: xOf(e), ly: yOf(e), at: e.timeStamp, v: 0, far: 0, tx: o.x, ty: o.y - 3 }; try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } ui.buzz(6); ui.sound('ui_tick', { gain: 0.45 }); if (!one) tell(o.t);
  });
  el.addEventListener('pointermove', (e) => { const f = finger; if (!f || e.pointerId !== f.id) return; const dx = xOf(e) - f.x, dy = yOf(e) - f.y, ms = Math.max(1, e.timeStamp - f.at); f.v = f.v * 0.4 + ((yOf(e) - f.ly) / ms) * 0.6; f.lx = xOf(e); f.ly = yOf(e); f.at = e.timeStamp; f.far = Math.max(f.far, Math.hypot(dx, dy)); f.tx = f.o.x + dx * (dy < 0 ? 0.8 : 0.3); f.ty = f.o.y - 3 + (dy < 0 ? dy : dy * 0.25); });
  const lets = (e) => { const f = finger; if (!f || e.pointerId !== f.id) return; finger = null; if (one) c[1].onlit(false); const { o } = f, dy = f.ly - f.y; if (o.state !== 'held') return; if (e.type === 'pointerup' && f.far < TAP) keeps(o); else if (e.type === 'pointerup' && (dy < -FAR || (f.v < -FLICK && dy < -24))) throws(o, f.v); else { o.state = 'here'; } };
  el.addEventListener('pointerup', lets); el.addEventListener('pointercancel', lets);

  const next = () => all.find((o) => o.state === 'here'); el.keys = { ok: () => { const o = next(); if (o) keeps(o); }, no: () => { const o = next(); if (o && one) throws(o); else ends(); } }; el.refit = () => turns(); el.onbag = () => ends('bag'); el.state = { all, ways: c, spot: (id) => { const o = all.find((q) => q.t.id === id); return [o.x, o.y]; } };

  // The phone is turned: what was on its way has arrived, and the rest is there, where it has to be now.
  function turns() {
    if (over) return; over = true; for (const o of all) if (o.state === 'go') { o.state = 'done'; keep(o.t, o.give); }
    const rest = all.filter((o) => o.state !== 'done' && o.state !== 'up').map((o) => o.t); el.onclose = null; ui.hangs(false); ui.close(el); answer(take(ui, { items: rest, from, to, finds, keep, leave, beside, swaps, turned: true, asks: asking?.t }));
  }

  if (asks) clock.wait(RISE + 0.05).then(() => { const o = all.find((q) => q.t === asks && q.state === 'here'); if (o) asks_(o); });          // he was choosing when it was turned

  // What is left goes back to where it was.
  async function ends(how = null) {
    if (over) return; over = true; finger = null; el.style.pointerEvents = 'none'; tell(null); for (const o of all) if (o.state === 'go') { o.state = 'done'; o.view.el.remove(); if (keep(o.t, o.give) !== false && o.place.startsWith('bag')) bag.bump(1); }
    const rest = all.filter((o) => o.state !== 'done' && o.state !== 'up'), a = from(), ink = shown; rest.forEach((o) => { o.x0 = o.px; o.y0 = o.py; o.state = 'done'; });
    await clock.run(rest.length ? 0.32 : 0.24, (k) => { dark(1 - k); show(ink * (1 - clamp(k * 2))); const s = k * k; for (const o of rest) { o.px = o.x0 + (a.x - o.x0) * s; o.py = o.y0 + (a.y - o.y0) * s; o.size = 1 - 0.85 * s; o.alpha = 1 - s; pose(o); o.name.set(1 - clamp(k * 2.5)); if (o.nail) o.nail.el.style.opacity = 1 - clamp(k * 2.5); if (o.tell) o.tell.style.opacity = 1 - clamp(k * 2.5); } });
    el.onclose = null; ui.hangs(false); ui.close(el); answer(how);
  }
  return done;
}
