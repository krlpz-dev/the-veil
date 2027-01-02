import { broad } from './cut.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { carved, copy } from './fine.js';
import { nails } from './nails.js';
import { grid } from './press.js';

// One thing, large, in the middle of the screen, in carved wood: its name and what it is above it, what can be done with it under it. The page behind goes dark. A touch anywhere else puts it back.
//
//   const c = await closer(ui, host, { art, from, lying, name, lines, ways, others, back })
//     art            a canvas, or null. lying: a weapon, which stands up when it comes
//     from           where it was on the page, in css px of host: { x, y, w, h }. It comes from there, and goes back there
//     lines          [[text, class]]    '', effect, note, red
//     ways           [{ how, text, fn }]     what can be pressed, the first one is what one most likely wants
//     rare           the thing itself, when it is one: how rare it is, under its name (nails.js). fresh: he had not seen it yet
//     mid            nothing to look at, only a question: the words and what can be answered stand together in the middle
//     others         an element shown in place of the picture
//     back()         it has been put back
//   c.tell(text, red)   one more line, when something was refused.   c.shut(quick)
//   plate(ui, text, fn, { how, main, size, wide })    -> a button: a plate of iron, nailed at its corners, with a word on it. b.says(text): another one
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), make = (cls) => { const e = document.createElement('div'); e.className = cls; return e; }, WOOD = 0.128, RATIO = 1.25;

// Whose answers these are, when there are several of them: J1, J2 or J3, on a small plate of the same iron.
export function seat(text) { const el = document.createElement('div'), w = new Word(text, { face: 'small', size: 20, width: 60, seed: 5, worn: 0.15 }); w.set(1, 1.35); el.className = 'seat3'; el.setAttribute('aria-label', text); el.append(w.el); return { el, word: w }; }
export function plate(ui, text, fn, { how = '', main = false, size = 28, wide = 0 } = {}) {
  const b = document.createElement('button'), w = new Word(text, { face: 'small', size, width: Math.max(360, wide), seed: text.length + 3, worn: 0.15 }), light = main ? 1.25 : 1; w.set(1, light); b.type = 'button'; b.className = 'plate3' + (main ? ' main' : ''); if (how) b.dataset.how = how; if (wide) b.style.width = `${wide}px`; b.setAttribute('aria-label', text); b.append(document.createElement('i'), w.el);
  b.says = (s) => { if (s === w.text) return; w.text = s; w.build(); b.setAttribute('aria-label', s); }; b.onlit = (on) => { b.classList.toggle('lit', on); w.set(1, on ? 1.7 : light); w.el.style.transform = on ? `translateY(${grid.dot}px)` : ''; }; ui.tap(b, fn, { sound: null }); return b;
}

export async function closer(ui, host, { art = null, from = null, lying = false, name = '', lines = [], ways = [], others = null, stats = null, mid = false, back = null, rare = null, fresh = false }) {
  const wood = art && (await carved(ui)), { clock } = ui, el = make('closer'), said = make('told3'), foot = make('ways3'), W = host.clientWidth || ui.vw, H = host.clientHeight || ui.vh, tight = H < 700; let over = false, note = null; host.append(el);
  const word = new Word(name, { face: 'small', size: tight ? 32 : 40, seed: name.length, width: (ui.flat && (art || others) ? W * 0.56 : W) - 40, worn: 0.25 }), says = [], nail = rare && nails(ui, rare); said.append(word.el); if (nail) { said.append(nail.el); if (fresh) nail.el.style.opacity = 0; } for (const [text, cls] of lines) if (text) { const s = new Say(text, cls); said.append(s.el); says.push(s); } if (stats) said.append(stats);
  const flat = ui.flat && (art || others), half = flat ? W * 0.56 : W; if (flat) { said.style.left = foot.style.left = `${Math.round(W - half)}px`; el.classList.add('flat3'); }          // on its side: the picture on the left, the words and the plates on the right
  const each = Math.min(190, (half - 32 - (ways.length - 1) * 10) / Math.max(1, ways.length)), size = each < 112 ? 24 : 28; ways.forEach((o, i) => foot.append(plate(ui, o.text, () => { if (!over) o.fn(); }, { how: o.how, main: !i && ways.length > 1, size: Math.min(size, Math.floor((each - 28) / broad(o.text) * 2)), wide: each }))); el.append(said, foot); const top = flat ? ui.safe.t + Math.max(12, (H - ui.safe.t - ui.safe.b - 84 - said.offsetHeight) / 2) : ui.safe.t + (tight ? 14 : Math.round(H * 0.07)); said.style.top = `${top}px`;
  if (mid) { const y = Math.round(H * (tight ? 0.5 : 0.46) - (said.offsetHeight + 40 + foot.offsetHeight) / 2); said.style.top = `${y}px`; foot.style.top = `${y + said.offsetHeight + 40}px`; foot.style.bottom = 'auto'; }

  // What is left between the words and what can be done is for the picture.
  const under = flat ? ui.safe.t + 14 : top + said.offsetHeight + (tight ? 8 : 16), low = flat ? H - ui.safe.b - 14 : H - (ways.length ? foot.offsetHeight + 18 + ui.safe.b : 16 + ui.safe.b) - (tight ? 8 : 18), room = low - under; let pose = () => {};
  if (others) { others.classList.add('others'); others.style.top = `${under}px`; others.style.height = `${room}px`; if (flat) others.style.right = `${Math.round(half)}px`; el.append(others); }
  if (art) {
    const w = Math.min(W - half * (flat ? 1 : 0) - 52, 330, room / RATIO), h = w * RATIO, box = make('at big'), inner = [w * (1 - 2 * WOOD) - 14, h - 2 * w * WOOD - 14], x = flat ? (W - half) / 2 + 12 : W / 2, y = under + room / 2; let turn = 0, k = Math.min(inner[0] / art.width, inner[1] / art.height);
    if (lying) { k = 0; for (let a = 0.7; a <= 1.571; a += 0.03) { const c = Math.cos(a), s = Math.sin(a), q = Math.min(inner[0] / (art.width * c + art.height * s * 0.7), inner[1] / (art.width * s + art.height * c * 0.7)); if (q > k) { k = q; turn = a; } } }
    const aw = art.width * k, ah = art.height * k; box.style.cssText = `width:${w}px;height:${h}px;left:${x - w / 2}px;top:${y - h / 2}px`; art.classList.add('at'); art.style.cssText = `width:${aw}px;height:${ah}px;left:${(w - aw) / 2}px;top:${(h - ah) / 2}px;transform:rotate(${turn}rad)`; const rim = copy(wood, w, h, 'at'); rim.style.left = rim.style.top = 0; box.append(art, rim); el.insertBefore(box, said);
    const start = from && { x: from.x + from.w / 2 - x, y: from.y + from.h / 2 - y, s: Math.max(0.12, Math.min(from.w / w, from.h / h)) };
    pose = (t) => { const e = ui.ease.out(clamp(t)); box.style.opacity = clamp(t * 4); box.style.transform = start ? `translate(${start.x * (1 - e)}px,${start.y * (1 - e)}px) scale(${start.s + (1 - start.s) * e})` : `scale(${0.9 + 0.1 * e})`; if (lying) art.style.transform = `rotate(${turn * e}rad)`; };
  }
  const show = (k) => { el.style.setProperty('--k', clamp(k * 1.4)); pose(k); word.set(clamp(k * 1.5 - 0.3), 1.15); foot.style.opacity = clamp(k * 2 - 1); if (others) others.style.opacity = clamp(k * 2 - 0.8); if (stats) stats.style.opacity = clamp(k * 2 - 0.9); says.forEach((s, i) => s.set(clamp(k * 1.8 - 0.5 - i * 0.15))); if (nail && !fresh) nail.set(clamp(k * 1.6 - 0.4)); else if (nail && k >= 1 && !nail.on) { nail.on = true; nail.drive(); } else if (nail?.on && k < 1) nail.el.style.opacity = k; };
  let k = 0, run = null; const go = (to, dur) => { run?.stop(); const a = k; run = clock.run(ui.still ? 0.02 : dur, (t) => { k = a + (to - a) * t; show(k); }); return run; }; show(0); go(1, 0.34);
  const shut = async (quick = false) => { if (over) return; over = true; el.style.pointerEvents = 'none'; await go(0, quick ? 0.12 : 0.2); el.remove(); back?.(); };
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); }); el.addEventListener('pointerup', (e) => { e.stopPropagation(); if (e.target.closest?.('button') || k < 0.6) return; ui.sound('ui_tick', { gain: 0.4 }); shut(); });
  return { el, shut, get over() { return over; }, tell(text, red = false) { if (!note) { note = new Say(text, red ? 'red' : 'note'); note.el.classList.add('late'); el.append(note.el); note.el.style.bottom = `${flat ? 86 + ui.safe.b : H - low + 2}px`; if (flat) note.el.style.left = said.style.left; } else { note.write(text); note.el.classList.toggle('red', red); } clock.run(0.2, (t) => note.set(t)); } };
}
