import { Word } from './word.js';
import { Say } from './say.js';

// One line says that he is dead. The picture stays behind it: he lies there, in what is left of his light.
//
//   await ui.death({ places, kills })   how many places are behind him, how many he has put down. Resolves at the tap on "Again".
//   ui.gone()                           there is nobody on the ground any more: the line is put in the past

export async function death(ui, { places = 0, kills = 0 } = {}) {
  const { clock, texts } = ui, T = texts.DEATH, el = ui.open('death'), tight = ui.vh < 700;
  let go; const done = new Promise((r) => { go = r; }); el.onclose = go;
  await ui.letters; if (ui.screen !== el) return;

  // ---- the line, high in the picture: he lies in the middle of it
  const head = document.createElement('div'), small = [T.places(places), T.kills(kills)].filter(Boolean).map((t) => new Say(t, 'after')); head.className = 'epitaph'; head.style.top = `calc(${Math.round(ui.vh * (tight ? 0.09 : 0.13))}px + var(--t))`; el.append(head);
  const carve = (text, seed) => new Word(text, { face: 'big', size: tight ? 50 : 57, seed, width: ui.vw - 36, worn: 0.5 }); let line = carve(T.here, 5);
  head.append(line.el, ...small.map((s) => s.el)); head.setAttribute('role', 'status'); head.setAttribute('aria-label', T.here);
  clock.run(1, (k) => line.set(k, 0.95)); small.forEach((s, i) => clock.run(0.7, (k) => s.set(k), { delay: 0.9 + i * 0.45 }));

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
