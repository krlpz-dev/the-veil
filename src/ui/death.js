import { clockOf, metres } from '../game/tally.js';
import { Word } from './word.js';
import { door } from './book.js';
import { maskInk } from './press.js';

// One line says that he is dead, and under it what this life comes to: names on the left, figures on the right, no sentence. The picture stays behind it: he lies there, in what is left of his light.
//
//   await ui.death({ walked, time, places, kills, parries, coins, pages })   metres, seconds, and plain numbers (pages: what he has found that was not in the grimoire yet, left out when there is none). Resolves at the tap on "Again".
//   ui.gone()                           there is nobody on the ground any more: the line is put in the past

const ROWS = [['walked', metres], ['time', clockOf], ['places', Math.round], ['kills', Math.round], ['parries', Math.round], ['coins', Math.round], ['pages', Math.round]], ROW = 0.16, COUNTS = 0.7;

export async function death(ui, life = {}) {
  const { clock, texts } = ui, T = texts.DEATH, el = ui.open('death'), tight = ui.vh < 700;
  let go; const done = new Promise((r) => { go = r; }); el.onclose = go;
  await ui.letters; if (ui.screen !== el) return;

  // ---- the line, high in the picture: he lies in the middle of it
  const head = document.createElement('div'), sum = document.createElement('dl'); sum.className = 'sum'; head.className = 'epitaph'; head.style.top = `calc(${Math.round(ui.vh * (tight ? 0.09 : 0.13))}px + var(--t))`; el.append(head);
  const carve = (text, seed) => new Word(text, { face: 'big', size: tight ? 50 : 57, seed, width: ui.vw - 36, worn: 0.5 }); let line = carve(T.here, 5);
  head.append(line.el, sum); head.setAttribute('role', 'status'); head.setAttribute('aria-label', T.here);
  const rows = ROWS.filter(([key]) => key !== 'pages' || life.pages).map(([key, say]) => { const a = document.createElement('dt'), dots = document.createElement('i'), b = document.createElement('dd'), row = document.createElement('div'); a.textContent = key === 'pages' ? texts.BOOK.pages : T[key]; b.textContent = say(life[key] || 0); row.append(a, dots, b); sum.append(row); maskInk(row, 0); return { row, b, say, n: life[key] || 0 }; });
  clock.run(1, (k) => line.set(k, 0.95)); rows.forEach(({ row, b, say, n }, i) => {                                        // the figures run up to what they are
    clock.run(0.3, (k) => maskInk(row, k), { delay: 0.8 + i * ROW }); if (n > 0) { b.textContent = say(0); clock.run(COUNTS, (k) => { b.textContent = say(k >= 1 ? n : n * (1 - (1 - k) ** 3)); }, { delay: 0.8 + i * ROW }); }
  });

  const way = door(ui, el, { css: 'right:calc(10px + var(--r));top:calc(8px + var(--t))' }); way.ink(0); clock.run(0.5, (k) => way.ink(k), { delay: 1.2 });

  // ---- again
  const again = ui.choice(texts.UI.again, null, { size: tight ? 50 : 57, seed: 13 }); again.style.cssText += `;position:absolute;left:50%;transform:translateX(-50%);bottom:calc(${tight ? 14 : 30}px + var(--b))`; el.append(again);
  const zone = document.createElement('button'); zone.type = 'button'; zone.setAttribute('aria-label', texts.UI.again); zone.style.cssText = `position:absolute;left:0;right:0;bottom:0;height:${Math.round(ui.vh * 0.42)}px`; el.append(zone);
  let pressed = false; el.keys = { ok: () => zone.click() }; ui.tap(zone, () => { if (!pressed) { pressed = true; again.word.set(1, 1.5); go(); } }, { fast: true, sound: 'ui_confirm', after: 0.35 });
  clock.run(0.5, (k) => { if (!pressed) again.word.set(k); }, { delay: 0.7 }); clock.add((dt, t) => { if (!el.isConnected || pressed) return false; if (t > 1.3) again.word.set(1, 1.02 + 0.09 * Math.cos((t - 1.3) * 2.4)); });

  el.gone = async () => {
    await clock.run(0.25, (k) => line.set(1 - k)); if (!el.isConnected || pressed) return;
    const past = carve(T.gone, 5); line.el.replaceWith(past.el); line = past; head.setAttribute('aria-label', T.gone); await clock.wait(1.1); if (!pressed) clock.run(1.2, (k) => { if (!pressed) past.set(k, 0.95); });
  };

  await done;
  el.style.pointerEvents = 'none'; clock.run(0.3, (k) => { el.style.opacity = 1 - k; }).then(() => ui.close(el)); // the stone shuts on it
}
