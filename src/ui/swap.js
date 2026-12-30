import { copy, picture } from './fine.js';
import { brief } from './gauges.js';
import { nails } from './nails.js';
import { plate } from './closer.js';
import { Word } from './word.js';
import { handled, wordsOf } from './stuff.js';
import { LIT } from '../data/spells.js';

// He wants something, and has no room left for it. What it could take the place of lies in front of him: he touches one, reads what it is, and presses the plate. Nothing is lost at a first touch.
//
//   await swaps(ui, host, { t, list, title, first })      over the screen that is open, host. -> the one he lets go of, or null: he keeps all he has
//     t        what he would like to have       list   the things, one of which has to go       first   the one that is lit already    
//   Turned on its side: the new one and what is said on the left, the others and the two plates on the right. When the phone is turned it is laid out again, with the same one lit.
const GAP = 10, PLATE = 58, LARGE = 86, LEAST = 44, SAYS = 92, NEW = 74;             // css px
const make = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export function swaps(ui, host, { t, list, title, first = null }) {
  const { texts, clock, who } = ui, T = texts.UI, el = make('div', 'at all swap6'), { keys, refit } = host; let lit = list.includes(first) ? first : list.length === 1 ? list[0] : null, over = false, answer, cells = [], shows = () => {}; const done = new Promise((ok) => { answer = ok; });
  const ends = (what) => { if (over) return; over = true; host.keys = keys; host.refit = refit; el.style.pointerEvents = 'none'; if (what) handled(ui, what, 0.7); clock.run(0.16, (k) => { el.style.opacity = 1 - k; }).then(() => { el.remove(); answer(what); }); };
  const goes = () => { if (lit) { ui.buzz(10); ends(lit); } else ui.buzz([6, 40, 6]); }, steps = (n) => { const i = list.indexOf(lit); lights(list[i < 0 ? 0 : (i + n + list.length) % list.length]); };
  // What it does, in as few words as there is room for. A spell says all of it, and how long it takes.
  const told = (q, his) => { if (q.kind !== 'spell') return brief(ui, q, his); const e = make('div', 'brief5'); e.append(make('span', '', wordsOf(texts, q).effect)); if (q.id !== LIT && who?.magic) e.append(make('span', '', texts.fill(texts.MAGIC.recharge, { n: Math.round(who.magic.whole(q.id)) }))); return e; };
  function lights(q) { lit = q; for (const c of cells) { c.b.classList.toggle('on', c.q === lit); c.b.setAttribute('aria-pressed', c.q === lit); } shows(); }

  function lays() {
    const { flat, vw: W, vh: H, safe } = ui, left = safe.l + 14, right = safe.r + 14, half = flat ? Math.round(W * 0.46) : W, up = safe.t + (flat ? 14 : 24), low = safe.b + 16; el.replaceChildren();
    const words = make('div', 'at words6', ''), grid = make('div', 'at grid6'), foot = make('div', 'ways3'), said = make('div', 'said6'), fresh = make('div', 'new6'), pic = make('div', 'slot'), about = make('div'), wide = flat ? half - left - 12 : W - left - right, name = (q, w, size) => { const n = new Word(wordsOf(texts, q).name, { face: 'small', size, width: w, seed: q.id.length + 2, worn: 0.2 }); n.set(1, 1.15); return n.el; };
    words.style.cssText = `left:${left}px;width:${wide}px;top:${up}px`; pic.style.cssText = `width:${NEW}px;height:${NEW}px`; about.append(name(t, wide - NEW - 24, 28)); const now = make('div'); about.append(now); fresh.append(pic, about); picture(ui, t).then((a) => pic.prepend(copy(a, NEW - 10, NEW - 12))); pic.append(nails(ui, t, { word: false }).el);
    words.append(fresh, make('p', 'ask6', title)); el.append(words, grid, foot);
    const press = plate(ui, T.replace, goes, { how: 'swap', main: true, wide: Math.min(176, ((flat ? W - half - right : W - 28) - 12) / 2) }), back = plate(ui, T.keeps, () => ends(null), { how: 'back', wide: Math.min(176, ((flat ? W - half - right : W - 28) - 12) / 2) }); foot.append(press, back); foot.style.cssText = `bottom:${low}px;${flat ? `left:${half}px;right:${right}px` : ''}`;
    // The squares are as large as what is left allows.
    now.replaceChildren(told(t, lit?.kind === t.kind ? lit : null)); const x0 = flat ? half : left, room = W - right - x0, from = flat ? up : up + words.offsetHeight + 12, space = H - low - PLATE - 18 - from - (flat ? 0 : SAYS), n = list.length; let best = null;
    for (let c = Math.min(n, 3); c <= Math.min(n, 6); c++) { const rows = Math.ceil(n / c), s = Math.min(LARGE, (room - (c - 1) * GAP) / c, (space - (rows - 1) * GAP) / rows); if (!best || s > best.s + 0.5) best = { c, s, rows }; } const s = Math.floor(Math.max(LEAST, best.s)), high = best.rows * (s + GAP) - GAP, y = from + (flat ? Math.max(0, (space - high) * 0.45) : Math.max(0, Math.min(18, (space - high) * 0.4)));
    grid.style.cssText = `left:${x0}px;width:${room}px;top:${y}px;padding:0 ${Math.max(0, (room - best.c * (s + GAP) + GAP) / 2 - 1)}px`;
    cells = list.map((q) => { const b = make('button', 'slot'); b.type = 'button'; b.dataset.thing = q.id; b.style.cssText = `width:${s}px;height:${s}px`; b.setAttribute('aria-label', wordsOf(texts, q).name); b.append(nails(ui, q, { word: false }).el); picture(ui, q).then((a) => b.prepend(copy(a, s - 10, s - 12))); ui.tap(b, () => { lights(q); handled(ui, q, 0.4); }, { sound: null }); grid.append(b); return { q, b }; });
    if (flat) words.append(said); else { said.classList.add('at'); said.style.cssText = `left:${left}px;width:${wide}px;top:${y + high + 12}px`; el.append(said); }
    shows = () => { press.classList.toggle('off', !lit); press.setAttribute('aria-disabled', !lit); said.replaceChildren(...(lit ? [name(lit, wide, 26), told(lit)] : [])); now.replaceChildren(told(t, lit?.kind === t.kind ? lit : null)); }; lights(lit);
  }
  for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) el.addEventListener(n, (e) => e.stopPropagation());
  host.append(el); host.keys = { ok: goes, no: () => ends(null), left: () => steps(-1), right: () => steps(1) }; host.refit = () => { refit?.(); if (!over && el.isConnected) lays(); }; lays(); el.style.opacity = 0; clock.run(0.2, (k) => { if (!over) el.style.opacity = k; }); ui.audio?.stuff?.('cloth', { dur: 0.3, gain: 0.3, rate: 1.1 });
  clock.add(() => { if (over) return false; if (el.isConnected) return; over = true; answer(null); return false; });          // the screen under it has gone
  return done;
}
