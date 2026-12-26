import { metres } from '../game/tally.js';
import { Word } from './word.js';
import { maskInk } from './press.js';

// One line says that he is dead. Under it, small and grey, what this life comes to, and at the bottom the ways out. All of it on black: the picture has gone (dying() of game/run.js).
//
//   await ui.death({ line, walked, kills })   metres, and a plain number. Resolves with 'again', or with 'title' for whoever goes back to the first screen
//     glow           how many stigmata this life has brought back (src/game/graces.js). They are spent on the marks of a survivor, behind the second word (stigmata.js)
//     woken          who may get up from now on (ids of survivors.js): one small line more
//     day            it was the path of the day (daily.js): the line says that it ends here, and there is one way out, to the list of all those who have tried it

export async function death(ui, life = {}) {
  const { clock, texts } = ui, T = texts.DEATH, el = ui.open('death'), tight = ui.vh < 700;
  let go; const done = new Promise((r) => { go = r; }); el.onclose = () => go();
  await ui.letters; if (ui.screen !== el) return;

  // ---- the line, and what is said under it in a low voice
  const head = document.createElement('div'), says = life.day ? texts.DAILY.over : life.line; head.className = 'epitaph'; el.classList.add('split'); if (!ui.flat) head.style.top = `calc(${tight ? 26 : 32}% + var(--t))`; const wide = Math.min(ui.vw, ui.vh * 1.1); el.append(head);
  const line = new Word(says, { face: 'big', size: 48, seed: 5, width: wide - 36, worn: 0.5 }); head.append(line.el); head.setAttribute('role', 'status'); head.setAttribute('aria-label', says); clock.run(0.8, (k) => line.set(k, 0.95));
  const low = [[[T.walked, metres(life.walked || 0)], [T.kills, Math.round(life.kills || 0)]], ...(life.glow > 0 && !life.day ? [[[T.glow, life.glow]]] : []), ...(life.woken || []).slice(0, 2).map((id) => [[texts.SURVIVORS.opened, texts.SURVIVORS[id].name]])];
  low.forEach((l, i) => { const p = document.createElement('p'); p.className = 'low'; p.textContent = l.map((q) => q.join('\u00a0')).join('\u2002·\u2002'); head.append(p); maskInk(p, 0); clock.run(0.6, (k) => maskInk(p, k), { delay: 0.8 + i * 0.25 }); });

  // ---- another life, and under it, smaller, the way back to the title
  const LOW = tight ? 62 : 78, NEXT = life.day ? 0 : tight ? 46 : 54; let pressed = false; const leaves = (how, word) => { if (pressed || el.covered) return; pressed = true; word.set(1, 1.5); go(how); };
  const again = ui.choice(life.day ? texts.DAILY.rank : texts.UI.fresh, null, { size: 45, seed: 13 }); again.style.cssText += `;position:absolute;transform:translateX(-50%);bottom:calc(var(--low,0px) + ${LOW + NEXT + (tight ? 2 : 8)}px + var(--b))`; again.classList.add('again'); el.append(again);
  const zone = document.createElement('button'); zone.type = 'button'; zone.setAttribute('aria-label', life.day ? texts.DAILY.rank : texts.UI.fresh); zone.className = 'zone'; zone.style.cssText = `position:absolute;right:0;bottom:calc(${LOW + NEXT}px + var(--b))`; el.append(zone);
  el.keys = { ok: () => zone.click() }; ui.tap(zone, () => leaves('again', again.word), { fast: true, sound: 'ui_confirm', after: 0.35 });
  clock.run(0.5, (k) => { if (!pressed) again.word.set(k); }, { delay: 1.1 }); clock.add((dt, t) => { if (!el.isConnected || pressed) return false; if (t > 1.7) again.word.set(1, 1.02 + 0.09 * Math.cos((t - 1.7) * 2.4)); });

  if (!life.day) {
    const marks = ui.choice(texts.STIGMATA.title, async () => { if (pressed || el.covered) return; el.covered = true; try { await ui.stigmata({ host: el, leave: texts.DAILY.back }); } finally { el.covered = false; } }, { face: 'big', size: 29, seed: 17, worn: 0.35, sound: 'ui_confirm' }); marks.classList.add('way'); marks.style.cssText += `;position:absolute;bottom:calc(${LOW}px + var(--b));height:${NEXT}px;padding:0;box-sizing:border-box;display:flex;align-items:center;justify-content:center`; el.append(marks);
    clock.run(0.5, (k) => { if (!pressed) marks.word.set(k, 0.8); }, { delay: 1.25 });
    const home = ui.choice(texts.UI.back, () => leaves('title', home.word), { face: 'big', size: 29, seed: 22, worn: 0.35, sound: 'ui_confirm' }); home.classList.add('way'); home.style.cssText += `;position:absolute;bottom:0;height:calc(${LOW}px + var(--b));padding:0 0 calc(${tight ? 8 : 16}px + var(--b));box-sizing:border-box;display:flex;align-items:center;justify-content:center`; el.append(home);
    clock.run(0.5, (k) => { if (!pressed) home.word.set(k, 0.62); }, { delay: 1.4 });
  }

  const how = await done;
  el.style.pointerEvents = 'none'; clock.run(0.3, (k) => { el.style.opacity = 1 - k; }).then(() => ui.close(el)); // the stone shuts on it
  return how;
}
