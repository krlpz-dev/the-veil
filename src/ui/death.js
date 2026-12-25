import { clockOf, metres } from '../game/tally.js';
import { Word } from './word.js';
import { maskInk } from './press.js';

// One line says that he is dead, and under it what this life comes to: names on the left, figures on the right, no sentence. The picture stays behind it: he lies there, in what is left of his light.
//
//   await ui.death({ walked, time, places, kills, parries, coins, glow, pages })   metres, seconds, and plain numbers (pages: what he has found that was not in the grimoire yet, left out when there is none, like glow, the light the White Lady keeps). Resolves with 'again', or with 'title' for whoever goes back to the first screen. The grimoire opens over it, and leaves it as it was.
//     woken, near    who may get up from now on (ids of survivors.js), and the deed this life has brought closest: { id, v, n }. Two lines at most, under the others
//     day            it was the path of the day (daily.js): the line says that it ends here, and there is one way out, to the list of all those who have tried it
//   ui.gone()                           there is nobody on the ground any more: the line is put in the past

const ROWS = [['walked', metres], ['time', clockOf], ['places', Math.round], ['kills', Math.round], ['parries', Math.round], ['coins', Math.round], ['glow', Math.round], ['pages', Math.round]], ROW = 0.16, COUNTS = 0.7;

const line2 = () => { const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); row.append(dt, document.createElement('i'), dd); return { row, dt, dd }; };

export async function death(ui, life = {}) {
  const { clock, texts } = ui, T = texts.DEATH, el = ui.open('death'), tight = ui.vh < 700;
  let go; const done = new Promise((r) => { go = r; }); el.onclose = () => go();
  await ui.letters; if (ui.screen !== el) return;

  // ---- the line, high in the picture: he lies in the middle of it
  const head = document.createElement('div'), sum = document.createElement('dl'); sum.className = 'sum'; head.className = 'epitaph'; el.classList.add('split'); if (!ui.flat) head.style.top = `calc(${tight || (life.woken?.length && life.near) ? 8 : 12}% + var(--t))`; const wide = Math.min(ui.vw, ui.vh * 1.1); el.append(head);
  const carve = (text, seed) => new Word(text, { face: 'big', size: tight ? 50 : 57, seed, width: wide - 36, worn: 0.5 }); const here = life.day ? texts.DAILY.over : T.here; let line = carve(here, 5);
  head.append(line.el, sum); head.setAttribute('role', 'status'); head.setAttribute('aria-label', here);
  const rows = ROWS.filter(([key]) => !/pages|glow/.test(key) || life[key]).map(([key, say]) => { const a = document.createElement('dt'), dots = document.createElement('i'), b = document.createElement('dd'), row = document.createElement('div'); a.textContent = key === 'pages' ? texts.BOOK.pages : T[key]; b.textContent = say(life[key] || 0); row.append(a, dots, b); sum.append(row); maskInk(row, 0); return { row, b, say, n: life[key] || 0 }; });
  // What comes next: who has woken in the meantime, and the deed that is not far any more.
  const next = [...(life.woken || []).map((id) => [texts.SURVIVORS.opened, texts.SURVIVORS[id].name]), ...(life.near ? [[texts.FEATS[life.near.id].name, `${life.near.v} / ${life.near.n}`]] : [])].slice(0, 2);
  next.forEach(([a, c], i) => { const { row, dt, dd } = line2(); dt.textContent = a; dd.textContent = c; if (!i) row.classList.add('next'); sum.append(row); maskInk(row, 0); clock.run(0.4, (k) => maskInk(row, k), { delay: 0.8 + (rows.length + 1 + i) * ROW }); });
  clock.run(1, (k) => line.set(k, 0.95)); rows.forEach(({ row, b, say, n }, i) => {                                        // the figures run up to what they are
    clock.run(0.3, (k) => maskInk(row, k), { delay: 0.8 + i * ROW }); if (n > 0) { b.textContent = say(0); clock.run(COUNTS, (k) => { b.textContent = say(k >= 1 ? n : n * (1 - (1 - k) ** 3)); }, { delay: 0.8 + i * ROW }); }
  });

  // ---- again, and under it the two other ways: the grimoire, the title
  const LOW = tight ? 62 : 78; let pressed = false, home; const leaves = (how, word) => { if (pressed || el.covered) return; pressed = true; word.set(1, 1.5); go(how); };
  const again = ui.choice(life.day ? texts.DAILY.rank : texts.UI.again, null, { size: 57, seed: 13 }); again.style.cssText += `;position:absolute;transform:translateX(-50%);bottom:calc(var(--low,0px) + ${LOW + (tight ? 2 : 8)}px + var(--b))`; again.classList.add('again'); el.append(again);
  const zone = document.createElement('button'); zone.type = 'button'; zone.setAttribute('aria-label', life.day ? texts.DAILY.rank : texts.UI.again); zone.className = 'zone'; zone.style.cssText = `position:absolute;right:0;bottom:calc(${LOW}px + var(--b))`; el.append(zone);
  el.keys = { ok: () => zone.click() }; ui.tap(zone, () => leaves('again', again.word), { fast: true, sound: 'ui_confirm', after: 0.35 });
  clock.run(0.5, (k) => { if (!pressed) again.word.set(k); }, { delay: 0.7 }); clock.add((dt, t) => { if (!el.isConnected || pressed) return false; if (t > 1.3) again.word.set(1, 1.02 + 0.09 * Math.cos((t - 1.3) * 2.4)); });

  if (!life.day) [[texts.BOOK.title, 'left', () => { if (!pressed && !el.covered) ui.book({ host: el }); }], [texts.UI.home, 'right', () => leaves('title', home.word)]].forEach(([text, side, act], n) => {
    const b = ui.choice(text, act, { face: 'big', size: 34, seed: 21 + n, worn: 0.35, sound: 'ui_confirm' }); b.classList.add('way', side); b.style.cssText += `;position:absolute;bottom:0;height:calc(${LOW}px + var(--b));padding:0 0 calc(${tight ? 8 : 16}px + var(--b));box-sizing:border-box;display:flex;align-items:center;justify-content:center`; el.append(b); if (n) home = b;
    clock.run(0.5, (k) => { if (!pressed) b.word.set(k * 0.8); }, { delay: 1.2 });
  });

  el.gone = async () => {
    if (life.day) return;
    await clock.run(0.25, (k) => line.set(1 - k)); if (!el.isConnected || pressed) return;
    const past = carve(T.gone, 5); line.el.replaceWith(past.el); line = past; head.setAttribute('aria-label', T.gone); await clock.wait(1.1); if (!pressed) clock.run(1.2, (k) => { if (!pressed) past.set(k, 0.95); });
  };

  const how = await done;
  el.style.pointerEvents = 'none'; clock.run(0.3, (k) => { el.style.opacity = 1 - k; }).then(() => ui.close(el)); // the stone shuts on it
  return how;
}
