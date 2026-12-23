import { Say } from './say.js';
import { Word } from './word.js';

// One thing, large, in the middle of the screen: its name and what it is above it, what can be done with it under it. The page behind goes dark. A touch anywhere else puts it back.
//
//   const c = closer(ui, host, { art, from, lying, name, lines, ways, others, back })
//     art            a canvas, or null. lying: a weapon, which stands up when it comes
//     from           where it was on the page, in css px of host: { x, y, w, h }. It comes from there, and goes back there
//     lines          [[text, class]]    '', effect, note, red
//     ways           [{ how, text, fn }]     words that can be pressed
//     others         an element shown in place of the picture
//     back()         it has been put back
//   c.tell(text, red)   one more line, when something was refused.   c.shut(quick)
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), make = (cls) => { const e = document.createElement('div'); e.className = cls; return e; }, STAND = 1.08;

export function closer(ui, host, { art = null, from = null, lying = false, name = '', lines = [], ways = [], others = null, back = null }) {
  const { clock } = ui, el = make('closer'), said = make('told3'), foot = make('ways3'), W = host.clientWidth || ui.vw, H = host.clientHeight || ui.vh, tight = H < 620; let over = false, note = null; host.append(el);
  const word = new Word(name, { face: 'small', size: tight ? 32 : 40, seed: name.length, width: W - 40, worn: 0.25 }), says = []; said.append(word.el); const add = (text, cls) => { const s = new Say(text, cls); said.append(s.el); says.push(s); return s; }; for (const [text, cls] of lines) if (text) add(text, cls);
  for (const o of ways) { const b = document.createElement('button'), w = new Word(o.text, { face: 'small', size: tight ? 28 : 32, seed: o.text.length + 3, worn: 0.2 }); w.set(1, 1.1); b.type = 'button'; b.className = 'way3'; b.dataset.how = o.how; b.setAttribute('aria-label', o.text); b.append(w.el); b.onlit = (on) => w.set(1, on ? 1.7 : 1.1); ui.tap(b, () => { if (!over) o.fn(); }, { sound: null }); foot.append(b); }
  el.append(said, foot); const top = tight ? 14 : Math.round(H * 0.075); said.style.top = `${top}px`;

  // What is left between the words and what can be done is for the picture.
  const under = top + said.offsetHeight + (tight ? 8 : 18), low = H - (ways.length ? foot.offsetHeight : 16) - (tight ? 4 : 14), room = low - under; let pose = () => {};
  if (others) { others.classList.add('others'); others.style.top = `${under}px`; others.style.height = `${room}px`; el.append(others); }
  if (art) {
    const a = art.width, b = art.height, turn = lying ? STAND : 0, c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)), k = Math.min((W - 44) / (a * c + b * s), room / (a * s + b * c), lying ? 9 : Math.min(330, W * 0.82) / Math.max(a, b)), w = a * k, h = b * k, x = W / 2, y = under + room * (ways.length ? 0.48 : 0.5);
    art.classList.add('at', 'big'); art.style.cssText = `width:${w}px;height:${h}px;left:${x - w / 2}px;top:${y - h / 2}px`; el.insertBefore(art, said); const start = from && { x: from.x + from.w / 2 - x, y: from.y + from.h / 2 - y, s: Math.min(from.w / w, from.h / h) };
    pose = (k) => { const e = ui.ease.out(clamp(k)); if (start) art.style.transform = `translate(${start.x * (1 - e)}px,${start.y * (1 - e)}px) scale(${start.s + (1 - start.s) * e}) rotate(${turn * e}rad)`; else { art.style.transform = `scale(${0.9 + 0.1 * e}) rotate(${turn}rad)`; art.style.opacity = e; } };
  }
  const show = (k) => { el.style.setProperty('--k', clamp(k * 1.4)); pose(k); word.set(clamp(k * 1.5 - 0.3), 1.15); foot.style.opacity = clamp(k * 2 - 1); if (others) others.style.opacity = clamp(k * 2 - 0.8); says.forEach((s, i) => s.set(clamp(k * 1.8 - 0.5 - i * 0.15))); };
  let k = 0, run = null; const go = (to, dur) => { run?.stop(); const a = k; run = clock.run(ui.still ? 0.02 : dur, (t) => { k = a + (to - a) * t; show(k); }); return run; }; show(0); go(1, 0.34);
  const shut = async (quick = false) => { if (over) return; over = true; el.style.pointerEvents = 'none'; await go(0, quick ? 0.12 : 0.2); el.remove(); back?.(); };
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); }); el.addEventListener('pointerup', (e) => { e.stopPropagation(); if (e.target.closest?.('button') || k < 0.6) return; ui.sound('ui_tick', { gain: 0.4 }); shut(); });
  return { el, shut, get over() { return over; }, tell(text, red = false) { if (!note) { note = new Say(text, red ? 'red' : 'note'); note.el.classList.add('late'); el.append(note.el); note.el.style.bottom = `${H - low + 2}px`; } else { note.write(text); note.el.classList.toggle('red', red); } clock.run(0.2, (t) => note.set(t)); } };
}
